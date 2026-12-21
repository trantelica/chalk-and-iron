// The feature introduction's data (fix-order item 7a; spec Section 5,
// "Feature introduction: the tour and tips"; design Section 14):
//   * each person reads only their own marks, a coach pass none, and nobody
//     writes them directly: only through apply_changes (kind intro.mark);
//   * marks merge the same way in any order, and one sent twice counts once;
//   * intro_facts works "used" out from the records the account already keeps;
//   * a gym's contents_changed_at is stamped by the database alone;
//   * Show tips is a setting the person may change.
import { beforeAll, describe, expect, it } from 'vitest';
import { makeDb, type Db } from './harness';
import { addCoachCard } from './fixtures';
import { factsFromRow, introChange, introNow, type IntroEvent, type IntroItem } from '@/rules/intro';

let db: Db;
let a: string;
let b: string;

beforeAll(async () => {
  db = await makeDb();
  a = await db.register('a@example.test', 'Alex');
  b = await db.register('b@example.test', 'Blair', { inviter: a });
});

type Answer = { done: string[]; rejected: { id: string; reason: string }[] };
const mark = (item: IntroItem | string, event: IntroEvent | string, at: string | null = new Date().toISOString(), id: string = crypto.randomUUID()) =>
  ({ id, kind: 'intro.mark', data: { item, event, at } });
const send = async (user: string, changes: unknown[], coach = false) =>
  (await db.as<{ r: Answer }>(user, `select apply_changes($1) as r`, [JSON.stringify(changes)], { coach }))[0].r;
const facts = async (user: string) => factsFromRow((await db.as<{ f: Record<string, unknown> }>(user, `select intro_facts() as f`))[0].f);
const row = async (user: string, item: string) =>
  (await db.server<Record<string, unknown>>(`select shown_count, last_shown_at, done_at, used_at, replay_at from intro_progress where user_id = $1 and item = $2`, [user, item]))[0];

describe('who may read and write the marks', () => {
  it('a person reads only their own; a coach pass reads none', async () => {
    await send(a, [mark('look', 'shown')]);
    await send(b, [mark('cardio', 'shown')]);
    expect(await db.as(a, `select item from intro_progress`)).toEqual([{ item: 'look' }]);
    expect(await db.as(a, `select count(*)::int as n from intro_progress where user_id = $1`, [b])).toEqual([{ n: 0 }]);
    expect(await db.as(a, `select count(*)::int as n from intro_progress`, [], { coach: true })).toEqual([{ n: 0 }]);
  });

  it('nobody writes the table directly, not even their own rows', async () => {
    await expect(db.as(a, `insert into intro_progress (user_id, item) values ($1, 'tray')`, [a])).rejects.toThrow(/permission denied/);
    await expect(db.as(a, `update intro_progress set shown_count = 0 where user_id = $1`, [a])).rejects.toThrow(/permission denied/);
    await expect(db.as(a, `delete from intro_progress where user_id = $1`, [a])).rejects.toThrow(/permission denied/);
  });

  it('a coach pass cannot send a mark, nor read the facts', async () => {
    await expect(send(a, [mark('tray', 'used')], true)).rejects.toThrow(/not_signed_in/);
    await expect(db.as(a, `select intro_facts()`, [], { coach: true })).rejects.toThrow(/not_signed_in/);
    // The inner step cannot be called for someone else, even by a signed-in person.
    await expect(db.as(a, `select app.intro_mark($1, '{"item": "tray", "event": "used"}')`, [b])).rejects.toThrow(/not_signed_in/);
    expect(await row(b, 'tray')).toBeUndefined();
  });

  it('a mark always lands on the sender\'s own account', async () => {
    await send(a, [{ ...mark('stats', 'used'), data: { item: 'stats', event: 'used', at: new Date().toISOString(), user_id: b } }]);
    expect(await row(b, 'stats')).toBeUndefined();
    expect((await row(a, 'stats')).used_at).not.toBeNull();
  });

  it('goes with the account when it is deleted', async () => {
    const c = await db.register('c@example.test', 'Casey', { inviter: a });
    await send(c, [mark('look', 'shown')]);
    await db.pg.query(`delete from auth.users where id = $1`, [c]);
    expect(await db.server(`select * from intro_progress where user_id = $1`, [c])).toEqual([]);
  });
});

describe('recording marks through apply_changes', () => {
  it('merges marks the same way in any order: latest Got it and Show the tour again, earliest use, one per showing', async () => {
    const t = (d: number) => new Date(Date.UTC(2026, 11, d, 18)).toISOString();
    const order1 = [mark('swap', 'shown', t(1)), mark('swap', 'used', t(4)), mark('swap', 'shown', t(3)), mark('swap', 'used', t(2)), mark('swap', 'done', t(5)),
      mark('tour_home', 'done', t(1)), mark('tour_home', 'replay', t(3)), mark('tour_home', 'done', t(2))];
    const r1 = await send(a, order1);
    expect(r1.rejected).toEqual([]);
    const c = await db.register('d@example.test', 'Dana', { inviter: a });
    await send(c, [...order1].reverse().map((m) => ({ ...m, id: crypto.randomUUID() })));
    for (const item of ['swap', 'tour_home']) expect(await row(c, item)).toEqual(await row(a, item));
    const swap = await row(a, 'swap');
    expect(swap.shown_count).toBe(2);
    expect((swap.last_shown_at as Date).toISOString()).toBe(t(3));
    expect((swap.used_at as Date).toISOString()).toBe(t(2));
    expect((swap.done_at as Date).toISOString()).toBe(t(5));
    const tour = await row(a, 'tour_home');
    expect((tour.done_at as Date).toISOString()).toBe(t(2));
    expect((tour.replay_at as Date).toISOString()).toBe(t(3));
  });

  it('a showing sent twice (a resend after a lost answer) counts once', async () => {
    const one = mark('tray', 'shown');
    expect((await send(a, [one])).done).toEqual([one.id]);
    expect((await send(a, [one])).done).toEqual([one.id]);
    expect((await row(a, 'tray')).shown_count).toBe(1);
  });

  it('a time from a phone clock running ahead is taken as now', async () => {
    await send(a, [mark('add_set', 'shown', '2099-01-01T00:00:00Z')]);
    expect((await row(a, 'add_set')).last_shown_at as Date).toEqual(expect.any(Date));
    expect(((await row(a, 'add_set')).last_shown_at as Date).getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it('refuses an unknown part, a mark a tour part or tip cannot take, and a bad time, and keeps the rest', async () => {
    const bad = [mark('confetti', 'shown'), mark('tour_home', 'shown'), mark('look', 'replay'), mark('look', 'liked'), mark('look', 'shown', 'not a time')];
    const good = mark('pause', 'used');
    const r = await send(a, [...bad, good]);
    expect(r.rejected.map((x) => x.id)).toEqual(bad.map((m) => m.id));
    expect(r.rejected[0].reason).toMatch(/Unknown part of the introduction/);
    expect(r.rejected[1].reason).toMatch(/tour part cannot be marked shown/);
    expect(r.done).toEqual([good.id]);
  });

  it('takes the change the phone makes (src/rules/intro.ts introChange)', async () => {
    const c = introChange('set_details', 'done', Date.now());
    const r = await send(a, [{ id: crypto.randomUUID(), kind: c.kind, data: c.data }]);
    expect(r.rejected).toEqual([]);
    expect((await row(a, 'set_details')).done_at).not.toBeNull();
  });
});

describe('the facts, from records the account already keeps', () => {
  let e: string;
  beforeAll(async () => {
    e = await db.register('e@example.test', 'Eli', { inviter: a });
  });
  const exercise = async (user: string, name: string) =>
    (await db.server<{ id: string }>(`select id from exercises where user_id = $1 and name = $2`, [user, name]))[0].id;

  /** A workout with one exercise and these sets, finished (or not) as given. */
  async function workout(user: string, opts: { sets: number; status?: 'finished' | 'active'; reason?: string; swapped?: boolean; broken?: boolean; deleted?: boolean }) {
    const s = (await db.server<{ id: string }>(
      `insert into sessions (user_id, local_date, source_kind, workout_name, started_at, ended_at, status, finish_reason)
       values ($1, '2026-12-01', 'ad_hoc', 'W', now(), $2, $3, $4) returning id`,
      [user, opts.status === 'active' ? null : new Date().toISOString(), opts.status ?? 'finished', opts.status === 'active' ? null : opts.reason ?? 'user']))[0].id;
    const blk = (await db.server<{ id: string }>(
      `insert into session_blocks (user_id, session_id, position, time_budget_seconds, broken_at) values ($1, $2, 0, 300, $3) returning id`,
      [user, s, opts.broken ? new Date().toISOString() : null]))[0].id;
    const curl = await exercise(user, 'Barbell Curl');
    const se = (await db.server<{ id: string }>(
      `insert into session_exercises (user_id, session_id, block_id, exercise_id, exercise_name_then, planned_set_types, planned_reps, planned_rest_seconds, work_seconds, swapped_from_exercise_id)
       values ($1, $2, $3, $4, 'Barbell Curl', '{working,working}', 8, 90, 45, $5) returning id`,
      [user, s, blk, curl, opts.swapped ? await exercise(user, 'Barbell Bench Press') : null]))[0].id;
    for (let i = 1; i <= opts.sets; i++) {
      await db.server(`insert into set_logs (user_id, session_exercise_id, set_number, weight_lb, entered_value, entered_unit, reps, logged_at, deleted_at)
        values ($1, $2, $3, 50, 50, 'lb', 8, now(), $4)`, [user, se, i, opts.deleted ? new Date().toISOString() : null]);
    }
    return s;
  }

  it('a new account: nothing used, nothing finished, Show tips on, joined today', async () => {
    const f = await facts(e);
    expect(f).toMatchObject({
      tipsOn: true, skin: 'chalk', accent: null, finishedWorkouts: 0, latestFinished: [], gymsSaved: 0, gymChanged: false,
      workoutAdded: false, exerciseAdded: false, swapped: false, brokeSuperset: false, cardioLogged: false, coachUsed: false,
      timeZone: 'America/Denver', progress: {},
    });
    expect(Math.abs(f.joinedAt - Date.now())).toBeLessThan(60_000);
    expect(Math.abs(f.readAt - Date.now())).toBeLessThan(60_000);
  });

  it('counts finished workouts with a set logged; not one left without a set, nor one ended by a day sent from the planner', async () => {
    const kept = await workout(e, { sets: 2 });
    await workout(e, { sets: 0, reason: 'auto' });
    await workout(e, { sets: 2, deleted: true });
    await workout(e, { sets: 1, reason: 'replaced' });
    await workout(e, { sets: 1, status: 'active' });
    const f = await facts(e);
    expect(f.finishedWorkouts).toBe(1);
    expect(f.latestFinished).toContain(kept);
  });

  it('sees a swap and a broken superset in the workouts', async () => {
    await workout(e, { sets: 1, swapped: true, broken: true });
    expect(await facts(e)).toMatchObject({ swapped: true, brokeSuperset: true, finishedWorkouts: 2 });
  });

  it('sees a saved gym, an added workout and exercise, cardio, a coach and a new look', async () => {
    await db.server(`insert into gyms (user_id, name, equipment) values ($1, 'Garage', '{rower}')`, [e]);
    await db.server(`insert into workouts (user_id, name) values ($1, 'Push A')`, [e]);
    // A swap-made exercise is not one the person added.
    await db.server(`insert into exercises (user_id, name, default_unit, created_via) values ($1, 'Swap Lift', 'lb', 'swap')`, [e]);
    expect(await facts(e)).toMatchObject({ gymsSaved: 1, workoutAdded: true, exerciseAdded: false });
    await db.server(`insert into exercises (user_id, name, default_unit, created_via, muscle_group_id, equipment_id)
      select $1, 'My Lift', 'lb', 'planner', muscle_group_id, equipment_id from exercises where user_id = $1 and name = 'Barbell Curl'`, [e]);
    await db.server(`insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds) values ($1, '2026-12-01', $2, 600)`, [e, await exercise(e, 'Outdoor Run')]);
    await db.server(`insert into connector_calls (user_id, client_name, tool, ok) values ($1, 'Claude', 'get_profile', false)`, [e]);
    expect((await facts(e)).coachUsed).toBe(false); // a failed call is not a working coach
    await db.server(`insert into connector_calls (user_id, client_name, tool, ok) values ($1, 'Claude', 'get_profile', true)`, [e]);
    await db.as(e, `update profiles set accent = 'blue' where id = $1`, [e]);
    expect(await facts(e)).toMatchObject({ exerciseAdded: true, cardioLogged: true, coachUsed: true, accent: 'blue' });
  });

  it('a gym is as first made until its equipment or notes (its weights) change, by the person or a coach\'s card', async () => {
    const g = (await db.server<{ id: string }>(`select id from gyms where user_id = $1 and name = 'Garage'`, [e]))[0].id;
    // Renaming it, or making it the default, is not checking its contents.
    await db.as(e, `update gyms set name = 'Home Garage', is_default = true where id = $1`, [g]);
    expect((await facts(e)).gymChanged).toBe(false);
    // The stamp is the database's alone: setting it directly does nothing.
    await db.as(e, `update gyms set contents_changed_at = now() where id = $1`, [g]);
    expect((await facts(e)).gymChanged).toBe(false);
    await db.as(e, `update gyms set notes = 'Weights: Dumbbells 5 to 50 lb in 5 lb steps.' where id = $1`, [g]);
    expect((await facts(e)).gymChanged).toBe(true);

    // A coach's card that changes another person's gym counts too, once accepted.
    const h = await db.register('h@example.test', 'Harper', { inviter: a });
    const hg = (await db.server<{ id: string; version: number }>(`insert into gyms (user_id, name, equipment, is_default) values ($1, 'Club', '{rower}', true) returning id, version`, [h]))[0];
    const [{ c: inserted }] = await db.server<{ c: string | null }>(`select contents_changed_at as c from gyms where id = $1`, [hg.id]);
    expect(inserted).toBeNull();
    const card = await addCoachCard(db, h, { kind: 'profile_update', applies_to: 'profile',
      payload: { gym: { gym_id: hg.id, add_equipment: ['squat rack'] } } }, [['gyms', hg.id, hg.version]]);
    const [{ r }] = await db.as<{ r: { ok?: boolean } }>(h, `select decide_proposal($1, true, null, null) as r`, [card]);
    expect(r).toMatchObject({ ok: true });
    expect((await facts(h)).gymChanged).toBe(true);
  });

  it('Show tips is the person\'s to change, and the facts carry it', async () => {
    await db.as(e, `update profiles set tips_on = false where id = $1`, [e]);
    expect((await facts(e)).tipsOn).toBe(false);
    await expect(db.as(e, `update profiles set tips_on = true where id = $1`, [e], { coach: true }).then((x) => x.length)).resolves.toBe(0);
    expect((await facts(e)).tipsOn).toBe(false);
  });

  it('carries the marks, so the rules decide from one read', async () => {
    await send(e, [mark('tour_home', 'done'), mark('look', 'shown')]);
    await db.as(e, `update profiles set tips_on = true, accent = null where id = $1`, [e]);
    const f = await facts(e);
    expect(f.progress.tour_home?.doneAt).not.toBeNull();
    expect(f.progress.look?.shownCount).toBe(1);
    // Shown today: no other tip today, wherever.
    expect(introNow(f, { screen: 'home', shownThisVisit: false }, Date.now()).tip).toBeNull();
  });
});
