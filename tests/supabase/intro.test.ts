// The feature introduction's data on Supabase's own local version (design
// Section 14), through real signed-in clients and real row-level security,
// as the screens will call it (src/lib/intro.ts). The rules are tested in
// detail on the quick test database (tests/db/intro.test.ts).
import { describe, expect, it } from 'vitest';
import { markNow, readIntroFacts, setShowTips, TOUR_AGAIN, type IntroDb } from '@/lib/intro';
import { connectCoach, registerAccount } from './helpers';

describe('the tour and tips on real Supabase', () => {
  it('reads the facts, records marks through the same door as the phone, and keeps Show tips', async () => {
    const ana = await registerAccount('IntroAna');
    const db = ana.client as unknown as IntroDb;
    const first = await readIntroFacts(db);
    expect(first).toMatchObject({ tipsOn: true, finishedWorkouts: 0, progress: {} });
    expect(await markNow(db, [{ item: 'tour_home', event: 'done' }, { item: 'look', event: 'shown' }])).toBe('');
    expect(await markNow(db, TOUR_AGAIN)).toBe('');
    const before = Date.now();
    const saved = await setShowTips(db, ana.id, false);
    expect(saved.error).toBe('');
    expect(Math.abs(saved.savedAt - before)).toBeLessThan(60_000); // the account's time of the save
    const after = await readIntroFacts(db);
    expect(after.tipsOn).toBe(false);
    expect(after.progress.look?.shownCount).toBe(1);
    expect(after.progress.tour_home?.replayAt).not.toBeNull();
    expect(after.progress.tour_workout?.replayAt).not.toBeNull();
    // A mark the database refuses comes back as its plain reason.
    const { data } = await ana.client.rpc('apply_changes', { p_changes: [{ id: crypto.randomUUID(), kind: 'intro.mark', data: { item: 'confetti', event: 'shown', at: new Date().toISOString() } }] });
    expect((data as { rejected: { reason: string }[] }).rejected[0].reason).toMatch(/Unknown part of the introduction/);
  });

  it('another person sees none of it, and a coach can neither read nor record it', async () => {
    const ana = await registerAccount('IntroAna2');
    const ben = await registerAccount('IntroBen');
    expect(await markNow(ana.client as unknown as IntroDb, [{ item: 'cardio', event: 'shown' }])).toBe('');
    const { data: seen } = await ben.client.from('intro_progress').select('item').eq('user_id', ana.id);
    expect(seen).toEqual([]);
    expect((await ben.client.from('intro_progress').insert({ user_id: ben.id, item: 'look' })).error).not.toBeNull();
    const coach = await connectCoach(ana.client);
    const call = (fn: string, body: unknown) => fetch(`${process.env.SUPABASE_TEST_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: process.env.SUPABASE_TEST_PUBLISHABLE_KEY!, Authorization: `Bearer ${coach.access}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect((await call('intro_facts', {})).ok).toBe(false);
    expect((await call('apply_changes', { p_changes: [{ id: crypto.randomUUID(), kind: 'intro.mark', data: { item: 'look', event: 'done', at: new Date().toISOString() } }] })).ok).toBe(false);
    const rows = await fetch(`${process.env.SUPABASE_TEST_URL}/rest/v1/intro_progress?select=item`, {
      headers: { apikey: process.env.SUPABASE_TEST_PUBLISHABLE_KEY!, Authorization: `Bearer ${coach.access}` },
    });
    expect(await rows.json()).toEqual([]);
  });
});
