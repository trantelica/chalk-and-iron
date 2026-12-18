'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { browserClient } from '@/lib/supabase/browser';
import { readyLine, startTodayQuestion } from '@/rules/campaign-run';

/**
 * Home's panel for a campaign waiting to start (Nate, 17 Dec): "<name> is
 * ready." with Start today. It does what the planner's Start does: set the
 * campaign to running with today as its start date. With another campaign
 * running there is no button.
 */
export function StartCampaign({ id, name, runningName, today }: { id: string; name: string; runningName: string | null; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function start() {
    if (!window.confirm(startTodayQuestion(name))) return;
    setBusy(true); setError('');
    const r = await browserClient().from('campaigns').update({ status: 'active', start_date: today }).eq('id', id).eq('status', 'draft');
    setBusy(false);
    if (r.error) { setError('Could not start it. Check your connection and try again.'); return; }
    router.refresh();
  }
  return (
    <section className="panel" aria-label="Campaign ready">
      <div className="display">{readyLine(name, runningName)}</div>
      {!runningName && <button type="button" className="btn primary" disabled={busy} onClick={() => void start()}>Start today</button>}
      {error && <div className="error" role="alert">{error}</div>}
    </section>
  );
}
