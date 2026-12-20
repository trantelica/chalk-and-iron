import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { boxUnit, boxValue, entryUnit, fromPounds, totalText, unitNotSaved } from '@/rules/units';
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

// Decision B (Nate, 20 Dec): a weight is typed in its exercise's own unit (Enter in) everywhere,
// the planner included; Show weights in governs only what is shown afterward.
describe('typing a weight in the exercise\'s own unit', () => {
  it('uses the Enter in unit picked on the phone, else the exercise\'s own, and never Show weights in', () => {
    expect(entryUnit('lb')).toBe('lb');
    expect(entryUnit('lb', 'kg')).toBe('kg');
    expect(entryUnit('kg', null)).toBe('kg');
    expect(entryUnit('bw', 'kg')).toBe('bw');
  });
  it('a planner box falls back only for a body-weight exercise', () => {
    expect(boxUnit('kg', undefined, 'lb')).toBe('kg');
    expect(boxUnit('lb', 'kg', 'lb')).toBe('kg');
    expect(boxUnit('bw', undefined, 'lb')).toBe('lb');
  });
  it('a box shows the value as typed in its unit, or the pounds in its unit', () => {
    expect(boxValue(110.231, { value: 50, unit: 'kg' }, 'kg')).toBe(50);
    expect(boxValue(110.231, { value: 50, unit: 'kg' }, 'lb')).toBe(110.2);
    expect(boxValue(100, { value: 100, unit: 'lb' }, 'kg')).toBe(45.4);
    expect(boxValue(100, { value: null, unit: null }, 'lb')).toBe(100);
  });
  it('the History set editor and the plan\'s weight boxes type in the exercise\'s unit, not the account\'s', () => {
    const history = readFileSync('src/app/planner/(shell)/history/page.tsx', 'utf8');
    const active = readFileSync('src/app/planner/(shell)/active/page.tsx', 'utf8');
    expect(history).toMatch(/typedToPounds\(v, entry\), entered_value: v, entered_unit: entry/);
    expect(history).not.toMatch(/typedToPounds\(v, view\)/);
    expect(active).toMatch(/typedToPounds\(v, unit\), value: v, unit \}/);
    expect(active).not.toMatch(/typedToPounds\(v, view\)/);
    expect(readFileSync('src/app/planner/planner-data.tsx', 'utf8')).toContain("from('exercise_display_units')");
  });
});

describe('the Show toggle with no connection (fresh check, 20 Dec)', () => {
  it('says so in plain words, never the browser\'s own text', () => {
    expect(unitNotSaved('TypeError: Load failed')).toBe('Not saved: no connection. Try again when you have signal.');
    expect(unitNotSaved('Failed to fetch')).toBe('Not saved: no connection. Try again when you have signal.');
    expect(unitNotSaved('permission denied for table profiles')).toBe('Not saved. Try again.');
    expect(readFileSync('src/components/show-unit-toggle.tsx', 'utf8')).not.toMatch(/'Not saved: ' \+/);
  });
});
