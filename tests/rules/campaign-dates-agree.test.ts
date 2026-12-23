// Campaign dates are worked out in three places: campaignPosition (days.ts, date to week),
// dateOfCampaignDay / campaignEndDate / nextBlankWeek (planner.ts, week to date) and
// campaignWeeks / campaignDates (the coach connector). They must agree for every campaign the
// app can really make: any start date, 1 to 6 weeks, and blank weeks from the app's own shift
// button or a coach's shift_forward_weeks (both pick the week with nextBlankWeek's rule; the
// database function in 20261202000200_cardio.sql does the same).
// A shift made after a campaign's last day would land on a week past the end and make the planner's
// and the connector's end dates disagree, so it is never offered: the planner hides the button and the
// connector refuses the proposal once campaignIsOver is true (item 12). The last tests below cover that,
// and the end a coach's shift card gets, so it cannot be accepted after the last day either (fresh check, 22 Dec).
import { describe, expect, it } from 'vitest';
import { addDays, campaignPosition, mondayOf, nextRollover, rolloverAfterDay, trainingDay } from '@/rules/days';
import { campaignEndDate, campaignIsOver, dateOfCampaignDay, nextBlankWeek } from '@/rules/planner';
import { campaignDates, campaignWeeks } from '@/server/connector/tools-library';

const starts = Array.from({ length: 16 }, (_, i) => addDays('2026-12-24', i)); // every weekday, across a year end
const dayOffsets = [-10, 0, 3, 8, 15, 22];

/** Every way to shift up to three times, each on a day not before the last shift, while the campaign is still running. */
function blankSets(start: string, weekCount: number): string[][] {
  const out: string[][] = [[]];
  const grow = (blank: string[], from: number) => {
    if (blank.length === 3) return;
    for (let k = from; k < dayOffsets.length; k++) {
      const today = addDays(start, dayOffsets[k]);
      if (today > campaignEndDate(start, weekCount, blank)) continue; // a finished run is ended on Home, not shifted
      const next = [...blank, nextBlankWeek(today, start, blank)];
      out.push(next);
      grow(next, k);
    }
  };
  grow([], 0);
  return out;
}

describe('the three campaign-date calculations agree', () => {
  it('week and weekday to date, date back to week and weekday, and the last day', () => {
    let cases = 0;
    for (const start of starts) for (let weekCount = 1; weekCount <= 6; weekCount++) for (const blank of blankSets(start, weekCount)) {
      const camp = { id: 'c', name: 'c', start_date: start, week_count: weekCount, status: 'active' };
      const days = Array.from({ length: weekCount * 7 }, (_, i) => ({ id: `d${i}`, week: Math.floor(i / 7) + 1, weekday: (i % 7) + 1, workout_id: 'w' }));
      const viaConnector = campaignDates(camp, days, blank);
      const connectorDate = new Map(viaConnector.dates.map((d) => [`${d.week}:${d.weekday}`, d.date]));
      const label = `${start} x${weekCount} blank ${blank.join(',') || 'none'}`;

      expect(viaConnector.endDate, `end, ${label}`).toBe(campaignEndDate(start, weekCount, blank));
      expect(viaConnector.mondays, `mondays, ${label}`).toEqual(campaignWeeks(start, weekCount, blank));
      for (const d of days) {
        const date = dateOfCampaignDay(start, d.week, d.weekday, blank);
        if (date < start) { // days before the start date in week 1 are never played
          expect(connectorDate.has(`${d.week}:${d.weekday}`), `before start, ${label}`).toBe(false);
          expect(campaignPosition(date, start, weekCount, blank), `before start, ${label}`).toBeNull();
          continue;
        }
        expect(connectorDate.get(`${d.week}:${d.weekday}`), `connector date of ${d.week}:${d.weekday}, ${label}`).toBe(date);
        expect(campaignPosition(date, start, weekCount, blank), `position of ${date}, ${label}`).toEqual({ week: d.week, weekday: d.weekday });
      }
      // Every calendar day around the campaign maps to a week and weekday that maps back to it, or to none.
      const end = campaignEndDate(start, weekCount, blank);
      for (let date = addDays(start, -9); date <= addDays(end, 9); date = addDays(date, 1)) {
        const pos = campaignPosition(date, start, weekCount, blank);
        if (pos) expect(dateOfCampaignDay(start, pos.week, pos.weekday, blank), `round trip of ${date}, ${label}`).toBe(date);
        else expect(date < start || date > end || blank.includes(mondayOf(date)), `${date} outside, ${label}`).toBe(true);
      }
      cases++;
    }
    expect(cases).toBeGreaterThan(1000);
  });
});

describe('a shift after the last day', () => {
  it('is never allowed, and every allowed shift lands on a week inside the campaign', () => {
    for (const start of starts) for (let weekCount = 1; weekCount <= 6; weekCount++) {
      let blank: string[] = [];
      for (let n = 0; n < 4; n++) {
        const end = campaignEndDate(start, weekCount, blank);
        expect(campaignIsOver(addDays(end, 1), start, weekCount, blank)).toBe(true); // the day after the last day
        expect(campaignIsOver(end, start, weekCount, blank)).toBe(false); // the last day itself still allows a shift
        const week = nextBlankWeek(end, start, blank); // shifting on the last day
        expect(week <= end, `lands inside, ${start} x${weekCount} blank ${blank.join(',')}`).toBe(true);
        blank = [...blank, week];
        expect(campaignDates({ id: 'c', name: 'c', start_date: start, week_count: weekCount, status: 'active' }, [], blank).endDate).toBe(campaignEndDate(start, weekCount, blank));
      }
    }
  });
});

describe('a coach\'s shift card ends at 3:00 am after the campaign\'s last day (fresh check, 22 Dec)', () => {
  it('in any time zone, including ones off by :30 or :45, and across a change of clocks', () => {
    expect(rolloverAfterDay('2027-01-03', 'America/Denver').toISOString()).toBe('2027-01-04T10:00:00.000Z');
    expect(rolloverAfterDay('2027-01-03', 'Asia/Kolkata').toISOString()).toBe('2027-01-03T21:30:00.000Z');
    expect(rolloverAfterDay('2027-01-03', 'Asia/Kathmandu').toISOString()).toBe('2027-01-03T21:15:00.000Z');
    expect(rolloverAfterDay('2027-01-03', 'Pacific/Kiritimati').toISOString()).toBe('2027-01-03T13:00:00.000Z');
    expect(rolloverAfterDay('2027-01-03', 'Etc/GMT+12').toISOString()).toBe('2027-01-04T15:00:00.000Z');
    expect(rolloverAfterDay('2027-03-13', 'America/Denver').toISOString()).toBe('2027-03-14T09:00:00.000Z'); // clocks go forward at 2:00 am that night
    expect(rolloverAfterDay('2027-11-06', 'America/Denver').toISOString()).toBe('2027-11-07T10:00:00.000Z'); // and back at 2:00 am
    // The same moment a "change today" card made on that day ends at.
    expect(rolloverAfterDay('2027-01-03', 'America/Denver')).toEqual(nextRollover(new Date('2027-01-03T20:00:00Z'), 'America/Denver'));
  });

  it('is the very moment the campaign counts as over, so the card is never live after the last day', () => {
    for (const tz of ['America/Denver', 'Europe/London', 'Asia/Kolkata', 'Australia/Sydney']) {
      for (const start of starts) for (let weekCount = 1; weekCount <= 6; weekCount += 5) for (const blank of [[], [mondayOf(addDays(start, 7))]]) {
        const end = campaignEndDate(start, weekCount, blank);
        const ends = rolloverAfterDay(end, tz).getTime();
        expect(campaignIsOver(trainingDay(new Date(ends - 1), tz), start, weekCount, blank)).toBe(false);
        expect(campaignIsOver(trainingDay(new Date(ends), tz), start, weekCount, blank)).toBe(true);
      }
    }
  });
});
