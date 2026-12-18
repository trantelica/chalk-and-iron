'use client';
import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { loadNotificationSettings } from '@/lib/notification-settings';
import { keyFor, pushSupported, readStore, turnOnRestAlerts } from '@/lib/phone-store';

// "Turn on rest alerts" on Home (spec Section 5, Nate, 17 Dec): it used to sit
// on the workout screen, where it cost a row. It shows only while this phone
// has not allowed alerts, the browser can show them, and the account's own
// Rest alerts switch is on. Settings > Notifications has the same button.
export function RestAlertsPrompt({ userId }: { userId: string }) {
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!pushSupported()) return;
    const phoneOn = Notification.permission === 'granted' && !!readStore(keyFor(userId, 'push'), '');
    if (phoneOn) return;
    loadNotificationSettings(browserClient()).then((n) => { if (n.rest_alerts) setShow(true); }).catch(() => {});
  }, [userId]);

  async function allow() {
    setMsg('Asking…');
    try {
      const m = await turnOnRestAlerts(userId);
      setMsg(m);
      if (m === 'Rest alerts are on for this phone.') setShow(false);
    } catch (e) { setMsg((e as Error).message); }
  }

  if (!show) return null;
  return (
    <section className="panel" aria-label="Rest alerts">
      <div>Turn on rest alerts, so &quot;Rest over&quot; reaches you when the app is in the background or the phone is locked.</div>
      <button type="button" className="btn" onClick={() => void allow()}>Turn on rest alerts</button>
      {msg && <div className="muted" role="status">{msg}</div>}
    </section>
  );
}
