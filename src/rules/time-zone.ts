// The account's time zone (stage 6A, 5 Dec 2026; spec Section 5, Settings;
// design Section 7). The training day (3:00 am rule), Home and the daily
// reminder all follow it. Plain functions, so the tests can run them. The
// database keeps the same rule (app.is_time_zone in
// supabase/migrations/20261205000100_time_zone.sql) and refuses anything else.

const AREA = /^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[A-Za-z0-9_+-]+(\/[A-Za-z0-9_+-]+)?$/;

/** True for a zone name the account accepts: "Area/Place" from the IANA list, or UTC. */
export function isZoneName(name: string | null | undefined): name is string {
  return typeof name === 'string' && (name === 'UTC' || AREA.test(name));
}

/** Every zone this browser knows that the account accepts, sorted. */
export function allZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  let list: string[] = [];
  try { list = intl.supportedValuesOf?.('timeZone') ?? []; } catch { list = []; }
  return [...new Set([...list.filter(isZoneName), 'UTC'])].sort();
}

/** The zone this phone or computer is set to, if it is one the account accepts. */
export function deviceZone(): string | null {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isZoneName(z) ? z : null;
  } catch { return null; }
}

/** "America/Argentina/Buenos_Aires" as people read it: "Buenos Aires, Argentina (America)". Short and plain. */
export function zonePlace(name: string): string {
  if (name === 'UTC') return 'UTC';
  const parts = name.split('/').map((p) => p.replace(/_/g, ' '));
  const place = parts[parts.length - 1];
  const rest = parts.slice(1, -1);
  return rest.length ? `${place}, ${rest.join(', ')}` : place;
}

/** The zone's offset from universal time at a moment, as "UTC−7" or "UTC+5:30". */
export function zoneOffset(name: string, at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: name, timeZoneName: 'shortOffset' })
      .formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? '';
    const m = /^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/.exec(part);
    if (!m) return '';
    if (!m[1]) return 'UTC';
    return `UTC${m[1] === '-' ? '−' : '+'}${Number(m[2])}${m[3] && m[3] !== '00' ? `:${m[3]}` : ''}`;
  } catch { return ''; }
}

/** One line for a zone: "Denver (America/Denver), UTC−7". */
export function zoneLine(name: string, at: Date = new Date()): string {
  const off = zoneOffset(name, at);
  return name === 'UTC' ? 'UTC' : `${zonePlace(name)} (${name})${off ? `, ${off}` : ''}`;
}

const fold = (s: string) => s.toLowerCase().replace(/[_/,()]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * The zones that match what was typed, best first: a place that starts with
 * it, then a name that holds it. "new y" finds America/New_York; "denver",
 * "Mountain" does not (only real place names). At most `limit`.
 */
export function searchZones(zones: string[], typed: string, limit = 30): string[] {
  const q = fold(typed);
  if (!q) return zones.slice(0, limit);
  const starts: string[] = [];
  const holds: string[] = [];
  for (const z of zones) {
    const place = fold(zonePlace(z));
    const full = fold(z);
    if (place.startsWith(q) || full.split(' ').some((w, i, ws) => ws.slice(i).join(' ').startsWith(q))) starts.push(z);
    else if (full.includes(q) || place.includes(q)) holds.push(z);
  }
  return [...starts, ...holds].slice(0, limit);
}

/** True when the phone's zone differs from the account's, so Home offers to switch. */
export function zoneDiffers(account: string, device: string | null): device is string {
  return !!device && device !== account && canonical(device) !== canonical(account);
}

/** The browser's own spelling of a zone, so an old alias (Asia/Calcutta) matches its new name (Asia/Kolkata). */
function canonical(name: string): string {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone; } catch { return name; }
}
