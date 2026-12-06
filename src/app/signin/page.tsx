'use client';
import { useEffect, useState } from 'react';
import { signInWithPasskey } from '@/components/passkey';
import { browserClient } from '@/lib/supabase/browser';
import { safeNext } from '@/lib/return-path';
import { COACH_SETUP_PATH, COMPUTER_SIGN_IN, NO_COACH, isComputer, isHomeScreenApp } from '@/lib/setup-steps';

type Where = 'phone' | 'home-screen' | 'computer';

/** Where to go after signing in with no `next`: the phone screens on a phone;
 *  on a computer, Coach setup until a coach is connected, then the planner. */
async function landing(): Promise<string> {
  if (!isComputer()) return '/app';
  const sb = browserClient();
  const [grants, prof] = await Promise.all([
    sb.auth.oauth.listGrants().catch(() => null),
    sb.from('profiles').select('setup_done').maybeSingle(),
  ]);
  const kept = ((prof.data as { setup_done?: string[] } | null)?.setup_done) ?? [];
  const connected = kept.includes('coach') || kept.includes(NO_COACH) || (!!grants && !grants.error && (grants.data ?? []).length > 0);
  return connected ? '/planner' : COACH_SETUP_PATH;
}

export default function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [where, setWhere] = useState<Where>('phone');
  useEffect(() => setWhere(isHomeScreenApp() ? 'home-screen' : isComputer() ? 'computer' : 'phone'), []);

  async function go() {
    setBusy(true);
    setError('');
    const e = await signInWithPasskey();
    if (e) { setBusy(false); setError(e); return; }
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    window.location.assign(next ?? await landing());
  }

  return (
    <main className="page">
      {where === 'home-screen' ? (
        <>
          <p className="lead">One last Face ID and you&apos;re in.</p>
          <p className="muted">The Home Screen app keeps its own sign-in, so it asks this once.</p>
        </>
      ) : (
        <>
          <h1>Chalk and Iron</h1>
          <p className="muted">{where === 'computer' ? COMPUTER_SIGN_IN : 'Sign in with Face ID or Touch ID. There is no password.'}</p>
        </>
      )}
      <button className="btn primary" onClick={go} disabled={busy}>{busy ? 'Waiting…' : 'Sign in'}</button>
      {error && <div className="error">{error}</div>}
      <p className="muted">New here? You need an invite link from an admin. Locked out? Ask your admin for a reset link.</p>
    </main>
  );
}
