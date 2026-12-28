// The feature introduction: the tour and tips (spec Section 5, "Feature
// introduction: the tour and tips", approved by Nate on 18 Dec; design
// Section 14). Pure code with no screens, storage or network:
//   * the tour's cards and the tips' words, in one place for the screens and
//     for Settings > Getting started > Tips;
//   * what the introduction shows now (which tour part, which one tip), from
//     the account's facts and the moment on the screen;
//   * how a mark (shown, Got it, used, Show the tour again) merges into what
//     is kept, the same way the database merges it, so a phone with marks
//     still waiting in its outbox decides as the account will.

import { trainingDay } from './days';
import type { Change, NewChange } from './sync';
import { NO_COACH, SETUP_DISMISSED, SETUP_STEPS } from './setup-steps';

// ---------------------------------------------------------------- the words

export type TourPart = 'tour_home' | 'tour_workout';
export const TOUR_PARTS: readonly TourPart[] = ['tour_home', 'tour_workout'];

export type TourCardId = 'today' | 'start_other' | 'coach_cards' | 'settings' | 'weight_reps' | 'dial' | 'workout_tab';
export interface TourCard { id: TourCardId; words: string; onlyWithCoach?: boolean }

/** Part 1, on Home, and part 2, at the first workout, in order. Each card points at its control. */
export const TOUR_CARDS: Record<TourPart, readonly TourCard[]> = {
  tour_home: [
    { id: 'today', words: "Your workout for today shows here. Tap Start when you're at the gym." },
    { id: 'start_other', words: 'Not on the plan today? Start any other workout here.' },
    { id: 'coach_cards', words: "Your coach's cards wait here. Accept or Decline each one.", onlyWithCoach: true },
    { id: 'settings', words: 'Change the look, alerts and more in Settings. This tour is there too.' },
  ],
  tour_workout: [
    { id: 'weight_reps', words: 'Set the weight and reps, then tap Log set.' },
    { id: 'dial', words: "After each set, your rest counts down here. Ready early? Just log your next set." },
    { id: 'workout_tab', words: 'Pull down Workout to see the whole workout, skip an exercise or change the order.' },
  ],
};

export type TipId =
  | 'set_details' | 'add_set' | 'tray' | 'swap' | 'stats' | 'break_superset' | 'pause'
  | 'gym_setup' | 'gym_check' | 'own_workout' | 'own_exercise' | 'planner' | 'coach' | 'cardio' | 'look';
export type Screen = 'home' | 'planner' | 'workout';

/** Where a tip's button goes. The phone never sends a person to a planner page directly. */
export type TipButton =
  | 'log_cardio' | 'open_settings' | 'open_my_coach' | 'use_on_computer' // the phone
  | 'set_up_my_gym' | 'check_my_gym' | 'open_library'; // the planner
export const TIP_BUTTON_LABEL: Record<TipButton, string> = {
  log_cardio: 'Log cardio', open_settings: 'Open Settings', open_my_coach: 'Open my coach', use_on_computer: 'Use it on a computer',
  set_up_my_gym: 'Set up my gym', check_my_gym: 'Check my gym', open_library: 'Open the Library',
};

export interface Tip {
  id: TipId;
  name: string;
  screens: readonly Screen[];
  words: string;
  /** The button beside Got it, by where the tip shows. None on the workout screen: its tips point at a control there. */
  button?: Partial<Record<'home' | 'planner', TipButton>>;
}

/** Every tip, in the spec's order, which is also their priority when two could show at once. */
export const TIPS: readonly Tip[] = [
  { id: 'set_details', name: 'Set details', screens: ['workout'],
    words: 'Tap a set to make it a warm-up. Tap ⋯ (or hold the set) for drop sets and how hard it felt.' },
  { id: 'add_set', name: 'Add a set', screens: ['workout'], words: 'One more? + Set adds a set for today only.' },
  { id: 'tray', name: 'Workout tray', screens: ['workout'], words: 'Pull down Workout to see every exercise, skip one or change the order.' },
  { id: 'swap', name: 'Swap', screens: ['workout'], words: 'Machine taken? Swap trades this exercise for another, today only.' },
  { id: 'stats', name: 'Stats', screens: ['workout'], words: "Stats shows this exercise's graph and your records." },
  { id: 'break_superset', name: 'Break superset', screens: ['workout'],
    words: "Can't do these back to back today? Break superset does them one at a time." },
  { id: 'pause', name: 'Pause', screens: ['workout'], words: 'Taking a break? Pause workout, in the Workout tray, stops the clocks.' },
  { id: 'gym_setup', name: 'Set up a gym', screens: ['home', 'planner'],
    words: 'Tell Chalk and Iron what your gym has: its machines, racks, benches and weights. Tell your coach ("My gym has…") and accept its card, or on a computer open the planner\'s Menu > Profile and gyms.',
    button: { home: 'open_my_coach', planner: 'set_up_my_gym' } },
  { id: 'gym_check', name: 'Check your gym', screens: ['home', 'planner'],
    words: "Does your gym's list match what's really there: its machines, racks, benches and weights? Fix it with your coach, or in the planner's Profile and gyms.",
    button: { home: 'open_my_coach', planner: 'check_my_gym' } },
  { id: 'own_workout', name: 'Your own workout', screens: ['home', 'planner'],
    words: "Building a workout is easiest on a computer, in the planner's Library. Or ask your coach for one.",
    button: { home: 'use_on_computer', planner: 'open_library' } },
  { id: 'own_exercise', name: 'Your own exercise', screens: ['home', 'planner'],
    words: "Have a new exercise you'd like to try? Ask your coach to add it to your library, or add it yourself in the planner's Library.",
    button: { home: 'open_my_coach', planner: 'open_library' } },
  { id: 'planner', name: 'The planner', screens: ['home'],
    words: 'On a computer, the planner builds workouts and campaigns and shows your history.',
    button: { home: 'use_on_computer' } },
  { id: 'coach', name: 'A coach', screens: ['home'], words: 'A coach in ChatGPT or Claude can plan your workouts. Set it up on a computer.',
    button: { home: 'use_on_computer' } },
  { id: 'cardio', name: 'Cardio', screens: ['home'], words: 'Walked, ran or biked? Tap Log cardio to keep it with your workouts.',
    button: { home: 'log_cardio' } },
  { id: 'look', name: 'The look', screens: ['home'], words: 'Try a new look: Settings has three skins and a choice of colors.',
    button: { home: 'open_settings' } },
];
export const TIP_IDS: readonly TipId[] = TIPS.map((t) => t.id);

/** Tips whose use the account's own records never show: the screens mark them "used". */
export const MARKED_WHEN_USED: readonly TipId[] = ['set_details', 'add_set', 'tray', 'stats', 'pause', 'planner', 'look'];

/** The planner's address, for Settings > Getting started > Use it on a computer and the planner tip's button. */
export const PLANNER_ADDRESS = 'https://chalkandiron.vercel.app/planner';
/** Coach setup's address, for the coach tip's Use it on a computer button (Nate, 20 Dec). */
export const COACH_SETUP_ADDRESS = 'https://chalkandiron.vercel.app/planner/coach-setup';

/** The address a tip's Use it on a computer button shows: Coach setup for the coach tip, the planner for the rest. */
export const computerAddress = (id: TipId) => (id === 'coach' ? COACH_SETUP_ADDRESS : PLANNER_ADDRESS);

// ---------------------------------------------------------------- the limits

/** No tips until this many workouts are finished, so tips start in the third. */
export const TIPS_AFTER_WORKOUTS = 2;
/** A tip left without Got it counts as done after showing this many times. */
export const MAX_SHOWINGS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- what is kept

export type IntroItem = TourPart | TipId;
export type IntroEvent = 'shown' | 'done' | 'used' | 'replay';

/** One row of intro_progress, with times in milliseconds. */
export interface Progress {
  shownCount: number;
  lastShownAt: number | null;
  doneAt: number | null;
  usedAt: number | null;
  replayAt: number | null;
}
export const NO_PROGRESS: Progress = { shownCount: 0, lastShownAt: null, doneAt: null, usedAt: null, replayAt: null };

/** Everything the introduction decides from: what the account's records show, and what is kept. */
export interface IntroFacts {
  /** When the account answered: a phone keeps the newer of two copies. */
  readAt: number;
  /**
   * On the phone's own copy only: when Show tips was last saved from this
   * phone (the account's time). Until an answer newer than this arrives, the
   * switch's setting wins over any older one, such as a page kept with no signal.
   */
  tipsSetAt?: number;
  joinedAt: number;
  timeZone: string;
  setupDone: readonly string[];
  tipsOn: boolean;
  skin: string;
  accent: string | null;
  /** Workouts finished with at least one set logged (not ended by a day sent from the planner). */
  finishedWorkouts: number;
  /** The ids of the latest finished workouts, so one finished offline is not counted twice. */
  latestFinished: readonly string[];
  gymsSaved: number;
  gymChanged: boolean;
  workoutAdded: boolean;
  exerciseAdded: boolean;
  swapped: boolean;
  brokeSuperset: boolean;
  cardioLogged: boolean;
  /** A coach has called the connector for this account. */
  coachUsed: boolean;
  progress: Partial<Record<IntroItem, Progress>>;
}

const ms = (v: unknown) => (v === null || v === undefined ? null : Date.parse(String(v)));

/** The facts from public.intro_facts()'s answer. */
export function factsFromRow(r: Record<string, unknown>): IntroFacts {
  const progress: IntroFacts['progress'] = {};
  for (const p of (r.progress as Record<string, unknown>[] | null) ?? []) {
    progress[p.item as IntroItem] = {
      shownCount: Number(p.shown_count ?? 0),
      lastShownAt: ms(p.last_shown_at),
      doneAt: ms(p.done_at),
      usedAt: ms(p.used_at),
      replayAt: ms(p.replay_at),
    };
  }
  return {
    readAt: ms(r.read_at) ?? 0,
    joinedAt: ms(r.joined_at) ?? 0,
    timeZone: String(r.time_zone ?? 'America/Denver'),
    setupDone: (r.setup_done as string[] | null) ?? [],
    tipsOn: r.tips_on !== false,
    skin: String(r.skin ?? 'chalk'),
    accent: (r.accent as string | null) ?? null,
    finishedWorkouts: Number(r.finished_workouts ?? 0),
    latestFinished: ((r.latest_finished as string[] | null) ?? []).map(String),
    gymsSaved: Number(r.gyms_saved ?? 0),
    gymChanged: r.gym_changed === true,
    workoutAdded: r.workout_added === true,
    exerciseAdded: r.exercise_added === true,
    swapped: r.swapped === true,
    brokeSuperset: r.broke_superset === true,
    cardioLogged: r.cardio_logged === true,
    coachUsed: r.coach_used === true,
    progress,
  };
}

/**
 * A mark merged into what is kept, exactly as app.intro_mark does it, so the
 * order marks arrive in never matters: the latest Got it, Done and Show the
 * tour again win, the earliest use wins, and each showing adds one.
 */
export function applyMark(p: Progress, event: IntroEvent, at: number): Progress {
  const later = (a: number | null) => (a === null ? at : Math.max(a, at));
  switch (event) {
    case 'shown': return { ...p, shownCount: p.shownCount + 1, lastShownAt: later(p.lastShownAt) };
    case 'done': return { ...p, doneAt: later(p.doneAt) };
    case 'used': return { ...p, usedAt: p.usedAt === null ? at : Math.min(p.usedAt, at) };
    case 'replay': return { ...p, replayAt: later(p.replayAt) };
  }
}

/** True when a tour part takes this mark; a tip takes shown, done and used. */
export const markAllowed = (item: IntroItem, event: IntroEvent) =>
  (TOUR_PARTS as readonly string[]).includes(item) ? event === 'done' || event === 'replay' : event !== 'replay';

/**
 * The change that records a mark. On the phone it goes into the outbox, so it
 * is kept on the phone the moment it is made and sent with everything else
 * once there is a connection; the planner sends it at once. It is never
 * folded into an earlier one: each showing counts.
 */
export function introChange(item: IntroItem, event: IntroEvent, at: number): NewChange {
  if (!markAllowed(item, event)) throw new Error(`${item} cannot be marked ${event}.`);
  return { kind: 'intro.mark', data: { item, event, at: new Date(at).toISOString() } };
}

/**
 * The facts with the workouts finished on this phone that the account has not
 * received yet: a finished workout with a set logged (an exercise left done;
 * one with no sets is left skipped). Each counts once, however often this is
 * applied, as its id joins latestFinished.
 */
export function pendingWorkouts(f: IntroFacts, queue: readonly Pick<Change, 'kind' | 'data'>[]): IntroFacts {
  const seen = new Set(f.latestFinished);
  const added: string[] = [];
  for (const c of queue) {
    if (c.kind !== 'session.put') continue;
    const s = (c.data.session ?? {}) as { id?: string; status?: string; finish_reason?: string };
    const done = ((c.data.exercises as { state?: string }[] | undefined) ?? []).some((x) => x.state === 'done');
    if (s.id && s.status === 'finished' && s.finish_reason !== 'replaced' && done && !seen.has(s.id)) {
      seen.add(s.id);
      added.push(s.id);
    }
  }
  return added.length ? { ...f, finishedWorkouts: f.finishedWorkouts + added.length, latestFinished: [...f.latestFinished, ...added] } : f;
}

/** The facts with these marks merged in (apply each mark once only: a showing adds one each time). */
export function withMarks(f: IntroFacts, marks: readonly { item: IntroItem; event: IntroEvent; at: number }[]): IntroFacts {
  if (!marks.length) return f;
  const progress = { ...f.progress };
  for (const m of marks) progress[m.item] = applyMark(progress[m.item] ?? NO_PROGRESS, m.event, m.at);
  return { ...f, progress };
}

/**
 * The phone's own copy with Show tips as the account just saved it (Settings >
 * Getting started), at `at` (the account's time of the save). See phoneFacts.
 */
export const withTipsOn = (f: IntroFacts, on: boolean, at: number): IntroFacts =>
  ({ ...f, tipsOn: on, tipsSetAt: Math.max(at, f.tipsSetAt ?? 0) });

/** The introduction's marks still waiting in an outbox. */
export const queuedMarks = (queue: readonly Pick<Change, 'kind' | 'data'>[]) =>
  queue.filter((c) => c.kind === 'intro.mark')
    .map((c) => ({ item: c.data.item as IntroItem, event: c.data.event as IntroEvent, at: ms(c.data.at) ?? 0 }));

/**
 * The facts the account just answered with, as they will be once the
 * changes still waiting on this phone are sent: its marks, and workouts
 * finished offline.
 */
export const withPending = (f: IntroFacts, queue: readonly Pick<Change, 'kind' | 'data'>[]) =>
  withMarks(pendingWorkouts(f, queue), queuedMarks(queue));

/**
 * The facts a phone decides from (src/lib/intro-phone.ts). `fresh` is what
 * the page loaded from the account, or null; `mine` is the phone's own copy:
 * the newest answer it had, with every mark made on it since. The newer wins,
 * so a page shown from the phone's kept copy with no signal never brings back
 * a tip already dismissed. Show tips, switched on this phone, likewise wins
 * over any answer read before the switch. Null when there is neither: show nothing.
 */
export function phoneFacts(fresh: IntroFacts | null, mine: IntroFacts | null, queue: readonly Pick<Change, 'kind' | 'data'>[]): IntroFacts | null {
  // The account's answer has every mark already sent; add the ones still waiting.
  if (fresh && (!mine || fresh.readAt > mine.readAt)) {
    const f = withPending(fresh, queue);
    // Show tips was switched on this phone after that answer was read (a page kept from
    // before the switch): the switch wins until an answer newer than the switch arrives.
    return mine?.tipsSetAt !== undefined && mine.tipsSetAt >= fresh.readAt
      ? { ...f, tipsOn: mine.tipsOn, tipsSetAt: mine.tipsSetAt } : f;
  }
  // The phone's own copy has its marks already; add workouts finished since it was kept.
  return mine ? pendingWorkouts(mine, queue) : null;
}

// ---------------------------------------------------------------- deciding

/** True when Home's Get set up panel is finished or hidden (src/components/setup-panel.tsx). */
export function setupClosed(kept: readonly string[]): boolean {
  if (kept.includes(SETUP_DISMISSED)) return true;
  const noCoach = kept.includes(NO_COACH);
  return SETUP_STEPS.every((s) => kept.includes(s) || (noCoach && (s === 'coach' || s === 'plan')));
}

/** A coach is connected, as far as the account knows: one has called it, or Get set up saw one. */
export const coachConnected = (f: IntroFacts) => f.coachUsed || f.setupDone.includes('coach');

const prog = (f: IntroFacts, item: IntroItem) => f.progress[item] ?? NO_PROGRESS;

/** A tour part waits to be shown: never finished or skipped, or Show the tour again since. */
export function tourWaiting(f: IntroFacts, part: TourPart): boolean {
  const p = prog(f, part);
  return p.doneAt === null || (p.replayAt !== null && p.replayAt > p.doneAt);
}
const replayAsked = (f: IntroFacts, part: TourPart) => {
  const p = prog(f, part);
  return p.replayAt !== null && (p.doneAt === null || p.replayAt > p.doneAt);
};

/** True when the account's own records show the tip's feature was used. */
function usedInRecords(f: IntroFacts, tip: TipId): boolean {
  switch (tip) {
    case 'swap': return f.swapped;
    case 'break_superset': return f.brokeSuperset;
    case 'gym_setup': return f.gymsSaved > 0;
    case 'gym_check': return f.gymChanged;
    case 'own_workout': return f.workoutAdded;
    case 'own_exercise': return f.exerciseAdded;
    case 'coach': return coachConnected(f) || f.setupDone.includes(NO_COACH);
    case 'cardio': return f.cardioLogged;
    case 'look': return f.skin !== 'chalk' || f.accent !== null;
    default: return false;
  }
}

/** A tip is done: Got it, its feature used (marked or in the records), or shown three times. */
export function tipDone(f: IntroFacts, tip: TipId): boolean {
  const p = prog(f, tip);
  return p.doneAt !== null || p.usedAt !== null || p.shownCount >= MAX_SHOWINGS || usedInRecords(f, tip);
}

/** True when any tip has shown on this training day (the day rolls over at 3:00 am in the account's time zone). */
export function tipShownToday(f: IntroFacts, now: number): boolean {
  const today = trainingDay(new Date(now), f.timeZone);
  return TIP_IDS.some((t) => {
    const at = prog(f, t).lastShownAt;
    return at !== null && trainingDay(new Date(at), f.timeZone) === today;
  });
}

/** What the workout screen knows at this moment. Each "moment" stays true for as long as it lasts on screen. */
export interface WorkoutMoment {
  screen: 'workout';
  /** A tour card or tip has already shown during this visit to the screen. */
  shownThisVisit: boolean;
  keypadOpen: boolean;
  restRunning: boolean;
  /** An exercise waits for Start exercise, or sets are under way (between sets), or anything else (a sheet open, the summary). */
  phase: 'waiting_start' | 'between_sets' | 'other';
  /** Sets logged in this workout so far. */
  setsLogged: number;
  /** The set list shows. */
  setListShowing: boolean;
  /** The current exercise's last planned set is logged. */
  lastPlannedSetLogged: boolean;
  /** Exercises in this workout. */
  exerciseCount: number;
  /** The person has just skipped an exercise (until the next one is started). */
  justSkipped: boolean;
  /** Earlier workouts with the current exercise in them. */
  earlierWorkoutsOfExercise: number;
  /** A superset is on screen. */
  supersetOnScreen: boolean;
  /** The person has come back to the workout after this many minutes away from the app (0 if not). */
  minutesAway: number;
}
export interface PageMoment {
  screen: 'home' | 'planner';
  shownThisVisit: boolean;
}
export type Moment = WorkoutMoment | PageMoment;

export interface IntroNow {
  /** The tour part to play now, with its cards (Input from Coach only with a coach connected). */
  tour: null | { part: TourPart; cards: readonly TourCard[] };
  /** The one tip to show now. */
  tip: TipId | null;
}

/** The tour part that plays now, if any. The tour is not a tip and is not held back by the tips' limits. */
function tourNow(f: IntroFacts, m: Moment): IntroNow['tour'] {
  if (m.shownThisVisit) return null;
  if (m.screen === 'home') {
    if (!tourWaiting(f, 'tour_home') || !setupClosed(f.setupDone)) return null;
    const coach = coachConnected(f);
    return { part: 'tour_home', cards: TOUR_CARDS.tour_home.filter((c) => !c.onlyWithCoach || coach) };
  }
  if (m.screen === 'workout') {
    // The first workout, or the next one after Show the tour again; before any set, while the first exercise waits.
    if (!tourWaiting(f, 'tour_workout')) return null;
    if (f.finishedWorkouts > 0 && !replayAsked(f, 'tour_workout')) return null;
    if (m.phase !== 'waiting_start' || m.setsLogged > 0 || m.keypadOpen) return null;
    return { part: 'tour_workout', cards: TOUR_CARDS.tour_workout };
  }
  return null;
}

/** The moment each tip helps (the spec's "When"). */
export function tipMoment(f: IntroFacts, tip: TipId, m: Moment, now: number): boolean {
  const days = (now - f.joinedAt) / DAY_MS;
  const n = f.finishedWorkouts;
  if (m.screen === 'workout') {
    switch (tip) {
      case 'set_details': return m.setListShowing;
      case 'add_set': return m.lastPlannedSetLogged;
      case 'tray': return m.exerciseCount >= 4;
      case 'swap': return m.justSkipped;
      case 'stats': return m.earlierWorkoutsOfExercise >= 3;
      case 'break_superset': return m.supersetOnScreen;
      case 'pause': return m.minutesAway >= 10;
      default: return false;
    }
  }
  switch (tip) {
    case 'gym_setup': return days >= 3 || n >= 1;
    case 'gym_check': return n >= 3 && f.gymsSaved > 0;
    case 'own_workout': return n >= 5 || days >= 14;
    case 'own_exercise': return n >= 10;
    case 'planner': return days >= 7;
    case 'coach': return days >= 7;
    case 'cardio': return n >= 5;
    case 'look': return n >= 3;
    default: return false;
  }
}

/**
 * What the introduction shows now on this screen: a tour part, or at most one
 * tip, or nothing. A tip shows only:
 *   * with Show tips on, once two workouts are finished;
 *   * if no tour part plays and nothing has shown in this visit;
 *   * if no tip has shown today, on the phone or in the planner;
 *   * on the workout screen, never while the keypad is open or rest counts
 *     down: only while an exercise waits for Start exercise or between sets;
 *   * if it is not done (Got it, used, or shown three times) and its moment has come.
 * When two could show, the first in the spec's table wins.
 */
export function introNow(f: IntroFacts, m: Moment, now: number): IntroNow {
  const tour = tourNow(f, m);
  if (tour) return { tour, tip: null };
  if (m.shownThisVisit || !f.tipsOn || f.finishedWorkouts < TIPS_AFTER_WORKOUTS || tipShownToday(f, now)) return { tour: null, tip: null };
  if (m.screen === 'workout' && (m.keypadOpen || m.restRunning || m.phase === 'other')) return { tour: null, tip: null };
  const tip = TIPS.find((t) => t.screens.includes(m.screen) && !tipDone(f, t.id) && tipMoment(f, t.id, m, now));
  return { tour: null, tip: tip?.id ?? null };
}

/** The tip's words and button for a screen. */
export function tipFor(id: TipId, screen: Screen): { words: string; button: TipButton | null } {
  const t = TIPS.find((x) => x.id === id)!;
  return { words: t.words, button: screen === 'workout' ? null : t.button?.[screen] ?? null };
}
