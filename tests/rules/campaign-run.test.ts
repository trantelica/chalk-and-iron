import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { campaignStatusLine, canStartToday, countsForDay, readyLine, readyToStart, startQuestion, startTodayQuestion } from '../../src/rules/campaign-run';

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
  const c = (id: string, name: string, status: string, created_at: string, start_date = '2026-11-30', week_count = 4) => ({ id, name, status, created_at, start_date, week_count });
  const today = '2026-12-20';
  it('shows nothing with no draft, and only the newest draft with several', () => {
    expect(readyToStart([], today)).toBeNull();
    expect(readyToStart([c('1', 'Old', 'finished', '2026-11-01'), c('2', 'Running', 'active', '2026-11-02')], today)).toBeNull();
    const r = readyToStart([c('1', 'First', 'draft', '2026-12-01T10:00:00Z'), c('2', 'Second', 'draft', '2026-12-05T10:00:00Z'), c('3', 'Third', 'draft', '2026-12-03T10:00:00Z')], today);
    expect(r).toEqual({ draft: { id: '2', name: 'Second' }, running: null });
    expect(canStartToday(r!.running)).toBe(true);
  });
  it('with a campaign that still has days left: names it, and Home shows no button', () => {
    // Four weeks from Mon 30 Nov: the last day is Sun 27 Dec.
    const r = readyToStart([c('1', 'Next Block', 'draft', '2026-12-05'), c('2', 'Strength Block', 'active', '2026-11-02')], today);
    expect(r).toEqual({ draft: { id: '1', name: 'Next Block' }, running: { id: '2', name: 'Strength Block', over: false } });
    expect(canStartToday(r!.running)).toBe(false);
    // Its last day still counts as a day left.
    expect(readyToStart([c('1', 'Next', 'draft', '2026-12-05'), c('2', 'Strength', 'active', '2026-11-02')], '2026-12-27')!.running!.over).toBe(false);
  });
  it('once the running campaign has had its last day: Start today is offered, and ends it (decision A, 20 Dec)', () => {
    const r = readyToStart([c('1', 'Next Block', 'draft', '2026-12-05'), c('2', 'Strength Block', 'active', '2026-11-02')], '2026-12-28');
    expect(r!.running).toEqual({ id: '2', name: 'Strength Block', over: true });
    expect(canStartToday(r!.running)).toBe(true);
  });
  it('counts a shifted (blank) week of the running campaign', () => {
    const camps = [c('1', 'Next', 'draft', '2026-12-05'), c('2', 'Strength', 'active', '2026-11-02')];
    const shifts = [{ campaign_id: '2', blank_week_starts_on: '2026-12-07' }, { campaign_id: '1', blank_week_starts_on: '2026-12-14' }];
    expect(readyToStart(camps, '2026-12-28', shifts)!.running!.over).toBe(false);
    expect(readyToStart(camps, '2027-01-04', shifts)!.running!.over).toBe(true);
  });
  it('uses the plain words', () => {
    expect(readyLine('Strength Block', null)).toBe('Strength Block is ready.');
    expect(readyLine('Next Block', { name: 'Strength Block', over: false })).toBe('Next Block is ready. It can start after Strength Block ends.');
    expect(readyLine('Next Block', { name: 'Strength Block', over: true })).toBe('Next Block is ready. Strength Block has had its last day.');
    expect(startTodayQuestion('Strength Block')).toBe('Week 1 is this week. Start Strength Block?');
    expect(startTodayQuestion('Next Block', 'Strength Block')).toBe('Week 1 is this week. Start Next Block? Strength Block has had its last day and will end.');
  });
  it('Home works out today when Start today is tapped, never from the page (fresh check, 20 Dec)', () => {
    const home = readFileSync('src/app/app/page.tsx', 'utf8');
    const button = readFileSync('src/components/start-campaign.tsx', 'utf8');
    expect(home).not.toMatch(/<StartCampaign[^>]*today=/);
    expect(button).not.toMatch(/today\s*[:}]\s*\{?\s*today|today: string/);
    expect(button).toMatch(/startDate: trainingDay\(new Date\(\), timeZone\)/);
  });
});
