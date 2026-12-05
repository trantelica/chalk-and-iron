'use client';
import { useCallback, useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { keyFor, pushSupported, readStore, turnOnRestAlerts } from '@/lib/phone-store';
import { COACH_SETUP_PATH, FOCUS_HOWTO, SETUP_DISMISSED, SETUP_STEPS, isHomeScreenApp, type SetupStep } from '@/lib/setup-steps';

// Home's "Get set up" panel (stage 6B, spec Section 5). Four steps that tick
// themselves from real state: the app running from the home screen, this
// phone allowed to send notifications, a coach app connected, and a first plan
// accepted. A step once seen done is kept in profiles.setup_done, so it stays
// ticked. The panel hides when all four are done or when closed; Settings >
// Show setup steps brings it back.

type Done = Record<SetupStep, boolean>;

export function SetupPanel() {
  const sb = browserClient();
  const [userId, setUserId] = useState('');
  const [kept, setKept] = useState<string[] | null>(null);
  const [live, setLive] = useState<Done | null>(null);
  const [msg, setMsg] = useState('');
  const [origin, setOrigin] = useState('https://chalkandiron.vercel.app');

  const read = useCallback(async (id: string) => {
    const notifications = pushSupported() && Notification.permission === 'granted' && !!readStore(keyFor(id, 'push'), '');
    const [grants, plans] = await Promise.all([
      sb.auth.oauth.listGrants(),
      sb.from('proposals').select('id', { count: 'exact', head: true }).eq('status', 'accepted').in('kind', ['workout', 'campaign']),
    ]);
    setLive({
      home_screen: isHomeScreenApp(),
      notifications,
      coach: !grants.error && (grants.data ?? []).length > 0,
      plan: (plans.count ?? 0) > 0,
    });
  }, [sb]);

  useEffect(() => {
    setOrigin(window.location.origin);
    (async () => {
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return;
      setUserId(auth.user.id);
      const r = await sb.from('profiles').select('setup_done').maybeSingle();
      setKept(((r.data as { setup_done?: string[] } | null)?.setup_done) ?? []);
      await read(auth.user.id);
    })().catch(() => {});
  }, [sb, read]);

  // Keep what has been seen done, and the person's choice to close the panel.
  const save = useCallback(async (list: string[]) => {
    setKept(list);
    await sb.from('profiles').update({ setup_done: list }).eq('id', userId);
  }, [sb, userId]);

  useEffect(() => {
    if (!live || kept === null || !userId) return;
    const add = SETUP_STEPS.filter((s) => live[s] && !kept.includes(s));
    if (add.length) void save([...kept, ...add]);
  }, [live, kept, userId, save]);

  if (!live || kept === null) return null;
  const done = (s: SetupStep) => live[s] || kept.includes(s);
  if (kept.includes(SETUP_DISMISSED) || SETUP_STEPS.every(done)) return null;

  async function allow() {
    setMsg('Asking…');
    try { setMsg(await turnOnRestAlerts(userId)); await read(userId); } catch (e) { setMsg((e as Error).message); }
  }
  const mark = (s: SetupStep) => <span aria-hidden="true">{done(s) ? '✓' : '○'}</span>;
  const state = (s: SetupStep) => (done(s) ? 'done' : 'to do');

  return (
    <section className="panel setup" aria-label="Get set up">
      <div className="row spread">
        <div className="lab">Get set up</div>
        <button type="button" className="btn small" onClick={() => void save([...kept.filter((k) => k !== SETUP_DISMISSED), SETUP_DISMISSED])}>Hide</button>
      </div>
      <div className="muted">Four steps to your first plan. Each ticks itself when it is done.</div>
      <ol className="setup-steps">
        <li aria-label={`Step 1, add to Home Screen, ${state('home_screen')}`}>
          {mark('home_screen')} <strong>Add to Home Screen.</strong>
          {!done('home_screen') && <div className="muted">In Safari, tap Share, then Add to Home Screen, then open Chalk and Iron from your home screen.</div>}
        </li>
        <li aria-label={`Step 2, allow notifications, ${state('notifications')}`}>
          {mark('notifications')} <strong>Allow notifications.</strong>
          {!done('notifications') && (
            <>
              <div className="muted">Rest alerts and your daily reminder need this. {FOCUS_HOWTO}</div>
              <button type="button" className="btn small" onClick={() => void allow()}>Allow notifications</button>
              {msg && <div className="muted" role="status">{msg}</div>}
            </>
          )}
        </li>
        <li aria-label={`Step 3, set up your coach on a computer, ${state('coach')}`}>
          {mark('coach')} <strong>Set up your coach on a computer.</strong>
          {!done('coach') && (
            <ol className="muted">
              <li>On a computer, open {origin}{COACH_SETUP_PATH}</li>
              <li>Choose Sign in. The computer shows a code to scan.</li>
              <li>Point your iPhone camera at the code, tap the link it shows, and approve with Face ID.</li>
              <li>Follow the steps on that page to connect ChatGPT or Claude.</li>
            </ol>
          )}
        </li>
        <li aria-label={`Step 4, ask your coach for your first plan, ${state('plan')}`}>
          {mark('plan')} <strong>Ask your coach for your first plan.</strong>
          {!done('plan') && <div className="muted">In your coach chat, say hello and ask for a plan. The card it sends arrives on Home; tap Accept.</div>}
        </li>
      </ol>
    </section>
  );
}

/** Settings > Account: brings the panel back on Home. */
export function ShowSetupSteps() {
  const sb = browserClient();
  const [msg, setMsg] = useState('');
  async function show() {
    const { data: auth } = await sb.auth.getUser();
    if (!auth.user) return;
    const r = await sb.from('profiles').select('setup_done').maybeSingle();
    const list = (((r.data as { setup_done?: string[] } | null)?.setup_done) ?? []).filter((k) => k !== SETUP_DISMISSED);
    const u = await sb.from('profiles').update({ setup_done: list }).eq('id', auth.user.id);
    setMsg(u.error ? 'Not saved: ' + u.error.message : 'The setup steps are back on Home.');
  }
  return (
    <div className="setting-row">
      <span className="muted">{msg || 'Bring the Get set up steps back on Home.'}</span>
      <button type="button" className="btn small" onClick={() => void show()}>Show setup steps</button>
    </div>
  );
}
