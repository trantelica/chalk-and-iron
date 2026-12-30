'use client';
// Ask for a demo (docs/FORM_DEMOS.md Section 5): on Show Me, for an exercise
// with no demo. It says what became of the request once there is one. Asking
// needs a connection; nothing is kept on the phone to send later.
import { useCallback, useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { offline } from '@/lib/online';
import { askedText, askProblem, stillFor, type MyRequest } from '@/rules/demo-requests';

export function AskForDemo({ exerciseId, name }: { exerciseId: string; name: string }) {
  const sb = browserClient();
  const [asked, setAsked] = useState<MyRequest | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    // Our own single retry: the library's three would leave "Loading…" up for seven seconds with no signal.
    const read = () => sb.from('demo_requests').select('name, status, reason, created_at').eq('exercise_id', exerciseId).maybeSingle().retry(false);
    let r = await read();
    if (r.error && r.status === 0 && !offline()) { await new Promise((go) => setTimeout(go, 800)); r = await read(); }
    if (r.error) { console.error('demo_requests', r.status, r.error.code, r.error.message); setError(askProblem({ status: r.status, error: r.error }, offline())); return; }
    setAsked(stillFor(r.data as MyRequest | null, name));
  }, [sb, exerciseId, name]);
  useEffect(() => { void load(); }, [load]);

  async function ask() {
    setBusy(true);
    setError('');
    const r = await sb.rpc('request_demo', { p_exercise: exerciseId });
    setBusy(false);
    if (r.error) { console.error('request_demo', r.status, r.error.code, r.error.message); setError(askProblem({ status: r.status, error: r.error }, offline())); return; }
    setAsked(r.data as MyRequest);
  }

  if (asked) return <div role="status">{askedText(asked)}</div>;
  return (
    <div className="stack">
      {error && <div role="alert">{error}</div>}
      {asked === null ? (
        <>
          <button className="btn primary" disabled={busy} onClick={() => void ask()}>Ask for a demo</button>
          <div className="muted">Your name and email go with the request.</div>
        </>
      ) : error ? <button className="btn" onClick={() => void load()}>Try again</button> : <div className="muted" role="status">Loading…</div>}
    </div>
  );
}
