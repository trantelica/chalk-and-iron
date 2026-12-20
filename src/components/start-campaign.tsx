'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { browserClient } from '@/lib/supabase/browser';
import { startCampaignRun } from '@/lib/campaign-start';
import { trainingDay } from '@/rules/days';
import { canStartToday, readyLine, startTodayQuestion } from '@/rules/campaign-run';

/**
 * Home's panel for a campaign waiting to start (Nate, 17 Dec): "<name> is
 * ready." with Start today. It does what the planner's Start does, through
 * the same routine: set the campaign running from today, and end a campaign
 * that has had its last day (Nate, 20 Dec). While another campaign still has
 * days left there is no button.
 *
 * Today is worked out when the button is tapped, not when Home was made: a
 * Home left open overnight, or a kept copy shown on a weak signal, must not
 * start a campaign on yesterday's date (fresh check, 20 Dec).
 */
export function StartCampaign({ id, name, running, timeZone }: {
  id: string; name: string; running: { id: string; name: string; over: boolean } | null; timeZone: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ends = running?.over ? running : null;
  async function start() {
    if (!window.confirm(startTodayQuestion(name, ends?.name ?? null))) return;
    setBusy(true); setError('');
    const r = await startCampaignRun(browserClient(), {
      id, startDate: trainingDay(new Date(), timeZone), endsId: ends?.id ?? null, fresh: false, dayIds: [], hasShifts: false,
    }).catch(() => ({ started: false, error: 'network' }));
    setBusy(false);
    if (!r.started) { setError('Could not start it. Check your connection and try again.'); return; }
    router.refresh();
  }
  return (
    <section className="panel" aria-label="Campaign ready">
      <div className="display">{readyLine(name, running)}</div>
      {canStartToday(running) && <button type="button" className="btn primary" disabled={busy} onClick={() => void start()}>Start today</button>}
      {error && <div className="error" role="alert">{error}</div>}
    </section>
  );
}
