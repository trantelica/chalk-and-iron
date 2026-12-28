'use client';
import { useEffect, useState } from 'react';
import { isApplePhone, isHomeScreenApp } from '@/lib/setup-steps';
import { readCodeFromLink, signInWithTokenAndCreatePasskey } from '@/components/passkey';
import { forgetKeptPages } from '@/lib/phone-store';

export default function Register() {
  const [code, setCode] = useState('');
  const [state, setState] = useState<'checking' | 'ok' | 'bad' | 'busy' | 'ready'>('checking');
  const [next, setNext] = useState('/app');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const c = readCodeFromLink();
    setCode(c);
    fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: c }) })
      .then((r) => r.json())
      .then((r) => { setState(r.valid ? 'ok' : 'bad'); if (r.label) setName(r.label); })
      .catch(() => setState('bad'));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('busy');
    setError('');
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const r = await fetch('/api/register', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, name, email, timeZone, register: true }),
    }).then((x) => x.json()).catch(() => ({ error: 'No connection. Try again.' }));
    if (r.error) { setError(r.error); setState('ok'); return; }
    const out = await signInWithTokenAndCreatePasskey(r.tokenHash);
    if (!out.signedIn) { setError(out.problem ?? ''); setState('bad'); return; }
    // Signed in without the sign-in page: drop any kept phone pages of whoever used this browser before.
    await forgetKeptPages();
    if (out.problem) setError(out.problem);
    // On an iPhone in Safari the app must be added to the home screen before
    // notifications can work. Without a passkey the Home Screen app could not
    // sign in, so then Home comes first, where it offers to make one.
    setNext(!out.problem && isApplePhone() && !isHomeScreenApp() ? '/register/add-to-home' : '/app');
    setState('ready');
  }

  // Right after Face ID, before anything else: say plainly it worked (stage 6B fix).
  if (state === 'ready') {
    return (
      <main className="page">
        <section className="ready" aria-label="Your account is ready">
          <div className="ready-mark" aria-hidden="true">✓</div>
          <p className="lead">Your account is ready.</p>
          <p className="lead">You&apos;re signed in.</p>
          <p className="muted">No email needed: there is nothing to check.</p>
        </section>
        {error && <div className="error">{error}</div>}
        <button type="button" className="btn primary" onClick={() => window.location.assign(next)}>Next</button>
      </main>
    );
  }

  return (
    <main className="page">
      <h1>Join</h1>
      {state === 'checking' && <p className="muted">Checking your invite…</p>}
      {state === 'bad' && !error && <div className="error">This invite link is not valid. It may be used, expired or cancelled. Ask the person who invited you for a new one.</div>}
      {(state === 'ok' || state === 'busy') && (
        <form onSubmit={submit} className="panel">
          <label>Your name<input type="text" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" /></label>
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} autoComplete="email" aria-describedby="email-note" /></label>
          <p className="muted" id="email-note">Just your account name. Nothing is emailed to you.</p>
          <div className="muted" aria-label="Privacy">
            <div>The admin sees your name, email, the date you joined and how often you use the app and finish workouts, never what is in your workouts or your coach notes.</div>
            <div>The app&apos;s owner keeps an encrypted nightly backup for 30 days and does not look at it.</div>
            <div>Your coach sees only what you allow.</div>
            <div>You can download or delete everything at any time.</div>
          </div>
          <button className="btn primary" disabled={state === 'busy'}>{state === 'busy' ? 'Setting up…' : 'Create passkey'}</button>
        </form>
      )}
      {error && <div className="error">{error}</div>}
    </main>
  );
}
