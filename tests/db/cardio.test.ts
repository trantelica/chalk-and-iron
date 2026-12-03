// Stage 5B, cardio data (spec Section 2, "Records, stats and graph" and
// "Other"; Section 4, "Coach intake"; design Sections 2, 3 and 12). The real
// migrations, the phone's own rules and the coach's own tools, against the
// test database: the starter cardio exercises, cardio rows in a workout, a
// campaign day, today's plan and a running workout sent from a phone, the one
// cardio list, cardio records, and what the coach reads and proposes.
import { beforeAll, describe, expect, it } from 'vitest';
import { makeDb, starter, type Db } from './harness';
import { pgClient } from './pg-client';
import { fingerprint } from './fixtures';
import { logCardio, logSet, skipBlock, startExercise, startSession, finishSession, volumeOf, efficiencyOf, type PlanItem, type Session } from '@/rules/session';
import { historyFromMemory, sessionChanges, sessionFromRows, type Change, type MemoryRow, type SyncAnswer } from '@/rules/sync';
import { todayDecision, type ProposalContext } from '@/rules/decide';
import { trainingDay } from '@/rules/days';
import type { Caller } from '@/server/connector/auth';
import { callTool, type Deps } from '@/server/connector/mcp';

let db: Db;
let a: string;
let b: string;
const today = trainingDay(new Date(), 'America/Denver');
const parse = <T,>(v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v) as T;
const one = async <T = Record<string, unknown>,>(sql: string, params: unknown[] = []) => (await db.server<T>(sql, params))[0];
const idOf = async (name: string, user = a) => (await one<{ id: string }>(`select id from exercises where user_id = $1 and name = $2 and archived_at is null`, [user, name])).id;
const CARDIO = ['Treadmill Run', 'Outdoor Run', 'Incline Treadmill Walk', 'Outdoor Walk', 'Stationary Bike', 'Outdoor Ride', 'Rowing Machine',
  'Elliptical', 'Stair Climber', 'Air Bike', 'Ski Erg', 'Swim', 'Jump Rope'];

beforeAll(async () => {
  db = await makeDb();
  a = await db.register('a@example.test', 'Alex');
  b = await db.register('b@example.test', 'Blair', { inviter: a });
});

// ---------------------------------------------------------------- the phone

const wire = (cs: Change[]) => JSON.stringify(cs.map(({ id, kind, data }) => ({ id, kind, data })));
async function send(user: string, cs: Array<Omit<Change, 'id' | 'at'>>): Promise<SyncAnswer> {
  const full = cs.map((c) => ({ ...c, id: crypto.randomUUID(), at: Date.now() })) as Change[];
  const rows = await db.as<{ r: unknown }>(user, `select apply_changes($1::jsonb) as r`, [wire(full)]);
  return parse<SyncAnswer>(rows[0].r);
}
async function planItem(name: string, over: Partial<PlanItem> = {}): Promise<PlanItem> {
  const id = await idOf(name);
  return { exerciseId: id, name, muscle: '', equipment: '', unit: 'lb', assisted: false, loadCount: 1, work: 45, rest: 90, sets: 2, reps: 8, alternates: [], ...over };
}
const noSeed = (_id: string, n: number) => Array.from({ length: n }, () => null);

// ---------------------------------------------------------------- the coach

function caller(user: string): Caller {
  return {
    userId: user, clientId: 'test-coach-app', token: 't', claims: { sub: user, iss: 'x', exp: 0 },
    me: { id: user, display_name: 'Alex', totals_unit: 'lb', time_zone: 'America/Denver' },
    db: pgClient(db, user),
  };
}
const deps: Deps = { authenticate: async () => { throw new Error('not used'); }, recentCallTimes: async () => [], logCall: async () => undefined, clientName: async () => 'ChatGPT' };
async function call(tool: string, args: Record<string, unknown>, user = a) {
  const r = await callTool(deps, caller(user), tool, args);
  const out = (r.structuredContent ?? {}) as Record<string, any>;
  return { isError: r.isError, out, code: out.error?.code as string | undefined, problems: JSON.stringify(out.error?.problems ?? []) };
}
async function accept(card: string, user = a) {
  for (let i = 0; i < 3; i++) {
    const [row] = await db.as<{ c: unknown }>(user, `select proposal_context($1) as c`, [card]);
    const ctx = parse<ProposalContext>(row.c);
    let t: unknown = null;
    if (ctx.proposal?.kind === 'today_change') {
      const d = todayDecision(ctx, Date.now());
      if ('wait' in d) throw new Error(d.wait);
      t = d.send;
    }
    const [r] = await db.as<{ r: unknown }>(user, `select decide_proposal($1, true, null, $2) as r`, [card, t === null ? null : JSON.stringify(t)]);
    const answer = parse<Record<string, any>>(r.r);
    if (answer.code !== 'try_again') return answer;
  }
  throw new Error('kept changing');
}
const lines = (...l: string[]) => l;

describe('cardio exercises', () => {
  it('every new account gets the thirteen starter cardio exercises: marked cardio, no muscle group or weight, and not incomplete', async () => {
    const rows = await db.server<{ name: string; equipment: string; muscle_group_id: string | null; default_unit: string; work_seconds: number; rest_seconds: number }>(
      `select e.name, t.name as equipment, e.muscle_group_id, e.default_unit, e.work_seconds, e.rest_seconds
       from exercises e join vocabulary_terms t on t.id = e.equipment_id where e.user_id = $1 and e.is_cardio order by e.created_at, e.name`, [a]);
    expect(rows.map((r) => r.name).sort()).toEqual([...CARDIO].sort());
    for (const r of rows) {
      expect(r.muscle_group_id, r.name).toBeNull();
      expect(r.default_unit, r.name).toBe('bw');
      expect(r.equipment, r.name).toBe(['Outdoor Run', 'Outdoor Walk', 'Outdoor Ride', 'Swim', 'Jump Rope'].includes(r.name) ? 'bodyweight' : 'cardio machine');
    }
    const alts = await one<{ n: number }>(`select count(*)::int as n from exercise_alternates x join exercises e on e.id = x.exercise_id where e.user_id = $1 and e.is_cardio`, [a]);
    expect(alts.n).toBe(0); // alternates are optional for cardio (Nate, 30 Nov)
    const lifts = await one<{ n: number }>(`select count(*)::int as n from exercises where user_id = $1 and not is_cardio`, [a]);
    expect(lifts.n).toBe(starter.exercises.length - CARDIO.length);
  });

  it('an account made before them gets them once, keeping an exercise it already has by one of those names', async () => {
    const c = await db.register('c@example.test', 'Casey', { inviter: a });
    await db.server(`delete from exercises where user_id = $1 and is_cardio`, [c]);
    // Casey already made a "Swim" of their own (a lift, say): it stays, and no second one is added.
    await db.server(`insert into exercises (user_id, name, muscle_group_id, equipment_id, default_unit, created_via)
      select $1, 'swim', mg.id, eq.id, 'bw', 'planner' from vocabulary_terms mg, vocabulary_terms eq
      where mg.user_id = $1 and mg.kind = 'muscle_group' and mg.name = 'Back' and eq.user_id = $1 and eq.kind = 'equipment' and eq.name = 'bodyweight'`, [c]);
    const list = JSON.stringify(CARDIO.map((name) => ({ name, equipment: ['Outdoor Run', 'Outdoor Walk', 'Outdoor Ride', 'Swim', 'Jump Rope'].includes(name) ? 'bodyweight' : 'cardio machine' })));
    // As the migration runs it, as the database's owner (nobody signed in can call it).
    await expect(db.server(`select app.add_starter_cardio($1, $2::jsonb)`, [c, list])).rejects.toThrow(/permission denied/);
    await db.pg.query(`select app.add_starter_cardio($1, $2::jsonb)`, [c, list]);
    await db.pg.query(`select app.add_starter_cardio($1, $2::jsonb)`, [c, list]); // a second run adds nothing
    const names = (await db.server<{ name: string; is_cardio: boolean }>(`select name, is_cardio from exercises where user_id = $1 and (is_cardio or lower(name) = 'swim') order by name`, [c]));
    expect(names.filter((n) => n.is_cardio)).toHaveLength(12);
    expect(names.find((n) => n.name === 'swim')).toEqual({ name: 'swim', is_cardio: false });
  });

  it('whether an exercise is cardio is fixed, and a cardio exercise has no weight', async () => {
    await expect(db.as(a, `update exercises set is_cardio = false where user_id = $1 and name = 'Swim'`, [a])).rejects.toThrow(/cannot be changed/);
    await expect(db.as(a, `update exercises set is_cardio = true where user_id = $1 and name = 'Barbell Curl'`, [a])).rejects.toThrow(/cannot be changed/);
    await expect(db.as(a, `update exercises set default_unit = 'lb' where user_id = $1 and name = 'Swim'`, [a])).rejects.toThrow(/cardio_has_no_weight/);
  });
});

describe('a cardio row in a workout and on a campaign day', () => {
  let w: string;
  it('is planned in minutes, with distance and calories if wanted; a lift keeps sets and reps', async () => {
    w = (await one<{ id: string }>(`insert into workouts (user_id, name) values ($1, 'Lift and Row') returning id`, [a])).id;
    const [curl, row] = [await idOf('Barbell Curl'), await idOf('Rowing Machine')];
    await db.as(a, `select save_workout($1, $2::jsonb, '{}', '[]')`, [w, JSON.stringify([
      { id: crypto.randomUUID(), position: 0, exercise_id: row, minutes: 10, distance: 2, distance_unit: 'km' },
      { id: crypto.randomUUID(), position: 1, exercise_id: curl, sets: 3, reps: 10 },
    ])]);
    const items = await db.server<Record<string, unknown>>(`select exercise_id, sets, reps, minutes, distance::float as distance, distance_unit, calories from workout_items where workout_id = $1 order by position`, [w]);
    expect(items[0]).toMatchObject({ exercise_id: row, sets: null, reps: null, minutes: 10, distance: 2, distance_unit: 'km', calories: null });
    expect(items[1]).toMatchObject({ exercise_id: curl, sets: 3, reps: 10, minutes: null });
  });

  it('refuses a cardio row in sets and reps, a lift in minutes, and a cardio row in a superset', async () => {
    const [curl, row] = [await idOf('Barbell Curl'), await idOf('Rowing Machine')];
    const add = (exercise: string, fields: string, values: string) =>
      db.as(a, `insert into workout_items (user_id, workout_id, position, exercise_id, ${fields}) values ($1, $2, 9, $3, ${values})`, [a, w, exercise]);
    await expect(add(row, 'sets, reps', '3, 10')).rejects.toThrow(/cardio exercise: plan it in minutes/);
    await expect(add(curl, 'minutes', '10')).rejects.toThrow(/not a cardio exercise/);
    await expect(add(row, 'minutes, superset_letter', `10, 'A'`)).rejects.toThrow(/cardio_check/);
    await expect(add(row, 'minutes', '0')).rejects.toThrow(/cardio_check/);
    await expect(add(row, 'minutes, distance', '10, 2')).rejects.toThrow(/cardio_check/); // a distance needs its unit
  });

  it('a campaign day changes a cardio row\'s minutes, distance and calories, swaps it only for another cardio exercise, and never gives it sets', async () => {
    const camp = (await one<{ id: string }>(`insert into campaigns (user_id, name, start_date, week_count) values ($1, 'Cardio Block', '2026-11-30', 2) returning id`, [a])).id;
    const day = (await one<{ id: string }>(`insert into campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, 1, $3) returning id`, [a, camp, w])).id;
    const item = (await one<{ id: string }>(`select id from workout_items where workout_id = $1 and position = 0`, [w])).id;
    const ov = (cols: string, vals: string, ...p: unknown[]) =>
      db.as(a, `insert into campaign_day_overrides (user_id, campaign_day_id, workout_id, workout_item_id, ${cols}) values ($1, $2, $3, $4, ${vals})
                on conflict (campaign_day_id, workout_item_id) do update set exercise_id = excluded.exercise_id, sets = excluded.sets, minutes = excluded.minutes,
                calories = excluded.calories`, [a, day, w, item, ...p]);
    await ov('minutes, calories', '15, 150');
    await expect(ov('sets', '3')).rejects.toThrow(/only its minutes/);
    await expect(ov('exercise_id', '$5', await idOf('Barbell Curl'))).rejects.toThrow(/another cardio exercise/);
    await ov('exercise_id, minutes', '$5, 15', await idOf('Ski Erg'));
  });

  it('a campaign day may clear the workout\'s distance or calories, but always gives its minutes with them (Nate, 3 Dec)', async () => {
    const day = (await one<{ id: string }>(`select d.id from campaign_days d join campaigns c on c.id = d.campaign_id where c.name = 'Cardio Block' and c.user_id = $1`, [a])).id;
    const item = (await one<{ id: string }>(`select id from workout_items where workout_id = $1 and position = 0`, [w])).id; // 10 min, 2 km
    const put = (minutes: number | null, distance: number | null, unit: string | null, calories: number | null) =>
      db.as(a, `insert into campaign_day_overrides (user_id, campaign_day_id, workout_id, workout_item_id, minutes, distance, distance_unit, calories)
                values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (campaign_day_id, workout_item_id) do update set exercise_id = null,
                minutes = excluded.minutes, distance = excluded.distance, distance_unit = excluded.distance_unit, calories = excluded.calories`,
        [a, day, w, item, minutes, distance, unit, calories]);
    await put(10, null, null, null); // the day keeps 10 minutes and drops the 2 km target
    expect(await one(`select minutes, distance, calories from campaign_day_overrides where campaign_day_id = $1 and workout_item_id = $2`, [day, item]))
      .toEqual({ minutes: 10, distance: null, calories: null });
    await expect(put(null, 3, 'km', null)).rejects.toThrow(/cardio_check/);
    await expect(put(null, null, null, 200)).rejects.toThrow(/cardio_check/);
  });
});

describe('a cardio row in a running workout, from the phone', () => {
  let s: Session;
  it('has one log, a budget of its minutes, counts toward efficiency and never toward volume', async () => {
    const t0 = Date.parse('2026-11-30T17:00:00Z');
    const plan = [await planItem('Barbell Curl'), await planItem('Rowing Machine', { isCardio: true, cardio: { minutes: 10, distance: 2, distanceUnit: 'km', calories: null } })];
    s = startSession('Lift and Row', '2026-11-30', plan, {}, t0, noSeed);
    const rowKey = s.blocks[1].members[0];
    expect(s.exercises[rowKey]).toMatchObject({ work: 600, rest: 0, types: ['working'] });
    s = { ...s, curBlock: s.blocks[1].id, curMember: rowKey };
    s = startExercise(s, t0 + 1000);
    const r = logCardio(s, { seconds: 720, distance: 2.4, distanceUnit: 'km', calories: 180 }, {}, t0 + 721000);
    s = r.session;
    expect(r.earned).toEqual([]); // the first day: nothing to beat
    expect(s.exercises[rowKey].logs).toHaveLength(1);
    expect(volumeOf(s)).toEqual({ lb: 0, bw: 0 });
    expect(efficiencyOf(s, t0 + 721000)).toBe(Math.round((600 / 720) * 100));
    s = finishSession(s, t0 + 722000);
    const answer = await send(a, sessionChanges(null, s));
    expect(answer.rejected).toEqual([]);
    const logged = await one<Record<string, unknown>>(`select reps, weight_lb, entered_unit, duration_seconds, distance::float as distance, distance_unit, calories from set_logs where session_exercise_id = $1`, [rowKey]);
    expect(logged).toEqual({ reps: null, weight_lb: null, entered_unit: null, duration_seconds: 720, distance: 2.4, distance_unit: 'km', calories: 180 });
  });

  it('comes back from the account as the same cardio row (another phone resumes it)', async () => {
    const [sess] = await db.server<Record<string, unknown>>(`select * from sessions where id = $1`, [s.id]);
    const blocks = await db.server<Record<string, unknown>>(`select * from session_blocks where session_id = $1`, [s.id]);
    const exs = await db.server<Record<string, unknown>>(`select * from session_exercises where session_id = $1`, [s.id]);
    const sets = await db.server<Record<string, unknown>>(`select l.* from set_logs l join session_exercises x on x.id = l.session_exercise_id where x.session_id = $1`, [s.id]);
    const back = sessionFromRows(sess, blocks, exs, sets, () => undefined);
    const rowKey = s.blocks[1].members[0];
    expect(back.exercises[rowKey].cardio).toEqual({ minutes: 10, distance: 2, distanceUnit: 'km', calories: null });
    expect(back.exercises[rowKey].logs[0].cardio).toEqual({ seconds: 720, distance: 2.4, distanceUnit: 'km', calories: 180 });
  });

  it('a cardio row can be skipped like any exercise (Nate, 3 Dec): the account keeps it as Skipped, with nothing logged', async () => {
    const t0 = Date.parse('2026-12-01T17:00:00Z');
    const plan = [await planItem('Rowing Machine', { isCardio: true, cardio: { minutes: 10, distance: null, distanceUnit: null, calories: null } }), await planItem('Barbell Curl')];
    let k = startSession('Row then Curl', '2026-12-01', plan, {}, t0, noSeed);
    const rowKey = k.blocks[0].members[0];
    k = skipBlock(startExercise(k, t0 + 1000), k.blocks[0].id, t0 + 60_000);
    k = startExercise(k, t0 + 61_000);
    for (let i = 0; i < 2; i++) k = logSet(k, { lb: 50, enteredValue: 50, enteredUnit: 'lb', reps: 8 }, {}, t0 + 61_000 + (i + 1) * 45_000).session;
    k = finishSession(k, t0 + 200_000);
    const answer = await send(a, sessionChanges(null, k));
    expect(answer.rejected).toEqual([]);
    expect(await one(`select state, planned_minutes from session_exercises where id = $1`, [rowKey])).toEqual({ state: 'skipped', planned_minutes: 10 });
    expect((await one<{ n: string }>(`select count(*)::text as n from set_logs where session_exercise_id = $1`, [rowKey])).n).toBe('0');
  });

  it('refuses a lifting set on a cardio row, and a time on a lift', async () => {
    const rowKey = s.blocks[1].members[0];
    const curlKey = s.blocks[0].members[0];
    const bad = await send(a, [
      { kind: 'set.put', data: { id: crypto.randomUUID(), session_exercise_id: rowKey, set_number: 2, weight_lb: null, entered_value: 1, entered_unit: 'bw', reps: 10, set_type: 'working', logged_at: new Date().toISOString() } },
      { kind: 'set.put', data: { id: crypto.randomUUID(), session_exercise_id: curlKey, set_number: 1, duration_seconds: 60, set_type: 'working', logged_at: new Date().toISOString() } },
    ]);
    expect(bad.rejected.map((x) => x.reason)).toEqual([expect.stringMatching(/logged as a time/), expect.stringMatching(/not a time/)]);
  });
});

describe('one cardio list, and cardio records', () => {
  it('lists cardio logged on its own and cardio rows logged in a workout, marked as from a workout', async () => {
    const row = await idOf('Rowing Machine');
    await db.as(a, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds, distance, distance_unit, calories, notes) values
      ($1, '2026-11-28', $2, 900, 3, 'km', 200, 'steady')`, [a, row]);
    const list = await db.as<Record<string, unknown>>(a, `select local_date::text as d, duration_seconds, from_workout, workout_name from cardio_entries where exercise_id = $1 order by local_date`, [row]);
    expect(list).toEqual([
      { d: '2026-11-28', duration_seconds: 900, from_workout: false, workout_name: null },
      { d: '2026-11-30', duration_seconds: 720, from_workout: true, workout_name: 'Lift and Row' },
    ]);
  });

  it('works out longest time, longest distance and most calories over both, each only from entries that have it; a tie is not a record', async () => {
    const row = await idOf('Rowing Machine');
    // The 28th was the first day; on the 30th, 720 s, 2.4 km and 180 kcal beat nothing (900 s, 3 km, 200 kcal before).
    const rec = async () => db.as<{ d: string; r: string[] }>(a, `select local_date::text as d, record_types as r from cardio_entries where exercise_id = $1 order by local_date, logged_at`, [row]);
    expect((await rec()).map((x) => x.r)).toEqual([[], []]);
    // A longer row, with calories only (no distance): longest time and most calories, not distance.
    await db.as(a, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds, calories) values ($1, '2026-12-01', $2, 1200, 250)`, [a, row]);
    // 2 miles (3.22 km) beats 3 km; the same 1200 s ties, so it is not a time record.
    await db.as(a, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds, distance, distance_unit) values ($1, '2026-12-02', $2, 1200, 2, 'mi')`, [a, row]);
    expect((await rec()).map((x) => [x.d, x.r])).toEqual([
      ['2026-11-28', []], ['2026-11-30', []], ['2026-12-01', ['longest_time', 'most_calories']], ['2026-12-02', ['longest_distance']],
    ]);
    // Removing an entry works them out again.
    await db.as(a, `delete from cardio_logs where exercise_id = $1 and local_date = '2026-12-01'`, [row]);
    expect((await rec()).map((x) => [x.d, x.r])).toEqual([['2026-11-28', []], ['2026-11-30', []], ['2026-12-02', ['longest_time', 'longest_distance']]]);
  });

  it('gives the phone the cardio history, entries logged on their own included, for "last time" and records', async () => {
    const rows = await db.as<MemoryRow>(a, `select * from exercise_memory(null) where exercise_id = $1`, [await idOf('Rowing Machine')]);
    const h = historyFromMemory(rows);
    const list = h[await idOf('Rowing Machine')];
    expect(list.map((p) => p.sets[0].cardio?.seconds)).toEqual([900, 720, 1200]);
  });

  it('is each person\'s own: another person sees none, and a coach can read it but not add to it', async () => {
    expect(await db.as(b, `select * from cardio_entries`)).toEqual([]);
    expect((await db.as(a, `select * from cardio_entries`, [], { coach: true })).length).toBe(3);
    const before = await fingerprint(db);
    await expect(db.as(a, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds) values ($1, '2026-12-01', $2, 60)`, [a, await idOf('Swim')], { coach: true })).rejects.toThrow();
    await expect(db.as(b, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds) values ($1, '2026-12-01', $2, 60)`, [b, await idOf('Swim')])).rejects.toThrow();
    expect(await fingerprint(db)).toEqual(before);
  });

  it('a cardio entry names a cardio exercise', async () => {
    await expect(db.as(a, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds) values ($1, '2026-12-01', $2, 60)`, [a, await idOf('Barbell Curl')])).rejects.toThrow(/cardio exercise/);
  });
});

describe('the coach and cardio', () => {
  it('reads the cardio question, and proposes it as a profile update', async () => {
    const before = await call('get_profile', {});
    expect(before.out.intake.cardio_plan).toBeNull();
    expect(before.out.intake_unanswered).toContain('cardio_plan');
    const bad = await call('propose_profile_update', { summary_lines: lines('x'), cardio_plan: 'lots' });
    expect(bad.code).toBe('invalid_input');
    const r = await call('propose_profile_update', { summary_lines: lines('Plan short cardio warm-ups and finishers'), cardio_plan: 'short' });
    expect(r.isError, JSON.stringify(r.out)).toBeFalsy();
    expect(await accept(r.out.proposal_id)).toMatchObject({ ok: true });
    expect((await call('get_profile', {})).out.intake.cardio_plan).toBe('short');
  });

  it('proposes a cardio exercise with no muscle group, weight or alternates; a new lift still needs all three alternates', async () => {
    const cardio = await call('propose_exercise', { summary_lines: lines('Add Sled Sprint'), cardio: true, name: 'Sled Sprint Cardio', equipment: 'bodyweight' });
    expect(cardio.isError, JSON.stringify(cardio.out)).toBeFalsy();
    expect(await accept(cardio.out.proposal_id)).toMatchObject({ ok: true });
    expect(await one(`select is_cardio, muscle_group_id, default_unit from exercises where user_id = $1 and name = 'Sled Sprint Cardio'`, [a]))
      .toEqual({ is_cardio: true, muscle_group_id: null, default_unit: 'bw' });
    const weighty = await call('propose_exercise', { summary_lines: lines('x'), cardio: true, name: 'Heavy Cardio', equipment: 'bodyweight', default_unit: 'lb', work_seconds: 45 });
    expect(weighty.code).toBe('invalid_input');
    expect(weighty.problems).toContain('planned in minutes');
    const lift = await call('propose_exercise', { summary_lines: lines('x'), name: 'Odd Lift', muscle_group: 'Chest', equipment: 'Dumbbell', default_unit: 'lb', work_seconds: 40, rest_seconds: 90 });
    expect(lift.code).toBe('invalid_input');
    expect(lift.problems).toContain('all three alternates');
    const flip = await call('propose_exercise', { summary_lines: lines('x'), exercise: 'Swim', cardio: false });
    expect(flip.code).toBe('invalid_input');
    expect(flip.problems).toContain('cannot change');
  });

  it('proposes a workout with a cardio row, refuses a cardio row in sets or a lift in minutes, and Accept stores the row', async () => {
    const bad = await call('propose_workout', { summary_lines: lines('x'), name: 'Bad Mix', items: [
      { exercise: 'Treadmill Run', sets: 3, reps: 10 }, { exercise: 'Barbell Curl', minutes: 10 }] });
    expect(bad.code).toBe('invalid_input');
    expect(bad.problems).toContain('cardio exercise: give its minutes');
    expect(bad.problems).toContain('not a cardio exercise');
    const r = await call('propose_workout', { summary_lines: lines('New workout: Push and Finish'), name: 'Push and Finish', items: [
      { exercise: 'Barbell Bench Press', sets: 3, reps: 8 },
      { exercise: 'Air Bike', minutes: 8, calories: 90 },
      { exercise: 'Bike Sprint', minutes: 5 },
    ], new_exercises: [{ name: 'Bike Sprint', cardio: true, equipment: 'cardio machine' }] });
    expect(r.isError, JSON.stringify(r.out)).toBeFalsy();
    expect(await accept(r.out.proposal_id)).toMatchObject({ ok: true });
    const items = await db.server<Record<string, unknown>>(`select e.name, i.sets, i.minutes, i.calories from workout_items i join exercises e on e.id = i.exercise_id
      join workouts w on w.id = i.workout_id where w.name = 'Push and Finish' and w.user_id = $1 order by i.position`, [a]);
    expect(items).toEqual([
      { name: 'Barbell Bench Press', sets: 3, minutes: null, calories: null },
      { name: 'Air Bike', sets: null, minutes: 8, calories: 90 },
      { name: 'Bike Sprint', sets: null, minutes: 5, calories: null },
    ]);
    const listed = (await call('list_workouts', {})).out.workouts.find((x: { name: string }) => x.name === 'Push and Finish');
    expect(listed.items[1]).toMatchObject({ cardio: true, minutes: 8, calories: 90, time_budget_seconds: 480 });
  });

  it('a campaign day overrides a cardio row in minutes, distance and calories, and refuses sets on it', async () => {
    const bad = await call('propose_campaign', { summary_lines: lines('x'), name: 'Engine', start_date: '2026-12-07', week_count: 1, days: [
      { week: 1, weekday: 1, workout: 'Push and Finish', overrides: [{ exercise: 'Air Bike', sets: 3 }] }] });
    expect(bad.code).toBe('invalid_input');
    expect(bad.problems).toContain('is a cardio row');
    const r = await call('propose_campaign', { summary_lines: lines('New campaign: Engine'), name: 'Engine', start_date: '2026-12-07', week_count: 1, days: [
      { week: 1, weekday: 1, workout: 'Push and Finish', overrides: [{ exercise: 'Air Bike', minutes: 12, distance: { value: 4, unit: 'km' } }] }] });
    expect(r.isError, JSON.stringify(r.out)).toBeFalsy();
    expect(await accept(r.out.proposal_id)).toMatchObject({ ok: true });
    const ovOf = (name: string) => one<Record<string, unknown>>(`select o.minutes, o.distance::float as distance, o.distance_unit, o.calories, o.sets from campaign_day_overrides o
      join campaign_days d on d.id = o.campaign_day_id join campaigns c on c.id = d.campaign_id where c.name = $2 and c.user_id = $1`, [a, name]);
    // The day's whole cardio plan: the workout's 90 calories are kept, as nothing was said about them.
    expect(await ovOf('Engine')).toEqual({ minutes: 12, distance: 4, distance_unit: 'km', calories: 90, sets: null });
    // A day may clear a target the workout sets (Nate, 3 Dec); the minutes come from the workout.
    const clear = await call('propose_campaign', { summary_lines: lines('New campaign: Easy Engine'), name: 'Easy Engine', start_date: '2026-12-07', week_count: 1, days: [
      { week: 1, weekday: 1, workout: 'Push and Finish', overrides: [{ exercise: 'Air Bike', calories: null }] }] });
    expect(clear.isError, JSON.stringify(clear.out)).toBeFalsy();
    expect(await accept(clear.out.proposal_id)).toMatchObject({ ok: true });
    expect(await ovOf('Easy Engine')).toEqual({ minutes: 8, distance: null, distance_unit: null, calories: null, sets: null });
    const id = (await one<{ id: string }>(`select id from campaigns where user_id = $1 and name = 'Easy Engine'`, [a])).id;
    const camp = await call('get_campaign', { campaign_id: id });
    expect(camp.isError, JSON.stringify(camp.out)).toBeFalsy();
    const bike = camp.out.campaign.days.flatMap((d: { overrides: Array<{ workout_exercise: string }> }) => d.overrides).find((o: { workout_exercise: string }) => o.workout_exercise === 'Air Bike');
    expect(bike).toMatchObject({ minutes: 8, calories: null });
  });

  it('changes today\'s cardio row and adds one; Accept puts them in today\'s plan, and a swap across kinds is refused', async () => {
    const [bench, run] = [await idOf('Barbell Bench Press'), await idOf('Treadmill Run')];
    await db.server(`insert into today_plans (user_id, local_date, source_kind, workout_id, plan, made_by) values ($1, $2, 'workout', null, $3, 'user')`,
      [a, today, JSON.stringify({ items: [{ exercise_id: bench, sets: 3, reps: 8 }, { exercise_id: run, minutes: 10 }], name: 'Today' })]);
    const across = await call('propose_today_change', { summary_lines: lines('x'), changes: [{ action: 'swap', exercise: 'Treadmill Run', to_exercise: 'Barbell Curl' }] });
    expect(across.code).toBe('invalid_input');
    expect(across.problems).toContain('swaps only to another cardio exercise');
    const sets = await call('propose_today_change', { summary_lines: lines('x'), changes: [{ action: 'set_sets', exercise: 'Treadmill Run', sets: 2 }] });
    expect(sets.problems).toContain('use set_cardio');
    const r = await call('propose_today_change', { summary_lines: lines('A longer run', 'Add a rowing finisher'), changes: [
      { action: 'set_cardio', exercise: 'Treadmill Run', minutes: 20, distance: { value: 3, unit: 'km' } },
      { action: 'add', exercise: 'Rowing Machine', minutes: 5 },
    ] });
    expect(r.isError, JSON.stringify(r.out)).toBeFalsy();
    expect(await accept(r.out.proposal_id)).toMatchObject({ ok: true, status: 'accepted' });
    const plan = await one<{ plan: { items: Array<Record<string, unknown>> } }>(`select plan from today_plans where user_id = $1 and local_date = $2 and consumed_at is null order by created_at desc limit 1`, [a, today]);
    expect(plan.plan.items).toEqual([
      { exercise_id: bench, sets: 3, reps: 8 },
      { exercise_id: run, minutes: 20, distance: 3, distance_unit: 'km' },
      { exercise_id: await idOf('Rowing Machine'), minutes: 5 },
    ]);
    const t = await call('get_today', {});
    expect(t.out.planned.items[1]).toMatchObject({ exercise: 'Treadmill Run', cardio: true, minutes: 20, distance: { value: 3, unit: 'km' } });
  });

  it('takes a cardio row out of today (skip; Nate, 3 Dec) and clears a distance target, and Accept applies both', async () => {
    const r = await call('propose_today_change', { summary_lines: lines('Skip the rowing finisher', 'Run without a distance target'), changes: [
      { action: 'remove', exercise: 'Rowing Machine' },
      { action: 'set_cardio', exercise: 'Treadmill Run', distance: null },
    ] });
    expect(r.isError, JSON.stringify(r.out)).toBeFalsy();
    expect(await accept(r.out.proposal_id)).toMatchObject({ ok: true, status: 'accepted' });
    const plan = await one<{ plan: { items: Array<Record<string, unknown>> } }>(`select plan from today_plans where user_id = $1 and local_date = $2 and consumed_at is null order by created_at desc limit 1`, [a, today]);
    expect(plan.plan.items).toEqual([
      { exercise_id: await idOf('Barbell Bench Press'), sets: 3, reps: 8 },
      { exercise_id: await idOf('Treadmill Run'), minutes: 20 },
    ]);
  });

  it('reads the one cardio list, cardio history and cardio records', async () => {
    const list = await call('list_cardio', { from: '2026-11-01', to: '2026-12-31' });
    expect(list.out.cardio.map((x: Record<string, unknown>) => [x.date, x.type, x.in_workout])).toEqual([
      ['2026-12-02', 'Rowing Machine', false], ['2026-11-30', 'Rowing Machine', true], ['2026-11-28', 'Rowing Machine', false],
    ]);
    const h = await call('get_exercise_history', { exercise: 'Rowing Machine', from: '2026-11-01', to: '2026-12-31' });
    expect(h.out.entries.map((x: Record<string, unknown>) => x.duration_seconds)).toEqual([1200, 720, 900]);
    const rec = await call('get_records', { exercise: 'Rowing Machine' });
    expect(rec.out.exercises[0].records.longest_distance).toMatchObject({ distance: { value: 2, unit: 'mi' }, date: '2026-12-02' });
    const sessions = await call('list_sessions', { from: '2026-11-30', to: '2026-11-30' });
    const rowing = sessions.out.sessions[0].exercises.find((e: Record<string, unknown>) => e.cardio);
    expect(rowing).toMatchObject({ exercise: 'Rowing Machine', planned: { minutes: 10 }, logged: { duration_seconds: 720, calories: 180 } });
    expect(sessions.out.sessions[0].volume.value).toBe(0); // the curl had no sets logged, and cardio is not volume
  });
});

describe('a day sent from the planner with a cardio row', () => {
  it('is accepted as today\'s plan with its minutes; out-of-range minutes or a cardio row in sets is refused', async () => {
    const run = await idOf('Outdoor Run');
    const card = async (items: unknown[]) => (await one<{ id: string }>(`insert into proposals (user_id, source, kind, applies_to, summary_lines, payload)
      values ($1, 'planner', 'today_change', 'today', '{"Run today"}', $2) returning id`, [b === a ? a : a, JSON.stringify({ local_date: today, workout_name: 'Run', plan_items: items })])).id;
    const decide = async (id: string) => parse<Record<string, unknown>>((await db.as<{ r: unknown }>(a, `select decide_planner_proposal($1, true) as r`, [id]))[0].r);
    expect(await decide(await card([{ exercise_id: run, minutes: 0 }]))).toMatchObject({ ok: false, code: 'invalid', message: expect.stringMatching(/1 to 240 minutes/) });
    expect(await decide(await card([{ exercise_id: run, minutes: 30, sets: 3 }]))).toMatchObject({ ok: false, code: 'invalid' });
    const ok = await decide(await card([{ exercise_id: run, minutes: 30, distance: 5, distance_unit: 'km', calories: 300 }]));
    expect(ok).toMatchObject({ ok: true, status: 'accepted' });
    const plan = await one<{ plan: { items: unknown[] } }>(`select plan from today_plans where id = $1`, [ok.today_plan_id]);
    expect(plan.plan.items).toEqual([{ exercise_id: run, minutes: 30, distance: 5, distance_unit: 'km', calories: 300 }]);
  });
});
