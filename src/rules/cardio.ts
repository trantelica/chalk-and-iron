// Cardio (spec Section 2, "Other" and "Records, stats and graph"; Nate, 30 Nov
// 2026; design Section 2, stage 5B). Plain functions and types shared by the
// phone, the planner and the coach's tools.
//
// A cardio exercise is marked `is_cardio` in the library (screens show it with
// a heart). Inside a workout it is a cardio row: planned as minutes, with
// distance and calories both optional, and logged the same way. Its time
// budget is the minutes, it counts toward efficiency like any exercise, and it
// never counts toward weight volume. Cardio logged on its own and cardio rows
// logged in a workout make one list (`cardio_entries` in the account).

export type DistanceUnit = 'mi' | 'km' | 'm';
export const DISTANCE_UNITS: readonly DistanceUnit[] = ['mi', 'km', 'm'];

/** What a cardio row plans: minutes, with distance and calories if wanted. */
export interface CardioPlan {
  minutes: number;
  distance: number | null;
  distanceUnit: DistanceUnit | null;
  calories: number | null;
}

/** What was done: the time, with distance and calories if given. */
export interface CardioLog {
  seconds: number;
  distance: number | null;
  distanceUnit: DistanceUnit | null;
  calories: number | null;
}

export type CardioRecordType = 'longest_time' | 'longest_distance' | 'most_calories';
export const CARDIO_RECORDS: readonly CardioRecordType[] = ['longest_time', 'longest_distance', 'most_calories'];

/** The limits the account holds (supabase/migrations/20261202000200_cardio.sql). */
export const CARDIO_LIMITS = { minMinutes: 1, maxMinutes: 240, maxSeconds: 86400, minCalories: 1, maxCalories: 10000 } as const;

/** A cardio exercise added with no plan (an ad-hoc add or a swap-in): this build's own default. */
export const DEFAULT_CARDIO_MINUTES = 10;

export const defaultCardioPlan = (minutes = DEFAULT_CARDIO_MINUTES): CardioPlan => ({ minutes, distance: null, distanceUnit: null, calories: null });

/** A cardio row's time budget, in seconds: its minutes. */
export const cardioBudget = (p: CardioPlan) => p.minutes * 60;

const METRES: Record<DistanceUnit, number> = { mi: 1609.344, km: 1000, m: 1 };
/** A distance in metres, for comparing distances given in different units. */
export const metres = (distance: number | null, unit: DistanceUnit | null): number | null =>
  distance === null || unit === null ? null : distance * METRES[unit];

/** The planned log, as the phone pre-fills it: the planned minutes, distance and calories. */
export const logFromPlan = (p: CardioPlan): CardioLog => ({ seconds: p.minutes * 60, distance: p.distance, distanceUnit: p.distanceUnit, calories: p.calories });

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const unitOf = (v: unknown): DistanceUnit | null => (DISTANCE_UNITS.includes(v as DistanceUnit) ? (v as DistanceUnit) : null);

/** A cardio plan from a row of the account ({ minutes, distance, distance_unit, calories }), or null for a lifting row. */
export function planFromRow(r: { minutes?: unknown; distance?: unknown; distance_unit?: unknown; calories?: unknown } | null | undefined): CardioPlan | null {
  const minutes = num(r?.minutes);
  if (minutes === null) return null;
  const distance = num(r?.distance);
  const distanceUnit = distance === null ? null : unitOf(r?.distance_unit);
  return { minutes, distance: distanceUnit ? distance : null, distanceUnit, calories: num(r?.calories) };
}

/** A cardio plan as the account's row fields. */
export const planRow = (p: CardioPlan) => ({
  minutes: p.minutes, distance: p.distance, distance_unit: p.distance === null ? null : p.distanceUnit, calories: p.calories,
});

/** A cardio log from a row of the account ({ duration_seconds, distance, distance_unit, calories }), or null for a lifting set. */
export function logFromRow(r: { duration_seconds?: unknown; distance?: unknown; distance_unit?: unknown; calories?: unknown } | null | undefined): CardioLog | null {
  const seconds = num(r?.duration_seconds);
  if (seconds === null) return null;
  const distance = num(r?.distance);
  const distanceUnit = distance === null ? null : unitOf(r?.distance_unit);
  return { seconds, distance: distanceUnit ? distance : null, distanceUnit, calories: num(r?.calories) };
}

/**
 * A campaign day's cardio plan (Nate, 3 Dec 2026). A day that changes a cardio
 * row holds that day's whole cardio plan: its minutes, always, with its own
 * distance and calories, empty meaning none that day. A day with no minutes
 * changes nothing about the cardio and keeps the workout row's plan.
 */
export function overridePlan(base: CardioPlan, o: { minutes?: unknown; distance?: unknown; distance_unit?: unknown; calories?: unknown } | null | undefined): CardioPlan {
  const minutes = num(o?.minutes);
  if (!o || minutes === null) return base;
  const distance = num(o.distance);
  const unit = unitOf(o.distance_unit);
  return { minutes, distance: distance !== null && unit ? distance : null, distanceUnit: distance !== null && unit ? unit : null, calories: num(o.calories) };
}

const trim = (n: number) => String(Math.round(n * 100) / 100);

/** "20 min · 3 km · 250 kcal", for a plan or a log. */
export function cardioText(x: CardioPlan | CardioLog): string {
  const time = 'minutes' in x ? `${x.minutes} min` : timeText(x.seconds);
  return [time, x.distance !== null && x.distanceUnit ? `${trim(x.distance)} ${x.distanceUnit}` : null, x.calories !== null ? `${x.calories} kcal` : null]
    .filter(Boolean).join(' · ');
}

/** "32:10" or "1:05:00" for a logged time. */
export function timeText(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

/** Why a cardio plan is out of range, or null when it is fine. */
export function cardioPlanProblem(p: CardioPlan): string | null {
  if (!Number.isInteger(p.minutes) || p.minutes < CARDIO_LIMITS.minMinutes || p.minutes > CARDIO_LIMITS.maxMinutes) return 'Minutes are a whole number from 1 to 240.';
  if (p.distance !== null && (!(p.distance > 0) || !p.distanceUnit)) return 'A distance is a number above 0, in mi, km or m.';
  if (p.calories !== null && (!Number.isInteger(p.calories) || p.calories < 1 || p.calories > CARDIO_LIMITS.maxCalories)) return 'Calories are a whole number from 1 to 10,000.';
  return null;
}

/** Why a cardio log is out of range, or null when it is fine. */
export function cardioLogProblem(l: CardioLog): string | null {
  if (!Number.isFinite(l.seconds) || l.seconds < 1 || l.seconds > CARDIO_LIMITS.maxSeconds) return 'The time is from 1 second to 24 hours.';
  if (l.distance !== null && (!(l.distance > 0) || !l.distanceUnit)) return 'A distance is a number above 0, in mi, km or m.';
  if (l.calories !== null && (!Number.isInteger(l.calories) || l.calories < 1 || l.calories > CARDIO_LIMITS.maxCalories)) return 'Calories are a whole number from 1 to 10,000.';
  return null;
}

// ---------------------------------------------------------------- records

/** One cardio entry, for records: from a workout or logged on its own. */
export interface CardioFacts {
  id: string;
  /** Training day, 2026-11-17. Sorting by (day, order) gives "earlier". */
  day: string;
  order: number;
  log: CardioLog;
}

const valueOf = (t: CardioRecordType, l: CardioLog): number | null =>
  t === 'longest_time' ? l.seconds : t === 'longest_distance' ? metres(l.distance, l.distanceUnit) : l.calories;

/**
 * Which cardio records a new entry earns (spec Section 2): longest time,
 * longest distance and most calories, each only from entries that have that
 * number. It must strictly beat every entry before it (a tie is not a record),
 * and none is given on the first day the exercise was done, as for lifts.
 */
export function cardioRecordsEarned(prior: CardioFacts[], next: CardioFacts): CardioRecordType[] {
  if (!prior.some((p) => p.day !== next.day)) return [];
  const out: CardioRecordType[] = [];
  for (const t of CARDIO_RECORDS) {
    const v = valueOf(t, next.log);
    if (v === null) continue;
    const best = prior.map((p) => valueOf(t, p.log)).filter((x): x is number => x !== null);
    if (!best.length || best.every((b) => v > b)) out.push(t);
  }
  return out;
}

export interface CardioRecordEntry { log: CardioLog; day: string; id: string }

/** The current cardio records. A tie moves the record to the latest entry, as for lifts. */
export function currentCardioRecords(entries: CardioFacts[]): Partial<Record<CardioRecordType, CardioRecordEntry>> {
  const ordered = entries.slice().sort((a, b) => (a.day === b.day ? a.order - b.order : a.day < b.day ? -1 : 1));
  const out: Partial<Record<CardioRecordType, CardioRecordEntry>> = {};
  for (const t of CARDIO_RECORDS) {
    for (const e of ordered) {
      const v = valueOf(t, e.log);
      if (v === null) continue;
      const cur = out[t];
      if (!cur || v >= (valueOf(t, cur.log) as number)) out[t] = { log: e.log, day: e.day, id: e.id };
    }
  }
  return out;
}

export const NO_CONNECTION = "No connection. Cardio saves only when you're online: try again when you have signal.";
/** The text the browser gives when a request never reached the server. */
export const isNetworkFailure = (message: string) => /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(message);
