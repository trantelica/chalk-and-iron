'use client';
import { useEffect } from 'react';
import { isHomeScreenApp } from '@/lib/setup-steps';

// Shown after the passkey when the Join page was open in Safari (stage 6B).
// Notifications work only from the home screen, so this says how to add it.
export default function AddToHome() {
  useEffect(() => {
    if (isHomeScreenApp()) window.location.replace('/app');
  }, []);
  return (
    <main className="page">
      <h1>Add to Home Screen</h1>
      <p>Your passkey is ready. One more thing: Chalk and Iron needs to live on your home screen, or it cannot send rest alerts.</p>
      <ol className="steps">
        <li>Tap the <strong>Share</strong> button at the bottom of Safari (a square with an arrow pointing up).</li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
        <li>Tap <strong>Add</strong>.</li>
        <li>Close Safari and open <strong>Chalk and Iron</strong> from your home screen.</li>
      </ol>
      <p className="muted">When you open it from the home screen, it asks you to sign in with Face ID, then shows your setup steps.</p>
      <a className="btn link-btn" href="/app">Skip for now</a>
    </main>
  );
}
