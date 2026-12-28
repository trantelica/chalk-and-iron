import { redirect } from 'next/navigation';
import { signInPath } from '@/lib/return-path';
import { serverClient } from '@/lib/supabase/server';
import { trainingDay } from '@/rules/days';
import { WorkoutApp, type LibExercise, type LibWorkout } from './workout-app';
import type { VocabTerm } from '@/rules/swap-made';
import { loadToday } from '@/server/today';
import { planFromRow } from '@/rules/cardio';
import { PageReady } from '@/components/page-ready';
import { readIntroFacts } from '@/lib/intro';

// The phone's workout screens: start a workout, then the active workout with
// its tray, stats and swap. The library and the saved lb/kg choices are read
// here, on the server, with the signed-in person's own access. The running
// session lives on the phone and is sent to the account as it changes
// (design Section 6); its history comes from the account too.
export default async function WorkoutPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(signInPath((await searchParams).start === 'today' ? '/app/workout?start=today' : '/app/workout'));

  const [ex, vocab, alts, wk, items, prof, units, used, introFacts] = await Promise.all([
    supabase.from('exercises').select('id, name, muscle_group_id, focus_id, equipment_id, default_unit, work_seconds, rest_seconds, note, assisted, load_count, is_cardio').is('archived_at', null).order('name'),
    supabase.from('vocabulary_terms').select('id, name, kind, parent_id, archived_at').order('sort_order'),
    supabase.from('exercise_alternates').select('exercise_id, tier, name'),
    supabase.from('workouts').select('id, name').is('archived_at', null).order('name'),
    supabase.from('workout_items').select('workout_id, position, exercise_id, sets, reps, rest_seconds, superset_letter, minutes, distance, distance_unit, calories').order('position'),
    supabase.from('profiles').select('time_zone, totals_unit, is_admin').maybeSingle(),
    supabase.from('exercise_display_units').select('exercise_id, unit'),
    // When each saved workout was last started, for the chooser's "Recently used" list.
    supabase.from('sessions').select('workout_id, started_at').not('workout_id', 'is', null).order('started_at', { ascending: false }).limit(500),
    // What the tour and tips decide from; if it cannot be read, the phone falls back to its own copy.
    readIntroFacts(supabase).catch(() => null),
  ]);
  const lastUsed = new Map<string, string>();
  for (const u of used.data ?? []) if (!lastUsed.has(u.workout_id as string)) lastUsed.set(u.workout_id as string, u.started_at as string);

  const term = new Map((vocab.data ?? []).map((v) => [v.id as string, v.name as string]));
  const altsBy = new Map<string, LibExercise['alternates']>();
  for (const a of alts.data ?? []) {
    const list = altsBy.get(a.exercise_id as string) ?? [];
    list.push({ tier: a.tier as LibExercise['alternates'][number]['tier'], name: a.name as string });
    altsBy.set(a.exercise_id as string, list);
  }
  const exercises: LibExercise[] = (ex.data ?? []).map((e) => ({
    id: e.id as string,
    name: e.name as string,
    muscleId: (e.muscle_group_id as string | null) ?? null,
    focusId: (e.focus_id as string | null) ?? null,
    equipmentId: (e.equipment_id as string | null) ?? null,
    muscle: term.get(e.muscle_group_id as string) ?? '',
    equipment: term.get(e.equipment_id as string) ?? '',
    unit: e.default_unit as LibExercise['unit'],
    work: e.work_seconds as number,
    rest: e.rest_seconds as number,
    note: (e.note as string) ?? '',
    assisted: Boolean(e.assisted),
    loadCount: (e.load_count as number) ?? 1,
    alternates: altsBy.get(e.id as string) ?? [],
    isCardio: Boolean(e.is_cardio),
  }));
  const workouts: LibWorkout[] = (wk.data ?? []).map((w) => ({
    id: w.id as string,
    name: w.name as string,
    lastUsed: lastUsed.get(w.id as string) ?? null,
    items: (items.data ?? [])
      .filter((i) => i.workout_id === w.id)
      .map((i) => ({
        exerciseId: i.exercise_id as string,
        sets: (i.sets as number | null) ?? 1,
        reps: (i.reps as number | null) ?? 0,
        rest: (i.rest_seconds as number | null) ?? null,
        superset: (i.superset_letter as string | null) ?? null,
        // A cardio row (stage 5B).
        cardio: planFromRow(i),
      })),
  }));
  // The vocabulary, for the one-tap confirm of an exercise made by a swap.
  const vocabulary: VocabTerm[] = (vocab.data ?? []).filter((v) => !v.archived_at).map((v) => ({
    id: v.id as string, kind: v.kind as VocabTerm['kind'], name: v.name as string, parentId: (v.parent_id as string | null) ?? null,
  }));
  const timeZone = (prof.data as { time_zone?: string } | null)?.time_zone ?? 'America/Denver';
  const totalsUnit = (prof.data as { totals_unit?: string } | null)?.totals_unit === 'kg' ? 'kg' : 'lb';
  // Today's planned workout (the Home screen's Today panel starts it here with ?start=today).
  const today = await loadToday(supabase, trainingDay(new Date(), timeZone));
  const startToday = (await searchParams).start === 'today';
  const serverUnits = Object.fromEntries((units.data ?? []).map((u) => [u.exercise_id as string, u.unit as 'lb' | 'kg']));
  return (
    <>
    <WorkoutApp
      userId={auth.user.id} exercises={exercises} workouts={workouts} serverUnits={serverUnits} totalsUnit={totalsUnit} vocabulary={vocabulary} todayWorkout={today.doneToday ? null : today.workout} startToday={startToday} introFacts={introFacts} isAdmin={Boolean((prof.data as { is_admin?: boolean } | null)?.is_admin)}
      timeZone={timeZone}
    />
    <PageReady />
    </>
  );
}
