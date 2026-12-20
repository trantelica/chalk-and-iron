'use client';
import { useState } from 'react';
import { readCodeFromLink, signInWithTokenAndCreatePasskey } from '@/components/passkey';
import { forgetKeptPages } from '@/lib/phone-store';

export default function Reset() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go() {
    setBusy(true);
    setError('');
    const r = await fetch('/api/reset', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: readCodeFromLink() }) })
      .then((x) => x.json()).catch(() => ({ error: 'No connection. Try again.' }));
    if (r.error) { setError(r.error); setBusy(false); return; }
    const { problem } = await signInWithTokenAndCreatePasskey(r.tokenHash);
    if (problem) setError(problem);
    // Signed in without the sign-in page: drop any kept phone pages of whoever used this browser before.
    await forgetKeptPages();
    window.location.assign('/app');
  }
  return (
    <main className="page">
      <h1>Set up sign-in</h1>
      <p className="muted">Your old sign-in was switched off when this link was made. This makes a new passkey for your account. Your training history is not touched.</p>
      <button className="btn primary" onClick={go} disabled={busy}>{busy ? 'Setting up…' : 'Create new passkey'}</button>
      {error && <div className="error">{error}</div>}
    </main>
  );
}
