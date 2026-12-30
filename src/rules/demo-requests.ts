// Ask for a demo (Nate, 28 and 29 Dec 2026; docs/FORM_DEMOS.md Section 5): what
// the person sees after asking, and the admin's cards. Plain functions, so the
// tests can run them.
import { demoFor } from '@/form/lifts';
import { capitalizeName } from './capitalize';

export type DemoStatus = 'waiting' | 'making' | 'declined';

/** A person's own request, as they read it. */
export interface MyRequest { name: string; status: DemoStatus; reason: string | null; created_at: string }

/** One request, as admin_demo_requests answers. Declined ones are not sent. */
export interface AskedDemo {
  id: string; name: string; muscle: string; equipment: string;
  added_by: 'starter' | 'planner' | 'swap' | 'proposal';
  status: 'waiting' | 'making'; created_at: string; asked_by: string; email: string;
}

/** One card: a lift, and everyone who asked for it. */
export interface DemoCard { key: string; name: string; what: string; waiting: boolean; asks: AskedDemo[] }

const same = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** A request counts only while the exercise still has the name it was asked under. */
export const stillFor = (r: MyRequest | null, name: string): MyRequest | null => (r && same(r.name) === same(name) ? r : null);

/**
 * Why asking did not work, in plain words. "Needs a connection" is said only
 * when the phone has none: a friend with a good connection was told so while
 * the fault was ours (29 Dec 2026). `status` is 0 when no answer came at all.
 * The two codes are request_demo's own refusals, already in plain words.
 */
export function askProblem(r: { status: number; error: { code?: string; message: string } }, offline: boolean): string {
  if (offline) return 'Asking for a demo needs a connection.';
  if (r.status === 0) return 'Your account did not answer. Check your connection, then try again.';
  if (r.error.code === 'P0002' || r.error.code === '22023') return r.error.message;
  return 'Something went wrong on our side. Your connection is fine. Try again later.';
}

/** What the exercise says once its demo has been asked for. */
export function askedText(r: MyRequest): string {
  if (r.status === 'making') return 'This demo is being made.';
  if (r.status === 'declined') return `No demo is planned for this one.${r.reason ? ` ${r.reason}` : ''}`;
  return `You asked for this demo on ${day(r.created_at)}.`;
}

/**
 * The cards, newest first: requests for the same lift and equipment share one.
 * A lift whose demo has since opened needs nothing more, so it is left out.
 */
export function demoCards(rows: AskedDemo[]): DemoCard[] {
  const cards = new Map<string, DemoCard>();
  for (const r of rows) {
    if (demoFor(r.name, false)) continue;
    const key = `${same(r.name)}|${same(r.equipment)}`;
    const card = cards.get(key) ?? { key, name: r.name, what: [r.equipment, r.muscle].filter(Boolean).map(capitalizeName).join(' · '), waiting: false, asks: [] };
    card.asks.push(r);
    card.waiting ||= r.status === 'waiting';
    cards.set(key, card);
  }
  return [...cards.values()];
}

const ADDED: Record<AskedDemo['added_by'], string> = {
  starter: 'from the starter library', planner: 'added by them', swap: 'added in a swap', proposal: 'added by their coach',
};
/** "Sam Lee, sam@example.com, Dec 28, added by their coach". */
export const askLine = (r: AskedDemo) => `${r.asked_by}, ${r.email}, ${day(r.created_at)}, ${ADDED[r.added_by]}`;

/** The to-make list to paste into a building session: the lifts only, never who asked. */
export const makeList = (cards: DemoCard[]) => cards.map((c) => (c.what ? `${c.name} (${c.what})` : c.name)).join('\n');
