'use client';
import { useEffect, useMemo, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { trainingDay, nextRollover } from '@/rules/days';
import { mmss } from '@/rules/workout';
import {
  workoutRowFrom, activationNeedsConfirm, campaignEndDate, campaignIsOver, nextBlankWeek, dateOfCampaignDay, effectiveRows, maxPlanWeight, overrideChange, overridesAny, planFromRows, rowBudget, sendSummary, typedToPounds, viewWeight,
  type OverrideField, type OverrideRow, type WorkoutRow,
} from '@/rules/planner';
import { boxUnit, boxValue } from '@/rules/units';
import type { ListName } from '@/lib/planner-reads';
import { plainError, usePlanner, type Ovr } from '../../planner-data';
import { cardioText } from '@/rules/cardio';
import { WeekStrip } from '@/components/week-strip';
import { CardioPlanCells } from '../../cardio-cells';
import { NumCell } from '../../fields';
import { ExercisePanel } from '../../exercise-panel';
import { ExercisePicker } from '../../exercise-picker';
import { ProposalCards } from '@/components/proposal-cards';
import { todayState } from '../../today-check';
import { startQuestion } from '@/rules/campaign-run';
import { startCampaignRun } from '@/lib/campaign-start';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pretty = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const toOverride = (o: Ovr): OverrideRow => ({
  id: o.id, campaignDayId: o.campaign_day_id, workoutItemId: o.workout_item_id, exerciseId: o.exercise_id, sets: o.sets, reps: o.reps,
  weightLb: o.weight_lb, weightValue: o.weight_entered_value, weightUnit: o.weight_entered_unit, rest: o.rest_seconds,
  minutes: o.minutes ?? null, distance: o.distance === null || o.distance === undefined ? null : Number(o.distance),
  distanceUnit: (o.distance_unit as OverrideRow['distanceUnit']) ?? null, calories: o.calories ?? null,
});

// Active (spec Section 5): running a campaign. At the top, what is running (shift,
// undo shift, end) or Start a campaign (Nate, 27 Nov: the Library holds the
// design, Active runs it). Below, pick a week and a day of the running campaign. The
// workout pane lists that day's rows, where the exercise, sets, reps, weight
// and rest can be overridden for that day only; an override shows the library
// value beside it. A button sends the day to the phone.
export default function Active() {
  const { data, reload, showInPanel, view } = usePlanner();
  const sb = browserClient();
  const today = trainingDay(new Date(), data.timeZone);
  const [week, setWeek] = useState(1);
  const [weekday, setWeekday] = useState(1);
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState('');
  const [startId, setStartId] = useState('');
  const [startOn, setStartOn] = useState(today);
  const [coachLink, setCoachLink] = useState<string | null>(null);
  useEffect(() => { void sb.from('profiles').select('coach_link').maybeSingle().then((r) => setCoachLink((r.data as { coach_link?: string } | null)?.coach_link ?? null)); }, [sb]);

  // Active shows the running campaign, or, when nothing runs, the next pending one: the draft picked in
  // the Start panel (Nate, 5 Dec). Finished campaigns live in the Library.
  const running = data.campaigns.find((x) => x.status === 'active') ?? null;
  const startable = data.campaigns.filter((x) => x.status !== 'active');
  const startPick = startable.find((x) => x.id === startId) ?? startable.find((x) => x.status === 'draft') ?? startable[0] ?? null;
  const pending = !running && startPick?.status === 'draft' ? startPick : null;
  const c = running ?? pending;
  const blank = useMemo(() => (c ? data.shifts.filter((s) => s.campaign_id === c.id).map((s) => s.blank_week_starts_on.slice(0, 10)) : []), [c, data.shifts]);
  const dateOf = (w: number, d: number) => (c ? dateOfCampaignDay(running ? c.start_date.slice(0, 10) : startOn, w, d, blank) : '');
  useEffect(() => { if (c && week > c.week_count) setWeek(1); }, [c, week]);

  const day = c ? data.days.find((d) => d.campaign_id === c.id && d.week === week && d.weekday === weekday) : undefined;
  const workout = day ? data.workouts.find((w) => w.id === day.workout_id) : undefined;
  const lib: WorkoutRow[] = useMemo(() => (workout ? data.items.filter((i) => i.workout_id === workout.id).sort((a, b) => a.position - b.position)
    .map((i) => workoutRowFrom(i)) : []), [workout, data.items]);
  const ovrs = useMemo(() => (day ? data.overrides.filter((o) => o.campaign_day_id === day.id).map(toOverride) : []), [day, data.overrides]);
  const eff = useMemo(() => effectiveRows(lib, ovrs), [lib, ovrs]);
  const exById = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);
  const overrideCount = ovrs.filter(overridesAny).length;

  /** Writes override rows in one request (the database checks supersets when a change is committed). */
  async function change(itemId: string, field: OverrideField, value: Parameters<typeof overrideChange>[5]) {
    if (!day || !workout) return;
    setMsg('');
    const ups = overrideChange(lib, ovrs, day.id, itemId, field, value);
    const r = await sb.from('campaign_day_overrides').upsert(ups.map((o) => ({
      user_id: data.userId, campaign_day_id: day.id, workout_id: workout.id, workout_item_id: o.workoutItemId, exercise_id: o.exerciseId, sets: o.sets, reps: o.reps,
      weight_lb: o.weightLb, weight_entered_value: o.weightValue, weight_entered_unit: o.weightUnit, rest_seconds: o.rest,
      minutes: o.minutes ?? null, distance: o.distance ?? null, distance_unit: o.distanceUnit ?? null, calories: o.calories ?? null,
    })), { onConflict: 'campaign_day_id,workout_item_id' });
    if (r.error) setMsg(plainError(r.error.message));
    await reload(r.error ? undefined : ['overrides']);
  }
  async function clearAll() {
    if (!day || !overrideCount || !window.confirm(`Clear all ${overrideCount} override${overrideCount === 1 ? '' : 's'} on this day? The library workout is not touched.`)) return;
    const r = await sb.from('campaign_day_overrides').delete().eq('campaign_day_id', day.id);
    if (r.error) setMsg(plainError(r.error.message));
    await reload(r.error ? undefined : ['overrides']);
  }

  // ---- running a campaign (Nate, 27 Nov)
  const runBlank = useMemo(() => (running ? data.shifts.filter((s) => s.campaign_id === running.id).map((s) => s.blank_week_starts_on.slice(0, 10)) : []), [running, data.shifts]);
  const runOver = running ? campaignIsOver(today, running.start_date.slice(0, 10), running.week_count, runBlank) : false;

  async function step(edited: ListName[], fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setMsg(''); setNote('');
    const r = await fn();
    if (r.error) setMsg(plainError(r.error.message));
    await reload(r.error ? undefined : edited);
    return !r.error;
  }
  /** Starts a campaign from the Library on a chosen date. A finished one starts a new run: its last run's overrides are removed first, so the new run begins from the workouts' own sets and reps. */
  async function start() {
    if (!startPick) return;
    const other = activationNeedsConfirm(data.campaigns, startPick.id);
    const fresh = startPick.status === 'finished';
    if (!window.confirm(startQuestion(startPick.name, startOn, other, fresh))) return;
    const prev = data.campaigns.find((x) => x.status === 'active' && x.id !== startPick.id);
    // The same routine as Home's Start today (src/lib/campaign-start.ts): end the other, clear the
    // last run's overrides, activate, and only then clear the last run's shifts.
    setMsg(''); setNote('');
    const r = await startCampaignRun(sb, {
      id: startPick.id, startDate: startOn, endsId: prev?.id ?? null, fresh,
      dayIds: data.days.filter((d) => d.campaign_id === startPick.id).map((d) => d.id),
      hasShifts: data.shifts.some((x) => x.campaign_id === startPick.id),
    });
    if (r.error) setMsg(plainError(r.error));
    await reload(r.error ? undefined : ['campaigns', 'overrides', 'shifts']);
    if (!r.started) return;
    setWeek(1);
    setNote(`${startPick.name} is running from ${pretty(startOn)}.`);
  }
  async function finish() {
    if (!running || !window.confirm(`End "${running.name}" now? It becomes finished. You can copy it into a new draft, or start it again from here.`)) return;
    await step(['campaigns'], () => sb.from('campaigns').update({ status: 'finished' }).eq('id', running.id));
  }
  async function shiftForward() {
    if (!running || runOver) return; // no shift once the last day has passed (item 12)
    const wk = nextBlankWeek(today, running.start_date.slice(0, 10), runBlank);
    if (!window.confirm(`Leave the week of ${pretty(wk)} empty and push every later day back one week? This does not count toward the six-week limit.`)) return;
    await step(['shifts'], () => sb.from('campaign_shifts').insert({ user_id: data.userId, campaign_id: running.id, blank_week_starts_on: wk, made_by: 'user' }));
  }
  async function undoShift() {
    if (!running || !runBlank.length) return;
    const last = data.shifts.filter((x) => x.campaign_id === running.id).sort((a, b) => (a.blank_week_starts_on < b.blank_week_starts_on ? 1 : -1))[0];
    if (!last || !window.confirm(`Take back the shift of the week of ${pretty(last.blank_week_starts_on.slice(0, 10))}?`)) return;
    await step(['shifts'], () => sb.from('campaign_shifts').delete().eq('id', last.id));
  }

  async function send() {
    if (!c || !day || !workout) return;
    setMsg(''); setNote('');
    const state = await todayState(sb, data, today);
    const plan = planFromRows(eff);
    if (!plan.length) { setMsg('This day has no exercises to send.'); return; }
    if (state.pendingCards && !window.confirm('A day sent earlier is still waiting in Input from Coach for today. Send this one as well?')) return;
    if (!state.workoutName && !state.running) {
      const r = await sb.from('today_plans').insert({
        user_id: data.userId, local_date: today, source_kind: 'campaign_day', campaign_day_id: day.id, workout_id: workout.id, plan, made_by: 'user',
      });
      if (r.error) { setMsg(plainError(r.error.message)); return; }
      setNote(`Sent. ${workout.name} is today's workout on your phone now. Your library and campaign are unchanged.`);
      return;
    }
    const replaces = state.running ? `the workout in progress, ${state.running} (what you have logged is saved as its own workout first)` : `today's ${state.workoutName}`;
    const expires = nextRollover(new Date(), data.timeZone).toISOString();
    const r = await sb.from('proposals').insert({
      user_id: data.userId, source: 'planner', kind: 'today_change', applies_to: 'today', expires_at: expires,
      summary_lines: sendSummary(workout.name, plan.length, replaces),
      payload: { local_date: today, workout_name: workout.name, workout_id: workout.id, campaign_day_id: day.id, plan_items: plan, replaces },
    });
    if (r.error) { setMsg(plainError(r.error.message)); return; }
    setNote(`Today already has a workout, so ${workout.name} is waiting in Input from Coach on your phone, and below, with Accept and Dismiss.`);
    setInboxKey((k) => k + 1);
  }
  const [inboxKey, setInboxKey] = useState(0);

  const runPanel = (
    <div className="pbox" aria-label="What is running">
      {running ? (
        <>
          <h2 className="tight-h2">Running: {running.name}</h2>
          <div className="muted">Since {pretty(running.start_date.slice(0, 10))}. Ends {pretty(campaignEndDate(running.start_date.slice(0, 10), running.week_count, runBlank))}{runBlank.length ? `, after ${runBlank.length} shifted week${runBlank.length === 1 ? '' : 's'}` : ''}.</div>
          {runOver && (
            <div className="notice" role="status">
              <strong>{running.name} has run its last day.</strong>
              <div className="notice-detail">Ask your coach for the next one (your coach is in ChatGPT or Claude, not in this app), or start a campaign again below. The app never repeats or extends a campaign by itself.{coachLink ? <> <a href={coachLink} target="_blank" rel="noreferrer">Open my coach</a>.</> : ' Open your coach project and ask for the next campaign.'}</div>
              <button className="btn" onClick={finish}>Mark it finished</button>
            </div>
          )}
          <div className="row">
            {!runOver && <button className="btn" onClick={shiftForward}>Shift forward a week</button>}
            {runBlank.length > 0 && <button className="btn" onClick={undoShift}>Undo last shift</button>}
            <button className="btn" onClick={finish}>End campaign</button>
          </div>
        </>
      ) : (
        <>
          <h2 className="tight-h2">Start a campaign</h2>
          {!startPick ? <div className="muted">No campaigns yet. Make one under Library, Campaigns, then start it here.</div> : (
            <>
              <div className="muted">Nothing is running. Pick a campaign from your Library and a start date. Week 1 is the week holding the start date. A finished campaign starts a new run from its workouts&apos; own sets and reps.</div>
              <div className="row">
                <label>Campaign
                  <select aria-label="Campaign to start" value={startPick.id} onChange={(e) => setStartId(e.target.value)}>
                    {startable.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.status === 'finished' ? 'finished' : 'draft'})</option>)}
                  </select>
                </label>
                <label>Start date<input type="date" aria-label="Start date" value={startOn} onChange={(e) => e.target.value && setStartOn(e.target.value)} /></label>
                <button className="btn primary small-primary" onClick={start}>Start</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
  if (!c) return <><h1 className="tight-h2">Active campaign</h1><ProposalCards key={inboxKey} onChange={() => void reload()} />{runPanel}{msg && <div className="error" role="alert">{msg}</div>}</>;
  return (
    <>
      <h1 className="tight-h2">Active campaign</h1>
      <ProposalCards key={inboxKey} onChange={() => void reload()} />
      {runPanel}
      <div className="muted">{running ? 'What you are going to do: pick a week and a day of the running campaign, and adjust that day for this run.' : `Next up: ${c.name}, not started. Dates show when it would run if started on the date above. A change to a day is kept when you start it.`}</div>
      <div className="row">
        {Array.from({ length: c.week_count }, (_, i) => i + 1).map((w) => (
          <button key={w} className={`btn small ${w === week ? 'selected' : ''}`} aria-pressed={w === week} onClick={() => setWeek(w)}>Week {w}</button>
        ))}
      </div>
      <WeekStrip label={`Days of week ${week}`} focus={`${week}-${weekday}`} className="plan-week">
        {DAYS.map((d, i) => {
          const dd = data.days.find((x) => x.campaign_id === c.id && x.week === week && x.weekday === i + 1);
          const name = dd ? data.workouts.find((w) => w.id === dd.workout_id)?.name : null;
          const date = dateOf(week, i + 1);
          return (
            <button key={d} className={`wk-day plan-day ${weekday === i + 1 ? 'is-today' : ''}`} aria-pressed={weekday === i + 1} data-focus={weekday === i + 1 ? 'true' : undefined} onClick={() => setWeekday(i + 1)}>
              <b>{d}{running && date === today ? ' · today' : ''}</b><span className="wk-name">{name ?? 'Rest day'}</span><span className="lab">{pretty(date)}</span>
            </button>
          );
        })}
      </WeekStrip>
      {msg && <div className="error" role="alert">{msg}</div>}
      {note && <div className="notice-soft" role="status">{note}</div>}
      <div className="cols">
        <div className="pbox">
          <h2 className="tight-h2">Week {week} · {DAYS[weekday - 1]} · {workout ? workout.name : 'Rest day'}</h2>
          {workout?.archived_at && <span className="tag">Archived</span>}
          {!day || !workout ? <div className="muted">Nothing scheduled. Pick a workout for this day under Library, Campaigns.</div> : (
            <>
              <div className="scroll">
                <table>
                  <thead><tr><th>#</th><th>Exercise</th><th>Sets</th><th>Reps</th><th>Weight</th><th>Rest s</th><th>Superset</th><th>Budget</th></tr></thead>
                  <tbody>
                    {eff.map((r, i) => {
                      const ex = exById.get(r.exerciseId);
                      const libEx = r.library.exerciseId ? exById.get(r.library.exerciseId) : null;
                      const bwEx = ex?.default_unit === 'bw';
                      // Typed in the exercise's own Enter in unit, as on the phone; shown afterward in Show weights in (spec rule 4, Nate, 20 Dec).
                      const unit = boxUnit(ex?.default_unit ?? view, data.entryUnits[r.exerciseId], view);
                      const shown = r.weightLb === null ? null : boxValue(r.weightLb, { value: r.weightValue, unit: r.weightUnit }, unit);
                      return (
                        <tr key={r.id}>
                          <td>{i + 1}</td>
                          <td>
                            <div className="row tight">
                            {/* A day swaps a cardio row only for another cardio exercise, and a lift for another lift (stage 5B). */}
                            <ExercisePicker label={`Exercise ${i + 1} for this day`} className={libEx ? 'ov-input' : undefined} value={r.exerciseId} onPick={(id) => change(r.id, 'exerciseId', id)}
                              options={data.exercises.filter((e) => (!e.archived_at || e.id === r.exerciseId) && !!e.is_cardio === !!r.cardio)} />
                            <button className="btn small" onClick={() => showInPanel(r.exerciseId)}>Details</button>
                            </div>
                            {libEx && <div className="override-note">library: {libEx.name}</div>}
                          </td>
                          {r.cardio ? (
                            // A cardio row: this day's minutes, distance and calories (stage 5D). Clearing a box clears it for this day.
                            <td colSpan={4}>
                              <CardioPlanCells plan={r.cardio} label={`row ${i + 1} this day`} onSave={(p) => change(r.id, 'cardio', p)} />
                              {r.library.cardio && <div className="override-note">library: {cardioText(r.library.cardio)}</div>}
                            </td>
                          ) : (<>
                          <td>
                            <NumCell value={r.sets} label={`Sets of row ${i + 1} this day`} min={1} max={12} onSave={(v) => change(r.id, 'sets', v)} />
                            {r.library.sets !== undefined && <div className="override-note">library: {r.library.sets}</div>}
                          </td>
                          <td>
                            <NumCell value={r.reps} label={`Reps of row ${i + 1} this day`} min={1} max={50} onSave={(v) => change(r.id, 'reps', v)} />
                            {r.library.reps !== undefined && <div className="override-note">library: {r.library.reps}</div>}
                          </td>
                          <td>
                            {bwEx ? <span className="muted">BW</span> : (
                              <span className="row tight">
                                <NumCell value={shown} blank label={`Weight of row ${i + 1} this day in ${unit}`} min={0} max={maxPlanWeight(unit)} step={0.5} width={80} placeholder="last weight"
                                  onSave={(v) => change(r.id, 'weight', v === null ? null : { lb: typedToPounds(v, unit), value: v, unit })} />
                                <span className="muted">{unit}</span>
                              </span>
                            )}
                            {r.library.weight && r.weightLb !== null && <div className="override-note">{viewWeight(r.weightLb, view)} (library: last weight used)</div>}
                          </td>
                          <td>
                            <NumCell value={r.rest} blank label={`Rest of row ${i + 1} this day`} min={0} max={600} placeholder={ex ? String(ex.rest_seconds) : ''} onSave={(v) => change(r.id, 'rest', v)} />
                            {r.library.rest !== undefined && <div className="override-note">library: {r.library.rest ?? `${ex?.rest_seconds ?? ''} (exercise)`}</div>}
                          </td>
                          </>)}
                          <td>{r.superset ?? 'None'}</td>
                          <td>{ex ? mmss(rowBudget(eff, i, (id) => { const e = exById.get(id); return e ? { work: e.work_seconds, rest: e.rest_seconds } : undefined; })) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="row">
                {running && <button className="btn primary small-primary" onClick={send}>Send to phone as today&apos;s workout</button>}
                <button className="btn" onClick={clearAll} disabled={!overrideCount}>Clear this day&apos;s overrides{overrideCount ? ` (${overrideCount})` : ''}</button>
              </div>
              <div className="muted">Anything changed here (exercise, sets, reps, weight, rest) applies only to {DAYS[weekday - 1]} of week {week} in this run of the campaign; starting it again begins from the workouts' own sets and reps. A blank weight uses your last weight. Changing the sets of one superset exercise changes them all. The library workout and exercises stay as they are.</div>
            </>
          )}
        </div>
        <ExercisePanel />
      </div>
    </>
  );
}
