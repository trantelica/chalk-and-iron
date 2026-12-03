// Stage 5B, cardio: the plain rules the phone, the planner and the coach share
// (src/rules/cardio.ts and the cardio parts of session, today, today-change,
// planner and sync).
import { describe, expect, it } from 'vitest';
import { cardioRecordsEarned, currentCardioRecords, cardioText, metres, overridePlan, type CardioFacts } from '@/rules/cardio';
import { addSetToBlock, allDone, efficiencyOf, logCardio, logSet, setsPlanned, skipBlock, startExercise, startSession, swapExercise, toggleSet, type PlanItem } from '@/rules/session';
import { exerciseState } from '@/rules/sync';
import { setRow } from '@/rules/sync';
import { dayWorkout, planItems } from '@/rules/today';
import { applyToPlan, applyToSession, planRows, type ExerciseFacts } from '@/rules/today-change';
import { effectiveRows, overrideChange, planFromRows, rowBudget, summarizeSession, workoutRowFields, workoutRowFrom } from '@/rules/planner';

const f = (day: string, seconds: number, distance: number | null = null, unit: 'km' | 'mi' | 'm' | null = null, calories: number | null = null, order = 0): CardioFacts =>
  ({ id: `${day}-${order}`, day, order, log: { seconds, distance, distanceUnit: unit, calories } });

describe('cardio records', () => {
  it('none on the first day; then each only from entries that have it; a tie is not a record; distances compare in any unit', () => {
    const prior = [f('2026-11-01', 1800, 5, 'km', 300)];
    expect(cardioRecordsEarned([], f('2026-11-01', 1800))).toEqual([]);
    expect(cardioRecordsEarned([f('2026-11-01', 600)], f('2026-11-01', 900, null, null, null, 1))).toEqual([]); // still the first day
    expect(cardioRecordsEarned(prior, f('2026-11-02', 1800, 3.2, 'mi', 300))).toEqual(['longest_distance']); // 3.2 mi = 5.15 km; time and calories tie
    expect(cardioRecordsEarned(prior, f('2026-11-02', 1900))).toEqual(['longest_time']);
    expect(cardioRecordsEarned([f('2026-11-01', 1800)], f('2026-11-02', 600, null, null, 100))).toEqual(['most_calories']); // the first entry with calories
    expect(metres(1, 'mi')).toBeCloseTo(1609.344);
  });

  it('a tie moves the current record to the latest entry', () => {
    const r = currentCardioRecords([f('2026-11-01', 1800), f('2026-11-05', 1800)]);
    expect(r.longest_time?.day).toBe('2026-11-05');
    expect(r.longest_distance).toBeUndefined();
  });
});

const lift: PlanItem = { exerciseId: 'curl', name: 'Barbell Curl', muscle: '', equipment: '', unit: 'lb', assisted: false, loadCount: 1, work: 45, rest: 90, sets: 2, reps: 8, alternates: [] };
const row: PlanItem = { ...lift, exerciseId: 'row', name: 'Rowing Machine', unit: 'bw', isCardio: true, cardio: { minutes: 10, distance: null, distanceUnit: null, calories: 100 } };
const noSeed = (_id: string, n: number) => Array.from({ length: n }, () => null);

describe('a cardio row in the workout', () => {
  const t0 = 1_800_000_000_000;
  const start = () => {
    const s = startSession('W', '2026-11-30', [lift, row], {}, t0, noSeed);
    return { ...s, curBlock: s.blocks[1].id, curMember: s.blocks[1].members[0] };
  };

  it('logs a time, not a set; takes no warm-up or + Set; and is saved with its time and no weight or reps', () => {
    let s = startExercise(start(), t0);
    expect(logSet(s, { lb: null, enteredValue: 1, enteredUnit: 'bw', reps: 10 }, {}, t0).session).toBe(s);
    expect(toggleSet(s, 0)).toBe(s);
    expect(addSetToBlock(s, s.curBlock, t0)).toBe(s);
    s = logCardio(s, { seconds: 650, distance: 2, distanceUnit: 'km', calories: 120 }, {}, t0 + 650_000).session;
    const e = s.exercises[s.curMember];
    expect(s.blocks[1].stopped).toBe(true);
    expect(s.restEndsAt).toBeNull();
    expect(setRow(e, 0)).toMatchObject({ weight_lb: null, entered_value: null, entered_unit: null, reps: null, duration_seconds: 650, distance: 2, distance_unit: 'km', calories: 120 });
  });

  it('earns a cardio record against earlier entries, from workouts and on their own', () => {
    const s = startExercise(start(), t0);
    const history = { row: [{ day: '2026-11-20', sets: [{ lb: null, reps: 0, type: 'working' as const, cardio: { seconds: 600, distance: null, distanceUnit: null, calories: null } }] }] };
    expect(logCardio(s, { seconds: 700, distance: null, distanceUnit: null, calories: null }, history, t0).earned).toEqual(['longest_time']);
  });

  it('can be skipped like any exercise (Nate, 3 Dec): marked Skipped, left out of efficiency and planned sets, and the workout moves on', () => {
    const t1 = t0 + 600_000;
    let s = startSession('W', '2026-11-30', [row, lift], {}, t0, noSeed);
    s = startExercise(s, t0);
    const rowBlock = s.blocks[0];
    s = skipBlock(s, rowBlock.id, t1);
    const e = s.exercises[rowBlock.members[0]];
    expect(e.skipped).toBe(true);
    expect(exerciseState(s, e)).toBe('skipped');
    expect(s.curBlock).toBe(s.blocks[1].id);
    expect(setsPlanned(s)).toBe(2); // the curl's two sets; the skipped cardio row plans none
    expect(efficiencyOf(s, t1)).toBeNull(); // nothing done yet: the skipped row does not count
    s = startExercise(s, t1);
    for (let i = 0; i < 2; i++) s = logSet(s, { lb: 50, enteredValue: 50, enteredUnit: 'lb', reps: 8 }, {}, t1 + (i + 1) * 45_000).session;
    expect(allDone(s)).toBe(true);
  });

  it('swaps only to another cardio exercise, keeping its plan', () => {
    const s = start();
    expect(swapExercise(s, s.curMember, lift, noSeed)).toBe(s);
    const out = swapExercise(s, s.curMember, { ...row, exerciseId: 'ski', name: 'Ski Erg', cardio: null }, noSeed);
    expect(out.exercises[s.curMember]).toMatchObject({ exerciseId: 'ski', cardio: row.cardio, work: 600 });
  });
});

const facts = (id: string): ExerciseFacts | undefined => ({
  curl: { id: 'curl', name: 'Barbell Curl', muscle: '', equipment: '', unit: 'lb' as const, assisted: false, loadCount: 1, alternates: [], work: 45, rest: 90, archived: false },
  row: { id: 'row', name: 'Rowing Machine', muscle: '', equipment: '', unit: 'bw' as const, assisted: false, loadCount: 1, alternates: [], work: 45, rest: 0, archived: false, isCardio: true },
  ski: { id: 'ski', name: 'Ski Erg', muscle: '', equipment: '', unit: 'bw' as const, assisted: false, loadCount: 1, alternates: [], work: 45, rest: 0, archived: false, isCardio: true },
} as Record<string, ExerciseFacts>)[id];

describe('a change to today with a cardio row', () => {
  it('in today\'s plan: set_cardio changes its minutes and clears calories when told, add brings a cardio row, and a swap across kinds is refused', () => {
    const items = planItems({ items: [{ exercise_id: 'curl', sets: 3, reps: 8 }, { exercise_id: 'row', minutes: 10, calories: 100 }] });
    expect(items[1].cardio).toEqual({ minutes: 10, distance: null, distanceUnit: null, calories: 100 });
    const r = applyToPlan(items, [
      { action: 'set_cardio', exercise_id: 'row', minutes: 15, calories: null },
      { action: 'add', exercise_id: 'ski', minutes: 5 },
    ], facts);
    expect(r.ok && planRows(r.items)).toEqual([
      { exercise_id: 'curl', sets: 3, reps: 8 }, { exercise_id: 'row', minutes: 15 }, { exercise_id: 'ski', minutes: 5 },
    ]);
    expect(applyToPlan(items, [{ action: 'swap', exercise_id: 'row', to_exercise_id: 'curl' }], facts)).toMatchObject({ ok: false });
    expect(applyToPlan(items, [{ action: 'set_sets', exercise_id: 'row', sets: 2 }], facts)).toMatchObject({ ok: false });
  });

  it('in a running workout: set_cardio changes the plan and its budget', () => {
    const s = startSession('W', '2026-11-30', [lift, row], {}, 1, noSeed);
    const r = applyToSession(s, [{ action: 'set_cardio', exercise_id: 'row', minutes: 20 }], facts, noSeed, 2, '00000000-0000-4000-8000-000000000001');
    const e = r.ok ? Object.values(r.session.exercises).find((x) => x.exerciseId === 'row')! : null;
    expect(e).toMatchObject({ cardio: { minutes: 20, calories: 100 }, work: 1200 });
  });

  it('a coach\'s change can take a cardio row out of today, in the plan and in a running workout (skip; Nate, 3 Dec)', () => {
    const items = planItems({ items: [{ exercise_id: 'curl', sets: 3, reps: 8 }, { exercise_id: 'row', minutes: 10 }] });
    const p = applyToPlan(items, [{ action: 'remove', exercise_id: 'row' }], facts);
    expect(p.ok && planRows(p.items)).toEqual([{ exercise_id: 'curl', sets: 3, reps: 8 }]);
    const s = startSession('W', '2026-11-30', [lift, row], {}, 1, noSeed);
    const r = applyToSession(s, [{ action: 'remove', exercise_id: 'row' }], facts, noSeed, 2, '00000000-0000-4000-8000-000000000001');
    expect(r.ok && Object.values(r.session.exercises).map((x) => x.exerciseId)).toEqual(['curl']);
  });

  it('set_cardio can clear a distance target', () => {
    const items = planItems({ items: [{ exercise_id: 'row', minutes: 10, distance: 2, distance_unit: 'km' }] });
    const r = applyToPlan(items, [{ action: 'set_cardio', exercise_id: 'row', distance: null, distance_unit: null }], facts);
    expect(r.ok && planRows(r.items)).toEqual([{ exercise_id: 'row', minutes: 10 }]);
  });
});

describe('the planner and cardio rows', () => {
  const rows = [
    workoutRowFrom({ id: 'i1', exercise_id: 'curl', sets: 3, reps: 8, rest_seconds: null, superset_letter: null }),
    workoutRowFrom({ id: 'i2', exercise_id: 'row', sets: null, reps: null, rest_seconds: null, superset_letter: null, minutes: 10, distance: '2.000', distance_unit: 'km', calories: null }),
  ];
  it('reads and writes a cardio row, with its budget the minutes', () => {
    expect(rows[1].cardio).toEqual({ minutes: 10, distance: 2, distanceUnit: 'km', calories: null });
    expect(workoutRowFields(rows[1])).toMatchObject({ sets: null, reps: null, minutes: 10, distance: 2, distance_unit: 'km' });
    expect(rowBudget(rows, 1, () => ({ work: 45, rest: 0 }))).toBe(600);
  });

  it('a day changes a cardio row\'s minutes; the change shows beside the library\'s, and the day is sent with it', () => {
    const ups = overrideChange(rows, [], 'd1', 'i2', 'cardio', { minutes: 15, distance: 2, distanceUnit: 'km', calories: 120 });
    expect(ups[0]).toMatchObject({ minutes: 15, distance: 2, distanceUnit: 'km', calories: 120 }); // the day's whole cardio plan
    const eff = effectiveRows(rows, ups);
    expect(eff[1].cardio).toEqual({ minutes: 15, distance: 2, distanceUnit: 'km', calories: 120 });
    expect(eff[1].library.cardio).toEqual(rows[1].cardio);
    expect(planFromRows(eff)[1]).toEqual({ exercise_id: 'row', minutes: 15, distance: 2, distance_unit: 'km', calories: 120 });
    expect(cardioText(eff[1].cardio!)).toBe('15 min · 2 km · 120 kcal');
  });

  it('a day can clear the workout\'s distance or calories (Nate, 3 Dec): its change is the day\'s whole cardio plan, and the workout\'s own plan clears it', () => {
    const ups = overrideChange(rows, [], 'd1', 'i2', 'cardio', { minutes: 10, distance: null, distanceUnit: null, calories: null });
    expect(ups[0]).toMatchObject({ minutes: 10, distance: null, distanceUnit: null, calories: null });
    const eff = effectiveRows(rows, ups);
    expect(eff[1].cardio).toEqual({ minutes: 10, distance: null, distanceUnit: null, calories: null });
    expect(eff[1].library.cardio).toEqual(rows[1].cardio);
    expect(planFromRows(eff)[1]).toEqual({ exercise_id: 'row', minutes: 10 });
    const back = overrideChange(rows, ups, 'd1', 'i2', 'cardio', { minutes: 10, distance: 2, distanceUnit: 'km', calories: null });
    expect(back[0]).toMatchObject({ minutes: null, distance: null, distanceUnit: null, calories: null });
    expect(effectiveRows(rows, back)[1].library).toEqual({});
  });

  it('a campaign day\'s override reaches today\'s plan', () => {
    const w = dayWorkout({ id: 'd1', campaign_id: 'c', week: 1, weekday: 1, workout_id: 'w' }, {
      workouts: [{ id: 'w', name: 'W' }],
      items: [{ id: 'i2', workout_id: 'w', position: 0, exercise_id: 'row', sets: null, reps: null, rest_seconds: null, superset_letter: null, minutes: 10, distance: null, distance_unit: null, calories: null }],
      overrides: [{ campaign_day_id: 'd1', workout_item_id: 'i2', exercise_id: null, sets: null, reps: null, weight_lb: null, rest_seconds: null, minutes: 25 }],
    });
    expect(w?.items[0]).toMatchObject({ exerciseId: 'row', sets: 1, cardio: { minutes: 25 } });
    const base = { minutes: 10, distance: 1, distanceUnit: 'km' as const, calories: 80 };
    expect(overridePlan(base, { minutes: 12, distance: 3, distance_unit: 'mi' })).toEqual({ minutes: 12, distance: 3, distanceUnit: 'mi', calories: null });
    expect(overridePlan(base, { minutes: null, exercise_id: 'ski' } as never)).toEqual(base); // a swap alone keeps the workout's plan
  });

  it('History keeps a cardio row out of volume but counts its record', () => {
    const sum = summarizeSession({
      clockBanked: 900,
      blocks: [{ id: 'b', broken_at: null, time_budget_seconds: 600, clock_started_at: 'x', clock_banked_seconds: 600, sets_done_at_break: null, sets_planned_at_break: null }],
      exercises: [{ id: 'e', block_id: 'b', exercise_id: 'row', state: 'done', planned: 1, sets_before_break: null }],
      sets: [{ id: 's', session_exercise_id: 'e', lb: null, reps: 0, type: 'working', records: ['longest_time'], cardio: true }],
      kind: () => ({ unit: 'bw', assisted: false, loadCount: 1 }),
    });
    expect(sum).toMatchObject({ volumeLb: 0, volumeBw: 0, records: 1, efficiency: 100 });
  });
});
