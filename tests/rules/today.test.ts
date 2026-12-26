import { describe, expect, it } from 'vitest';
import { todayView, type TodayInput } from '@/rules/today';
import { sessionRows } from '@/rules/sync';
import { startSession } from '@/rules/session';

// The Home screen's Today panel (spec Section 5 "Phone: new screens", Section
// 10 "Days and weeks").
const base = (over: Partial<TodayInput> = {}): TodayInput => ({
  date: '2026-11-19', // a Thursday
  campaigns: [{ id: 'c1', name: 'Base Block', start_date: '2026-11-16', week_count: 4, status: 'active' }],
  days: [
    { id: 'd-mon', campaign_id: 'c1', week: 1, weekday: 1, workout_id: 'w-push' },
    { id: 'd-tue', campaign_id: 'c1', week: 1, weekday: 2, workout_id: 'w-pull' },
    { id: 'd-thu', campaign_id: 'c1', week: 1, weekday: 4, workout_id: 'w-push' },
    { id: 'd-sat', campaign_id: 'c1', week: 1, weekday: 6, workout_id: 'w-pull' },
  ],
  shifts: [],
  overrides: [],
  workouts: [{ id: 'w-push', name: 'Push' }, { id: 'w-pull', name: 'Pull' }],
  items: [
    { id: 'i1', workout_id: 'w-push', position: 0, exercise_id: 'bench', sets: 3, reps: 8, rest_seconds: null, superset_letter: null },
    { id: 'i2', workout_id: 'w-push', position: 1, exercise_id: 'fly', sets: 3, reps: 12, rest_seconds: 60, superset_letter: 'A' },
    { id: 'i3', workout_id: 'w-push', position: 2, exercise_id: 'dip', sets: 3, reps: 10, rest_seconds: null, superset_letter: 'A' },
    { id: 'i4', workout_id: 'w-pull', position: 0, exercise_id: 'row', sets: 4, reps: 8, rest_seconds: null, superset_letter: null },
  ],
  todayPlans: [],
  sessions: [],
  ...over,
});

describe("today's workout", () => {
  it("is the active campaign's day for today, in the workout's order", () => {
    const v = todayView(base());
    expect(v.workout?.name).toBe('Push');
    expect(v.workout?.campaignDayId).toBe('d-thu');
    expect(v.workout?.items.map((i) => i.exerciseId)).toEqual(['bench', 'fly', 'dip']);
    expect(v.workout?.items[1]).toMatchObject({ rest: 60, superset: 'A' });
  });

  it("carries that day's overrides, and only that day's", () => {
    const v = todayView(base({ overrides: [
      { campaign_day_id: 'd-thu', workout_item_id: 'i1', exercise_id: 'incline', sets: 5, reps: 5, weight_lb: '185', rest_seconds: 180 },
      { campaign_day_id: 'd-mon', workout_item_id: 'i2', exercise_id: null, sets: 6, reps: null, weight_lb: null, rest_seconds: null },
    ] }));
    expect(v.workout?.items[0]).toEqual({ exerciseId: 'incline', sets: 5, reps: 5, rest: 180, superset: null, weightLb: 185 });
    expect(v.workout?.items[1].sets).toBe(3);
  });

  it('a plan sent to the phone for today wins over the campaign day', () => {
    const v = todayView(base({ todayPlans: [{
      id: 'tp1', local_date: '2026-11-19', workout_id: 'w-pull', campaign_day_id: null, consumed_at: null, created_at: '2026-11-19T08:00:00Z',
      plan: [{ exercise_id: 'row', sets: 5, reps: 5, weight_lb: 135 }],
    }] }));
    expect(v.workout).toMatchObject({ name: 'Pull', todayPlanId: 'tp1', campaignDayId: null });
    expect(v.workout?.items).toEqual([{ exerciseId: 'row', sets: 5, reps: 5, rest: null, superset: null, weightLb: 135 }]);
  });

  it('a used plan, or one for another day, is passed over', () => {
    const v = todayView(base({ todayPlans: [
      { id: 'tp1', local_date: '2026-11-19', workout_id: 'w-pull', campaign_day_id: null, consumed_at: '2026-11-19T09:00:00Z', created_at: '2026-11-19T08:00:00Z', plan: [] },
      { id: 'tp2', local_date: '2026-11-18', workout_id: 'w-pull', campaign_day_id: null, consumed_at: null, created_at: '2026-11-18T08:00:00Z', plan: [{ exercise_id: 'row' }] },
    ] }));
    expect(v.workout?.name).toBe('Push');
  });

  it('is nothing on a rest day, with no active campaign, or outside the campaign', () => {
    expect(todayView(base({ date: '2026-11-20' })).workout).toBeNull(); // Friday: rest
    expect(todayView(base({ campaigns: [] })).workout).toBeNull();
    expect(todayView(base({ date: '2026-12-17' })).workout).toBeNull(); // after week 4
  });

  it('a shifted week pushes the days back a week', () => {
    // The week of 16 Nov made blank: the campaign's week 1 runs the next week.
    const v = todayView(base({ shifts: [{ campaign_id: 'c1', blank_week_starts_on: '2026-11-16' }], date: '2026-11-26' }));
    expect(v.workout?.campaignDayId).toBe('d-thu');
    expect(todayView(base({ shifts: [{ campaign_id: 'c1', blank_week_starts_on: '2026-11-16' }] })).workout).toBeNull();
  });

  it('shows as done once a session from it is finished today', () => {
    const v = todayView(base({ sessions: [{ id: 's1', local_date: '2026-11-19', status: 'finished', campaign_day_id: 'd-thu', workout_name: 'Push' }] }));
    expect(v.doneToday).toBe(true);
    expect(todayView(base({ sessions: [{ id: 's1', local_date: '2026-11-19', status: 'active', campaign_day_id: 'd-thu', workout_name: 'Push' }] })).doneToday).toBe(false);
  });
});

describe('the campaign week at a glance', () => {
  it('runs Monday to Sunday with each day done, missed, today, upcoming or rest', () => {
    const v = todayView(base({ sessions: [{ id: 's1', local_date: '2026-11-16', status: 'finished', campaign_day_id: 'd-mon', workout_name: 'Push' }] }));
    expect(v.campaign).toMatchObject({ name: 'Base Block', week: 1, weekCount: 4 });
    expect(v.campaign!.days.map((d) => [d.label, d.workout, d.state])).toEqual([
      ['Mon', 'Push', 'done'], ['Tue', 'Pull', 'missed'], ['Wed', null, 'rest'], ['Thu', 'Push', 'today'],
      ['Fri', null, 'rest'], ['Sat', 'Pull', 'upcoming'], ['Sun', null, 'rest'],
    ]);
  });

  it("today's box is marked even on a rest day", () => {
    const v = todayView(base({ date: '2026-11-20' }));
    expect(v.campaign!.days.filter((d) => d.isToday).map((d) => [d.label, d.state])).toEqual([['Fri', 'rest']]);
  });

  it('a day done on a later day counts as done', () => {
    const v = todayView(base({ sessions: [{ id: 's1', local_date: '2026-11-18', status: 'finished', campaign_day_id: 'd-tue', workout_name: 'Pull' }] }));
    expect(v.campaign!.days[1].state).toBe('done');
  });

  // Nate, 25 Dec: Tuesday's workout done on Thursday showed as done on Tuesday, and Thursday as missed.
  it('a workout done on another day shows on the day it was done, and its own day says when', () => {
    const v = todayView(base({ date: '2026-11-20', sessions: [{ id: 's1', local_date: '2026-11-19', status: 'finished', campaign_day_id: 'd-tue', workout_name: 'Pull' }] }));
    expect(v.campaign!.days[1]).toMatchObject({ workout: 'Pull', state: 'done', doneOn: 'Thu', alsoDone: [] });
    expect(v.campaign!.days[3]).toMatchObject({ workout: 'Push', state: 'missed', doneOn: null, alsoDone: ['Pull'] });
  });

  it('a workout done on its own day, and again on another, is done on its own day', () => {
    const s = { status: 'finished', campaign_day_id: 'd-tue', workout_name: 'Pull' };
    const v = todayView(base({ sessions: [{ ...s, id: 's2', local_date: '2026-11-18' }, { ...s, id: 's1', local_date: '2026-11-17' }] }));
    expect(v.campaign!.days[1]).toMatchObject({ state: 'done', doneOn: null, alsoDone: [] });
    expect(v.campaign!.days[2]).toMatchObject({ state: 'rest', alsoDone: ['Pull'] });
  });

  it('a workout off the plan shows on its day only when something was logged, and never while it runs', () => {
    const s = { local_date: '2026-11-18', status: 'finished', campaign_day_id: null };
    const v = todayView(base({ sessions: [
      { ...s, id: 's1', workout_name: 'Arms', logged: true },
      { ...s, id: 's2', workout_name: 'Empty', logged: false },
      { ...s, id: 's3', workout_name: 'Running', logged: true, status: 'active' },
    ] }));
    expect(v.campaign!.days[2]).toMatchObject({ workout: null, state: 'rest', alsoDone: ['Arms'] });
  });

  it('days before the campaign starts are not part of it', () => {
    const v = todayView(base({ campaigns: [{ id: 'c1', name: 'Base Block', start_date: '2026-11-18', week_count: 4, status: 'active' }] }));
    expect(v.campaign!.days.slice(0, 2).map((d) => d.state)).toEqual(['off', 'off']);
  });

  it('there is none without an active campaign', () => {
    expect(todayView(base({ campaigns: [{ id: 'c1', name: 'Draft', start_date: '2026-11-16', week_count: 4, status: 'draft' }] })).campaign).toBeNull();
  });
});

describe('a workout started from the Today panel', () => {
  it('is saved as the campaign day it came from, and names the prepared plan it used', () => {
    const s0 = startSession('Push', '2026-11-19', [{ exerciseId: 'bench', name: 'Bench', muscle: '', equipment: '', unit: 'lb', assisted: false, loadCount: 1, work: 45, rest: 120, sets: 3, reps: 8, alternates: [] }], 1000, (_i, n) => Array(n).fill(null));
    const rows = sessionRows({ ...s0, campaignDayId: 'd-thu', todayPlanId: 'tp1' });
    expect(rows.session).toMatchObject({ source_kind: 'campaign_day', campaign_day_id: 'd-thu' });
    expect(rows.today_plan_id).toBe('tp1');
    expect(sessionRows(s0).session).toMatchObject({ source_kind: 'ad_hoc', campaign_day_id: null });
  });
});

describe('a campaign run again (Nate, 21 Nov)', () => {
  it("counts only this run's workouts as done; the last run's stay in History and mark nothing", () => {
    // The same campaign ran from 2 Nov; Monday's workout was done then. It now runs again from 16 Nov.
    const old = { id: 's-old', local_date: '2026-11-02', status: 'finished', campaign_day_id: 'd-mon', workout_name: 'Push' };
    const v = todayView(base({ sessions: [old] }));
    expect(v.campaign?.days[0].state).toBe('missed');
    const now = { id: 's-new', local_date: '2026-11-17', status: 'finished', campaign_day_id: 'd-mon', workout_name: 'Push' };
    expect(todayView(base({ sessions: [old, now] })).campaign?.days[0].state).toBe('done');
  });
});

describe('a campaign started again: earlier workouts on its day rows (28 Nov bug)', () => {
  // The campaign runs from 16 Nov; its week 2 Thursday is 26 Nov. An earlier run's
  // workout, logged 17 Nov (after the new start), still points at that day row.
  const week2 = { id: 'd-thu2', campaign_id: 'c1', week: 2, weekday: 4, workout_id: 'w-push' };
  const old = { id: 's-old', local_date: '2026-11-17', status: 'finished', campaign_day_id: 'd-thu2', workout_name: 'Push' };
  it("shows the new run's future day as upcoming, not done", () => {
    const wk2 = todayView(base({ date: '2026-11-26', days: [...base().days, week2], sessions: [old] }));
    expect(wk2.campaign!.days[3].state).toBe('today');
    const before = todayView(base({ date: '2026-11-25', days: [...base().days, week2], sessions: [old] }));
    expect(before.campaign!.days[3]).toMatchObject({ date: '2026-11-26', state: 'upcoming' });
  });
  it('a missed day made up later in this run is done; with a shift it follows the new date', () => {
    const madeUp = { ...old, id: 's-new', local_date: '2026-11-28' };
    expect(todayView(base({ date: '2026-11-29', days: [...base().days, week2], sessions: [old] })).campaign!.days[3].state).toBe('missed');
    expect(todayView(base({ date: '2026-11-29', days: [...base().days, week2], sessions: [old, madeUp] })).campaign!.days[3].state).toBe('done');
    // Week 1 blank: week 2 now falls on 23 Nov; the 17 Nov workout was for the old week.
    const shifted = todayView(base({ date: '2026-12-01', days: [...base().days, week2], shifts: [{ campaign_id: 'c1', blank_week_starts_on: '2026-11-16' }], sessions: [old] }));
    expect(shifted.campaign!.days.map((d) => d.state)).not.toContain('done');
  });
});
