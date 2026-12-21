// Reading and recording the feature introduction (design Section 14). The
// decisions are src/rules/intro.ts; this is how the screens reach the
// account. Works with the server's client (Home, the workout page, Settings
// and the planner load the facts with the page) and the browser's (the
// planner records a mark at once). The phone records its marks through the
// outbox instead: src/lib/intro-phone.ts.

import { factsFromRow, introChange, TOUR_PARTS, type IntroEvent, type IntroFacts, type IntroItem } from '@/rules/intro';

interface Answer<T> { data: T | null; error: { message: string } | null }
/** The few calls this needs from a Supabase client (a stand-in in the tests). */
export interface IntroDb {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<Answer<unknown>>;
  from(table: string): { update(values: Record<string, unknown>): { eq(column: string, value: unknown): PromiseLike<Answer<unknown>> } };
}

/** Everything the introduction decides from, in one read (public.intro_facts). Throws if it cannot be read. */
export async function readIntroFacts(sb: IntroDb): Promise<IntroFacts> {
  const { data, error } = await sb.rpc('intro_facts');
  if (error) throw new Error(error.message);
  return factsFromRow((data ?? {}) as Record<string, unknown>);
}

/**
 * Records marks at once, through the same door as the phone's changes
 * (apply_changes). For the planner, which is used online. Returns '' when
 * saved, or what went wrong.
 */
export async function markNow(sb: IntroDb, marks: { item: IntroItem; event: IntroEvent }[], now = Date.now()): Promise<string> {
  const changes = marks.map((m) => ({ id: crypto.randomUUID(), ...introChange(m.item, m.event, now) }));
  const { data, error } = await sb.rpc('apply_changes', { p_changes: changes });
  if (error) return error.message;
  const rejected = (data as { rejected?: { reason: string }[] } | null)?.rejected ?? [];
  return rejected.length ? rejected[0].reason : '';
}

/** The marks for Settings > Getting started > Show the tour again: part 1 on the next Home visit, part 2 at the next workout. */
export const TOUR_AGAIN: { item: IntroItem; event: IntroEvent }[] = TOUR_PARTS.map((item) => ({ item, event: 'replay' }));

/** Settings > Getting started > Tips > Show tips. Returns '' when saved, or what went wrong. */
export async function setShowTips(sb: IntroDb, userId: string, on: boolean): Promise<string> {
  const { error } = await sb.from('profiles').update({ tips_on: on }).eq('id', userId);
  return error ? error.message : '';
}
