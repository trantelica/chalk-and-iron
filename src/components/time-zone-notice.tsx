'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { browserClient } from '@/lib/supabase/browser';
import { saveNotificationSettings } from '@/lib/notification-settings';
import { readStore, writeStore } from '@/lib/phone-store';
import { deviceZone, zoneDiffers, zonePlace } from '@/rules/time-zone';

// Home's time zone notice (stage 6A; spec Section 5, Home): shown just under
// the reset notice when this phone's time zone differs from the account's,
// for example after a flight. "Switch" saves the phone's zone, and Home, the
// training day and the daily reminder follow it at once. "Keep" hides the
// notice on this phone until the phone's zone changes again.

export function TimeZoneNotice({ userId, accountZone }: { userId: string; accountZone: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const keptKey = `chalk-iron:${userId}:tz-kept`;

  useEffect(() => {
    const z = deviceZone();
    // "Keep" is remembered for this pair of zones only.
    setPhone(zoneDiffers(accountZone, z) && readStore(keptKey, '') !== `${accountZone}>${z}` ? z : null);
  }, [accountZone, keptKey]);

  if (!phone) return null;

  async function sw(z: string) {
    setBusy(true);
    setMsg('');
    try {
      await saveNotificationSettings(browserClient(), { time_zone: z });
      setPhone(null);
      router.refresh();
    } catch (e) {
      setMsg('Not switched: ' + (e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="notice" role="note" aria-label="Time zone">
      <div>This phone is on {zonePlace(phone)} time ({phone}). Your account is on {zonePlace(accountZone)} time ({accountZone}).</div>
      <div className="notice-detail">Your training day and daily reminder follow your account&apos;s time zone.</div>
      <div className="row">
        <button type="button" className="btn" disabled={busy} onClick={() => void sw(phone)}>Switch to {zonePlace(phone)}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => { writeStore(keptKey, `${accountZone}>${phone}`); setPhone(null); }}>Keep {zonePlace(accountZone)}</button>
      </div>
      {msg && <div className="notice-detail" role="alert">{msg}</div>}
    </div>
  );
}
