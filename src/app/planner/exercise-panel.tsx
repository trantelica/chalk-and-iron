'use client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { currentRecords, estimatedOneRepMax, RECORD_LABEL, type RecordType } from '@/rules/workout';
import { viewWeight } from '@/rules/planner';
import { ExName } from '@/components/heart';
import { ExercisePicker } from './exercise-picker';
import { CARDIO_RECORDS, cardioText, currentCardioRecords } from '@/rules/cardio';
import { missingFields } from '@/rules/swap-made';
import { usePlanner, type Ex } from './planner-data';
import { loadExerciseSets, sessionsOf, toFacts, type LoggedSet } from './history-data';
import { ExerciseGraph } from '@/components/exercise-graph';
import { ShowMe } from '@/components/show-me';
import { AskForDemo } from '@/components/ask-for-demo';
import { showMeOffered } from '@/form/lifts';
import { ShowUnitToggle } from '@/components/show-unit-toggle';

const TIER: Record<string, string> = { bodyweight: 'Bodyweight', basic_gym: 'Basic gym', full_gym: 'Full gym' };

// The width from which `.cols` puts the panel beside the page (globals.css).
const BESIDE = '(min-width: 900px)';
const watchWidth = (tell: () => void) => { const m = window.matchMedia(BESIDE); m.addEventListener('change', tell); return () => m.removeEventListener('change', tell); };

// The exercise panel (spec Section 5): an exercise's details, swaps, graph and
// records, wherever it appears. It stands beside the page where there is room.
// On a phone, and on a page with no column for it (`beside={false}`), Details
// opens it over the page instead: below a long table nobody would see it.
export function ExercisePanel({ beside = true }: { beside?: boolean }) {
  const { data, panelId, showInPanel, panelOpen, openPanel } = usePlanner();
  const wide = useSyncExternalStore(watchWidth, () => window.matchMedia(BESIDE).matches, () => true);
  const ex = data.exercises.find((x) => x.id === panelId) ?? null;
  const live = data.exercises.filter((x) => !x.archived_at);
  const over = !(beside && wide);
  return (
    <>
      {beside && (
        <aside className="panel ex-panel" aria-label="Exercise panel">
          <div className="lab">Exercise</div>
          <ExercisePicker label="Exercise shown in this panel" options={live} value={panelId} placeholder="Pick an exercise" onPick={(id) => (over ? openPanel(id) : showInPanel(id))} />
          {!ex && <div className="muted">Pick an exercise, or press Details on a row, to see its swaps, graph and records.</div>}
          {ex && !over && <About key={ex.id} ex={ex} />}
          {ex && over && <button className="btn" onClick={() => openPanel(ex.id)}>Details</button>}
        </aside>
      )}
      {over && panelOpen && ex && <Over ex={ex} onClose={() => openPanel(null)} />}
    </>
  );
}

/** The panel over the page, until it is closed. */
function Over({ ex, onClose }: { ex: Ex; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    // Escape closes Show Me first, when that is open on top.
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape' && !box.current?.querySelector('[role="dialog"]')) close.current(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); from?.focus?.(); };
  }, []);
  // A swap opened from here starts at its own top.
  useEffect(() => { box.current?.scrollTo(0, 0); }, [ex.id]);
  return (
    <div className="sheet ex-over" role="dialog" aria-modal="true" aria-label={`Details: ${ex.name}`} ref={box} tabIndex={-1}>
      <div className="sheet-card">
        <div className="row"><button className="btn" onClick={onClose}>‹ Close</button></div>
        <About key={ex.id} ex={ex} />
      </div>
    </div>
  );
}

function About({ ex }: { ex: Ex }) {
  const { data, openPanel, view, applyUnit, isAdmin } = usePlanner();
  const [showing, setShowing] = useState(false);
  const sb = browserClient();
  const [sets, setSets] = useState<LoggedSet[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadExerciseSets(sb, ex.id).then((s) => { if (live) setSets(s); });
    return () => { live = false; };
  }, [ex.id, sb]);
  const kind = useMemo(() => ({ unit: ex.default_unit, assisted: ex.assisted, loadCount: ex.load_count }), [ex]);
  const term = (id: string | null) => data.terms.find((t) => t.id === id)?.name ?? null;
  return (
    <>
      <div className="row spread">
        <div className="display big-name"><ExName name={ex.name} cardio={ex.is_cardio} /></div>
        {!ex.is_cardio && showMeOffered(isAdmin) && <button className="btn small show-me-btn" onClick={() => setShowing(true)}>Show Me</button>}
      </div>
      {showing && <ShowMe name={ex.name} admin={isAdmin} muscle={term(ex.muscle_group_id) ?? ''} note={ex.note} ask={<AskForDemo exerciseId={ex.id} name={ex.name} />} onClose={() => setShowing(false)} closeLabel="Close" />}
      <div className="fixed-line"><b>{term(ex.muscle_group_id) ?? 'No muscle group'}</b>{term(ex.focus_id) ? ` · ${term(ex.focus_id)}` : ''}</div>
      <div className="muted">{term(ex.equipment_id) ?? 'No equipment'} · unit {ex.default_unit === 'bw' ? 'bodyweight' : ex.default_unit} · {ex.work_seconds}s work per set · {ex.rest_seconds}s rest{ex.assisted ? ' · assisted' : ''}{ex.load_count > 1 ? ` · counts ${ex.load_count}×` : ''}</div>
      {missingFields(ex).length > 0 && <div><span className="tag">Incomplete</span> <span className="muted">missing {missingFields(ex).join(' and ')}</span></div>}
      {ex.note && <div className="muted">Note: {ex.note}</div>}
      <div className="lab">Swaps</div>
      {data.alternates.filter((a) => a.exercise_id === ex.id).length === 0
        ? <div className="muted">No swaps stored.</div>
        : (['bodyweight', 'basic_gym', 'full_gym'] as const).map((t) => {
          const a = data.alternates.find((x) => x.exercise_id === ex.id && x.tier === t);
          return a ? (
            <div key={t} className="row spread small-text"><span className="muted">{TIER[t]}</span>
              {a.alternate_exercise_id
                ? <button className="link" onClick={() => openPanel(a.alternate_exercise_id)}>{a.name}</button>
                : <span>{a.name}</span>}
            </div>
          ) : null;
        })}
      <div className="row spread topline"><div className="lab">History</div><ShowUnitToggle unit={view} userId={data.userId} onChange={applyUnit} /></div>
      {sets === null ? <div className="muted">Loading…</div> : ex.is_cardio ? <CardioStats sets={sets} /> : <Stats sets={sets} kind={kind} view={view} />}
    </>
  );
}

/** A cardio exercise's rows logged in workouts and its records (stage 5B). */
function CardioStats({ sets }: { sets: LoggedSet[] }) {
  const logged = sets.filter((s) => s.cardio);
  const recs = currentCardioRecords(logged.map((s, i) => ({ id: s.id, day: s.day, order: i, log: s.cardio! })));
  return (
    <div className="stack">
      {logged.length === 0 ? <div className="muted">No cardio rows logged in a workout yet.</div>
        : logged.slice(-6).reverse().map((s) => <div key={s.id} className="row spread small-text"><span className="muted">{s.day}</span><span>{cardioText(s.cardio!)}</span></div>)}
      {CARDIO_RECORDS.map((t) => {
        const r = recs[t];
        return <div key={t} className="row spread small-text"><span className="muted">{RECORD_LABEL[t]}</span><b>{r ? `${cardioText(r.log)} · ${r.day}` : '—'}</b></div>;
      })}
    </div>
  );
}

function Stats({ sets, kind, view }: { sets: LoggedSet[]; kind: { unit: 'lb' | 'kg' | 'bw'; assisted: boolean; loadCount: number }; view: 'lb' | 'kg' }) {
  const facts = toFacts(sets);
  const recs = currentRecords(facts, kind);
  const e1 = estimatedOneRepMax(facts, kind);
  const sessions = sessionsOf(sets).slice(-6).map((s) => ({ label: s.day.slice(5), sets: s.sets }));
  const rows: RecordType[] = kind.unit === 'bw' ? ['most_reps'] : ['heaviest', '6_plus', '10_plus', '20_plus'];
  const unit = kind.unit === 'bw' ? 'bw' : view;
  return (
    <>
      <ExerciseGraph sessions={sessions} unit={unit} kind={kind} empty="No history yet. Sets logged on the phone appear here." />
      {kind.unit !== 'bw' && <div className="row spread small-text"><span className="muted">Estimated one-rep max</span><b>{e1 === null ? 'n/a' : viewWeight(Math.round(e1 * 10) / 10, view)}</b></div>}
      {rows.map((t) => {
        const r = recs[t];
        return (
          <div key={t} className="row spread small-text"><span className="muted">{kind.unit === 'bw' ? 'Most reps in a set' : RECORD_LABEL[t]}</span>
            <b>{r ? `${r.lb === null ? '' : viewWeight(r.lb, view) + ' × '}${r.reps}${r.lb === null ? ' reps' : ''} · ${r.day}` : '—'}</b>
          </div>
        );
      })}
    </>
  );
}
