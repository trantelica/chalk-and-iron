'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { readAllRows } from '@/lib/paged';
import type { ViewUnit } from '@/rules/planner';

// What every planner screen reads: the person's library and campaigns, loaded
// once with their own sign-in (row-level security keeps each person to their
// own rows) and loaded again after any change.

export interface Term { id: string; kind: 'muscle_group' | 'focus' | 'equipment'; name: string; parent_id: string | null; sort_order: number; archived_at: string | null }
export interface Ex {
  id: string; name: string; muscle_group_id: string | null; focus_id: string | null; equipment_id: string | null;
  default_unit: 'lb' | 'kg' | 'bw'; work_seconds: number; rest_seconds: number; note: string; assisted: boolean; load_count: number;
  created_via: string; archived_at: string | null;
  /** A cardio exercise (stage 5B). */
  is_cardio?: boolean;
}
export interface Alt { id: string; exercise_id: string; tier: 'bodyweight' | 'basic_gym' | 'full_gym'; name: string; alternate_exercise_id: string | null }
export interface Wk { id: string; name: string; archived_at: string | null }
export interface Item {
  id: string; workout_id: string; position: number; exercise_id: string; sets: number | null; reps: number | null; rest_seconds: number | null; superset_letter: string | null;
  /** A cardio row (stage 5B): minutes, with distance and calories; then sets and reps are empty. */
  minutes?: number | null; distance?: number | null; distance_unit?: string | null; calories?: number | null;
}
export interface Camp { id: string; name: string; start_date: string; week_count: number; status: 'draft' | 'active' | 'finished'; updated_at: string }
export interface Day { id: string; campaign_id: string; week: number; weekday: number; workout_id: string }
export interface Ovr {
  id: string; campaign_day_id: string; workout_item_id: string; exercise_id: string | null; sets: number | null; reps: number | null;
  weight_lb: number | null; weight_entered_value: number | null; weight_entered_unit: 'lb' | 'kg' | null; rest_seconds: number | null;
  minutes?: number | null; distance?: number | null; distance_unit?: string | null; calories?: number | null;
}
export interface Shift { id: string; campaign_id: string; blank_week_starts_on: string }

export interface Data {
  userId: string; timeZone: string;
  terms: Term[]; exercises: Ex[]; alternates: Alt[]; workouts: Wk[]; items: Item[];
  campaigns: Camp[]; days: Day[]; overrides: Ovr[]; shifts: Shift[];
  /** Each exercise's Enter in unit picked on the phone (`exercise_display_units`); the planner's weight boxes type in it. */
  entryUnits: Record<string, 'lb' | 'kg'>;
}

interface Ctx {
  data: Data | null;
  error: string;
  reload: () => Promise<void>;
  /** The account's "Show weights in" setting (Settings); read-only here. */
  view: ViewUnit;
  /** Shows a new account unit at once (the Show toggle saves it, then calls this). */
  applyUnit: (u: ViewUnit) => void;
  /** An exercise shown in the exercise panel wherever it appears. */
  panelId: string | null;
  showInPanel: (id: string | null) => void;
}

const PlannerCtx = createContext<Ctx | null>(null);
export function usePlanner(): Ctx & { data: Data } {
  const c = useContext(PlannerCtx);
  if (!c) throw new Error('Planner data is not available here');
  return c as Ctx & { data: Data };
}
export function usePlannerMaybe(): Ctx | null {
  return useContext(PlannerCtx);
}

const nums = <T,>(row: T, keys: string[]): T => {
  const out: Record<string, unknown> = { ...(row as object) };
  for (const k of keys) if (out[k] !== null && out[k] !== undefined) out[k] = Number(out[k]);
  return out as T;
};

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const sb = browserClient();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [view, setAccountUnit] = useState<ViewUnit>('lb');
  const [panelId, setPanelId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    // Each list is read a page at a time (the database answers at most 1,000 rows
    // per request), in a fixed order, with the id as a tiebreaker so no row is
    // skipped or repeated between pages.
    const rows = <T,>(table: string, columns: string, ...order: string[]) => readAllRows<T>((from, to) => {
      let q = sb.from(table).select(columns);
      for (const o of [...order, 'id']) q = q.order(o);
      return q.range(from, to) as unknown as PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
    });
    const [auth, prof, terms, ex, alts, wk, items, camps, days, ovr, shifts, units] = await Promise.all([
      sb.auth.getUser(),
      sb.from('profiles').select('time_zone, totals_unit').maybeSingle(),
      rows<Term>('vocabulary_terms', 'id, kind, name, parent_id, sort_order, archived_at', 'sort_order'),
      rows<Ex>('exercises', 'id, name, muscle_group_id, focus_id, equipment_id, default_unit, work_seconds, rest_seconds, note, assisted, load_count, created_via, archived_at, is_cardio', 'name'),
      rows<Alt>('exercise_alternates', 'id, exercise_id, tier, name, alternate_exercise_id'),
      rows<Wk>('workouts', 'id, name, archived_at', 'name'),
      rows<Item>('workout_items', 'id, workout_id, position, exercise_id, sets, reps, rest_seconds, superset_letter, minutes, distance, distance_unit, calories', 'position'),
      rows<Camp>('campaigns', 'id, name, start_date, week_count, status, updated_at', 'created_at'),
      rows<Day>('campaign_days', 'id, campaign_id, week, weekday, workout_id'),
      rows<Ovr>('campaign_day_overrides', 'id, campaign_day_id, workout_item_id, exercise_id, sets, reps, weight_lb, weight_entered_value, weight_entered_unit, rest_seconds, minutes, distance, distance_unit, calories'),
      rows<Shift>('campaign_shifts', 'id, campaign_id, blank_week_starts_on'),
      // No id column here: one row per exercise, so the exercise is the fixed order.
      readAllRows<{ exercise_id: string; unit: 'lb' | 'kg' }>((from, to) => sb.from('exercise_display_units').select('exercise_id, unit').order('exercise_id').range(from, to) as unknown as PromiseLike<{ data: { exercise_id: string; unit: 'lb' | 'kg' }[] | null; error: { message: string } | null }>),
    ]);
    const bad = [terms, ex, alts, wk, items, camps, days, ovr, shifts, units].find((r) => r.error);
    if (bad?.error) { setError(bad.error.message); return; }
    setError('');
    setAccountUnit((prof.data as { totals_unit?: string } | null)?.totals_unit === 'kg' ? 'kg' : 'lb');
    setData({
      userId: auth.data.user?.id ?? '',
      timeZone: (prof.data as { time_zone?: string } | null)?.time_zone ?? 'America/Denver',
      terms: (terms.data ?? []) as Term[],
      exercises: (ex.data ?? []).map((e) => nums(e as unknown as Ex, ['work_seconds', 'rest_seconds', 'load_count'])),
      alternates: (alts.data ?? []) as Alt[],
      workouts: (wk.data ?? []) as Wk[],
      items: (items.data ?? []) as Item[],
      campaigns: (camps.data ?? []) as Camp[],
      days: (days.data ?? []) as Day[],
      overrides: (ovr.data ?? []).map((o) => nums(o as unknown as Ovr, ['weight_lb', 'weight_entered_value'])),
      shifts: (shifts.data ?? []) as Shift[],
      entryUnits: Object.fromEntries((units.data ?? []).map((u) => [u.exercise_id, u.unit])),
    });
  }, [sb]);
  useEffect(() => { void reload(); }, [reload]);

  const value = useMemo<Ctx>(() => ({ data, error, reload, view, applyUnit: setAccountUnit, panelId, showInPanel: setPanelId }), [data, error, reload, view, panelId]);
  return <PlannerCtx.Provider value={value}>{children}</PlannerCtx.Provider>;
}

/** Plain words for a database refusal. */
export function plainError(message: string): string {
  if (/exercises_live_name|duplicate key/i.test(message)) return 'That name is already used by another live exercise.';
  if (/superset/i.test(message)) return message.replace(/^.*?(Superset)/i, '$1');
  if (/used by an exercise/i.test(message)) return 'This value is used by an exercise. Archive it instead of deleting it.';
  return message;
}
