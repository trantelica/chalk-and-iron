// Which of the planner's lists to read again after an edit (23 Dec). The planner
// used to read the whole library after every change; now it reads only the lists
// the change can touch, and the whole library again at most once a minute, so a
// change made on the phone or by an accepted card still arrives.

/** Each list the planner holds, and the database table it comes from. */
export const LIST_TABLE = {
  profile: 'profiles',
  terms: 'vocabulary_terms',
  exercises: 'exercises',
  alternates: 'exercise_alternates',
  workouts: 'workouts',
  items: 'workout_items',
  campaigns: 'campaigns',
  days: 'campaign_days',
  overrides: 'campaign_day_overrides',
  shifts: 'campaign_shifts',
  entryUnits: 'exercise_display_units',
} as const;
export type ListName = keyof typeof LIST_TABLE;
export const ALL_LISTS = Object.keys(LIST_TABLE) as ListName[];

/** The columns of each list the planner reads. */
export const LIST_COLUMNS: Record<ListName, string> = {
  profile: 'time_zone, totals_unit',
  terms: 'id, kind, name, parent_id, sort_order, archived_at',
  exercises: 'id, name, muscle_group_id, focus_id, equipment_id, default_unit, work_seconds, rest_seconds, note, assisted, load_count, created_via, archived_at, is_cardio',
  alternates: 'id, exercise_id, tier, name, alternate_exercise_id',
  workouts: 'id, name, archived_at',
  items: 'id, workout_id, position, exercise_id, sets, reps, rest_seconds, superset_letter, minutes, distance, distance_unit, calories',
  campaigns: 'id, name, start_date, week_count, status',
  days: 'id, campaign_id, week, weekday, workout_id',
  overrides: 'id, campaign_day_id, workout_item_id, exercise_id, sets, reps, weight_lb, weight_entered_value, weight_entered_unit, rest_seconds, minutes, distance, distance_unit, calories',
  shifts: 'id, campaign_id, blank_week_starts_on',
  entryUnits: 'exercise_id, unit',
};

/**
 * Lists the database itself changes when a list is edited, beyond the list named:
 * a removed workout row or campaign day takes its overrides with it, a day given
 * another workout loses them, and saving a workout can set a day's sets to keep a
 * superset even. `tests/db/planner-reads.test.ts` checks this against the database.
 */
export const ALSO_CHANGES: Partial<Record<ListName, ListName[]>> = {
  items: ['overrides'],
  days: ['overrides'],
};

/** How long the planner goes on reading only what it changed before it reads everything once more. */
export const FULL_READ_EVERY_MS = 60_000;

export interface Read { turn: number; lists: ListName[] }

/**
 * Keeps overlapping reads straight. Reads can finish in any order, so each list
 * takes only the newest read that covers it; and a list whose read failed is
 * read again with the next one, whatever that one is for.
 */
export class PlannerReads {
  private turn = 0;
  private shown = new Map<ListName, number>();
  private owed = new Set<ListName>();
  private fullAt = Number.NEGATIVE_INFINITY;
  private loaded = false;

  /** Starts a read of the lists an edit touched, or of everything when none are named. */
  begin(edited: ListName[] | undefined, now: number): Read {
    // Until the library has been read once there is nothing to add to, so any read is a full one.
    const part = edited && this.loaded ? edited : null;
    if (!part) this.fullAt = now;
    const want = new Set(part ? [...part, ...part.flatMap((l) => ALSO_CHANGES[l] ?? []), ...this.owed] : ALL_LISTS);
    return { turn: ++this.turn, lists: ALL_LISTS.filter((l) => want.has(l)) };
  }
  /** A read came back whole: the lists to show from it (not those a newer read has already shown). */
  landed(read: Read): ListName[] {
    if (read.lists.length === ALL_LISTS.length) this.loaded = true;
    const fresh = read.lists.filter((l) => read.turn > (this.shown.get(l) ?? 0));
    for (const l of fresh) { this.shown.set(l, read.turn); this.owed.delete(l); }
    return fresh;
  }
  /** A read failed: nothing from it is shown, and its lists are owed unless a newer read has shown them. */
  failed(read: Read): void {
    for (const l of read.lists) if (read.turn > (this.shown.get(l) ?? 0)) this.owed.add(l);
  }
  /** A value was changed on the screen itself: any read already on its way is older than it. */
  setHere(list: ListName): void { this.shown.set(list, ++this.turn); }
  /** Nothing is owed, so an earlier error no longer applies. */
  get settled(): boolean { return this.owed.size === 0; }
  fullReadDue(now: number): boolean { return now - this.fullAt >= FULL_READ_EVERY_MS; }
}

/**
 * A list just read, holding on to the row objects already shown where nothing in
 * them changed, so the screen redraws only the rows that did.
 */
export function keepSameRows<T extends { id: string }>(before: T[] | undefined, after: T[]): T[] {
  if (!before) return after;
  const old = new Map(before.map((r) => [r.id, r]));
  const same = (a: T, b: T) => {
    const keys = Object.keys(b) as (keyof T)[];
    return keys.length === Object.keys(a).length && keys.every((k) => Object.is(a[k], b[k]));
  };
  const next = after.map((r) => { const o = old.get(r.id); return o && same(o, r) ? o : r; });
  return next.length === before.length && next.every((r, i) => r === before[i]) ? before : next;
}
