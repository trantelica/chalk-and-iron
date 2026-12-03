'use client';
import { browserClient } from '@/lib/supabase/browser';
import { clearPhoneCopy, sendBeforeSignOut } from '@/lib/phone-store';

/** Sign out: anything not yet sent goes first; then what the app keeps on this phone is cleared. */
export function SignOutButton() {
  return (
    <button className="btn" onClick={async () => {
      const sb = browserClient();
      const left = await sendBeforeSignOut();
      if (left && !window.confirm(`${left} change${left === 1 ? ' has' : 's have'} not reached your account yet, because there is no connection. Signing out now loses ${left === 1 ? 'it' : 'them'}. Sign out anyway?`)) return;
      await clearPhoneCopy();
      await sb.auth.signOut();
      window.location.assign('/signin');
    }}>Sign out</button>
  );
}
