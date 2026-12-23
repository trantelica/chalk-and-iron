// The feature introduction's rules (spec Section 5, "Feature introduction:
// the tour and tips"; spec Section 8, "Feature introduction"; design Section 14).
import { describe, expect, it } from 'vitest';
import {
  applyMark, factsFromRow, introChange, introNow, markAllowed, MAX_SHOWINGS, NO_PROGRESS, pendingWorkouts, phoneFacts,
  queuedMarks, setupClosed, tipDone, tipFor, TIPS, TIP_IDS, TOUR_CARDS, withMarks, withPending, withTipsOn,
  type IntroEvent, type IntroFacts, type IntroItem, type PageMoment, type Progress, type TipId, type WorkoutMoment,
} from '@/rules/intro';
import { enqueue, type Change, type NewChange } from '@/rules/sync';

const DAY = 24 * 60 * 60 * 1000;
// 20 Dec 2026, 6 pm in Denver (UTC-7): a training day of 2026-12-20.
const NOW = Date.parse('2026-12-21T01:00:00Z');
const SETUP = ['home_screen', 'notifications', 'coach', 'plan'];

/** A new account that joined 30 days ago, finished Get set up, and has never seen anything. */
function facts(over: Partial<IntroFacts> = {}): IntroFacts {
  return {
    readAt: NOW - 60_000, joinedAt: NOW - 30 * DAY, timeZone: 'America/Denver', setupDone: SETUP, tipsOn: true,
    skin: 'chalk', accent: null, finishedWorkouts: 0, latestFinished: [], gymsSaved: 0, gymChanged: false,
    workoutAdded: false, exerciseAdded: false, swapped: false, brokeSuperset: false, cardioLogged: false, coachUsed: false,
    progress: {}, ...over,
  };
}
const done = (at = NOW - 40 * DAY): Progress => ({ ...NO_PROGRESS, doneAt: at });
/** Both tour parts finished, so only tips are left. */
const toured = (over: Partial<IntroFacts> = {}) => facts({ ...over, progress: { tour_home: done(), tour_workout: done(), ...over.progress } });
/** Every tip except these marked done with Got it. */
const onlyTips = (keep: TipId[], over: Partial<IntroFacts> = {}) => {
  const progress: IntroFacts['progress'] = { tour_home: done(), tour_workout: done() };
  for (const t of TIP_IDS) if (!keep.includes(t)) progress[t] = done();
  return facts({ ...over, progress: { ...progress, ...over.progress } });
};

const home: PageMoment = { screen: 'home', shownThisVisit: false };
const planner: PageMoment = { screen: 'planner', shownThisVisit: false };
const workout = (over: Partial<WorkoutMoment> = {}): WorkoutMoment => ({
  screen: 'workout', shownThisVisit: false, keypadOpen: false, restRunning: false, phase: 'waiting_start', setsLogged: 0,
  setListShowing: false, lastPlannedSetLogged: false, exerciseCount: 1, justSkipped: false, earlierWorkoutsOfExercise: 0,
  supersetOnScreen: false, minutesAway: 0, ...over,
});
const tipNow = (f: IntroFacts, m: PageMoment | WorkoutMoment = home, now = NOW) => introNow(f, m, now).tip;

describe('the words', () => {
  it('has every tip of the spec, in its order, each with words', () => {
    expect(TIPS.map((t) => t.name)).toEqual([
      'Set details', 'Add a set', 'Workout tray', 'Swap', 'Stats', 'Break superset', 'Pause', 'Set up a gym', 'Check your gym',
      'Your own workout', 'Your own exercise', 'The planner', 'A coach', 'Cardio', 'The look',
    ]);
    for (const t of TIPS) expect(t.words.length).toBeGreaterThan(20);
  });

  it('gives a tip about another screen its button, and never sends the phone to a planner page', () => {
    expect(tipFor('gym_setup', 'planner').button).toBe('set_up_my_gym');
    expect(tipFor('gym_check', 'planner').button).toBe('check_my_gym');
    expect(tipFor('own_workout', 'planner').button).toBe('open_library');
    expect(tipFor('own_exercise', 'planner').button).toBe('open_library');
    expect(tipFor('cardio', 'home').button).toBe('log_cardio');
    expect(tipFor('look', 'home').button).toBe('open_settings');
    for (const t of ['gym_setup', 'gym_check', 'own_exercise'] as TipId[]) expect(tipFor(t, 'home').button).toBe('open_my_coach');
    expect(tipFor('own_workout', 'home').button).toBe('use_on_computer');
    for (const t of TIPS) {
      if (t.screens.includes('home')) expect(['set_up_my_gym', 'check_my_gym', 'open_library']).not.toContain(tipFor(t.id, 'home').button);
    }
    expect(tipFor('swap', 'workout').button).toBeNull();
  });
});

describe('part 1 of the tour, on Home', () => {
  it('shows once Get set up is finished or hidden, with Input from Coach only when a coach is connected', () => {
    expect(introNow(facts(), home, NOW).tour?.part).toBe('tour_home');
    expect(introNow(facts(), home, NOW).tour?.cards.map((c) => c.id)).toEqual(['today', 'start_other', 'coach_cards', 'settings']);
    expect(introNow(facts({ setupDone: ['dismissed'] }), home, NOW).tour?.cards.map((c) => c.id)).toEqual(['today', 'start_other', 'settings']);
    expect(introNow(facts({ setupDone: ['dismissed'], coachUsed: true }), home, NOW).tour?.cards).toHaveLength(4);
  });

  it('waits while Get set up is still open', () => {
    expect(introNow(facts({ setupDone: ['home_screen', 'notifications'] }), home, NOW).tour).toBeNull();
    expect(introNow(facts({ setupDone: [] }), home, NOW).tour).toBeNull();
    // Going without a coach makes steps 3 and 4 not needed, so the panel can finish.
    expect(setupClosed(['home_screen', 'notifications', 'no_coach'])).toBe(true);
    expect(setupClosed(['home_screen', 'no_coach'])).toBe(false);
  });

  it('Done or Skip tour ends it for good; Show the tour again plays it on the next Home visit', () => {
    const skipped = facts({ progress: { tour_home: done(NOW - DAY) } });
    expect(introNow(skipped, home, NOW).tour).toBeNull();
    const again = withMarks(skipped, [{ item: 'tour_home', event: 'replay', at: NOW - 1000 }]);
    expect(introNow(again, home, NOW).tour?.part).toBe('tour_home');
    // Played again and finished: gone again.
    const finished = withMarks(again, [{ item: 'tour_home', event: 'done', at: NOW }]);
    expect(introNow(finished, home, NOW).tour).toBeNull();
  });

  it('does not show on the planner, or a second time in one visit', () => {
    expect(introNow(facts(), planner, NOW).tour).toBeNull();
    expect(introNow(facts(), { ...home, shownThisVisit: true }, NOW).tour).toBeNull();
  });
});

describe('part 2 of the tour, at the first workout', () => {
  it('shows in the first workout while the first exercise waits for Start exercise, before any set', () => {
    expect(introNow(facts(), workout(), NOW).tour?.cards.map((c) => c.id)).toEqual(['weight_reps', 'dial', 'workout_tab']);
    expect(introNow(facts(), workout({ setsLogged: 1, phase: 'between_sets' }), NOW).tour).toBeNull();
    expect(introNow(facts(), workout({ phase: 'between_sets' }), NOW).tour).toBeNull();
    expect(introNow(facts(), workout({ keypadOpen: true }), NOW).tour).toBeNull();
  });

  it('does not show in a later workout, even if the first one ended without it', () => {
    expect(introNow(facts({ finishedWorkouts: 1 }), workout(), NOW).tour).toBeNull();
  });

  it('Show the tour again plays it at the start of the next workout', () => {
    const f = facts({ finishedWorkouts: 12, progress: { tour_workout: done(NOW - 9 * DAY) } });
    expect(introNow(f, workout(), NOW).tour).toBeNull();
    const again = withMarks(f, [{ item: 'tour_workout', event: 'replay', at: NOW - DAY }]);
    expect(introNow(again, workout(), NOW).tour?.part).toBe('tour_workout');
    expect(introNow(again, workout({ setsLogged: 2, phase: 'between_sets' }), NOW).tour).toBeNull();
    // Never finished in a first workout, then asked for again: it plays.
    const never = withMarks(facts({ finishedWorkouts: 3 }), [{ item: 'tour_workout', event: 'replay', at: NOW - DAY }]);
    expect(introNow(never, workout(), NOW).tour?.part).toBe('tour_workout');
  });

  it('is not held back by the tips\' limits: it shows with Show tips off and before two workouts', () => {
    expect(introNow(facts({ tipsOn: false }), workout(), NOW).tour?.part).toBe('tour_workout');
    expect(introNow(facts({ tipsOn: false }), home, NOW).tour?.part).toBe('tour_home');
  });

  it('a tour part playing leaves no tip for that visit', () => {
    const f = withMarks(toured({ finishedWorkouts: 5 }), [{ item: 'tour_home', event: 'replay', at: NOW - 1000 }]);
    expect(introNow(f, home, NOW)).toEqual({ tour: expect.objectContaining({ part: 'tour_home' }), tip: null });
  });
});

describe('the limits on tips', () => {
  it('shows no tip before two workouts are finished: tips start in the third', () => {
    expect(tipNow(toured({ finishedWorkouts: 1 }), workout({ setListShowing: true }))).toBeNull();
    expect(tipNow(toured({ finishedWorkouts: 2 }), workout({ setListShowing: true }))).toBe('set_details');
  });

  it('shows none with Show tips off', () => {
    expect(tipNow(toured({ finishedWorkouts: 9, tipsOn: false }), workout({ setListShowing: true }))).toBeNull();
    expect(tipNow(toured({ finishedWorkouts: 9, tipsOn: false }))).toBeNull();
  });

  it('shows at most one tip a day, across the phone and the planner', () => {
    const f = toured({ finishedWorkouts: 9 });
    expect(tipNow(f)).toBe('gym_setup');
    // Shown this morning on the planner: nothing more today, on the phone or anywhere.
    const shown = withMarks(f, [{ item: 'gym_setup', event: 'shown', at: NOW - 3 * 60 * 60 * 1000 }]);
    expect(tipNow(shown)).toBeNull();
    expect(tipNow(shown, planner)).toBeNull();
    expect(tipNow(shown, workout({ setListShowing: true }))).toBeNull();
    // The next day it may show again: left without Got it, it comes back.
    expect(tipNow(shown, home, NOW + DAY)).toBe('gym_setup');
  });

  it('counts the day in the account\'s time zone, rolling over at 3:00 am', () => {
    const f = toured({ finishedWorkouts: 9 });
    // Shown at 2:30 am Denver on 21 Dec: still the training day of 20 Dec.
    const late = withMarks(f, [{ item: 'gym_setup', event: 'shown', at: Date.parse('2026-12-21T09:30:00Z') }]);
    expect(tipNow(late, home, Date.parse('2026-12-21T02:00:00Z'))).toBeNull(); // 7 pm on the 20th
    expect(tipNow(late, home, Date.parse('2026-12-21T10:30:00Z'))).toBe('gym_setup'); // 3:30 am on the 21st
  });

  it('shows at most one tip per screen visit', () => {
    expect(tipNow(toured({ finishedWorkouts: 9 }), { ...home, shownThisVisit: true })).toBeNull();
  });

  it('on the workout screen, only while an exercise waits or between sets, never with the keypad or rest', () => {
    const f = toured({ finishedWorkouts: 3 });
    const m = { setListShowing: true };
    expect(tipNow(f, workout({ ...m, phase: 'waiting_start' }))).toBe('set_details');
    expect(tipNow(f, workout({ ...m, phase: 'between_sets', setsLogged: 2 }))).toBe('set_details');
    expect(tipNow(f, workout({ ...m, phase: 'other' }))).toBeNull();
    expect(tipNow(f, workout({ ...m, keypadOpen: true }))).toBeNull();
    expect(tipNow(f, workout({ ...m, phase: 'between_sets', restRunning: true }))).toBeNull();
  });

  it('Got it marks a tip done for good', () => {
    const f = toured({ finishedWorkouts: 3 });
    const got = withMarks(f, [{ item: 'set_details', event: 'shown', at: NOW - 5 * DAY }, { item: 'set_details', event: 'done', at: NOW - 5 * DAY }]);
    expect(tipNow(got, workout({ setListShowing: true }))).toBeNull();
    expect(tipNow(got, workout({ setListShowing: true }), NOW + 300 * DAY)).toBeNull();
  });

  it('a tip left without Got it shows on later days, three times in all, then counts as done', () => {
    let f = onlyTips(['look'], { finishedWorkouts: 3 });
    for (let i = 0; i < MAX_SHOWINGS; i++) {
      const day = NOW + i * DAY;
      expect(tipNow(f, home, day)).toBe('look');
      f = withMarks(f, [{ item: 'look', event: 'shown', at: day }]);
    }
    expect(tipDone(f, 'look')).toBe(true);
    expect(tipNow(f, home, NOW + 10 * DAY)).toBeNull();
  });

  it('when two could show, the first in the spec\'s table wins', () => {
    const f = toured({ finishedWorkouts: 10 });
    const busy = workout({ setListShowing: true, lastPlannedSetLogged: true, exerciseCount: 6, earlierWorkoutsOfExercise: 4, supersetOnScreen: true, minutesAway: 20 });
    expect(tipNow(f, busy)).toBe('set_details');
    expect(tipNow(withMarks(f, [{ item: 'set_details', event: 'used', at: NOW - DAY }]), busy)).toBe('add_set');
    // Home: the gym tip comes before the planner, coach, cardio and look tips.
    expect(tipNow(f)).toBe('gym_setup');
  });

  it('a tip shows only on its own screen', () => {
    const f = onlyTips(['cardio', 'own_workout'], { finishedWorkouts: 6 });
    expect(tipNow(f, home)).toBe('own_workout');
    expect(tipNow(f, planner)).toBe('own_workout');
    const cardioOnly = onlyTips(['cardio'], { finishedWorkouts: 6 });
    expect(tipNow(cardioOnly, home)).toBe('cardio');
    expect(tipNow(cardioOnly, planner)).toBeNull();
    expect(tipNow(cardioOnly, workout({ setListShowing: true }))).toBeNull();
  });
});

describe('each tip: its moment, and done once its feature is used', () => {
  // Each row: the tip, a moment when it shows, the facts that make it show, and the facts that mean it was used.
  const W = (over: Partial<WorkoutMoment>) => workout(over);
  const rows: Array<{ tip: TipId; m: PageMoment | WorkoutMoment; off: PageMoment | WorkoutMoment; when?: Partial<IntroFacts>; notYet?: Partial<IntroFacts>; used: Partial<IntroFacts> | 'marked' }> = [
    { tip: 'set_details', m: W({ setListShowing: true }), off: W({}), used: 'marked' },
    { tip: 'add_set', m: W({ lastPlannedSetLogged: true, phase: 'between_sets', setsLogged: 3 }), off: W({ phase: 'between_sets', setsLogged: 2 }), used: 'marked' },
    { tip: 'tray', m: W({ exerciseCount: 4 }), off: W({ exerciseCount: 3 }), used: 'marked' },
    { tip: 'swap', m: W({ justSkipped: true }), off: W({}), used: { swapped: true } },
    { tip: 'stats', m: W({ earlierWorkoutsOfExercise: 3 }), off: W({ earlierWorkoutsOfExercise: 2 }), used: 'marked' },
    { tip: 'break_superset', m: W({ supersetOnScreen: true }), off: W({}), used: { brokeSuperset: true } },
    { tip: 'pause', m: W({ minutesAway: 10, phase: 'between_sets', setsLogged: 4 }), off: W({ minutesAway: 9, phase: 'between_sets', setsLogged: 4 }), used: 'marked' },
    { tip: 'gym_setup', m: home, off: W({}), used: { gymsSaved: 1 } },
    { tip: 'gym_check', m: home, off: W({}), when: { gymsSaved: 1, finishedWorkouts: 3 }, notYet: { gymsSaved: 1, finishedWorkouts: 2 }, used: { gymChanged: true } },
    { tip: 'own_workout', m: home, off: W({}), when: { finishedWorkouts: 5, joinedAt: NOW - 3 * DAY }, notYet: { finishedWorkouts: 4, joinedAt: NOW - 13 * DAY }, used: { workoutAdded: true } },
    { tip: 'own_exercise', m: planner, off: W({}), when: { finishedWorkouts: 10 }, notYet: { finishedWorkouts: 9 }, used: { exerciseAdded: true } },
    { tip: 'planner', m: home, off: planner, when: { joinedAt: NOW - 7 * DAY }, notYet: { joinedAt: NOW - 6.9 * DAY }, used: 'marked' },
    { tip: 'coach', m: home, off: planner, when: { joinedAt: NOW - 7 * DAY, setupDone: ['dismissed'] }, notYet: { joinedAt: NOW - 6.9 * DAY, setupDone: ['dismissed'] }, used: { coachUsed: true } },
    { tip: 'cardio', m: home, off: planner, when: { finishedWorkouts: 5 }, notYet: { finishedWorkouts: 4 }, used: { cardioLogged: true } },
    { tip: 'look', m: home, off: planner, when: { finishedWorkouts: 3 }, notYet: { finishedWorkouts: 2 }, used: { skin: 'arcade' } },
  ];
  for (const r of rows) {
    it(`${r.tip}: shows when its moment comes, not before, and never once used`, () => {
      const base = { finishedWorkouts: 2, ...r.when };
      expect(tipNow(onlyTips([r.tip], base), r.m)).toBe(r.tip);
      expect(tipNow(onlyTips([r.tip], base), r.off)).toBeNull();
      if (r.notYet) expect(tipNow(onlyTips([r.tip], { finishedWorkouts: 2, ...r.notYet }), r.m)).toBeNull();
      const used = r.used === 'marked'
        ? withMarks(onlyTips([r.tip], base), [{ item: r.tip, event: 'used', at: NOW - 30 * DAY }])
        : onlyTips([r.tip], { ...base, ...r.used });
      expect(tipDone(used, r.tip)).toBe(true);
      expect(tipNow(used, r.m)).toBeNull();
    });
  }

  it('a tip timed in days still waits for two finished workouts (Nate, 20 Dec)', () => {
    const waits = [
      { tip: 'gym_setup' as TipId, joinedAt: NOW - 3 * DAY },
      { tip: 'planner' as TipId, joinedAt: NOW - 7 * DAY },
      { tip: 'coach' as TipId, joinedAt: NOW - 7 * DAY, setupDone: ['dismissed'] },
      { tip: 'own_workout' as TipId, joinedAt: NOW - 14 * DAY },
    ];
    for (const w of waits) {
      const over = { joinedAt: w.joinedAt, ...(w.setupDone ? { setupDone: w.setupDone } : {}) };
      expect(tipNow(onlyTips([w.tip], { ...over, finishedWorkouts: 1 }))).toBeNull();
      expect(tipNow(onlyTips([w.tip], { ...over, finishedWorkouts: 2 }), w.tip === 'own_workout' ? planner : home)).toBe(w.tip);
    }
  });

  it('Set up a gym: after the first finished workout even a day after joining (tips wait for two workouts anyway)', () => {
    expect(tipNow(onlyTips(['gym_setup'], { finishedWorkouts: 2, joinedAt: NOW - DAY }))).toBe('gym_setup');
    expect(tipNow(onlyTips(['gym_setup'], { finishedWorkouts: 1, joinedAt: NOW - 20 * DAY }))).toBeNull();
  });

  it('Check your gym: not with no gym saved, and done once any gym\'s equipment or weights changed', () => {
    expect(tipNow(onlyTips(['gym_check'], { finishedWorkouts: 3, gymsSaved: 0 }))).toBeNull();
    expect(tipNow(onlyTips(['gym_check'], { finishedWorkouts: 3, gymsSaved: 2, gymChanged: true }))).toBeNull();
  });

  it('Your own workout: 14 days after joining, even with few workouts', () => {
    expect(tipNow(onlyTips(['own_workout'], { finishedWorkouts: 2, joinedAt: NOW - 14 * DAY }))).toBe('own_workout');
  });

  it('A coach: done once a coach is connected, or the person chose to go without', () => {
    expect(tipDone(facts({ setupDone: ['coach'] }), 'coach')).toBe(true);
    expect(tipDone(facts({ setupDone: ['dismissed', 'no_coach'] }), 'coach')).toBe(true);
    expect(tipDone(facts({ setupDone: ['dismissed'] }), 'coach')).toBe(false);
  });

  it('The look: done once the skin or accent changed, or marked used (changed and changed back)', () => {
    expect(tipDone(facts({ accent: 'blue' }), 'look')).toBe(true);
    expect(tipDone(facts({ skin: 'liquid' }), 'look')).toBe(true);
    expect(tipDone(facts(), 'look')).toBe(false);
  });

  it('seeing the tour does not count as using a feature', () => {
    const f = withMarks(onlyTips(['tray'], { finishedWorkouts: 3 }), [{ item: 'tour_workout', event: 'done', at: NOW - DAY }]);
    expect(tipNow(f, workout({ exerciseCount: 5 }))).toBe('tray');
  });
});

describe('marks: merged the same way in any order', () => {
  const marks: Array<{ item: IntroItem; event: IntroEvent; at: number }> = [
    { item: 'look', event: 'shown', at: NOW - 3 * DAY },
    { item: 'look', event: 'shown', at: NOW - DAY },
    { item: 'look', event: 'used', at: NOW - 2 * DAY },
    { item: 'look', event: 'used', at: NOW - 5 * DAY },
    { item: 'tour_home', event: 'done', at: NOW - 4 * DAY },
    { item: 'tour_home', event: 'replay', at: NOW - 2 * DAY },
    { item: 'tour_home', event: 'done', at: NOW - 1 * DAY },
  ];
  it('the latest Got it, Done and Show the tour again win, the earliest use wins, each showing adds one', () => {
    const f = withMarks(facts(), marks);
    expect(f.progress.look).toEqual({ shownCount: 2, lastShownAt: NOW - DAY, doneAt: null, usedAt: NOW - 5 * DAY, replayAt: null });
    expect(f.progress.tour_home).toEqual({ ...NO_PROGRESS, doneAt: NOW - DAY, replayAt: NOW - 2 * DAY });
    const reversed = withMarks(facts(), [...marks].reverse());
    expect(reversed.progress).toEqual(f.progress);
  });

  it('a tour part takes Done and Show the tour again; a tip takes shown, Got it and used', () => {
    expect(markAllowed('tour_home', 'done')).toBe(true);
    expect(markAllowed('tour_workout', 'replay')).toBe(true);
    expect(markAllowed('tour_home', 'shown')).toBe(false);
    expect(markAllowed('look', 'replay')).toBe(false);
    for (const e of ['shown', 'done', 'used'] as IntroEvent[]) expect(markAllowed('swap', e)).toBe(true);
    expect(() => introChange('tour_home', 'used', NOW)).toThrow();
    expect(applyMark(NO_PROGRESS, 'done', 5)).toEqual({ ...NO_PROGRESS, doneAt: 5 });
  });

  it('reads the account\'s answer', () => {
    const f = factsFromRow({
      read_at: '2026-12-20T18:00:00Z', joined_at: '2026-12-01T00:00:00Z', time_zone: 'Europe/London', setup_done: ['dismissed'],
      tips_on: false, skin: 'arcade', accent: 'blue', finished_workouts: 4, latest_finished: ['s1'], gyms_saved: 1, gym_changed: true,
      workout_added: true, exercise_added: false, swapped: true, broke_superset: false, cardio_logged: true, coach_used: false,
      progress: [{ item: 'look', shown_count: 2, last_shown_at: '2026-12-19T18:00:00Z', done_at: null, used_at: null, replay_at: null }],
    });
    expect(f).toMatchObject({ timeZone: 'Europe/London', tipsOn: false, finishedWorkouts: 4, gymChanged: true, swapped: true, cardioLogged: true });
    expect(f.readAt).toBe(Date.parse('2026-12-20T18:00:00Z'));
    expect(f.progress.look).toEqual({ shownCount: 2, lastShownAt: Date.parse('2026-12-19T18:00:00Z'), doneAt: null, usedAt: null, replayAt: null });
    expect(factsFromRow({}).tipsOn).toBe(true);
  });
});

describe('offline: marks kept on the phone and sent with everything else', () => {
  const q = (changes: NewChange[], start: Change[] = []) => enqueue(start, changes, new Set(), NOW);
  const finished = (id: string, state = 'done'): NewChange => ({
    kind: 'session.put', key: `session:${id}`,
    data: { session: { id, status: 'finished', finish_reason: 'user' }, exercises: [{ id: `${id}-x`, state }], blocks: [] },
  });

  it('a mark is a change in the outbox, never folded into an earlier one (each showing counts)', () => {
    const queue = q([introChange('look', 'shown', NOW - DAY), introChange('look', 'shown', NOW)]);
    expect(queue.map((c) => c.kind)).toEqual(['intro.mark', 'intro.mark']);
    expect(queue[0].data).toEqual({ item: 'look', event: 'shown', at: new Date(NOW - DAY).toISOString() });
    expect(queuedMarks(queue)).toHaveLength(2);
  });

  it('a tip dismissed with no signal does not show again while the mark waits', () => {
    const f = onlyTips(['look'], { finishedWorkouts: 3 });
    expect(tipNow(f, home, NOW)).toBe('look');
    const queue = q([introChange('look', 'shown', NOW - DAY), introChange('look', 'done', NOW - DAY)]);
    expect(tipNow(withPending(f, queue), home, NOW + DAY)).toBeNull();
  });

  it('counts workouts finished offline toward "from the third workout on", once each', () => {
    const f = toured({ finishedWorkouts: 1, latestFinished: ['old'] });
    const queue = q([finished('s2'), finished('s2'), finished('old'), finished('empty', 'skipped'),
      { kind: 'session.put', data: { session: { id: 'live', status: 'active' }, exercises: [{ state: 'done' }] } },
      { kind: 'session.put', data: { session: { id: 'gone', status: 'finished', finish_reason: 'replaced' }, exercises: [{ state: 'done' }] } }]);
    const g = pendingWorkouts(f, queue);
    expect(g.finishedWorkouts).toBe(2);
    expect(pendingWorkouts(g, queue)).toBe(g); // already counted
    expect(tipNow(withPending(f, queue), workout({ setListShowing: true }))).toBe('set_details');
  });

  it('the phone keeps the newer copy: a page shown from the phone\'s kept copy never brings a dismissed tip back', () => {
    const server = onlyTips(['look'], { finishedWorkouts: 3, readAt: NOW - 2 * DAY });
    // The phone's own copy: a later answer, with Got it pressed since (already sent, so no longer in the outbox).
    const mine = withMarks({ ...server, readAt: NOW - DAY }, [{ item: 'look', event: 'done', at: NOW - DAY }]);
    const stale = phoneFacts(server, mine, []);
    expect(stale).toBe(mine);
    expect(tipNow(stale!, home, NOW)).toBeNull();
    // A newer answer from the account replaces the phone's copy, with marks still waiting added.
    const fresh = { ...server, readAt: NOW };
    const waiting = q([introChange('look', 'shown', NOW)]);
    expect(phoneFacts(fresh, mine, waiting)!.progress.look?.shownCount).toBe(1);
    // Nothing at all: show nothing.
    expect(phoneFacts(null, null, [])).toBeNull();
    // Only the phone's copy (no signal): with workouts finished since.
    expect(phoneFacts(null, mine, q([finished('n1')]))!.finishedWorkouts).toBe(4);
  });

  it('Show tips turned off reaches the phone\'s own copy at once: a page kept from before shows no tip, and the account\'s next answer still wins (fresh check, 22 Dec)', () => {
    const mine = onlyTips(['look'], { finishedWorkouts: 3, readAt: NOW - 2 * DAY }); // the phone's own copy, from Home two days ago
    const page = { ...mine, readAt: NOW - DAY }; // the workout screen, kept since: newer than the phone's copy, tips on
    expect(tipNow(phoneFacts(page, mine, [])!, home, NOW)).toBe('look');
    // Settings > Show tips, off: saved to the account an hour ago, then put into the phone's copy.
    const off = withTipsOn(mine, false, NOW - 3600_000);
    expect(off.readAt).toBe(mine.readAt); // the answer's time is kept
    // No signal: the workout screen opens from its kept copy, older than the switch. No tip.
    const merged = phoneFacts(page, off, [])!;
    expect(merged.readAt).toBe(page.readAt); // the kept page's other facts are still used
    expect(merged.tipsOn).toBe(false);
    expect(merged.tipsSetAt).toBe(NOW - 3600_000); // and the switch is kept with them
    expect(tipNow(merged, home, NOW)).toBeNull();
    expect(tipNow(phoneFacts(null, off, [])!, home, NOW)).toBeNull();
    // The account's next answer is newer than the switch, so it wins: here, tips turned back on in the planner.
    const later = phoneFacts({ ...page, readAt: NOW }, merged, [])!;
    expect(later.tipsSetAt).toBeUndefined();
    expect(tipNow(later, home, NOW)).toBe('look');
    // Back on, on this phone: the copy takes it too, and a page kept with tips off does not undo it.
    const on = withTipsOn(off, true, NOW - 60_000);
    expect(tipNow(phoneFacts({ ...page, tipsOn: false }, on, [])!, home, NOW)).toBe('look');
  });

  it('Got it on the phone and later on the planner: the tip stays done, whichever arrives first', () => {
    const f = onlyTips(['own_workout'], { finishedWorkouts: 6 });
    const a = withMarks(f, [{ item: 'own_workout', event: 'done', at: NOW - 2 * DAY }, { item: 'own_workout', event: 'shown', at: NOW - 3 * DAY }]);
    const b = withMarks(f, [{ item: 'own_workout', event: 'shown', at: NOW - 3 * DAY }, { item: 'own_workout', event: 'done', at: NOW - 2 * DAY }]);
    expect(a.progress).toEqual(b.progress);
    expect(tipNow(a, planner)).toBeNull();
  });
});
