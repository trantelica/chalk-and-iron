// Running a campaign (Nate, 27 Nov 2026): the Library holds a campaign's
// design; Active runs it. These are the plain words both screens use.

import { mondayOf } from './days';

/**
 * The one rule for whether a finished workout marks a campaign day Done (and
 * so not Missed). Home, Today, the planner and the coach's tools all use it.
 * A workout counts only if it is of THIS run: logged on or after the run's
 * start date, and not before the Monday of the day's own week. A workout
 * pulled a few days early within its week still counts, and a missed one made
 * up on a later day counts; a workout logged in an earlier run, on a date that
 * falls after this run's start but before the day's week, does not (a campaign
 * started again keeps its day rows, so the old workouts still point at them).
 * `dayDate` is the day's calendar date in this run (after any shift).
 */
export function countsForDay(sessionDate: string, dayDate: string, startDate: string): boolean {
  const s = sessionDate.slice(0, 10);
  const from = mondayOf(dayDate) > startDate.slice(0, 10) ? mondayOf(dayDate) : startDate.slice(0, 10);
  return s >= from;
}

const pretty = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** The plain status line under a campaign in the Library. `updatedAt` is when a finished campaign was last changed, which is when it ended. */
export function campaignStatusLine(c: { status: string; start_date: string; updated_at?: string }, timeZone: string): string {
  if (c.status === 'active') return `Running since ${pretty(c.start_date.slice(0, 10))}`;
  if (c.status === 'finished') {
    const ended = c.updated_at ? new Date(c.updated_at).toLocaleDateString('en-CA', { timeZone }) : '';
    return ended ? `Finished on ${pretty(ended)}` : 'Finished';
  }
  return 'Draft';
}

/** The question asked before a campaign starts. A finished one starts a new run with no overrides from the last. */
export function startQuestion(name: string, startDate: string, endsOther: string | null, freshRun: boolean): string {
  return `Start "${name}" on ${pretty(startDate)}?${freshRun ? ' It runs again from the workouts\' own sets and reps: the last run\'s changes are not kept.' : ''}${endsOther ? ` "${endsOther}" is running now and will end.` : ''} Your past workouts stay in History.`;
}
