// Stage 5C on Supabase's own local version: notifications through the real
// API and the real send step (src/server/notify.ts), with a stand-in for the
// phones. A coach's card added with a real coach pass is sent once; the daily
// reminder is sent only on a day with a planned workout not yet started (the
// rule Home uses for Today), and each switch is honoured, rest alerts too.
import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { generateVAPIDKeys } from 'web-push';
import { sendQueuedNotification, type Sender } from '@/server/notify';
import { saveNotificationSettings, loadNotificationSettings } from '@/lib/notification-settings';
import type { PushMessage } from '@/rules/notifications';
import { POST as restDue } from '@/app/api/rest-due/route';
import { connectCoach, registerAccount, sql, url } from './helpers';

const asPass = (access: string): SupabaseClient => createClient(url(), process.env.SUPABASE_TEST_PUBLISHABLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${access}` } },
});

let person: Awaited<ReturnType<typeof registerAccount>>;
let coach: SupabaseClient;
const sent: Array<{ user: string; push: PushMessage; ttl: number }> = [];
const phones: Sender = async (user, push, { ttl }) => { sent.push({ user, push, ttl }); return { sent: 1, failed: [] }; };
const send = (id: string) => sendQueuedNotification(id, { send: phones });
const queued = async (kind: string, ref: string) =>
  (await sql<{ id: string }>(`select id from public.notifications where user_id = $1 and kind = $2 and ref = $3`, [person.id, kind, ref]))[0]?.id;
const reminderFor = async (day: string) =>
  (await sql<{ id: string }>(`insert into public.notifications (user_id, kind, ref) values ($1, 'reminder', $2) returning id`, [person.id, day]))[0].id;

beforeAll(async () => {
  person = await registerAccount('Notified');
  coach = asPass((await connectCoach(person.client)).access);
  await sql(`insert into public.push_subscriptions (user_id, endpoint, keys) values ($1, 'https://push.example/notified', '{}')`, [person.id]);
});

describe('the settings, through the API', () => {
  it('the person reads and changes them; a coach\'s pass cannot', async () => {
    expect(await loadNotificationSettings(person.client)).toMatchObject({ rest_alerts: true, coach_cards: true, daily_reminder: false, reminder_time: '07:00' });
    expect(await saveNotificationSettings(person.client, { daily_reminder: true, reminder_time: '06:45' })).toMatchObject({ daily_reminder: true, reminder_time: '06:45' });
    await expect(saveNotificationSettings(person.client, { reminder_time: '6:45' })).rejects.toThrow(/HH:MM/);
    await expect(saveNotificationSettings(coach, { coach_cards: false })).rejects.toThrow(/signed in to the app/);
    await expect(loadNotificationSettings(coach)).rejects.toThrow(/signed in to the app/);
    expect(await loadNotificationSettings(person.client)).toMatchObject({ coach_cards: true, reminder_time: '06:45' });
  });
});

describe('a coach\'s card', () => {
  const add = async (hash: string, lines = ['Push A: add Cable Fly, 3 x 12']) => {
    const { data, error } = await coach.rpc('add_coach_proposal', {
      p_card: { source: 'Claude', kind: 'workout', applies_to: 'library', summary_lines: lines, payload: {}, targets: [], request_hash: hash },
    });
    expect(error).toBeNull();
    return data as { proposal_id: string; repeat: boolean };
  };

  it('is sent once, with its heading and first line, opening the Coach screen', async () => {
    const card = await add('1a'.repeat(32));
    expect((await add('1a'.repeat(32))).repeat).toBe(true);
    const id = await queued('coach_card', card.proposal_id);
    expect(id).toBeDefined();
    expect((await sql(`select count(*)::int as n from public.notifications where user_id = $1 and kind = 'coach_card'`, [person.id]))[0]).toEqual({ n: 1 });
    sent.length = 0;
    expect(await send(id!)).toMatchObject({ sent: true });
    expect(await send(id!)).toMatchObject({ sent: false, reason: 'already sent or not found' });
    expect(sent).toEqual([{ user: person.id, ttl: 86400, push: { title: 'Coach · A workout', body: 'Push A: add Cable Fly, 3 x 12', url: '/app/coach', tag: `card-${card.proposal_id}` } }]);
    expect((await sql(`select result from public.notifications where id = $1`, [id]))[0]).toEqual({ result: 'sent to 1 phone(s)' });
  });

  it('is not sent once the card is decided, or with the coach-card switch turned off meanwhile', async () => {
    const decided = await add('2b'.repeat(32));
    await sql(`update public.proposals set status = 'rejected', decided_at = now() where id = $1`, [decided.proposal_id]);
    const late = await add('3c'.repeat(32));
    sent.length = 0;
    expect(await send((await queued('coach_card', decided.proposal_id))!)).toMatchObject({ sent: false, reason: 'card already decided' });
    await saveNotificationSettings(person.client, { coach_cards: false });
    expect(await send((await queued('coach_card', late.proposal_id))!)).toMatchObject({ sent: false, reason: 'coach cards are switched off' });
    // With the switch off, a new card is not even queued.
    const off = await add('4d'.repeat(32));
    expect(await queued('coach_card', off.proposal_id)).toBeUndefined();
    expect(sent).toEqual([]);
    await saveNotificationSettings(person.client, { coach_cards: true });
  });

  it('a day sent from the planner sends none', async () => {
    const { data } = await person.client.from('proposals').insert({
      user_id: person.id, source: 'planner', kind: 'today_change', applies_to: 'today', summary_lines: ['Push A'], payload: {},
    }).select('id').single();
    expect(await queued('coach_card', data!.id)).toBeUndefined();
  });
});

describe('the daily reminder', () => {
  // A one-week campaign from Monday 7 December: Push A on Wednesday the 9th and Friday the 11th; Tuesday the 8th is a rest day.
  beforeAll(async () => {
    const ex = async (name: string) => (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = $2`, [person.id, name]))[0].id;
    const [w] = await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Push A') returning id`, [person.id]);
    await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 0, $3, 3, 8)`,
      [person.id, w.id, await ex('Barbell Bench Press')]);
    const [c] = await sql<{ id: string }>(
      `insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'December', '2026-12-07', 1, 'active') returning id`, [person.id]);
    await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, 3, $3), ($1, $2, 1, 5, $3)`, [person.id, c.id, w.id]);
    // Thursday the 10th: a day sent from the planner, with its own name.
    await sql(`insert into public.today_plans (user_id, local_date, source_kind, plan, made_by) values ($1, '2026-12-10', 'workout', $2, 'user')`,
      [person.id, JSON.stringify({ name: 'Planner Legs', items: [{ exercise_id: await ex('Barbell Back Squat'), sets: 3, reps: 5 }] })]);
    // Friday the 11th: already done.
    await sql(`insert into public.sessions (user_id, local_date, source_kind, workout_name, started_at, ended_at, status, finish_reason)
               values ($1, '2026-12-11', 'campaign_day', 'Push A', now(), now(), 'finished', 'user')`, [person.id]);
    await saveNotificationSettings(person.client, { daily_reminder: true, reminder_time: '07:00' });
  });

  it('reads "Today: <workout>" on a campaign day, and opens Home', async () => {
    sent.length = 0;
    expect(await send(await reminderFor('2026-12-09'))).toMatchObject({ sent: true });
    expect(sent).toEqual([{ user: person.id, ttl: 3600, push: { title: 'Today: Push A', body: '', url: '/app', tag: 'reminder' } }]);
  });

  it('uses a day sent from the planner, by its name', async () => {
    sent.length = 0;
    expect(await send(await reminderFor('2026-12-10'))).toMatchObject({ sent: true });
    expect(sent.map((s) => s.push.title)).toEqual(['Today: Planner Legs']);
  });

  it('sends none on a rest day, or on a day a workout was already started', async () => {
    sent.length = 0;
    expect(await send(await reminderFor('2026-12-08'))).toMatchObject({ sent: false, reason: 'no workout planned that day' });
    expect(await send(await reminderFor('2026-12-11'))).toMatchObject({ sent: false, reason: 'a workout was already started that day' });
    expect(sent).toEqual([]);
  });

  it('sends none with the reminder switched off meanwhile', async () => {
    const id = await sql<{ id: string }>(`insert into public.notifications (user_id, kind, ref) values ($1, 'reminder', '2026-12-16') returning id`, [person.id]);
    await saveNotificationSettings(person.client, { daily_reminder: false });
    expect(await send(id[0].id)).toMatchObject({ sent: false, reason: 'the daily reminder is switched off' });
    await saveNotificationSettings(person.client, { daily_reminder: true });
  });

  it('is queued by the scheduler\'s job at the person\'s time, once, and sent', async () => {
    await sql(`update public.profiles set reminder_set_at = '2026-01-01' where id = $1`, [person.id]);
    // 7:00 am in Denver on Wednesday 9 December is 14:00 universal time. That day's row exists from the test above, so use a fresh day:
    await sql(`delete from public.notifications where user_id = $1 and kind = 'reminder' and ref = '2026-12-09'`, [person.id]);
    await sql(`select app.queue_due_reminders('2026-12-09T13:59:00Z')`);
    expect(await queued('reminder', '2026-12-09')).toBeUndefined();
    await sql(`select app.queue_due_reminders('2026-12-09T14:00:00Z')`);
    await sql(`select app.queue_due_reminders('2026-12-09T14:01:00Z')`);
    const rows = await sql(`select id from public.notifications where user_id = $1 and kind = 'reminder' and ref = '2026-12-09'`, [person.id]);
    expect(rows.length).toBe(1);
    sent.length = 0;
    expect(await send((rows[0] as { id: string }).id)).toMatchObject({ sent: true });
    expect(sent.map((s) => s.push.title)).toEqual(['Today: Push A']);
  });

  it('the scheduler has both jobs', async () => {
    const jobs = await sql<{ jobname: string; schedule: string }>(
      `select jobname, schedule from cron.job where jobname in ('notifications', 'daily-reminders') order by jobname`);
    expect(jobs).toEqual([{ jobname: 'daily-reminders', schedule: '* * * * *' }, { jobname: 'notifications', schedule: '5 seconds' }]);
  });
});

describe('a request for a form demo', () => {
  const ask = async () => {
    const [x] = await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = 'Barbell Good Morning'`, [person.id]);
    const { data, error } = await person.client.rpc('request_demo', { p_exercise: x.id });
    expect(error).toBeNull();
    return data as { id: string; name: string; status: string };
  };
  const forAdmin = async (admin: string, ref: string) =>
    (await sql<{ id: string }>(`select id from public.notifications where user_id = $1 and kind = 'demo_request' and ref = $2`, [admin, ref]))[0]?.id;

  it('is sent once to an admin, opening the Admin page, and not once it is decided', async () => {
    // An admin of its own: the first account here may be the admin already, and nobody is told of their own request.
    const admin = await registerAccount('Demo Admin');
    await sql(`update public.profiles set is_admin = true where id = $1`, [admin.id]);
    await sql(`insert into public.push_subscriptions (user_id, endpoint, keys) values ($1, 'https://push.example/admin-demos', '{}') on conflict do nothing`, [admin.id]);
    const r = await ask();
    expect(r).toMatchObject({ name: 'Barbell Good Morning', status: 'waiting' });
    const id = await forAdmin(admin.id, r.id);
    expect(id).toBeDefined();
    sent.length = 0;
    expect(await send(id)).toMatchObject({ sent: true });
    expect((await send(id)).sent).toBe(false);
    expect(sent.map((s) => [s.user, s.push.title, s.push.url])).toEqual([[admin.id, 'Demo request: Barbell Good Morning', '/planner/admin']]);
    expect(sent[0].push.body).toMatch(/Asked by /);

    await sql(`delete from public.demo_requests where id = $1`, [r.id]);
    const again = await ask();
    const { error } = await admin.client.rpc('admin_decide_demo', { p_requests: [again.id], p_status: 'making' });
    expect(error).toBeNull();
    expect(await send(await forAdmin(admin.id, again.id))).toMatchObject({ sent: false, reason: 'request already decided or gone' });
    await sql(`delete from public.push_subscriptions where endpoint = 'https://push.example/admin-demos'`);
  });
});

describe('rest alerts', () => {
  beforeAll(() => {
    const k = generateVAPIDKeys();
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = k.publicKey;
    process.env.VAPID_PRIVATE_KEY = k.privateKey;
  });

  const alertNow = async () => {
    const [s] = await sql<{ id: string }>(`select id from public.sessions where user_id = $1 limit 1`, [person.id]);
    const [a] = await sql<{ id: string }>(`insert into public.rest_alerts (user_id, session_id, fire_at) values ($1, $2, now()) returning id`, [person.id, s.id]);
    await restDue(new Request('http://localhost/api/rest-due', { method: 'POST', body: JSON.stringify({ id: a.id }) }));
    return (await sql<{ status: string; result: string }>(`select status, result from public.rest_alerts where id = $1`, [a.id]))[0];
  };

  it('are not sent to any phone with the rest-alert switch off', async () => {
    await saveNotificationSettings(person.client, { rest_alerts: false });
    expect(await alertNow()).toEqual({ status: 'sent', result: 'not sent: rest alerts are switched off' });
  });

  it('are sent as before with it on', async () => {
    await saveNotificationSettings(person.client, { rest_alerts: true });
    // No phone in this check, so nothing goes out over the network: the send step ran and reached no phone.
    await sql(`delete from public.push_subscriptions where user_id = $1`, [person.id]);
    expect((await alertNow()).result).toMatch(/^sent to 0 phone\(s\)/);
  });
});
