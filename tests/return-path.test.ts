import { describe, expect, it } from 'vitest';
import { safeNext, signInPath } from '@/lib/return-path';

describe('sign-in returns only to a page on this site', () => {
  it('keeps a path on this site, with its query', () => {
    expect(safeNext('/planner/coach-setup')).toBe('/planner/coach-setup');
    expect(safeNext('/app/workout?start=today')).toBe('/app/workout?start=today');
  });
  it('refuses another site, however it is written', () => {
    for (const bad of ['//evil.com', '//evil.com/planner', '/\\evil.com', '/\\/evil.com', 'https://evil.com', 'evil.com', 'javascript:alert(1)', '/\t/evil.com', '/\n/evil.com', '/a\\b', '', null, undefined]) {
      expect(safeNext(bad as string | null | undefined), String(bad)).toBeNull();
    }
  });
  it('refuses a loop back to sign-in and an overlong path', () => {
    expect(safeNext('/signin')).toBeNull();
    expect(safeNext('/signin?next=/app')).toBeNull();
    expect(safeNext('/' + 'a'.repeat(600))).toBeNull();
  });
  it('builds the sign-in address with the path encoded', () => {
    expect(signInPath('/planner/coach-setup')).toBe('/signin?next=%2Fplanner%2Fcoach-setup');
    expect(signInPath('/app/workout?start=today')).toBe('/signin?next=%2Fapp%2Fworkout%3Fstart%3Dtoday');
    expect(signInPath('//evil.com')).toBe('/signin');
  });
});
