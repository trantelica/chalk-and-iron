import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fromPounds, totalText } from '@/rules/units';
import { viewWeight, volumeText } from '@/rules/planner';

// One account setting governs every displayed weight (Nate, 18 Dec 2026).
describe('one weights unit', () => {
  it('the phone and the planner write the same weight the same way for the account unit', () => {
    expect(viewWeight(100, 'kg')).toBe('45.4 kg');
    expect(fromPounds(100, 'kg')).toBe(45.4);
    expect(viewWeight(100, 'lb')).toBe('100 lb');
  });
  it('the workout total and the planner session volume agree', () => {
    expect(totalText(1000, 'kg')).toBe(volumeText(1000, 0, 'kg'));
    expect(totalText(1000, 'lb')).toBe(volumeText(1000, 0, 'lb'));
  });
  it('the planner has no weights switch of its own any more', () => {
    const data = readFileSync('src/app/planner/planner-data.tsx', 'utf8');
    const shell = readFileSync('src/app/planner/(shell)/shell.tsx', 'utf8');
    expect(data).not.toMatch(/planner-view|setView\b/);
    expect(data).toMatch(/totals_unit/);
    expect(shell).not.toMatch(/menu-units|setView/);
  });
});
