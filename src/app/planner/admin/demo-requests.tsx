'use client';
// The requests for form demos, at the top of the Admin page (docs/FORM_DEMOS.md
// Section 5). Make it puts a lift on the to-make list; it draws nothing.
import { useCallback, useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { askLine, demoCards, makeList, type AskedDemo, type DemoCard, type DemoStatus } from '@/rules/demo-requests';
import { REASON_MAX, cleanReason } from '@/rules/inbox';

export function DemoRequests() {
  const sb = browserClient();
  const [cards, setCards] = useState<DemoCard[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState('');
  const [reason, setReason] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const r = await sb.rpc('admin_demo_requests');
    if (r.error) { setError(`The demo requests could not be read: ${r.error.message}`); return; }
    setCards(demoCards((r.data ?? []) as AskedDemo[]));
  }, [sb]);
  useEffect(() => { void load(); }, [load]);

  async function decide(c: DemoCard, status: DemoStatus, why: string | null = null) {
    setBusy(true);
    setError('');
    const r = await sb.rpc('admin_decide_demo', { p_requests: c.asks.map((a) => a.id), p_status: status, p_reason: why });
    setBusy(false);
    if (r.error) { setError(r.error.message); return; }
    setDeclining('');
    setCopied(false);
    await load();
  }
  function decline(c: DemoCard) {
    const r = cleanReason(reason);
    if (!r.ok) { setError(r.message); return; }
    void decide(c, 'declined', r.reason);
  }

  const waiting = cards.filter((c) => c.waiting);
  const making = cards.filter((c) => !c.waiting);
  return (
    <section aria-label="Demo requests" className="cards">
      <h2>Demo requests</h2>
      {error && <div className="error" role="alert">{error}</div>}
      {waiting.length === 0 && <div className="muted">None waiting.</div>}
      {waiting.map((c) => (
        <div key={c.key} className="panel">
          <div className="display">{c.name}</div>
          {c.what && <div>{c.what}</div>}
          {c.asks.map((a) => <div key={a.id} className="muted">{askLine(a)}</div>)}
          {declining === c.key ? (
            <div className="decline-box">
              <label>
                <span className="muted">Why? (optional, one line, shown to the person who asked)</span>
                <input type="text" value={reason} maxLength={REASON_MAX} aria-label="Reason for declining (optional)" onChange={(e) => setReason(e.target.value)} />
              </label>
              <div className="row">
                <button className="btn primary small-primary" disabled={busy} onClick={() => decline(c)}>Decline request</button>
                <button className="btn" disabled={busy} onClick={() => setDeclining('')}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button className="btn primary small-primary" disabled={busy} onClick={() => void decide(c, 'making')}>Make it</button>
              <button className="btn" disabled={busy} onClick={() => { setDeclining(c.key); setReason(''); }}>Decline</button>
            </div>
          )}
        </div>
      ))}
      {making.length > 0 && (
        <div className="panel">
          <div className="row spread">
            <b>To make</b>
            <button className="btn small" onClick={() => void navigator.clipboard.writeText(makeList(making)).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy list'}</button>
          </div>
          <div className="muted">Paste the list into a building session. It holds the lifts only, not who asked. A lift leaves this list when its demo opens.</div>
          {making.map((c) => (
            <div key={c.key} className="row spread">
              <span>{c.name}{c.what && <span className="muted"> · {c.what}</span>}</span>
              <button className="btn small" style={{ flexShrink: 0 }} disabled={busy} aria-label={`Put back ${c.name}`} onClick={() => void decide(c, 'waiting')}>Put back</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
