'use client';
import { useCallback, useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { applyLook } from '@/lib/look';
import { loadNotificationSettings, saveNotificationSettings } from '@/lib/notification-settings';
import { keyFor, pushSupported, readStore, turnOnRestAlerts } from '@/lib/phone-store';
import { checkCoachLink } from '@/rules/coach-intake';
import { ACCENTS, BACKGROUNDS, backgroundApplies, skinsFor, type Look } from '@/rules/look';
import { reminderTimeText, validReminderTime, type NotificationSettings, type NotificationSettingsChange } from '@/rules/notifications';
import { SignOutButton } from '@/components/sign-out';
import { ExportButton } from '@/components/export-button';
import { GettingStarted } from '@/components/getting-started';
import { markOnPhone } from '@/lib/intro-phone';
import { markNow } from '@/lib/intro';
import { FOCUS_HOWTO } from '@/lib/setup-steps';
import { TimeZoneChoice } from '@/components/time-zone-choice';
import { usePlannerMaybe } from '@/app/planner/planner-data';

// Settings (spec Section 5): Look (skin, accent, background), Show weights in,
// notifications (the three switches and the reminder time), the coach link,
// sign out. One page, opened from the phone and from the planner's Menu. A
// look change shows at once and is then saved; if it cannot be saved it goes
// back and says so. Every box has a fixed size, so the page does not shift.

interface Account extends Look { totals_unit: 'lb' | 'kg'; coach_link: string | null; skins_available: string[]; tips_on: boolean | null }

function Switch({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="setting-row">
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`btn small switch ${on ? 'selected' : ''}`} onClick={() => onChange(!on)}>{on ? 'On' : 'Off'}</button>
    </div>
  );
}

export function SettingsPanel() {
  const sb = browserClient();
  const planner = usePlannerMaybe();
  const [acct, setAcct] = useState<Account | null>(null);
  const [notes, setNotes] = useState<NotificationSettings | null>(null);
  const [userId, setUserId] = useState('');
  const [phoneOn, setPhoneOn] = useState(true);
  const [phoneMsg, setPhoneMsg] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const [time, setTime] = useState('07:00');

  const refreshPhone = useCallback((id: string) => {
    setPhoneOn(!pushSupported() || (Notification.permission === 'granted' && !!readStore(keyFor(id, 'push'), '')));
  }, []);

  useEffect(() => {
    (async () => {
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) { setError('You are signed out. Sign in again.'); return; }
      setUserId(auth.user.id);
      refreshPhone(auth.user.id);
      const r = await sb.from('profiles').select('skin, accent, background, totals_unit, coach_link, skins_available, tips_on').maybeSingle();
      if (r.error || !r.data) { setError('Your settings could not be read. Check your connection and reload.'); return; }
      setAcct(r.data as Account);
      setLink((r.data as Account).coach_link ?? '');
      try { const n = await loadNotificationSettings(sb); setNotes(n); setTime(n.reminder_time); } catch (e) { setError((e as Error).message); }
    })();
  }, [sb, refreshPhone]);

  const saved = () => { setError(''); setStatus('Saved'); };
  const failed = (msg: string) => { setStatus(''); setError(msg); };

  /** The look shows at once; if the account cannot keep it, it goes back. */
  async function changeLook(patch: Partial<Look>) {
    if (!acct) return;
    const next = { ...acct, ...patch };
    const before = acct;
    setAcct(next);
    applyLook(next);
    setStatus('Saving…');
    const r = await sb.from('profiles').update(patch).eq('id', userId);
    if (r.error) { setAcct(before); applyLook(before); failed('Not saved: ' + r.error.message); } else {
      saved();
      // Changing the skin or accent counts as using the look, even if it is changed back (the tip's "used" leaves no other trace).
      if ('skin' in patch || 'accent' in patch) {
        if (planner) void markNow(sb, [{ item: 'look', event: 'used' }]);
        else markOnPhone(userId, [{ item: 'look', event: 'used' }]);
      }
    }
  }

  async function changeUnit(u: 'lb' | 'kg') {
    if (!acct || acct.totals_unit === u) return;
    const before = acct;
    setAcct({ ...acct, totals_unit: u });
    const r = await sb.from('profiles').update({ totals_unit: u }).eq('id', userId);
    if (r.error) { setAcct(before); failed('Not saved: ' + r.error.message); } else { saved(); void planner?.reload(['profile']); }
  }

  async function changeNotes(change: NotificationSettingsChange) {
    if (!notes) return;
    const before = notes;
    setNotes({ ...notes, ...change });
    setStatus('Saving…');
    try { setNotes(await saveNotificationSettings(sb, change)); saved(); } catch (e) { setNotes(before); setTime(before.reminder_time); failed('Not saved: ' + (e as Error).message); }
  }

  async function saveLink() {
    const r = checkCoachLink(link);
    if (!r.ok) { failed(r.error); return; }
    if (r.value === (acct?.coach_link ?? null)) { setLink(r.value ?? ''); return; }
    const u = await sb.from('profiles').update({ coach_link: r.value }).eq('id', userId);
    if (u.error) { failed('Not saved: ' + u.error.message); return; }
    setLink(r.value ?? '');
    if (acct) setAcct({ ...acct, coach_link: r.value });
    saved();
  }

  async function allowPhone() {
    setPhoneMsg('Asking…');
    try {
      const msg = await turnOnRestAlerts(userId);
      setPhoneMsg(msg);
      refreshPhone(userId);
    } catch (e) { setPhoneMsg((e as Error).message); }
  }

  if (!acct) return <p className="muted">{error || 'Loading your settings…'}</p>;
  const skins = skinsFor(acct.skins_available);
  const bgOk = backgroundApplies(acct.skin);
  return (
    <div className="settings">
      <div className="status-line" role="status" aria-live="polite">{status}</div>
      {error && <div className="error" role="alert">{error}</div>}

      <h2>Look</h2>
      <div className="pbox">
        <div className="setting-group" role="group" aria-label="Skin">
          <span className="lab">Skin</span>
          <div className="row">
            {skins.map(([id, name]) => (
              <button key={id} type="button" className={`btn ${acct.skin === id ? 'selected' : ''}`} aria-pressed={acct.skin === id} onClick={() => void changeLook({ skin: id })}>{name}</button>
            ))}
          </div>
        </div>
        <div className="setting-group" role="group" aria-label="Accent">
          <span className="lab">Accent</span>
          <div className="row">
            <button type="button" className={`btn ${acct.accent === null ? 'selected' : ''}`} aria-pressed={acct.accent === null} onClick={() => void changeLook({ accent: null })}>Skin&apos;s own</button>
            {ACCENTS.map(([id, name]) => (
              <button key={id} type="button" className={`btn swatch ${acct.accent === id ? 'selected' : ''}`} aria-label={name} aria-pressed={acct.accent === id} onClick={() => void changeLook({ accent: id })}>
                <span className="swatch-dot" style={{ background: `var(--accent-${id})` }} />
              </button>
            ))}
          </div>
        </div>
        <div className="setting-group" role="group" aria-label="Background">
          <span className="lab">Background{bgOk ? '' : ' (Chalk and Iron skin only)'}</span>
          <div className="row">
            {BACKGROUNDS.map(([id, name]) => (
              <button key={id} type="button" className={`btn ${acct.background === id ? 'selected' : ''}`} aria-pressed={acct.background === id} disabled={!bgOk} onClick={() => void changeLook({ background: id })}>{name}</button>
            ))}
          </div>
        </div>
      </div>

      <h2>Weights</h2>
      <div className="pbox">
        <div className="setting-group" role="group" aria-label="Show weights in">
          <span className="lab">Show weights in</span>
          <div className="row">
            {(['lb', 'kg'] as const).map((u) => (
              <button key={u} type="button" className={`btn ${acct.totals_unit === u ? 'selected' : ''}`} aria-pressed={acct.totals_unit === u} onClick={() => void changeUnit(u)}>{u === 'lb' ? 'Pounds' : 'Kilograms'}</button>
            ))}
          </div>
          <span className="muted small-text">Graphs, records, history and totals, on the phone and the computer. The lb and kg switch on an exercise only changes what you type.</span>
        </div>
      </div>

      <h2>Notifications</h2>
      <div className="pbox">
        {notes ? (
          <>
            <Switch label="Rest alerts" on={notes.rest_alerts} onChange={(v) => void changeNotes({ rest_alerts: v })} />
            <Switch label="Coach cards" on={notes.coach_cards} onChange={(v) => void changeNotes({ coach_cards: v })} />
            <Switch label="Daily reminder" on={notes.daily_reminder} onChange={(v) => void changeNotes({ daily_reminder: v })} />
            <div className="setting-row">
              <label htmlFor="reminder-time">Reminder time</label>
              <input id="reminder-time" type="time" value={time} disabled={!notes.daily_reminder}
                onChange={(e) => {
                  setTime(e.target.value);
                  if (validReminderTime(e.target.value) && e.target.value !== notes.reminder_time) void changeNotes({ reminder_time: e.target.value });
                }} />
            </div>
            <TimeZoneChoice zone={notes.time_zone} onChange={(z) => void changeNotes({ time_zone: z })} />
            <div className="muted fixed-note">{notes.daily_reminder ? `Sent at ${reminderTimeText(notes.reminder_time)} (${notes.time_zone}), only on a day with a workout planned that you have not started.` : 'The reminder is off.'}</div>
          </>
        ) : <div className="muted">Loading…</div>}
        {pushSupported() && (
          <div className="setting-row">
            <span className="muted">{phoneOn ? 'Notifications are allowed on this phone.' : phoneMsg || 'This phone has not allowed notifications yet.'}</span>
            {!phoneOn && <button type="button" className="btn small" onClick={() => void allowPhone()}>Allow on this phone</button>}
          </div>
        )}
        <div className="muted">The switches apply to every phone that has allowed notifications. A Focus mode on the phone can hold notifications back. {FOCUS_HOWTO}</div>
      </div>

      <h2>Coach link</h2>
      <div className="pbox">
        <label>
          Link to your coach project
          <input type="text" inputMode="url" aria-label="Coach link" value={link} placeholder="https://" onChange={(e) => setLink(e.target.value)} onBlur={() => void saveLink()} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
        </label>
        <div className="muted">The Coach button opens this link. Leave it empty to clear it.</div>
      </div>

      <h2>Your data</h2>
      <div className="pbox"><ExportButton /><div className="muted">Everything you own, as a zip. To delete your account, open <a href="/planner/account">Account</a>.</div></div>

      <GettingStarted userId={userId} tipsOn={acct.tips_on !== false} inPlanner={!!planner} />
      <div className="row"><SignOutButton /></div>
    </div>
  );
}
