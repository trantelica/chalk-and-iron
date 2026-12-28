// Usage on the Admin page (28 Dec 2026): what counts as a use, a sign-in and a
// workout, and who can see it.
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type Db } from './harness';
import { fillAccount } from './fixtures';

let db: Db;
let admin: string;
let sam: string;
beforeEach(async () => {
  db = await makeDb();
  admin = await db.register('nate@example.test', 'Nate', { admin: true });
  sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
});

interface Usage { id: string; last_used_at: Date | null; days_used_30: number; sign_ins: number; workouts: number; workouts_30: number; last: string | null }
const usage = async (who: string) => (await db.as<Usage>(admin, `select *, last_workout_on::text as last from admin_usage()`)).find((r) => r.id === who)!;
const use = (who: string, signedInAt?: number) => db.as(who, `select record_use()`, [], signedInAt ? { signedInAt } : {});
const T0 = Math.floor(Date.now() / 1000) - 5 * 86400;

/** A finished workout, `daysAgo` training days back; with a set logged unless told otherwise. */
async function workout(who: string, daysAgo: number, o: { reason?: string; status?: string; sets?: 'one' | 'none' | 'undone' } = {}) {
  const [s] = await db.server<{ id: string }>(
    `insert into sessions (user_id, local_date, source_kind, workout_name, started_at, ended_at, status, finish_reason)
     values ($1, app.training_day_now($1) - $2::int, 'ad_hoc', 'Ad-hoc workout', now(), case when $3 = 'finished' then now() end, $3, $4) returning id`,
    [who, daysAgo, o.status ?? 'finished', o.status === 'active' ? null : o.reason ?? 'user']);
  const [b] = await db.server<{ id: string }>(`insert into session_blocks (user_id, session_id, position, time_budget_seconds) values ($1, $2, 0, 450) returning id`, [who, s.id]);
  const [e] = await db.server<{ id: string }>(
    `insert into session_exercises (user_id, session_id, block_id, exercise_id, exercise_name_then, planned_set_types, planned_reps, planned_rest_seconds, work_seconds)
     select $1, $2, $3, id, name, '{working}', 8, 90, 45 from exercises where user_id = $1 and name = 'Barbell Curl' returning id`, [who, s.id, b.id]);
  if (o.sets === 'none') return;
  await db.server(
    `insert into set_logs (user_id, session_exercise_id, set_number, weight_lb, entered_value, entered_unit, reps, logged_at, deleted_at)
     values ($1, $2, 1, 60, 60, 'lb', 8, now(), case when $3 then now() end)`, [who, e.id, o.sets === 'undone']);
}

describe('recording a use', () => {
  it('starts empty: an account made before this shows no use', async () => {
    expect(await usage(sam)).toMatchObject({ last_used_at: null, days_used_30: 0, sign_ins: 0, workouts: 0, workouts_30: 0, last: null });
  });

  it('keeps one row for a day and sign-in, and moves its last use on', async () => {
    await use(sam, T0);
    await db.server(`update usage_days set first_used_at = now() - interval '2 hours', last_used_at = now() - interval '2 hours'`);
    await use(sam, T0);
    const rows = await db.server<{ gap: number; today: boolean }>(
      `select extract(epoch from last_used_at - first_used_at)::int as gap, day = app.training_day_now(user_id) as today from usage_days`);
    expect(rows).toHaveLength(1);
    expect(rows[0].gap).toBeGreaterThan(7000);
    expect(rows[0].today).toBe(true);
    const u = await usage(sam);
    expect(Math.abs(Date.now() - new Date(u.last_used_at!).getTime())).toBeLessThan(60000);
    expect(u).toMatchObject({ days_used_30: 1, sign_ins: 1 });
  });

  it('counts days once and sign-ins once each: a phone that stays signed in is one sign-in', async () => {
    await use(sam, T0);
    await db.server(`update usage_days set day = day - 1`);
    await use(sam, T0);        // the same phone, the next day
    await use(sam, T0 + 3600); // a computer, the same day
    expect(await usage(sam)).toMatchObject({ days_used_30: 2, sign_ins: 2 });
  });

  it('counts the last 30 training days, today included', async () => {
    for (const back of [0, 29, 30]) {
      await db.server(`insert into usage_days (user_id, day, signed_in_at) values ($1, app.training_day_now($1) - $2::int, now())`, [sam, back]);
    }
    expect((await usage(sam)).days_used_30).toBe(2);
  });

  it('refuses a coach and a deactivated account', async () => {
    await expect(db.as(sam, `select record_use()`, [], { coach: true })).rejects.toThrow(/own sign-in/);
    await db.as(admin, `select admin_set_active($1, false)`, [sam]);
    await expect(use(sam)).rejects.toThrow(/own sign-in/);
    expect(await db.server(`select * from usage_days`)).toEqual([]);
  });

  it('cannot be written directly, and each person reads only their own', async () => {
    await use(sam);
    await use(admin);
    await expect(db.as(sam, `insert into usage_days (user_id, day, signed_in_at) values ($1, '2026-12-28', now())`, [sam])).rejects.toThrow(/permission denied/);
    await expect(db.as(sam, `update usage_days set last_used_at = now()`)).rejects.toThrow(/permission denied/);
    expect(await db.as(sam, `select user_id from usage_days`)).toEqual([{ user_id: sam }]);
    expect(await db.as(admin, `select user_id from usage_days`)).toEqual([{ user_id: admin }]);
    expect(await db.as(sam, `select user_id from usage_days`, [], { coach: true })).toEqual([]);
  });

  it('goes when the account goes', async () => {
    await use(sam);
    await db.pg.query(`delete from auth.users where id = $1`, [sam]);
    expect(await db.server(`select * from usage_days`)).toEqual([]);
  });
});

describe('the Admin page\'s figures', () => {
  it('counts workouts saved before this change', async () => {
    await workout(sam, 0);
    await workout(sam, 29);
    await workout(sam, 30);
    const [{ d }] = await db.server<{ d: string }>(`select app.training_day_now($1)::text as d`, [sam]);
    expect(await usage(sam)).toMatchObject({ workouts: 3, workouts_30: 2, last: d, last_used_at: null });
  });

  it('leaves out one still running, one with nothing logged, one with its only set undone, and the first part of a split one', async () => {
    await workout(sam, 1, { status: 'active' });
    await workout(sam, 1, { sets: 'none' });
    await workout(sam, 1, { sets: 'undone' });
    await workout(sam, 1, { reason: 'replaced' });
    await workout(sam, 2, { reason: 'auto' });
    expect(await usage(sam)).toMatchObject({ workouts: 1, workouts_30: 1 });
  });

  it('has one line per account, with counts and dates only', async () => {
    await fillAccount(db, sam);
    const rows = await db.as(admin, `select * from admin_usage()`);
    expect(rows.map((r) => r.id).sort()).toEqual([admin, sam].sort());
    expect(Object.keys(rows[0]).sort()).toEqual(['days_used_30', 'id', 'last_used_at', 'last_workout_on', 'sign_ins', 'workouts', 'workouts_30']);
  });

  it('is for an admin only', async () => {
    await expect(db.as(sam, `select * from admin_usage()`)).rejects.toThrow(/Only an admin/);
    await expect(db.as(admin, `select * from admin_usage()`, [], { coach: true })).rejects.toThrow(/Only an admin/);
  });
});

it('the migration can run twice', async () => {
  const { readFileSync } = await import('node:fs');
  await use(sam);
  await db.pg.exec(readFileSync('supabase/migrations/20261228000100_usage.sql', 'utf8'));
  expect(await usage(sam)).toMatchObject({ sign_ins: 1 });
});
