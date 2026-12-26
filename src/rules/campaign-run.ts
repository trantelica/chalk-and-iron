// Running a campaign (Nate, 27 Nov 2026): the Library holds a campaign's
// design; Active runs it. These are the plain words both screens use.

import { mondayOf } from './days';
import { campaignIsOver } from './planner';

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

/**
 * The date a campaign day's workout was done, or null if it was not: the day
 * itself when it was done then, otherwise the first date that counts.
 * `sessions` are that day's own finished workouts.
 */
export function doneOnDate(sessions: { local_date: string }[], dayDate: string, startDate: string): string | null {
  const dates = sessions.map((s) => s.local_date.slice(0, 10)).filter((d) => countsForDay(d, dayDate, startDate)).sort();
  return dates.includes(dayDate) ? dayDate : dates[0] ?? null;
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
 * newest draft is shown. This app has no queue: while another campaign still
 * has days left there is no button, and the line only says when it can be
 * started. Once the running campaign is past its last day (it stays running
 * until something ends it), Start today is offered, and starting ends the old
 * one, as the planner's Start does (Nate, 20 Dec, decision A).
 * `today` is the training day; `shifts` are the account's blank weeks.
 */
export function readyToStart(
  campaigns: { id: string; name: string; status: string; created_at: string; start_date?: string; week_count?: number }[],
  today: string,
  shifts: { campaign_id: string; blank_week_starts_on: string }[] = [],
): { draft: { id: string; name: string }; running: { id: string; name: string; over: boolean } | null } | null {
  const drafts = campaigns.filter((c) => c.status === 'draft').sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  if (!drafts.length) return null;
  const run = campaigns.find((c) => c.status === 'active');
  const blank = run ? shifts.filter((s) => s.campaign_id === run.id).map((s) => s.blank_week_starts_on.slice(0, 10)) : [];
  const over = !!run && !!run.start_date && !!run.week_count && campaignIsOver(today, run.start_date.slice(0, 10), run.week_count, blank);
  return { draft: { id: drafts[0].id, name: drafts[0].name }, running: run ? { id: run.id, name: run.name, over } : null };
}

/** Whether Home offers Start today: nothing runs, or what runs has had its last day. */
export const canStartToday = (running: { over: boolean } | null): boolean => !running || running.over;

/** The line on Home for a waiting campaign. */
export function readyLine(name: string, running: { name: string; over: boolean } | null): string {
  if (!running) return `${name} is ready.`;
  return running.over ? `${name} is ready. ${running.name} has had its last day.` : `${name} is ready. It can start after ${running.name} ends.`;
}

/** The question asked on Home before a waiting campaign starts today; `ends` names a campaign past its last day that this ends. */
export function startTodayQuestion(name: string, ends: string | null = null): string {
  return `Week 1 is this week. Start ${name}?${ends ? ` ${ends} has had its last day and will end.` : ''}`;
}
