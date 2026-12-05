// Stage 6A, the time zone can be changed (design Section 13 and Section 7;
// spec Section 5, Settings): only a real zone name is kept; a change moves the
// training day (3:00 am rule) and the daily reminder at once; the reminder
// keeps to the new zone's clock, is never sent late for a time that passed
// before the change, and one training day never gets two, whichever way the
// zone moves, including a change that moves the training day back.
import { beforeAll, describe, expect, it } from 'vitest';
import { makeDb, starter, type Db } from './harness';

let db: Db;
let a: string;

const settings = (user: string) =>
  db.as<{ s: Record<string, unknown> }>(user, `select get_notification_settings() as s`).then((r) => r[0].s);
const change = (user: string, s: unknown, coach = false) =>
  db.as<{ s: Record<string, unknown> }>(user, `select set_notification_settings($1) as s`, [JSON.stringify(s)], { coach }).then((r) => r[0].s);
const zoneOf = async (user: string) => (await db.server<{ z: string }>(`select time_zone as z from profiles where id = $1`, [user]))[0].z;
const setAtOf = async (user: string) => (await db.server<{ t: string | null }>(`select reminder_set_at::text as t from profiles where id = $1`, [user]))[0].t;
const phone = (user: string) =>
  db.server(`insert into push_subscriptions (user_id, endpoint, keys) values ($1::uuid, 'https://push.example/' || $1::text, '{}') on conflict do nothing`, [user]);
const reminders = (user: string) =>
  db.server<{ ref: string }>(`select ref from notifications where user_id = $1 and kind = 'reminder' order by ref`, [user]).then((r) => r.map((x) => x.ref));
/** Runs the scheduler's reminder job at a given moment, as the scheduler does. */
const queue = (at: string) => db.pg.query(`select app.queue_due_reminders($1::timestamptz)`, [at]);
const trainingDayAt = async (at: string, zone: string) =>
  (await db.pg.query<{ d: string }>(`select app.training_day_at($1::timestamptz, $2)::text as d`, [at, zone])).rows[0].d;

/**
 * A person with a phone and the daily reminder on at 7:00 am in `zone`, turned
 * on long ago. The zone is set first, because changing it starts the
 * reminder afresh.
 */
async function person(email: string, zone: string) {
  const id = await db.register(email, email.split('@')[0], { inviter: a });
  await phone(id);
  await db.server(`update profiles set time_zone = $2 where id = $1`, [id, zone]);
  await db.server(`update profiles set reminder_on = true, reminder_time = '07:00', reminder_set_at = '2026-01-01' where id = $1`, [id]);
  return id;
}

/**
 * The person changes their zone in Settings, as the app does. The tests run
 * the reminder job at chosen moments, so the clock of the change is then set
 * to the moment it is pretended to happen (`at`).
 */
async function moveTo(id: string, zone: string, at: string) {
  await change(id, { time_zone: zone });
  await db.server(`update profiles set reminder_set_at = $2 where id = $1`, [id, at]);
}

beforeAll(async () => {
  db = await makeDb();
  a = await db.register('tz-admin@example.test', 'Admin');
});

describe('only a real time zone name is kept', () => {
  const bad: unknown[] = ['Mars/Olympus', 'US/Mountain', 'Etc/GMT+7', 'EST5EDT', 'posix/America/Denver', 'America/Nowhere',
    'america/denver', 'America/Denver ', '', 'GMT', 'Z', "America/Denver'; drop table profiles; --", 42, null, true, ['America/Denver']];

  it('refuses anything else in Settings, with a plain message, changing nothing', async () => {
    const before = await settings(a);
    for (const z of bad) {
      await expect(change(a, { time_zone: z }), JSON.stringify(z)).rejects.toThrow(/is not a time zone this app knows/);
    }
    // A bad zone alongside a good change refuses the whole change.
    await expect(change(a, { time_zone: 'Mars/Olympus', coach_cards: false })).rejects.toThrow(/time zone/);
    expect(await settings(a)).toEqual(before);
  });

  it('refuses it however the zone is written: the person\'s own direct write, or the server', async () => {
    for (const z of ['Mars/Olympus', 'US/Mountain', '']) {
      await expect(db.as(a, `update profiles set time_zone = $2 where id = $1`, [a, z]), z).rejects.toThrow(/time_zone_is_real/);
      await expect(db.server(`update profiles set time_zone = $2 where id = $1`, [a, z]), z).rejects.toThrow(/time_zone_is_real/);
    }
    expect(await zoneOf(a)).toBe('America/Denver');
  });

  it('keeps real names, including three-part ones and UTC', async () => {
    const b = await db.register('zones@example.test', 'Zones', { inviter: a });
    for (const z of ['Asia/Tokyo', 'America/Argentina/Buenos_Aires', 'Asia/Kolkata', 'Pacific/Chatham', 'UTC', 'America/Denver']) {
      expect((await change(b, { time_zone: z })).time_zone, z).toBe(z);
      expect(await zoneOf(b)).toBe(z);
    }
  });

  it('cannot be changed by a coach\'s pass', async () => {
    await expect(change(a, { time_zone: 'Asia/Tokyo' }, true)).rejects.toThrow(/signed in to the app/);
    expect(await zoneOf(a)).toBe('America/Denver');
  });

  it('a phone zone the app does not know does not stop someone joining: they start on America/Denver', async () => {
    const code = (await db.as<{ code: string }>(a, `select code from admin_create_invite('Odd phone')`))[0].code;
    const id = (await db.pg.query<{ id: string }>(`insert into auth.users (email) values ('odd-phone@example.test') returning id`)).rows[0].id;
    await db.server(`select register_with_invite($1, $2, $3, $4, $5, $6)`, [code, id, 'odd-phone@example.test', 'Odd', 'Etc/Unknown', JSON.stringify(starter)]);
    expect(await zoneOf(id)).toBe('America/Denver');
    // And a real phone zone is kept.
    const code2 = (await db.as<{ code: string }>(a, `select code from admin_create_invite('Tokyo phone')`))[0].code;
    const id2 = (await db.pg.query<{ id: string }>(`insert into auth.users (email) values ('tokyo-phone@example.test') returning id`)).rows[0].id;
    await db.server(`select register_with_invite($1, $2, $3, $4, $5, $6)`, [code2, id2, 'tokyo-phone@example.test', 'Tokyo', 'Asia/Tokyo', JSON.stringify(starter)]);
    expect(await zoneOf(id2)).toBe('Asia/Tokyo');
  });
});

describe('a change takes effect at once', () => {
  it('the training day follows the new zone', async () => {
    const b = await db.register('day@example.test', 'Day', { inviter: a });
    const day = async () => (await db.server<{ d: string }>(`select app.training_day_now($1)::text as d`, [b]))[0].d;
    // Pago Pago (UTC−11) and Kiritimati (UTC+14) are 25 hours apart, so their training days always differ.
    await change(b, { time_zone: 'Pacific/Pago_Pago' });
    const west = await day();
    await change(b, { time_zone: 'Pacific/Kiritimati' });
    const east = await day();
    expect(east > west).toBe(true);
    await change(b, { time_zone: 'Pacific/Pago_Pago' });
    expect(await day()).toBe(west);
    // The 3:00 am rule holds in the new zone: 2:59 am is still the day before, 3:00 am is the new day.
    // Kiritimati is UTC+14: 3:00 am on the 11th there is 13:00 universal time on the 10th.
    expect(await trainingDayAt('2026-11-10T12:59:00Z', 'Pacific/Kiritimati')).toBe('2026-11-10');
    expect(await trainingDayAt('2026-11-10T13:00:00Z', 'Pacific/Kiritimati')).toBe('2026-11-11');
  });

  it('changing the zone starts the reminder afresh, by Settings or a direct write; the same zone again does not', async () => {
    const b = await person('afresh@example.test', 'America/Denver');
    expect(await setAtOf(b)).toMatch(/^2026-01-01/);
    await change(b, { time_zone: 'America/Denver' });
    expect(await setAtOf(b)).toMatch(/^2026-01-01/);
    await change(b, { coach_cards: false });
    expect(await setAtOf(b)).toMatch(/^2026-01-01/);
    await change(b, { time_zone: 'America/Chicago' });
    expect(await setAtOf(b)).not.toMatch(/^2026-01-01/);
    await db.server(`update profiles set reminder_set_at = '2026-01-01' where id = $1`, [b]);
    await db.as(b, `update profiles set time_zone = 'America/New_York' where id = $1`, [b]);
    expect(await setAtOf(b)).not.toMatch(/^2026-01-01/);
  });
});

describe('the daily reminder across a change', () => {
  it('moving west, back a training day (Tokyo to New York): no second reminder for a day, then 7:00 am New York time', async () => {
    const id = await person('tokyo-ny@example.test', 'Asia/Tokyo');
    // 7:00 am on 10 November in Tokyo is 22:00 universal time on the 9th.
    await queue('2026-11-09T22:00:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10']);
    // At 10:00 am Tokyo time they switch to New York, where it is 8:00 pm on the 9th: the training day moves back.
    await moveTo(id, 'America/New_York', '2026-11-10T01:00:00Z');
    expect(await trainingDayAt('2026-11-10T01:00:00Z', await zoneOf(id))).toBe('2026-11-09');
    // The 9th's 7:00 am in New York passed before the change; nothing is sent for it now.
    await queue('2026-11-10T01:01:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10']);
    // 7:00 am on the 10th in New York (12:00 universal time): the 10th already had its reminder, in Tokyo. Never two.
    await queue('2026-11-10T12:00:00Z');
    await queue('2026-11-10T12:30:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10']);
    // The 11th: due at 7:00 am New York time, not a minute before.
    await queue('2026-11-11T11:59:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10']);
    await queue('2026-11-11T12:00:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10', '2026-11-11']);
  });

  it('moving east, forward a training day (New York to Tokyo): the next day\'s reminder at 7:00 am Tokyo time, once', async () => {
    const id = await person('ny-tokyo@example.test', 'America/New_York');
    await queue('2026-11-10T12:00:00Z'); // 7:00 am on the 10th in New York
    expect(await reminders(id)).toEqual(['2026-11-10']);
    // At 9:00 am New York time they switch to Tokyo, where it is 11:00 pm on the 10th.
    await moveTo(id, 'Asia/Tokyo', '2026-11-10T14:00:00Z');
    expect(await trainingDayAt('2026-11-10T14:00:00Z', await zoneOf(id))).toBe('2026-11-10');
    await queue('2026-11-10T21:59:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10']);
    // 7:00 am on the 11th in Tokyo is 22:00 universal time on the 10th, still the 10th in New York.
    await queue('2026-11-10T22:00:00Z');
    await queue('2026-11-10T22:30:00Z');
    await queue('2026-11-10T22:59:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10', '2026-11-11']);
  });

  it('moving east past the reminder time: that morning\'s reminder is not sent late; the next one comes on time', async () => {
    const id = await person('la-ny@example.test', 'America/Los_Angeles');
    // At 4:20 am Los Angeles time (7:20 am in New York) they switch to New York. New York's 7:00 am passed 20 minutes ago.
    await moveTo(id, 'America/New_York', '2026-11-10T12:20:00Z');
    await queue('2026-11-10T12:21:00Z');
    await queue('2026-11-10T12:59:00Z');
    // Nor at Los Angeles' 7:00 am: the account is on New York time now.
    await queue('2026-11-10T15:00:00Z');
    expect(await reminders(id)).toEqual([]);
    await queue('2026-11-11T12:00:00Z');
    expect(await reminders(id)).toEqual(['2026-11-11']);
  });

  it('moving west before the reminder time: it comes at 7:00 am in the new zone, once', async () => {
    const id = await person('ny-la@example.test', 'America/New_York');
    // At 6:30 am New York time (3:30 am in Los Angeles) they switch to Los Angeles.
    await moveTo(id, 'America/Los_Angeles', '2026-11-10T11:30:00Z');
    await queue('2026-11-10T12:00:00Z'); // New York's 7:00 am: not their zone any more
    expect(await reminders(id)).toEqual([]);
    await queue('2026-11-10T15:00:00Z'); // 7:00 am in Los Angeles
    await queue('2026-11-10T15:30:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10']);
  });

  it('moving west after the reminder, the same training day (New York to Los Angeles): no second reminder', async () => {
    const id = await person('ny-la-late@example.test', 'America/New_York');
    await queue('2026-11-10T12:00:00Z');
    await moveTo(id, 'America/Los_Angeles', '2026-11-10T14:00:00Z'); // 9:00 am New York, 6:00 am Los Angeles
    await queue('2026-11-10T15:00:00Z'); // 7:00 am in Los Angeles
    expect(await reminders(id)).toEqual(['2026-11-10']);
  });

  it('switching away and straight back the same day sends nothing more', async () => {
    const id = await person('round-trip@example.test', 'America/New_York');
    await queue('2026-11-10T12:00:00Z');
    await moveTo(id, 'Asia/Tokyo', '2026-11-10T13:00:00Z');
    await moveTo(id, 'America/New_York', '2026-11-10T13:05:00Z');
    for (const at of ['2026-11-10T13:06:00Z', '2026-11-10T15:00:00Z', '2026-11-10T22:00:00Z']) await queue(at);
    expect(await reminders(id)).toEqual(['2026-11-10']);
    await queue('2026-11-11T12:00:00Z');
    expect(await reminders(id)).toEqual(['2026-11-10', '2026-11-11']);
  });
});
