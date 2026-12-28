// Usage on the Admin page (Nate, 28 Dec 2026; design Section 17): when a use is
// noted, and how the figures read.

/** A person's use is noted at most this often. */
export const USE_EVERY_MS = 10 * 60 * 1000;

export interface LastUse { person: string; at: number }

/** Only the app itself counts: the phone screens and the planner, not joining or signing in. */
export function countsAsUse(path: string): boolean {
  return /^\/(app|planner)(\/|$)/.test(path);
}

/** True for a first use, another person on the same browser, or ten minutes after the last note. */
export function isDue(last: LastUse | null, person: string, now: number): boolean {
  return !last || last.person !== person || now - last.at >= USE_EVERY_MS;
}

/** One account's figures, as the database's admin_usage gives them. */
export interface Usage {
  id: string;
  last_used_at: string | null;
  days_used_30: number;
  sign_ins: number;
  workouts: number;
  workouts_30: number;
  last_workout_on: string | null;
}

const NONE = '–';

/** What the Admin page shows for one account. A dash means nothing is recorded yet. */
export function usageCells(u: Usage | undefined, locale?: string, timeZone?: string) {
  return {
    lastUsed: u?.last_used_at ? new Date(u.last_used_at).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone }) : NONE,
    daysUsed: u?.last_used_at ? String(u.days_used_30) : NONE,
    signIns: u?.last_used_at ? String(u.sign_ins) : NONE,
    workouts: u ? String(u.workouts) : NONE,
    workouts30: u ? String(u.workouts_30) : NONE,
    // A training day is a plain date: read in UTC so no time zone can move it.
    lastWorkout: u?.last_workout_on ? new Date(`${u.last_workout_on}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: 'medium', timeZone: 'UTC' }) : NONE,
  };
}
