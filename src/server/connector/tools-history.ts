import { z } from 'zod';
import { trainingDay } from '@/rules/days';
import { currentRecords, estimatedOneRepMax, RECORD_LABEL, type RecordType } from '@/rules/workout';
import { currentCardioRecords, logFromRow, type CardioFacts, type CardioLog } from '@/rules/cardio';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Caller } from './auth';
import { nextInput, page, PAGE_SIZE, readNext, writeNext } from './limits';
import {
  bodyweightOut, cardioLogOut, dateInput, dateRange, daysBefore, exerciseRef, failed, fetchAll, findExercise, kindOf, limitInput, loadExercises,
  poundsOut, totalOut, weightOut, type ExerciseRow,
} from './read';
import { factsOf, loadAndShape, loadGymNames, loadRuns, loadSessionRows, runVolume } from './sessions';
import type { ToolDef } from './tools';

// The history read tools (design Section 3, "Read tools"): get_exercise_history,
// get_records, list_sessions and list_cardio.

const today = (c: Caller) => trainingDay(new Date(), c.me.time_zone);

// ---------------------------------------------------------------- get_exercise_history

const historyInput = z.object({
  exercise: exerciseRef,
  from: dateInput('First day to include, like 2026-09-01. Default: 12 weeks ago.'),
  to: dateInput('Last day to include. Default: today.'),
  limit: limitInput(20, 100),
}).strict();

async function getExerciseHistory(c: Caller, a: z.infer<typeof historyInput>) {
  const exercise = findExercise(await loadExercises(c.db), a.exercise);
  const now = today(c);
  const { from, to } = dateRange(a.from, a.to, { from: daysBefore(now, 84), to: now });
  if (exercise.is_cardio) return cardioHistory(c, exercise, from, to, a.limit ?? 20);
  const kind = kindOf(exercise);
  const runs = (await loadRuns(c.db, { exerciseId: exercise.id, from, to })).get(exercise.id) ?? [];
  const newest = [...runs].reverse();
  const limit = a.limit ?? 20;
  const shown = newest.slice(0, limit);
  const unit = exercise.default_unit;
  const e1rm = estimatedOneRepMax(factsOf(shown.slice().reverse()), kind);
  return {
    exercise: { id: exercise.id, name: exercise.name, unit, assisted: exercise.assisted, archived: !!exercise.archived_at },
    from, to,
    sessions_in_range: runs.length,
    // More sessions in the range than were returned: ask for a shorter range, or a larger limit.
    more_in_range: newest.length > shown.length,
    estimated_one_rep_max: e1rm === null ? null : poundsOut(e1rm, unit),
    sessions: shown.map((r) => {
      const v = runVolume(r, kind);
      return {
        date: r.day,
        workout: r.workoutName,
        ...(r.inProgress ? { in_progress: true } : {}),
        // done, skipped (no sets), or replaced (swapped for another exercise).
        state: r.state,
        skipped: r.state === 'skipped',
        sets: r.sets.map((s) => ({
          number: s.setNumber, weight: weightOut(s.lb, { value: s.enteredValue, unit: s.enteredUnit }, unit),
          reps: s.reps, type: s.type, rpe: s.rpe, records: s.records,
        })),
        volume: totalOut(v.lb, c.me.totals_unit),
        bodyweight_volume: bodyweightOut(v.bw),
      };
    }),
  };
}

/**
 * A cardio exercise's history (stage 5B): every entry in the range, newest
 * first, from workouts and logged on its own (one list), with its time,
 * distance, calories and the records it set. No volume: cardio is kept out of it.
 */
async function cardioHistory(c: Caller, exercise: ExerciseRow, from: string, to: string, limit: number) {
  const entries = (await loadCardioEntries(c.db, { exerciseId: exercise.id, from, to })).reverse();
  const names = new Map([[exercise.id, exercise.name]]);
  return {
    exercise: { id: exercise.id, name: exercise.name, cardio: true, archived: !!exercise.archived_at },
    from, to,
    entries_in_range: entries.length,
    more_in_range: entries.length > limit,
    entries: entries.slice(0, limit).map((r) => cardioEntryOut(r, names)),
  };
}

// ---------------------------------------------------------------- get_records

const recordsInput = z.object({
  exercise: exerciseRef.optional().describe('An exercise id or exact name. Leave out for every exercise that has records.'),
  next: nextInput,
}).strict();

async function getRecords(c: Caller, a: z.infer<typeof recordsInput>) {
  const exercises = await loadExercises(c.db);
  const one = a.exercise === undefined ? null : findExercise(exercises, a.exercise);
  const offset = readNext(a.next);
  const [runsBy, cardioAll] = await Promise.all([
    loadRuns(c.db, { exerciseId: one?.id }),
    one && !one.is_cardio ? Promise.resolve([]) : loadCardioEntries(c.db, { exerciseId: one?.id }),
  ]);
  const cardioBy = new Map<string, CardioEntryRow[]>();
  for (const r of cardioAll) cardioBy.set(r.exercise_id, [...(cardioBy.get(r.exercise_id) ?? []), r]);
  const rows = exercises
    .filter((e) => (one ? e.id === one.id : e.is_cardio ? cardioBy.has(e.id) : runsBy.has(e.id)))
    .sort((x, y) => x.name.localeCompare(y.name) || x.id.localeCompare(y.id))
    .map((e) => {
      if (e.is_cardio) {
        // Cardio records (stage 5B): longest time, longest distance, most calories, over the one cardio list.
        const recs = currentCardioRecords(cardioFacts(cardioBy.get(e.id) ?? []));
        const records = Object.fromEntries(Object.entries(recs).map(([type, r]) => [type, {
          name: RECORD_LABEL[type as RecordType], ...cardioLogOut(r!.log), date: r!.day,
        }]));
        return { exercise: e.name, id: e.id, cardio: true, records };
      }
      const runs = runsBy.get(e.id) ?? [];
      const sets = new Map(runs.flatMap((r) => r.sets).map((s) => [s.id, s]));
      const recs = currentRecords(factsOf(runs), kindOf(e));
      const records = Object.fromEntries((Object.entries(recs) as Array<[RecordType, NonNullable<(typeof recs)[RecordType]>]>).map(([type, r]) => {
        const s = sets.get(r.setId)!;
        return [type, {
          name: RECORD_LABEL[type],
          ...(type === 'most_reps' ? {} : { weight: weightOut(s.lb, { value: s.enteredValue, unit: s.enteredUnit }, e.default_unit) }),
          reps: r.reps,
          date: r.day,
        }];
      }));
      return { exercise: e.name, id: e.id, unit: e.default_unit, assisted: e.assisted, records } as Record<string, unknown> & { records: object };
    })
    // An exercise asked for by name is shown even with none; "all" lists only those that have some.
    .filter((r) => one || Object.keys(r.records).length > 0);
  const { items, next } = page(rows.slice(offset, offset + PAGE_SIZE + 1), offset);
  return { exercises: items, next };
}

// ---------------------------------------------------------------- list_sessions

const listSessionsInput = z.object({
  from: dateInput('First day to include. Default: no limit.'),
  to: dateInput('Last day to include. Default: today.'),
  limit: limitInput(20, PAGE_SIZE),
  next: nextInput,
}).strict();

async function listSessions(c: Caller, a: z.infer<typeof listSessionsInput>) {
  const offset = readNext(a.next);
  const limit = a.limit ?? 20;
  if (a.from && a.to && a.from > a.to) dateRange(a.from, a.to, { from: a.from, to: a.to });
  const rows = await loadSessionRows(c.db, { from: a.from, to: a.to, offset, limit: limit + 1 });
  const more = rows.length > limit;
  const [exercises, gyms] = await Promise.all([loadExercises(c.db), loadGymNames(c.db)]);
  const sessions = await loadAndShape(c.db, rows.slice(0, limit), {
    exercises: new Map(exercises.map((e) => [e.id, e])), gyms, totalsUnit: c.me.totals_unit, now: Date.now(),
  });
  return { sessions, next: more ? writeNext(offset + limit) : null };
}

// ---------------------------------------------------------------- list_cardio

const cardioInput = z.object({
  from: dateInput('First day to include. Default: 12 weeks ago.'),
  to: dateInput('Last day to include. Default: today.'),
  limit: limitInput(20, 100),
  next: nextInput,
}).strict();

/** One entry of the one cardio list (the `cardio_entries` view, stage 5B): logged on its own, or a cardio row logged in a workout. */
export interface CardioEntryRow {
  id: string; local_date: string; exercise_id: string; duration_seconds: number; distance: number | string | null; distance_unit: string | null;
  calories: number | null; notes: string | null; record_types: string[] | null; from_workout: boolean; session_id: string | null;
  workout_name: string | null; logged_at: string;
}
const CARDIO_COLUMNS = 'id, local_date, exercise_id, duration_seconds, distance, distance_unit, calories, notes, record_types, from_workout, session_id, workout_name, logged_at';

/** Cardio entries, oldest first: of one exercise, or all; from and to narrow the days. */
export async function loadCardioEntries(db: SupabaseClient, opts: { exerciseId?: string; from?: string; to?: string }): Promise<CardioEntryRow[]> {
  const rows = await fetchAll<CardioEntryRow>('cardio read', (a, b) => {
    let q = db.from('cardio_entries').select(CARDIO_COLUMNS);
    if (opts.exerciseId) q = q.eq('exercise_id', opts.exerciseId);
    if (opts.from) q = q.gte('local_date', opts.from);
    if (opts.to) q = q.lte('local_date', opts.to);
    return q.order('local_date').order('logged_at').order('id').range(a, b) as never;
  });
  return rows.map((r) => ({ ...r, local_date: String(r.local_date).slice(0, 10) }));
}

export const entryLog = (r: CardioEntryRow): CardioLog => logFromRow(r)!;

/** Entries as the record rules want them, in order. */
export const cardioFacts = (rows: CardioEntryRow[]): CardioFacts[] => rows.map((r, i) => ({ id: r.id, day: r.local_date, order: i, log: entryLog(r) }));

/** One cardio entry as the coach reads it: its type (the cardio exercise), time, distance, calories, notes, and whether it was in a workout. */
export const cardioEntryOut = (r: CardioEntryRow, names: Map<string, string>) => ({
  id: r.id,
  date: r.local_date,
  type: names.get(r.exercise_id) ?? null,
  exercise_id: r.exercise_id,
  ...cardioLogOut(entryLog(r)),
  notes: r.notes ?? '',
  // "in a workout": a cardio row logged inside a workout, named here; otherwise cardio logged on its own.
  in_workout: !!r.from_workout,
  workout: r.from_workout ? r.workout_name : null,
  records: r.record_types ?? [],
});

async function listCardio(c: Caller, a: z.infer<typeof cardioInput>) {
  const now = today(c);
  const { from, to } = dateRange(a.from, a.to, { from: daysBefore(now, 84), to: now });
  const offset = readNext(a.next);
  const limit = a.limit ?? 20;
  const [rows, exercises] = await Promise.all([loadCardioEntries(c.db, { from, to }), loadExercises(c.db)]);
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const newest = rows.reverse();
  return {
    from, to,
    cardio: newest.slice(offset, offset + limit).map((r) => cardioEntryOut(r, names)),
    next: newest.length > offset + limit ? writeNext(offset + limit) : null,
  };
}

export const HISTORY_TOOLS: ToolDef[] = [
  { name: 'get_exercise_history', input: historyInput, readOnly: true, run: (c, a) => getExerciseHistory(c, a) },
  { name: 'get_records', input: recordsInput, readOnly: true, run: (c, a) => getRecords(c, a) },
  { name: 'list_sessions', input: listSessionsInput, readOnly: true, run: (c, a) => listSessions(c, a) },
  { name: 'list_cardio', input: cardioInput, readOnly: true, run: (c, a) => listCardio(c, a) },
];
