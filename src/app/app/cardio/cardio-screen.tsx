'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackLink } from '@/components/back-link';
import { browserClient } from '@/lib/supabase/browser';
import { useCardioFields } from '@/components/cardio-fields';
import { ExName } from '@/components/heart';
import { cardioText, isNetworkFailure, logFromRow, NO_CONNECTION, type CardioLog } from '@/rules/cardio';
import { RECORD_LABEL } from '@/rules/workout';
import { plainError } from '@/app/planner/planner-data';

interface Entry {
  id: string; local_date: string; exercise_id: string; duration_seconds: number; distance: string | number | null; distance_unit: string | null;
  calories: number | null; notes: string; record_types: string[]; from_workout: boolean; workout_name: string | null;
}
interface CardioEx { id: string; name: string }

const dayText = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

export function CardioScreen({ userId, today }: { userId: string; today: string }) {
  const sb = useMemo(() => browserClient(), []);
  const [exercises, setExercises] = useState<CardioEx[] | null>(null);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [exerciseId, setExerciseId] = useState('');
  const [notes, setNotes] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const { fields, log, problem, reset } = useCardioFields(null);

  const load = useCallback(async () => {
    const [ex, en] = await Promise.all([
      sb.from('exercises').select('id, name').eq('is_cardio', true).is('archived_at', null).order('name'),
      sb.from('cardio_entries').select('id, local_date, exercise_id, duration_seconds, distance, distance_unit, calories, notes, record_types, from_workout, workout_name')
        .order('local_date', { ascending: false }).order('logged_at', { ascending: false }).limit(30),
    ]);
    if (ex.error || en.error) { setMsg(plainError((ex.error ?? en.error)!.message)); return; }
    setExercises((ex.data ?? []) as CardioEx[]);
    setEntries((en.data ?? []) as Entry[]);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);

  const chosen = exerciseId || exercises?.[0]?.id || '';
  const names = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e.name])), [exercises]);
  // An entry's exercise may have been archived since: still shown by name.
  const [oldNames, setOldNames] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const missing = [...new Set((entries ?? []).map((e) => e.exercise_id))].filter((id) => !names.has(id) && !oldNames.has(id));
    if (!missing.length) return;
    void sb.from('exercises').select('id, name').in('id', missing).then((r) => {
      if (r.data) setOldNames((m) => new Map([...m, ...r.data.map((x) => [x.id as string, x.name as string] as const)]));
    });
  }, [entries, names, oldNames, sb]);
  const nameOf = (id: string) => names.get(id) ?? oldNames.get(id) ?? 'Cardio';

  function startEdit(en: Entry) {
    setEditing(en.id); setConfirmDelete(null); setMsg('');
    setExerciseId(en.exercise_id);
    setNotes(en.notes);
    reset(logFromRow(en));
  }
  function stopEdit() { setEditing(null); setNotes(''); reset(null); setMsg(''); }

  async function save(l: CardioLog) {
    setBusy(true); setMsg('');
    const row = {
      exercise_id: chosen, duration_seconds: l.seconds, distance: l.distance, distance_unit: l.distance === null ? null : l.distanceUnit,
      calories: l.calories, notes: notes.trim(),
    };
    // Cardio saves straight to the account, so it needs a connection. What was typed stays on the screen.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { setBusy(false); setMsg(NO_CONNECTION); return; }
    let r: { error: { message: string } | null };
    try {
      r = editing
        ? await sb.from('cardio_logs').update(row).eq('id', editing)
        : await sb.from('cardio_logs').insert({ ...row, user_id: userId, local_date: today });
    } catch {
      setBusy(false); setMsg(NO_CONNECTION); return;
    }
    setBusy(false);
    if (r.error) { setMsg(isNetworkFailure(r.error.message) ? NO_CONNECTION : plainError(r.error.message)); return; }
    stopEdit();
    await load();
  }
  async function remove(id: string) {
    setBusy(true);
    const r = await sb.from('cardio_logs').delete().eq('id', id);
    setBusy(false);
    setConfirmDelete(null);
    if (r.error) { setMsg(plainError(r.error.message)); return; }
    if (editing === id) stopEdit();
    await load();
  }

  const ready = exercises !== null;
  return (
    <main className="page">
      <div className="row spread"><h1 className="tight-h2">Cardio</h1><BackLink /></div>
      <section className="panel" aria-label={editing ? 'Change a cardio entry' : 'Log cardio'}>
        <div className="lab">{editing ? 'Change this entry' : `Log cardio · ${dayText(today)}`}</div>
        {!ready ? <div className="muted">Loading…</div> : exercises.length === 0 ? (
          <div className="muted">Your library has no cardio exercise yet. Make one in the planner, on the Exercises screen.</div>
        ) : (
          <>
            <label className="lab" htmlFor="cardio-type">Type</label>
            <select id="cardio-type" className="cardio-type" value={chosen} onChange={(ev) => setExerciseId(ev.target.value)}>
              {(exercises ?? []).concat(editing && !names.has(chosen) ? [{ id: chosen, name: nameOf(chosen) }] : []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <div className="entry">{fields}</div>
            <label className="lab" htmlFor="cardio-notes">Notes (optional)</label>
            <input id="cardio-notes" type="text" maxLength={500} value={notes} onChange={(ev) => setNotes(ev.target.value)} />
            <div className="muted small-text cardio-problem">{problem && problem !== 'Enter the minutes.' ? problem : ''}</div>
            <div className="row">
              <button className="btn primary grow" disabled={!ready || !!problem || busy || !chosen} onClick={() => save(log)}>{editing ? 'Save changes' : 'Log cardio'}</button>
              {editing && <button className="btn grow" onClick={stopEdit}>Cancel</button>}
            </div>
          </>
        )}
        {msg && <div className="error" role="alert">{msg}</div>}
      </section>
      <section className="panel" aria-label="Recent cardio">
        <div className="lab">Recent entries</div>
        {entries === null ? <div className="muted">Loading…</div> : entries.length === 0 ? <div className="muted">No cardio yet.</div> : (
          <div className="cardio-list">
            {entries.map((en) => {
              const l = logFromRow(en);
              return (
                <div key={en.id} className="cardio-row" role="group" aria-label={`${nameOf(en.exercise_id)} on ${dayText(en.local_date)}`}>
                  <div className="row spread"><b><ExName name={nameOf(en.exercise_id)} cardio /></b><span className="muted">{dayText(en.local_date)}</span></div>
                  <div>{l ? cardioText(l) : ''}{en.record_types.map((t) => <span key={t} className="badge">{RECORD_LABEL[t as keyof typeof RECORD_LABEL] ?? t}</span>)}</div>
                  {en.notes && <div className="muted small-text">{en.notes}</div>}
                  {en.from_workout ? (
                    <div className="muted small-text">In a workout{en.workout_name ? `: ${en.workout_name}` : ''}. Change it in the workout.</div>
                  ) : (
                    <div className="row tight">
                      <button className="btn small" onClick={() => startEdit(en)}>Edit</button>
                      {confirmDelete === en.id
                        ? <button className="btn small" disabled={busy} onClick={() => remove(en.id)}>Yes, delete</button>
                        : <button className="btn small" onClick={() => setConfirmDelete(en.id)}>Delete</button>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      <BackLink />
    </main>
  );
}
