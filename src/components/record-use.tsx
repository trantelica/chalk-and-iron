'use client';
// Notes that a signed-in person used the app (usage on the Admin page; design
// Section 17): when a phone or planner page opens, when the app comes back on
// screen, and every ten minutes while it stays there. It shows nothing, and a
// note that cannot be sent (no connection) is dropped: only when, never what.

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { browserClient } from '@/lib/supabase/browser';
import { USE_EVERY_MS, countsAsUse, isDue, type LastUse } from '@/rules/usage';

let last: LastUse | null = null;

async function note(path: string) {
  if (document.visibilityState !== 'visible' || !countsAsUse(path)) return;
  try {
    const sb = browserClient();
    const person = (await sb.auth.getSession()).data.session?.user.id;
    if (!person || !isDue(last, person, Date.now())) return;
    const before = last;
    last = { person, at: Date.now() };
    const { error } = await sb.rpc('record_use');
    if (error) last = before; // tried again at the next page or return
  } catch { /* no connection: nothing is kept for later */ }
}

export function RecordUse() {
  const path = usePathname();
  useEffect(() => {
    const go = () => { void note(path); };
    go();
    document.addEventListener('visibilitychange', go);
    const timer = setInterval(go, USE_EVERY_MS);
    return () => { document.removeEventListener('visibilitychange', go); clearInterval(timer); };
  }, [path]);
  return null;
}
