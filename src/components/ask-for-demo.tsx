'use client';
// Ask for a demo (docs/FORM_DEMOS.md Section 5): on Show Me, for an exercise
// with no demo. It says what became of the request once there is one. Asking
// needs a connection; nothing is kept on the phone to send later.
import { useCallback, useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { askedText, stillFor, type MyRequest } from '@/rules/demo-requests';

const NO_SIGNAL = 'Asking for a demo needs a connection.';

export function AskForDemo({ exerciseId, name }: { exerciseId: string; name: string }) {
  const sb = browserClient();
  const [asked, setAsked] = useState<MyRequest | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    // No quiet retries: with no signal they would leave "Loading…" up for seven seconds.
    const r = await sb.from('demo_requests').select('name, status, reason, created_at').eq('exercise_id', exerciseId).maybeSingle().retry(false);
    if (r.error) { setError(NO_SIGNAL); return; }
    setAsked(stillFor(r.data as MyRequest | null, name));
  }, [sb, exerciseId, name]);
  useEffect(() => { void load(); }, [load]);

  async function ask() {
    setBusy(true);
    setError('');
    const r = await sb.rpc('request_demo', { p_exercise: exerciseId });
    setBusy(false);
    // A refusal from the account has a code and says why; with no connection there is none.
    if (r.error) { setError(r.error.code ? r.error.message : NO_SIGNAL); return; }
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
