// The Home screen's Today panel (spec Section 5, "Phone: new screens"; Section
// 10, "Days and weeks"): what is planned for today, and the campaign week at a
// glance. Plain functions over the account's rows, so the tests can run them.
//
// Today's workout is, in order:
//   1. a prepared plan for today (today_plans), made when a day is sent from
//      the planner or a today proposal is accepted before the session starts;
//   2. otherwise the active campaign's day for today, with that day's
//      overrides applied (the library workout itself is never changed);
//   3. otherwise nothing: a rest day, or no active campaign.

import { addDays, campaignPosition, mondayOf, weekday } from './days';
import { doneOnDate } from './campaign-run';
import { overridePlan, planFromRow, type CardioPlan } from './cardio';

export interface TodayItem {
  exerciseId: string; sets: number; reps: number; rest: number | null; superset: string | null; weightLb: number | null;
  /** A cardio row (stage 5B): its plan. Then sets is 1, reps 0, and rest, superset and weight are empty. */
  cardio?: CardioPlan | null;
}

/** A cardio row of today's plan, with the fields a lifting row would have left neutral. */
export const cardioItem = (exerciseId: string, cardio: CardioPlan): TodayItem =>
  ({ exerciseId, sets: 1, reps: 0, rest: null, superset: null, weightLb: null, cardio });

export interface TodayWorkout {
  name: string;
  workoutId: string | null;
  campaignDayId: string | null;
  todayPlanId: string | null;
  items: TodayItem[];
}

export interface CampaignRow { id: string; name: string; start_date: string; week_count: number; status: string }
export interface CampaignDayRow { id: string; campaign_id: string; week: number; weekday: number; workout_id: string }
export interface ShiftRow { campaign_id: string; blank_week_starts_on: string }
export interface OverrideRow {
  campaign_day_id: string; workout_item_id: string; exercise_id: string | null; sets: number | null; reps: number | null;
  weight_lb: number | string | null; rest_seconds: number | null;
  minutes?: number | null; distance?: number | string | null; distance_unit?: string | null; calories?: number | null;
}
export interface WorkoutRow { id: string; name: string; archived_at?: string | null }
export interface WorkoutItemRow {
  id: string; workout_id: string; position: number; exercise_id: string; sets: number | null; reps: number | null;
  rest_seconds: number | null; superset_letter: string | null;
  minutes?: number | null; distance?: number | string | null; distance_unit?: string | null; calories?: number | null;
}
export interface TodayPlanRow { id: string; local_date: string; workout_id: string | null; campaign_day_id: string | null; plan: unknown; consumed_at: string | null; created_at: string }
export interface SessionRow { id: string; local_date: string; status: string; campaign_day_id: string | null; workout_name: string; finish_reason?: string | null; /** Whether a set or cardio was logged in it. */ logged?: boolean }

export interface TodayInput {
  date: string;
  campaigns: CampaignRow[];
  days: CampaignDayRow[];
  shifts: ShiftRow[];
  overrides: OverrideRow[];
  workouts: WorkoutRow[];
  items: WorkoutItemRow[];
  todayPlans: TodayPlanRow[];
  sessions: SessionRow[];
}

export type DayState = 'done' | 'missed' | 'today' | 'upcoming' | 'rest' | 'off';

export interface WeekDay {
  date: string; weekday: number; label: string; isToday: boolean;
  /** The workout planned for this day, and where that plan stands. */
  workout: string | null; state: DayState;
  /** When the planned workout was done on another day: that day's short name ("Thu"). */
  doneOn: string | null;
  /** Other workouts done on this day: one planned for another day, or one off the plan (Nate, 25 Dec). */
  alsoDone: string[];
}

export interface TodayView {
  workout: TodayWorkout | null;
  /** A session from today's plan already finished today. */
  doneToday: boolean;
  campaign: null | { name: string; week: number | null; weekCount: number; lastWeek: boolean; days: WeekDay[] };
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const DAY_LABEL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A campaign day's workout, with that day's overrides on top. */
export function dayWorkout(day: CampaignDayRow, input: Pick<TodayInput, 'workouts' | 'items' | 'overrides'>): TodayWorkout | null {
  const w = input.workouts.find((x) => x.id === day.workout_id);
  if (!w) return null;
  const items = input.items.filter((i) => i.workout_id === w.id).sort((a, b) => a.position - b.position).map((i): TodayItem => {
    const o = input.overrides.find((x) => x.campaign_day_id === day.id && x.workout_item_id === i.id);
    const cardio = planFromRow(i);
    if (cardio) return cardioItem(o?.exercise_id ?? i.exercise_id, overridePlan(cardio, o));
    return {
      exerciseId: o?.exercise_id ?? i.exercise_id,
      sets: o?.sets ?? i.sets ?? 1,
      reps: o?.reps ?? i.reps ?? 1,
      rest: o?.rest_seconds ?? i.rest_seconds,
      superset: i.superset_letter,
      weightLb: num(o?.weight_lb),
    };
  });
  return { name: w.name, workoutId: w.id, campaignDayId: day.id, todayPlanId: null, items };
}

/**
 * A prepared plan's list of exercises. Its format is this build's own choice
 * (nothing writes one before the planner and the coach arrive): a list of
 * { exercise_id, sets, reps, rest_seconds?, superset_letter?, weight_lb? }, or
 * for a cardio row { exercise_id, minutes, distance?, distance_unit?, calories? }.
 */
export function planItems(plan: unknown): TodayItem[] {
  const list = Array.isArray(plan) ? plan : Array.isArray((plan as { items?: unknown })?.items) ? (plan as { items: unknown[] }).items : [];
  return list.flatMap((r) => {
    const x = r as Record<string, unknown>;
    if (typeof x.exercise_id !== 'string') return [];
    const cardio = planFromRow(x);
    if (cardio) return [cardioItem(x.exercise_id, cardio)];
    return [{
      exerciseId: x.exercise_id, sets: Number(x.sets ?? 3), reps: Number(x.reps ?? 10), rest: num(x.rest_seconds),
      superset: typeof x.superset_letter === 'string' ? x.superset_letter : null, weightLb: num(x.weight_lb),
    }];
  });
}

/** A prepared plan's own name, when it carries one ({ items, name }), as a day sent from the planner does. */
export function planName(plan: unknown): string | null {
  const n = (plan as { name?: unknown } | null)?.name;
  return typeof n === 'string' && n.trim() ? n.trim() : null;
}

/** The active campaign's day for a date, if it has one. */
function campaignDayOn(date: string, c: CampaignRow, input: TodayInput): CampaignDayRow | null {
  const blank = input.shifts.filter((s) => s.campaign_id === c.id).map((s) => s.blank_week_starts_on.slice(0, 10));
  const pos = campaignPosition(date, c.start_date.slice(0, 10), c.week_count, blank);
  if (!pos) return null;
  return input.days.find((d) => d.campaign_id === c.id && d.week === pos.week && d.weekday === pos.weekday) ?? null;
}

export function todayView(input: TodayInput): TodayView {
  const { date } = input;
  const active = input.campaigns.find((c) => c.status === 'active') ?? null;
  const prepared = input.todayPlans
    .filter((p) => p.local_date.slice(0, 10) === date && !p.consumed_at)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
  let workout: TodayWorkout | null = null;
  if (prepared) {
    const w = prepared.workout_id ? input.workouts.find((x) => x.id === prepared.workout_id) : null;
    const viaDay = prepared.campaign_day_id ? input.days.find((d) => d.id === prepared.campaign_day_id) : null;
    const dayW = viaDay ? input.workouts.find((x) => x.id === viaDay.workout_id) : null;
    workout = {
      name: w?.name ?? dayW?.name ?? planName(prepared.plan) ?? "Today's workout",
      workoutId: w?.id ?? dayW?.id ?? null,
      campaignDayId: prepared.campaign_day_id,
      todayPlanId: prepared.id,
      items: planItems(prepared.plan),
    };
  } else if (active) {
    const d = campaignDayOn(date, active, input);
    workout = d ? dayWorkout(d, input) : null;
  }
  if (workout && !workout.items.length) workout = null;

  // A workout replaced by a day sent from the planner does not count as today's being done.
  const finishedToday = input.sessions.filter((s) => s.local_date.slice(0, 10) === date && s.status === 'finished' && s.finish_reason !== 'replaced');
  const doneToday = !!workout && finishedToday.some((s) =>
    (workout!.campaignDayId && s.campaign_day_id === workout!.campaignDayId) || (!workout!.campaignDayId && s.workout_name === workout!.name));

  let campaign: TodayView['campaign'] = null;
  if (active) {
    const finished = input.sessions.filter((s) => s.status === 'finished');
    const monday = mondayOf(date);
    const blank = input.shifts.filter((s) => s.campaign_id === active.id).map((s) => s.blank_week_starts_on.slice(0, 10));
    const days: WeekDay[] = DAY_LABEL.map((label, i) => {
      const dt = addDays(monday, i);
      const pos = campaignPosition(dt, active.start_date.slice(0, 10), active.week_count, blank);
      const cd = pos ? input.days.find((d) => d.campaign_id === active.id && d.week === pos.week && d.weekday === pos.weekday) : undefined;
      const name = cd ? input.workouts.find((w) => w.id === cd.workout_id)?.name ?? null : null;
      // Only workouts of this run count: a campaign can be run again from a new
      // start date (Nate, 21 Nov), and the last run's workouts stay in History.
      const on = cd ? doneOnDate(finished.filter((s) => s.campaign_day_id === cd.id), dt, active.start_date) : null;
      let state: DayState;
      if (!pos) state = 'off';
      else if (!cd) state = 'rest';
      else if (on) state = 'done';
      else if (dt === date) state = 'today';
      else state = dt < date ? 'missed' : 'upcoming';
      // The day a workout was done is where it shows (Nate, 25 Dec). One off the
      // plan shows only if something was logged in it.
      const alsoDone = finished
        .filter((s) => s.local_date.slice(0, 10) === dt && !(cd && s.campaign_day_id === cd.id) && (s.campaign_day_id || s.logged))
        .map((s) => s.workout_name);
      return { date: dt, weekday: i + 1, label, isToday: dt === date, workout: name, state, doneOn: on && on !== dt ? DAY_LABEL[weekday(on) - 1] : null, alsoDone };
    });
    const pos = campaignPosition(date, active.start_date.slice(0, 10), active.week_count, blank);
    // The week holding the campaign's end date: Home then asks the user to ask the coach for the next one.
    campaign = { name: active.name, week: pos?.week ?? null, weekCount: active.week_count, lastWeek: pos?.week === active.week_count, days };
  }
  return { workout, doneToday, campaign };
}
