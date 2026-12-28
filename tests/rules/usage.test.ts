import { describe, expect, it } from 'vitest';
import { USE_EVERY_MS, countsAsUse, isDue, usageCells } from '@/rules/usage';
import { isChange } from '@/lib/save-status';

describe('noting a use', () => {
  it('counts the phone app and the planner, not signing in or joining', () => {
    for (const p of ['/app', '/app/workout', '/planner', '/planner/admin']) expect(countsAsUse(p), p).toBe(true);
    for (const p of ['/', '/signin', '/register', '/reset', '/oauth/consent', '/application']) expect(countsAsUse(p), p).toBe(false);
  });

  it('is due at first, after ten minutes, and for another person at once', () => {
    expect(isDue(null, 'sam', 0)).toBe(true);
    expect(isDue({ person: 'sam', at: 1000 }, 'sam', 1000 + USE_EVERY_MS - 1)).toBe(false);
    expect(isDue({ person: 'sam', at: 1000 }, 'sam', 1000 + USE_EVERY_MS)).toBe(true);
    expect(isDue({ person: 'sam', at: 1000 }, 'lee', 1001)).toBe(true);
  });

  it('never shows as Saving, or as a failed save', () => {
    expect(isChange('https://x.supabase.co/rest/v1/rpc/record_use', 'POST')).toBe(false);
    expect(isChange('https://x.supabase.co/rest/v1/rpc/apply_changes', 'POST')).toBe(true);
  });
});

describe('what the Admin page shows', () => {
  it('shows a dash for use not recorded yet, but still counts the workouts saved before', () => {
    expect(usageCells({ id: 'a', last_used_at: null, days_used_30: 0, sign_ins: 0, workouts: 12, workouts_30: 7, last_workout_on: '2026-12-26' }, 'en-US'))
      .toEqual({ lastUsed: '–', daysUsed: '–', signIns: '–', workouts: '12', workouts30: '7', lastWorkout: 'Dec 26, 2026' });
  });
  it('shows the figures', () => {
    const c = usageCells({ id: 'a', last_used_at: '2026-12-28T22:05:00Z', days_used_30: 4, sign_ins: 2, workouts: 0, workouts_30: 0, last_workout_on: null }, 'en-US', 'America/Denver');
    expect(c.lastUsed).toMatch(/^Dec 28, 2026, 3:05\sPM$/);
    expect(c).toMatchObject({ daysUsed: '4', signIns: '2', workouts: '0', lastWorkout: '–' });
  });
  it('shows dashes when the figures could not be read', () => {
    expect(new Set(Object.values(usageCells(undefined)))).toEqual(new Set(['–']));
  });
});
