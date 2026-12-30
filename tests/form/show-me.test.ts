// What Show Me decides before it draws: whose button it is, which demo an
// exercise gets, the muscle colors, and where the muscle names sit.
import { describe, expect, it } from 'vitest';
import accents from '../../tokens/accents.json';
import form from '../../tokens/form.json';
import { MUSCLES } from '@/form/body';
import { MUSCLE_LABEL, litColors, spread } from '@/form/labels';
import { DEMOS, demoFor, demosFor, showMeOffered, type Slug } from '@/form/lifts';

describe('which demo an exercise gets', () => {
  it('the very same name, whatever its capitals and spaces', () => {
    expect(demoFor('Barbell Back Squat', true)).toBe('barbell-back-squat');
    expect(demoFor('  barbell  back squat ', true)).toBe('barbell-back-squat');
  });
  it('never a guess: another squat, or a longer name, gets none', () => {
    for (const n of ['Back Squat', 'Barbell Front Squat', 'Paused Barbell Back Squat', '']) expect(demoFor(n, true)).toBeNull();
  });
  it('never a draft, and for anyone but the admin only a lift open to everyone', () => {
    for (const s of Object.keys(DEMOS) as Slug[]) {
      if (DEMOS[s].release === 'draft') expect(demoFor(DEMOS[s].name, true)).toBeNull();
      if (DEMOS[s].release !== 'everyone') expect(demoFor(DEMOS[s].name, false)).toBeNull();
    }
    expect(showMeOffered(true)).toBe(true);
    expect(showMeOffered(false)).toBe(demosFor(false).length > 0);
  });
  it('the 42 core lifts are open to everyone (Nate, 29 Dec)', () => {
    expect(demosFor(false).length).toBeGreaterThanOrEqual(42);
    expect(demoFor('Barbell Back Squat', false)).toBe('barbell-back-squat');
  });
});

describe('the lit muscles', () => {
  const own = form.colors;
  it('take every accent a person can choose, with a paler one for the helpers', () => {
    for (const a of accents.accents) {
      const c = litColors(a.value, own);
      expect(c.main).toBe(a.value);
      expect(c.help).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.help).not.toBe(c.main);
    }
  });
  it('keep the reviewed colors when the accent is white, or not a plain color', () => {
    for (const a of ['#ffffff', '', 'red']) expect(litColors(a, own)).toMatchObject({ main: own.main, help: own.help });
  });
  it('every muscle has a name, and names never crowd each other', () => {
    for (const m of MUSCLES) expect(MUSCLE_LABEL[m].text).not.toBe('');
    const rows = spread([{ x: 200, y: 50 }, { x: 200, y: 10 }, { x: 200, y: 20 }, { x: 200, y: 300 }], 56, 88).map((s) => s.row);
    expect(rows).toEqual([10, 66, 122, 300]);
  });
  it('the lines from the names to the muscles do not cross', () => {
    const rows = spread([{ x: 171, y: 182, m: 'abs' }, { x: 151, y: 200, m: 'side abs' }, { x: 114, y: 206, m: 'forearms' }], 56, 88);
    expect(rows.map((s) => s.m)).toEqual(['abs', 'forearms', 'side abs']);
  });
});
