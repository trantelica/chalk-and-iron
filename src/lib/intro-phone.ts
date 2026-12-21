'use client';
// The feature introduction on the phone (design Section 14). The phone works
// with no signal, so:
//   * a mark (a tip shown, Got it, a feature used, a tour part done, Show the
//     tour again) goes into the outbox (src/lib/outbox.ts) the moment it is
//     made, is kept in the phone's storage, and is sent with everything else
//     once there is a connection; a mark sent twice counts once;
//   * the phone keeps its own copy of the facts: the newest the account
//     answered with, plus every mark made on this phone since. Each decision
//     uses that copy, so a tip dismissed with no signal never shows again,
//     before or after the account hears of it;
//   * a page shown from the phone's kept copy (no signal) carries older facts
//     than the phone's own copy; the newer one always wins.

import { keyFor, outboxFor, readStore, writeStore } from '@/lib/phone-store';
import { introChange, phoneFacts, withMarks, type IntroEvent, type IntroFacts, type IntroItem } from '@/rules/intro';

const kept = (userId: string) => readStore<IntroFacts | null>(keyFor(userId, 'intro'), null);
const keep = (userId: string, f: IntroFacts) => writeStore(keyFor(userId, 'intro'), f);

/**
 * The facts to decide from on this phone. `fresh` is what the page loaded
 * from the account (null if it could not). Null when there are none at all (a
 * phone that has never loaded them): show nothing rather than guess.
 */
export function introFactsOnPhone(userId: string, fresh: IntroFacts | null): IntroFacts | null {
  const mine = kept(userId);
  const f = phoneFacts(fresh, mine, outboxFor(userId).entries);
  if (f && f !== mine) keep(userId, f);
  return f;
}

/**
 * Sends marks still waiting (made with no signal) from a screen with no sync of
 * its own: now, and whenever the connection returns. Returns the way to stop.
 */
export function sendWaitingMarks(userId: string): () => void {
  const box = outboxFor(userId);
  const send = () => { if (box.count) void box.flush(); };
  send();
  window.addEventListener('online', send);
  const iv = setInterval(send, 10000); // a try that found no signal is made again
  return () => { window.removeEventListener('online', send); clearInterval(iv); };
}

/** Records marks on this phone: kept at once, in the outbox and the phone's copy, and sent with everything else. */
export function markOnPhone(userId: string, marks: { item: IntroItem; event: IntroEvent }[], now = Date.now()) {
  const box = outboxFor(userId);
  box.add(marks.map((m) => introChange(m.item, m.event, now)));
  const mine = kept(userId);
  if (mine) keep(userId, withMarks(mine, marks.map((m) => ({ ...m, at: now }))));
  void box.flush();
}
