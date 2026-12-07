'use client';
import { useMemo, useState } from 'react';
import { allZones, deviceZone, searchZones, zoneLine, zonePlace } from '@/rules/time-zone';

// The time zone choice in Settings' Notifications section (stage 6A; spec
// Section 5, Settings). Shows the account's zone; "Change time zone" opens the
// choice, with this phone's zone offered first and then a searchable list. The
// training day, Home and the daily reminder follow a change at once. Saving
// is the parent's (set_notification_settings, which refuses a name that is
// not a real zone).

export function TimeZoneChoice({ zone, onChange }: { zone: string; onChange: (zone: string) => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const zones = useMemo(() => (open ? allZones() : []), [open]);
  const here = useMemo(() => (open ? deviceZone() : null), [open]);
  const found = useMemo(() => searchZones(zones, typed), [zones, typed]);

  function pick(z: string) {
    setOpen(false);
    setTyped('');
    if (z !== zone) onChange(z);
  }

  return (
    <div className="setting-group tz-choice" role="group" aria-label="Time zone">
      <div className="setting-row">
        <span>
          <span className="lab">Time zone</span>
          <span className="tz-current">{zoneLine(zone)}</span>
        </span>
        <button type="button" className="btn small" aria-expanded={open} onClick={() => { setOpen(!open); setTyped(''); }}>
          {open ? 'Close' : 'Change time zone'}
        </button>
      </div>
      {open && (
        <div className="tz-panel">
          {here && (
            <button type="button" className={`btn tz-here ${here === zone ? 'selected' : ''}`} aria-pressed={here === zone} onClick={() => pick(here)}>
              This device: {zonePlace(here)} ({here})
            </button>
          )}
          <input type="search" className="tz-search" aria-label="Search time zones" placeholder="Type a city, for example Chicago"
            value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          <ul className="tz-list" aria-label="Time zones">
            {found.map((z) => (
              <li key={z}>
                <button type="button" className={`tz-option ${z === zone ? 'selected' : ''}`} aria-pressed={z === zone} onClick={() => pick(z)}>
                  {zoneLine(z)}
                </button>
              </li>
            ))}
            {found.length === 0 && <li className="muted tz-none">No time zone matches “{typed}”. Try the nearest large city.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
