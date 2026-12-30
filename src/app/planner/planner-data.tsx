'use client';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { readAllRows } from '@/lib/paged';
import { LIST_COLUMNS, LIST_TABLE, PlannerReads, keepSameRows, type ListName } from '@/lib/planner-reads';
import type { ViewUnit } from '@/rules/planner';

// What every planner screen reads: the person's library and campaigns, loaded
// once with their own sign-in (row-level security keeps each person to their
// own rows). After a change only the lists it can touch are read again
// (src/lib/planner-reads.ts).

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
export interface Camp { id: string; name: string; start_date: string; week_count: number; status: 'draft' | 'active' | 'finished' }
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
  /**
   * Reads again after a change: the lists the change was made to (what the database changes with them is
   * added here), or everything when none are named, as after a refused save, where the screen may be behind.
   */
  reload: (edited?: ListName[]) => Promise<void>;
  /** The account's "Show weights in" setting (Settings); read-only here. */
  view: ViewUnit;
  /** Shows a new account unit at once (the Show toggle saves it, then calls this). */
  applyUnit: (u: ViewUnit) => void;
  /** An exercise shown in the exercise panel wherever it appears. */
  panelId: string | null;
  showInPanel: (id: string | null) => void;
  /** Details was pressed on this page, so where no panel stands beside the page it opens over it. */
  panelOpen: boolean;
  /** Shows an exercise and opens the panel over the page if it has to; also closes it again (null). */
  openPanel: (id: string | null) => void;
  isAdmin: boolean;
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

export function PlannerProvider({ children, isAdmin = false }: { children: React.ReactNode; isAdmin?: boolean }) {
  const sb = browserClient();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [view, setAccountUnit] = useState<ViewUnit>('lb');
  const [panelId, setPanelId] = useState<string | null>(null);
  // Kept with the page it was opened on, so it never follows the person to another page.
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  useEffect(() => { setOpenOn(null); }, [path]);
  const openPanel = useCallback((id: string | null) => { if (id) setPanelId(id); setOpenOn(id ? path : null); }, [path]);

  const [reads] = useState(() => new PlannerReads());
  const userId = useRef('');

  const read = useCallback(async (edited?: ListName[]) => {
    const turn = reads.begin(edited, Date.now());
    const want = new Set(turn.lists);
    // Each list is read a page at a time (the database answers at most 1,000 rows
    // per request), in a fixed order, with the id as a tiebreaker so no row is
    // skipped or repeated between pages. A list not wanted answers null.
    const rows = async <T,>(list: ListName, ...order: string[]) => (want.has(list) ? readAllRows<T>((from, to) => {
      let q = sb.from(LIST_TABLE[list]).select(LIST_COLUMNS[list]);
      for (const o of [...order, 'id']) q = q.order(o);
      return q.range(from, to) as unknown as PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
    }) : null);
    const [auth, prof, terms, ex, alts, wk, items, camps, days, ovr, shifts, units] = await Promise.all([
      edited && userId.current ? null : sb.auth.getUser(),
      want.has('profile') ? sb.from('profiles').select(LIST_COLUMNS.profile).maybeSingle() : null,
      rows<Term>('terms', 'sort_order'),
      rows<Ex>('exercises', 'name'),
      rows<Alt>('alternates'),
      rows<Wk>('workouts', 'name'),
      rows<Item>('items', 'position'),
      rows<Camp>('campaigns', 'created_at'),
      rows<Day>('days'),
      rows<Ovr>('overrides'),
      rows<Shift>('shifts'),
      // No id column here: one row per exercise, so the exercise is the fixed order.
      want.has('entryUnits') ? readAllRows<{ exercise_id: string; unit: 'lb' | 'kg' }>((from, to) => sb.from('exercise_display_units').select('exercise_id, unit').order('exercise_id').range(from, to) as unknown as PromiseLike<{ data: { exercise_id: string; unit: 'lb' | 'kg' }[] | null; error: { message: string } | null }>) : null,
    ]);
    const bad = [prof, terms, ex, alts, wk, items, camps, days, ovr, shifts, units].find((r) => r?.error);
    if (bad?.error) { reads.failed(turn); setError(bad.error.message); return; }
    if (auth?.data.user) userId.current = auth.data.user.id;
    const show = new Set(reads.landed(turn));
    if (reads.settled) setError('');
    const profile = show.has('profile') ? (prof?.data as { time_zone?: string; totals_unit?: string } | null) : undefined;
    if (profile !== undefined) setAccountUnit(profile?.totals_unit === 'kg' ? 'kg' : 'lb');
    setData((was) => {
      const list = <T extends { id: string }>(name: ListName, r: { data: T[] | null } | null, before: T[] | undefined, fix: (row: T) => T = (row) => row) =>
        (show.has(name) ? keepSameRows(before, (r?.data ?? []).map(fix)) : before ?? []);
      return {
        userId: userId.current,
        timeZone: profile !== undefined ? profile?.time_zone ?? 'America/Denver' : was?.timeZone ?? 'America/Denver',
        terms: list('terms', terms, was?.terms),
        exercises: list('exercises', ex, was?.exercises, (e) => nums(e, ['work_seconds', 'rest_seconds', 'load_count'])),
        alternates: list('alternates', alts, was?.alternates),
        workouts: list('workouts', wk, was?.workouts),
        items: list('items', items, was?.items),
        campaigns: list('campaigns', camps, was?.campaigns),
        days: list('days', days, was?.days),
        overrides: list('overrides', ovr, was?.overrides, (o) => nums(o, ['weight_lb', 'weight_entered_value'])),
        shifts: list('shifts', shifts, was?.shifts),
        entryUnits: show.has('entryUnits') ? Object.fromEntries((units?.data ?? []).map((u) => [u.exercise_id, u.unit])) : was?.entryUnits ?? {},
      };
    });
  }, [sb, reads]);
  const reload = useCallback(async (edited?: ListName[]) => {
    await read(edited);
    // Changes made elsewhere (the phone, an accepted card) arrive with this, without holding up the edit.
    if (reads.fullReadDue(Date.now())) void read();
  }, [read, reads]);
  useEffect(() => { void read(); }, [read]);
  const applyUnit = useCallback((u: ViewUnit) => { reads.setHere('profile'); setAccountUnit(u); }, [reads]);

  const value = useMemo<Ctx>(() => ({ data, error, reload, view, applyUnit, panelId, showInPanel: setPanelId, panelOpen: openOn === path, openPanel, isAdmin }), [data, error, reload, view, applyUnit, panelId, openOn, path, openPanel, isAdmin]);
  return <PlannerCtx.Provider value={value}>{children}</PlannerCtx.Provider>;
}

/** Plain words for a database refusal. */
export function plainError(message: string): string {
  if (/exercises_live_name|duplicate key/i.test(message)) return 'That name is already used by another live exercise.';
  if (/superset/i.test(message)) return message.replace(/^.*?(Superset)/i, '$1');
  if (/used by an exercise/i.test(message)) return 'This value is used by an exercise. Archive it instead of deleting it.';
  return message;
}
