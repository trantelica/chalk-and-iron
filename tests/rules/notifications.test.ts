// Stage 5C: what each notification says, and the reminder time's format.
import { describe, expect, it } from 'vitest';
import { coachCardPush, DEFAULT_SETTINGS, reminderPush, reminderTimeText, validReminderTime } from '@/rules/notifications';

describe('a coach card\'s notification', () => {
  it('shows the card\'s heading and first line, and opens the Coach screen', () => {
    expect(coachCardPush({ id: 'c1', source: 'ChatGPT', kind: 'workout', summary_lines: ['Push A: add Cable Fly, 3 x 12'] })).toEqual({
      title: 'Coach · A workout', body: 'Push A: add Cable Fly, 3 x 12', url: '/app/coach', tag: 'card-c1',
    });
  });

  it('says how many more lines the card has, and keeps a long line short', () => {
    const p = coachCardPush({ id: 'c2', source: 'Claude', kind: 'campaign', summary_lines: ['x'.repeat(400), 'Week 2', 'Week 3'] });
    expect(p.title).toBe('Coach · A campaign');
    expect(p.body.endsWith('… (+2 more)')).toBe(true);
    expect(p.body.length).toBeLessThan(200);
  });

  it('gives each card its own tag, so a second card does not replace the first', () => {
    const one = coachCardPush({ id: 'a', source: 'Claude', kind: 'exercise', summary_lines: ['One'] });
    const two = coachCardPush({ id: 'b', source: 'Claude', kind: 'exercise', summary_lines: ['Two'] });
    expect(one.tag).not.toBe(two.tag);
  });
});

describe('the daily reminder\'s notification', () => {
  it('reads "Today: <workout>" and opens Home', () => {
    expect(reminderPush('Push A')).toEqual({ title: 'Today: Push A', body: '', url: '/app', tag: 'reminder' });
  });
});

describe('the reminder time', () => {
  it('starts at 7:00 am with the reminder off; rest alerts and coach cards on', () => {
    expect(DEFAULT_SETTINGS).toEqual({ rest_alerts: true, coach_cards: true, daily_reminder: false, reminder_time: '07:00' });
  });

  it('is 24-hour HH:MM', () => {
    for (const t of ['00:00', '07:00', '18:30', '23:59']) expect(validReminderTime(t), t).toBe(true);
    for (const t of ['7:00', '24:00', '07:60', '07:00:00', '', '7am']) expect(validReminderTime(t), t).toBe(false);
  });

  it('reads as people say it', () => {
    expect(reminderTimeText('07:00')).toBe('7:00 am');
    expect(reminderTimeText('00:05')).toBe('12:05 am');
    expect(reminderTimeText('12:00')).toBe('12:00 pm');
    expect(reminderTimeText('18:30')).toBe('6:30 pm');
  });
});
