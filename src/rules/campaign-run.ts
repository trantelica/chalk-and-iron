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

/** The plain status line under a campaign in the Library. */
export function campaignStatusLine(c: { status: string; start_date: string }): string {
  if (c.status === 'active') return `Running since ${pretty(c.start_date.slice(0, 10))}`;
  // Plain "Finished": editing a finished campaign changes updated_at, so no end date is shown (Nate, 5 Dec).
  if (c.status === 'finished') return 'Finished';
  return 'Draft';
}

/** The question asked before a campaign starts. A finished one starts a new run with no overrides from the last. */
export function startQuestion(name: string, startDate: string, endsOther: string | null, freshRun: boolean): string {
  return `Start "${name}" on ${pretty(startDate)}?${freshRun ? ' It runs again from the workouts\' own sets and reps: the last run\'s changes are not kept.' : ''}${endsOther ? ` "${endsOther}" is running now and will end.` : ''} Your past workouts stay in History.`;
}

/**
 * What Home says about a campaign waiting to start (Nate, 17 Dec): only the
 * newest draft is shown. With one already running there is no button: this
 * app has no queue, so the line only says when it can be started.
 */
export function readyToStart(
  campaigns: { id: string; name: string; status: string; created_at: string }[],
): { draft: { id: string; name: string }; runningName: string | null } | null {
  const drafts = campaigns.filter((c) => c.status === 'draft').sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  if (!drafts.length) return null;
  const run = campaigns.find((c) => c.status === 'active');
  return { draft: { id: drafts[0].id, name: drafts[0].name }, runningName: run ? run.name : null };
}

/** The line on Home for a waiting campaign. */
export function readyLine(name: string, runningName: string | null): string {
  return runningName ? `${name} is ready. It can start after ${runningName} ends.` : `${name} is ready.`;
}

/** The question asked on Home before a waiting campaign starts today. */
export function startTodayQuestion(name: string): string {
  return `Week 1 is this week. Start ${name}?`;
}
