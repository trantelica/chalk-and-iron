import { describe, expect, it } from 'vitest';
import { campaignStatusLine, countsForDay, readyLine, readyToStart, startQuestion, startTodayQuestion } from '../../src/rules/campaign-run';

describe('the plain status line of a campaign (Library)', () => {
  it('says Draft, Running since, and plain Finished', () => {
    expect(campaignStatusLine({ status: 'draft', start_date: '2026-11-23' })).toBe('Draft');
    expect(campaignStatusLine({ status: 'active', start_date: '2026-11-23' })).toBe('Running since Nov 23');
    expect(campaignStatusLine({ status: 'finished', start_date: '2026-11-23' })).toBe('Finished');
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

describe('a campaign waiting to start on Home (Input from Coach)', () => {
  const c = (id: string, name: string, status: string, created_at: string) => ({ id, name, status, created_at });
  it('shows nothing with no draft, and only the newest draft with several', () => {
    expect(readyToStart([])).toBeNull();
    expect(readyToStart([c('1', 'Old', 'finished', '2026-11-01'), c('2', 'Running', 'active', '2026-11-02')])).toBeNull();
    const r = readyToStart([c('1', 'First', 'draft', '2026-12-01T10:00:00Z'), c('2', 'Second', 'draft', '2026-12-05T10:00:00Z'), c('3', 'Third', 'draft', '2026-12-03T10:00:00Z')]);
    expect(r).toEqual({ draft: { id: '2', name: 'Second' }, runningName: null });
  });
  it('names the running campaign when one runs, so Home shows no button', () => {
    const r = readyToStart([c('1', 'Next Block', 'draft', '2026-12-05'), c('2', 'Strength Block', 'active', '2026-11-02')]);
    expect(r).toEqual({ draft: { id: '1', name: 'Next Block' }, runningName: 'Strength Block' });
  });
  it('uses the plain words', () => {
    expect(readyLine('Strength Block', null)).toBe('Strength Block is ready.');
    expect(readyLine('Next Block', 'Strength Block')).toBe('Next Block is ready. It can start after Strength Block ends.');
    expect(startTodayQuestion('Strength Block')).toBe('Week 1 is this week. Start Strength Block?');
  });
});
