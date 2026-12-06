// Stage 5C, notifications on the server (design Section 7; spec Section 2,
// "Other"): the three switches on the account, one notification per coach's
// card, and when the daily reminder is due in each person's own time zone,
// at most once a day. Whether a due reminder's day has a planned workout not
// yet started is checked when it is sent: tests/supabase/notifications.test.ts.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type Db } from './harness';
import { addCoachCard } from './fixtures';

let db: Db;
let a: string;

const settings = (user: string, coach = false) =>
  db.as<{ s: Record<string, unknown> }>(user, `select get_notification_settings() as s`, [], { coach }).then((r) => r[0].s);
const change = (user: string, s: unknown, coach = false) =>
  db.as<{ s: Record<string, unknown> }>(user, `select set_notification_settings($1) as s`, [JSON.stringify(s)], { coach }).then((r) => r[0].s);
const phone = (user: string) =>
  db.server(`insert into push_subscriptions (user_id, endpoint, keys) values ($1::uuid, 'https://push.example/' || $1::text, '{}') on conflict do nothing`, [user]);
const queued = (user: string, kind: string) =>
  db.server<{ ref: string }>(`select ref from notifications where user_id = $1 and kind = $2 order by created_at, ref`, [user, kind]).then((r) => r.map((x) => x.ref));
/** Runs the scheduler's job at a given moment, as the scheduler does (as the database owner). */
const queue = (at: string) => db.pg.query<{ n: number }>(`select app.queue_due_reminders($1::timestamptz) as n`, [at]).then((r) => r.rows[0].n);

beforeAll(async () => {
  db = await makeDb();
  a = await db.register('a@example.test', 'Alex');
  await phone(a);
});

describe('the switches and the reminder time', () => {
  it('start as rest alerts on, coach cards on, the reminder off at 7:00 am', async () => {
    const b = await db.register('fresh@example.test', 'Fresh', { inviter: a });
    expect(await settings(b)).toEqual({ rest_alerts: true, coach_cards: true, daily_reminder: false, reminder_time: '07:00', time_zone: 'America/Denver' });
  });

  it('change only what is sent, and answer with all of them', async () => {
    const b = await db.register('changer@example.test', 'Changer', { inviter: a });
    expect(await change(b, { coach_cards: false })).toMatchObject({ rest_alerts: true, coach_cards: false, daily_reminder: false, reminder_time: '07:00' });
    expect(await change(b, { daily_reminder: true, reminder_time: '18:30' })).toMatchObject({ coach_cards: false, daily_reminder: true, reminder_time: '18:30' });
    expect(await change(b, { rest_alerts: false })).toMatchObject({ rest_alerts: false, daily_reminder: true, reminder_time: '18:30' });
  });

  it('refuse anything else, changing nothing', async () => {
    const before = await settings(a);
    for (const bad of [{ reminder_time: '7:00' }, { reminder_time: '24:00' }, { reminder_time: '07:00:30' }, { reminder_time: 700 },
      { daily_reminder: 'yes' }, { rest_alerts: null }, { volume: true }, []]) {
      await expect(change(a, bad), JSON.stringify(bad)).rejects.toThrow(/HH:MM|true or false|not a notification setting|settings to change/);
    }
    expect(await settings(a)).toEqual(before);
  });

  it('are the person\'s own: a coach\'s pass can neither read nor change them', async () => {
    const before = await settings(a);
    await expect(settings(a, true)).rejects.toThrow(/signed in to the app/);
    await expect(change(a, { coach_cards: false }, true)).rejects.toThrow(/signed in to the app/);
    expect(await settings(a)).toEqual(before);
  });

  it('cannot be changed by writing the profile directly', async () => {
    await expect(db.as(a, `update profiles set reminder_on = true where id = $1`, [a])).rejects.toThrow(/permission denied/);
  });

  it('nobody signed in can read or write the notifications themselves', async () => {
    for (const coach of [false, true]) {
      await expect(db.as(a, `select * from notifications`, [], { coach })).rejects.toThrow(/permission denied/);
      await expect(db.as(a, `insert into notifications (user_id, kind, ref) values ($1, 'reminder', '2026-12-01')`, [a], { coach })).rejects.toThrow(/permission denied/);
    }
  });
});

describe('a coach\'s card', () => {
  it('queues one notification per card, and a repeat inside the minute queues nothing', async () => {
    const card = (hash: string) => db.as<{ r: { proposal_id: string; repeat: boolean } }>(a, `select add_coach_proposal($1) as r`, [JSON.stringify({
      source: 'Claude', kind: 'exercise', applies_to: 'library', summary_lines: ['Add Cable Fly'], payload: {}, targets: [], request_hash: hash })], { coach: true })
      .then((r) => r[0].r);
    const before = await queued(a, 'coach_card');
    const first = await card('cd'.repeat(32));
    const again = await card('cd'.repeat(32));
    expect(again).toMatchObject({ proposal_id: first.proposal_id, repeat: true });
    const second = await card('ef'.repeat(32));
    expect((await queued(a, 'coach_card')).sort()).toEqual([...before, first.proposal_id, second.proposal_id].sort());
  });

  it('queues none for a day sent from the planner, or a card the server loads', async () => {
    const before = await queued(a, 'coach_card');
    await db.as(a, `insert into proposals (user_id, source, kind, applies_to, summary_lines, payload) values ($1, 'planner', 'today_change', 'today', '{"Push A"}', '{}')`, [a]);
    await db.server(`insert into proposals (user_id, source, kind, applies_to, summary_lines, payload) values ($1, 'ChatGPT', 'exercise', 'library', '{"Loaded"}', '{}')`, [a]);
    expect(await queued(a, 'coach_card')).toEqual(before);
  });

  it('queues none with the coach-card switch off, or with no phone that allowed notifications', async () => {
    const b = await db.register('quiet@example.test', 'Quiet', { inviter: a });
    await addCoachCard(db, b, { kind: 'exercise', applies_to: 'library' });
    expect(await queued(b, 'coach_card')).toEqual([]); // no phone yet
    await phone(b);
    await change(b, { coach_cards: false });
    await addCoachCard(db, b, { kind: 'exercise', applies_to: 'library' });
    expect(await queued(b, 'coach_card')).toEqual([]);
    await change(b, { coach_cards: true });
    const id = await addCoachCard(db, b, { kind: 'exercise', applies_to: 'library' });
    expect(await queued(b, 'coach_card')).toEqual([id]);
  });
});

describe('the daily reminder: when it is due', () => {
  // One person per time zone, each with a phone and the reminder on at 7:00 am, turned on long ago.
  const people: Record<string, string> = {};
  const zones = ['America/Denver', 'America/New_York', 'Europe/London', 'Asia/Tokyo', 'Australia/Sydney'];

  beforeAll(async () => {
    for (const z of zones) {
      const id = await db.register(`${z.replace('/', '-').toLowerCase()}@example.test`, z.split('/')[1], { inviter: a });
      // The zone first: changing it starts the reminder afresh (stage 6A), so the start moment is set after it.
      await db.server(`update profiles set time_zone = $2 where id = $1`, [id, z]);
      await db.server(`update profiles set reminder_on = true, reminder_time = '07:00', reminder_set_at = '2026-01-01' where id = $1`, [id]);
      await phone(id);
      people[z] = id;
    }
  });
  beforeEach(async () => {
    await db.server(`delete from notifications where kind = 'reminder'`);
  });

  const due = async (z: string) => queued(people[z], 'reminder');

  it('is due at 7:00 am in each person\'s own time zone, not a minute before', async () => {
    // 7:00 am on 2 December 2026, in universal time, for each zone (none is on summer time except Sydney).
    const seven: Record<string, string> = {
      'America/Denver': '2026-12-02T14:00:00Z', 'America/New_York': '2026-12-02T12:00:00Z', 'Europe/London': '2026-12-02T07:00:00Z',
      'Asia/Tokyo': '2026-12-01T22:00:00Z', 'Australia/Sydney': '2026-12-01T20:00:00Z',
    };
    for (const z of zones) {
      const at = Date.parse(seven[z]);
      await queue(new Date(at - 60_000).toISOString());
      expect(await due(z), `${z} a minute early`).toEqual([]);
      await queue(seven[z]);
      expect(await due(z), z).toEqual(['2026-12-02']);
    }
  });

  it('is sent at most once a day, however often or late the job runs, and not when more than an hour late', async () => {
    const z = 'America/Denver';
    expect(await queue('2026-12-02T14:00:00Z')).toBeGreaterThanOrEqual(1);
    await queue('2026-12-02T14:00:00Z');
    await queue('2026-12-02T14:20:00Z');
    await queue('2026-12-02T14:59:00Z');
    expect(await due(z)).toEqual(['2026-12-02']);
    // The next day, the job was down until 8:01 am: too late for that day's reminder.
    await queue('2026-12-03T15:01:00Z');
    expect(await due(z)).toEqual(['2026-12-02']);
    // Running late by 40 minutes is fine.
    await queue('2026-12-04T14:40:00Z');
    expect(await due(z)).toEqual(['2026-12-02', '2026-12-04']);
  });

  it('keeps to the clock across daylight-saving changes', async () => {
    const z = 'America/Denver';
    // Clocks jump forward on Sunday 8 March 2026: 7:00 am is 14:00 universal time on the 7th, 13:00 on the 8th.
    await queue('2026-03-07T13:00:00Z');
    expect(await due(z)).toEqual([]);
    await queue('2026-03-07T14:00:00Z');
    await queue('2026-03-08T13:00:00Z');
    expect(await due(z)).toEqual(['2026-03-07', '2026-03-08']);
    // Clocks go back on Sunday 1 November 2026: 7:00 am is 13:00 on the 31st, 14:00 on the 1st.
    await queue('2026-10-31T13:00:00Z');
    await queue('2026-11-01T13:00:00Z');
    expect(await due(z)).toEqual(['2026-03-07', '2026-03-08', '2026-10-31']);
    await queue('2026-11-01T14:00:00Z');
    expect(await due(z)).toEqual(['2026-03-07', '2026-03-08', '2026-10-31', '2026-11-01']);
    // London's clocks change on a different Sunday (29 March): 7:00 am is 07:00 then 06:00 universal time.
    await queue('2026-03-28T07:00:00Z');
    await queue('2026-03-29T06:00:00Z');
    expect(await due('Europe/London')).toEqual(['2026-03-28', '2026-03-29']);
  });

  it('treats a time before 3:00 am as the end of that training day', async () => {
    const id = people['Asia/Tokyo'];
    await db.server(`update profiles set reminder_time = '01:30' where id = $1`, [id]);
    // 1:30 am on 3 December in Tokyo is 16:30 universal time on the 2nd, still the training day of 2 December.
    await queue('2026-12-02T16:30:00Z');
    expect(await due('Asia/Tokyo')).toEqual(['2026-12-02']);
    // At 2:30 am, with the job 40 minutes late (3:10 am, after the rollover), it still goes out, for the day it belongs to.
    await db.server(`update profiles set reminder_time = '02:30' where id = $1`, [id]);
    await queue('2026-12-03T18:10:00Z');
    expect(await due('Asia/Tokyo')).toEqual(['2026-12-02', '2026-12-03']);
    await db.server(`update profiles set reminder_time = '07:00' where id = $1`, [id]);
  });

  it('sends a 2:30 am reminder on the night clocks jump past it, an hour on by the clock', async () => {
    const id = people['America/Denver'];
    await db.server(`update profiles set reminder_time = '02:30' where id = $1`, [id]);
    // Denver, night of 7 to 8 March 2026: 2:00 am becomes 3:00 am. 3:30 am MDT is 09:30 universal time.
    await queue('2026-03-08T09:29:00Z');
    expect(await due('America/Denver')).toEqual([]);
    await queue('2026-03-08T09:30:00Z');
    expect(await due('America/Denver')).toEqual(['2026-03-07']);
    await db.server(`update profiles set reminder_time = '07:00' where id = $1`, [id]);
  });

  it('is not sent for a time that passed before it was turned on, and starts the next day', async () => {
    const b = await db.register('late-starter@example.test', 'Late', { inviter: a });
    await phone(b);
    await db.server(`update profiles set time_zone = 'America/Denver' where id = $1`, [b]);
    await change(b, { daily_reminder: true });
    // It was turned on just now, after any 7:00 am before now: none is due for a time already past.
    await queue(new Date().toISOString());
    expect(await queued(b, 'reminder')).toEqual([]);
    // A 7:00 am after it was turned on is due.
    const tomorrow = (await db.pg.query<{ at: string; day: string }>(
      `select (app.reminder_due_at(app.training_day_at(now(), 'America/Denver') + 1, '07:00', 'America/Denver'))::text as at,
              (app.training_day_at(now(), 'America/Denver') + 1)::text as day`)).rows[0];
    await queue(tomorrow.at);
    expect(await queued(b, 'reminder')).toEqual([tomorrow.day]);
  });

  it('is not queued with the reminder off, no phone, or an inactive account; a time zone that is not real cannot be saved', async () => {
    const off = await db.register('off@example.test', 'Off', { inviter: a });
    const nophone = await db.register('nophone@example.test', 'NoPhone', { inviter: a });
    const inactive = await db.register('inactive@example.test', 'Inactive', { inviter: a });
    for (const id of [off, inactive]) await phone(id);
    await db.server(`update profiles set reminder_on = true, reminder_set_at = '2026-01-01' where id = any($1)`, [[nophone, inactive]]);
    await db.server(`update profiles set account_status = 'inactive' where id = $1`, [inactive]);
    // Stage 6A: a zone name that is not real is refused outright (tests/db/time-zone.test.ts).
    await expect(db.server(`update profiles set time_zone = 'Mars/Olympus' where id = $1`, [off])).rejects.toThrow(/time_zone_is_real/);
    await queue('2026-12-02T14:00:00Z');
    for (const id of [off, nophone, inactive]) expect(await queued(id, 'reminder')).toEqual([]);
    expect(await due('America/Denver')).toEqual(['2026-12-02']);
  });

  it('turning it on again, or changing its time, starts it afresh; switching coach cards does not', async () => {
    const b = await db.register('restart@example.test', 'Restart', { inviter: a });
    const at = async () => (await db.server<{ t: string | null }>(`select reminder_set_at::text as t from profiles where id = $1`, [b]))[0].t;
    expect(await at()).toBeNull();
    await change(b, { daily_reminder: true });
    const first = await at();
    expect(first).not.toBeNull();
    await db.server(`update profiles set reminder_set_at = '2026-01-01' where id = $1`, [b]);
    await change(b, { coach_cards: false, reminder_time: '07:00' }); // the same time: not a change
    expect(await at()).toMatch(/^2026-01-01/);
    await change(b, { reminder_time: '06:00' });
    expect(await at()).not.toMatch(/^2026-01-01/);
  });
});
