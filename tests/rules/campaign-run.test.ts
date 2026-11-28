import { describe, expect, it } from 'vitest';
import { campaignStatusLine, countsForDay, startQuestion } from '../../src/rules/campaign-run';

describe('the plain status line of a campaign (Library)', () => {
  it('says Draft, Running since, and Finished on', () => {
    expect(campaignStatusLine({ status: 'draft', start_date: '2026-11-23' }, 'America/Denver')).toBe('Draft');
    expect(campaignStatusLine({ status: 'active', start_date: '2026-11-23' }, 'America/Denver')).toBe('Running since Nov 23');
    expect(campaignStatusLine({ status: 'finished', start_date: '2026-11-23', updated_at: '2026-12-21T15:00:00Z' }, 'America/Denver')).toBe('Finished on Dec 21');
  });
});

describe('the question before a campaign starts', () => {
  it('a finished campaign says its last run\'s changes are not kept', () => {
    expect(startQuestion('Block', '2026-12-01', null, true)).toContain('not kept');
    expect(startQuestion('Block', '2026-12-01', null, false)).not.toContain('not kept');
  });
  it('names the campaign it will end', () => {
    expect(startQuestion('Block', '2026-12-01', 'Other', false)).toContain('"Other" is running now and will end');
  });
});

describe('which finished workouts mark a day Done (one rule everywhere)', () => {
  // Strength Block started again from Mon 23 Nov; its week 4 Legs A is Tue 15 Dec.
  it("ignores an earlier run's workout logged after the new start but before the day's week", () => {
    expect(countsForDay('2026-11-25', '2026-12-15', '2026-11-23')).toBe(false);
  });
  it('counts a workout of this run, on the day, later (made up) or a few days early in the same week', () => {
    expect(countsForDay('2026-12-15', '2026-12-15', '2026-11-23')).toBe(true);
    expect(countsForDay('2026-12-17', '2026-12-15', '2026-11-23')).toBe(true);
    expect(countsForDay('2026-12-14', '2026-12-15', '2026-11-23')).toBe(true);
  });
  it('never counts a workout before the run started', () => {
    expect(countsForDay('2026-11-20', '2026-11-24', '2026-11-23')).toBe(false);
  });
  it("follows a shifted day's new date", () => {
    // A shift moved the day from Tue 15 Dec to Tue 22 Dec: a workout on 16 Dec was for the old week.
    expect(countsForDay('2026-12-16', '2026-12-22', '2026-11-23')).toBe(false);
    expect(countsForDay('2026-12-22', '2026-12-22', '2026-11-23')).toBe(true);
  });
});
