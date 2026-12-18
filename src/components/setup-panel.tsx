'use client';
import { useCallback, useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { RestAlertsPrompt } from '@/components/rest-alerts-prompt';
import { keyFor, pushSupported, readStore, turnOnRestAlerts } from '@/lib/phone-store';
import { NoCoachContent } from '@/components/no-coach';
import { COACH_SETUP_PATH, COMPUTER_SIGN_IN, FOCUS_HOWTO, IPHONE_IN_SAFARI, NO_COACH, SETUP_DISMISSED, SETUP_STEPS, isHomeScreenApp, type SetupStep } from '@/lib/setup-steps';

// Home's "Get set up" panel (stage 6B, spec Section 5). Four steps that tick
// themselves from real state: the app running from the home screen, this
// phone allowed to send notifications, a coach app connected, and a first plan
// accepted. A step once seen done is kept in profiles.setup_done, so it stays
// ticked. The panel hides when all four are done or when closed; Settings >
// Getting started > Show setup steps brings it back. A person with no plan that
// can add a connector can choose to go without a coach (`no_coach`): steps 3 and
// 4 then count as not needed, so the panel can finish.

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
  const have = kept;
  const noCoach = have.includes(NO_COACH);
  const done = (s: SetupStep) => live[s] || kept.includes(s) || (noCoach && (s === 'coach' || s === 'plan'));
  // With the panel closed or finished, a phone that has not allowed rest alerts still gets its own prompt.
  if (kept.includes(SETUP_DISMISSED) || SETUP_STEPS.every(done)) return <RestAlertsPrompt userId={userId} />;

  async function allow() {
    setMsg('Asking…');
    try { setMsg(await turnOnRestAlerts(userId)); await read(userId); } catch (e) { setMsg((e as Error).message); }
  }
  const mark = (s: SetupStep) => <span aria-hidden="true">{done(s) ? '✓' : '○'}</span>;
  const state = (s: SetupStep) => (noCoach && (s === 'coach' || s === 'plan') && !live[s] && !kept.includes(s) ? 'not needed' : done(s) ? 'done' : 'to do');
  async function chooseNoCoach(on: boolean) {
    const list = on ? [...have.filter((k) => k !== NO_COACH), NO_COACH] : have.filter((k) => k !== NO_COACH);
    await save(list);
  }

  return (
    <section className="panel setup" aria-label="Get set up">
      <div className="row spread">
        <div className="lab">Get set up</div>
        <button type="button" className="btn small" onClick={() => void save([...kept.filter((k) => k !== SETUP_DISMISSED), SETUP_DISMISSED])}>Hide</button>
      </div>
      <div className="muted">Each step ticks itself when done.</div>
      <ol className="setup-steps">
        <li aria-label={`Step 1, add to Home Screen, ${state('home_screen')}`}>
          {mark('home_screen')} <strong>Add to Home Screen.</strong>
          {!done('home_screen') && <div className="muted"><strong>{IPHONE_IN_SAFARI}.</strong> Rest alerts need it. <a href="/register/add-to-home">Show me how</a></div>}
        </li>
        <li aria-label={`Step 2, allow notifications, ${state('notifications')}`}>
          {mark('notifications')} <strong>Allow notifications.</strong>
          {!done('notifications') && (
            <>
              <button type="button" className="btn small" onClick={() => void allow()}>Allow notifications</button>
              {msg && <div className="muted" role="status">{msg}</div>}
              <details className="muted"><summary>Use a Focus mode?</summary>{FOCUS_HOWTO}</details>
            </>
          )}
        </li>
        <li aria-label={`Step 3, set up your coach on a computer, ${state('coach')}`}>
          {mark('coach')} <strong>Set up your coach on a computer.</strong>
          {!done('coach') && (
            <div className="muted">
              <div>On a computer, open <strong>{origin}{COACH_SETUP_PATH}</strong></div>
              <div>{COMPUTER_SIGN_IN}</div>
            </div>
          )}
          {!live.coach && !kept.includes('coach') && (
            noCoach
              ? <div className="muted">Not needed: you chose no coach. <button type="button" className="btn small" onClick={() => void chooseNoCoach(false)}>Set up a coach after all</button></div>
              : <NoCoachContent on={false} onChange={(on) => void chooseNoCoach(on)} />
          )}
        </li>
        <li aria-label={`Step 4, ask your coach for your first plan, ${state('plan')}`}>
          {mark('plan')} <strong>Ask your coach for your first plan.</strong>
          {!done('plan') && <div className="muted">Accept the card it sends here.</div>}
        </li>
      </ol>
    </section>
  );
}

/** Settings > Getting started: brings the panel back on Home. */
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
