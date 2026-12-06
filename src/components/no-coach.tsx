'use client';
import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { Collapsible } from '@/components/collapsible';
import { NO_COACH, NO_COACH_KEEP, NO_COACH_LOSE } from '@/lib/setup-steps';

// "No ChatGPT or Claude plan that works?" (6E fix, 5 Dec 2026). A person with no
// plan that can add a connector must never be stuck. Choosing to go without a
// coach is kept as `no_coach` in profiles.setup_done (no migration); it makes
// Get set up's steps 3 and 4 "not needed", and it can be undone.

/** The words and the button. `on` is whether the person already chose to go without a coach. */
export function NoCoachContent({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  if (on) {
    return (
      <div className="stack" aria-label="Going without a coach">
        <div>You chose to go without a coach. You can set one up any time.</div>
        <div><button type="button" className="btn small" onClick={() => onChange(false)}>Set up a coach after all</button></div>
      </div>
    );
  }
  return (
    <Collapsible title="No ChatGPT or Claude plan that works?">
      <div><strong>Without a coach you won&apos;t have:</strong></div>
      <ul className="how-list">{NO_COACH_LOSE.map((t) => <li key={t}>{t}</li>)}</ul>
      <div><strong>Still works:</strong></div>
      <ul className="how-list">{NO_COACH_KEEP.map((t) => <li key={t}>{t}</li>)}</ul>
      <div><button type="button" className="btn" onClick={() => onChange(true)}>Go without a coach</button></div>
      <div className="muted">You can undo this and set up a coach later.</div>
    </Collapsible>
  );
}

/** Reads and writes the choice itself: used on Coach setup. */
export function NoCoachBox() {
  const sb = browserClient();
  const [userId, setUserId] = useState('');
  const [kept, setKept] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    (async () => {
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return;
      setUserId(auth.user.id);
      const r = await sb.from('profiles').select('setup_done').maybeSingle();
      setKept(((r.data as { setup_done?: string[] } | null)?.setup_done) ?? []);
    })().catch(() => {});
  }, [sb]);
  if (kept === null) return null;
  async function change(on: boolean) {
    const list = on ? [...(kept ?? []).filter((k) => k !== NO_COACH), NO_COACH] : (kept ?? []).filter((k) => k !== NO_COACH);
    const u = await sb.from('profiles').update({ setup_done: list }).eq('id', userId);
    if (u.error) { setError('Not saved: ' + u.error.message); return; }
    setError('');
    setKept(list);
  }
  return (
    <section className="pbox" aria-label="No coach">
      <NoCoachContent on={kept.includes(NO_COACH)} onChange={(on) => void change(on)} />
      {error && <div className="error" role="alert">{error}</div>}
    </section>
  );
}
