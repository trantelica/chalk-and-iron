// Notifications (stage 5C, 2 Dec 2026; spec Section 2, "Other"; design
// Section 7): the three switches on the account, and what each notification
// says. Plain functions, so the tests can run them.

import { capitalizeName } from './capitalize';
import { cardHeading } from './inbox';

/** The account's notification settings, as get_notification_settings answers. */
export interface NotificationSettings {
  /** "Rest over" when the app is in the background. On by default. */
  rest_alerts: boolean;
  /** One notification per coach's card. On by default. */
  coach_cards: boolean;
  /** "Today: <workout>" at reminder_time. Off by default. */
  daily_reminder: boolean;
  /** 24-hour "HH:MM" in the person's own time zone. Starts at "07:00". */
  reminder_time: string;
  /** The person's time zone: a real IANA name (stage 6A). The training day and the reminder follow it. */
  time_zone: string;
}

/** What set_notification_settings takes: only what changes. */
export type NotificationSettingsChange = Partial<Pick<NotificationSettings, 'rest_alerts' | 'coach_cards' | 'daily_reminder' | 'reminder_time' | 'time_zone'>>;

export const DEFAULT_SETTINGS: Omit<NotificationSettings, 'time_zone'> = {
  rest_alerts: true, coach_cards: true, daily_reminder: false, reminder_time: '07:00',
};

const HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

/** True for a reminder time the account accepts: 24-hour "HH:MM". */
export function validReminderTime(t: string): boolean {
  return HHMM.test(t);
}

/** "07:00" as people read it: "7:00 am"; "18:30" as "6:30 pm". */
export function reminderTimeText(t: string): string {
  if (!validReminderTime(t)) return t;
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** One notification, as the service worker shows it (public/sw.js). */
export interface PushMessage { title: string; body: string; url: string; tag: string }

/** The Coach screen on the phone. */
export const COACH_URL = '/app/coach';
/** The Admin page. */
export const ADMIN_URL = '/planner/admin';
/** Home on the phone. */
export const HOME_URL = '/app';

const BODY_MAX = 160;
const clip = (s: string) => (s.length > BODY_MAX ? s.slice(0, BODY_MAX - 1).trimEnd() + '…' : s);

/**
 * A coach's card: its heading as the inbox shows it ("Coach · A workout"),
 * with its first line, and how many more it has. Opens the Coach screen. Each
 * card has its own tag, so a second card does not replace the first.
 */
export function coachCardPush(card: { id: string; source: string; kind: string; summary_lines: string[] }): PushMessage {
  const lines = card.summary_lines.map((l) => l.trim()).filter(Boolean);
  const more = lines.length > 1 ? ` (+${lines.length - 1} more)` : '';
  return {
    title: cardHeading(card),
    body: lines.length ? clip(lines[0]) + more : 'A new card is waiting for you.',
    url: COACH_URL,
    tag: `card-${card.id}`,
  };
}

/** Someone asked an admin for a form demo: the lift, and who asked. Opens the Admin page. */
export function demoRequestPush(r: { id: string; name: string; muscle: string; equipment: string }, askedBy: string): PushMessage {
  const what = [r.equipment, r.muscle].filter(Boolean).map(capitalizeName).join(' · ');
  return { title: `Demo request: ${r.name}`, body: clip(`${what ? `${what}. ` : ''}Asked by ${askedBy}.`), url: ADMIN_URL, tag: `demo-${r.id}` };
}

/** The daily reminder: "Today: Push A". Opens Home. */
export function reminderPush(workoutName: string): PushMessage {
  return { title: `Today: ${workoutName.trim() || 'your workout'}`, body: '', url: HOME_URL, tag: 'reminder' };
}
