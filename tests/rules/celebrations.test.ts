// Celebrations vary and never play identically twice in a row (spec Section 6).
import { describe, expect, it } from 'vitest';
import { CRACK_VARIANTS, CYCLE_VARIANTS, DUST_VARIANTS, dustPuff, pickDifferent, recordLook, type RecordLook } from '../../src/rules/celebrations';

describe('celebration variety', () => {
  it('never picks the last variant again, whatever the random numbers are', () => {
    for (let last = 0; last < 5; last++) {
      for (const r of [0, 0.1, 0.5, 0.99, 0.9999]) expect(pickDifferent(5, last, () => r)).not.toBe(last);
    }
  });

  it('every variant can be reached', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) seen.add(pickDifferent(4, 2));
    expect([...seen].sort()).toEqual([0, 1, 3]);
  });

  it('two dust puffs in a row differ in size, and the grains stay inside the puff', () => {
    let last: number | null = null;
    for (let i = 0; i < 200; i++) {
      const p = dustPuff(last, 300);
      expect(p.variant).not.toBe(last);
      expect(p.variant).toBeLessThan(DUST_VARIANTS);
      for (const g of p.grains) expect(g.dy).toBeLessThanOrEqual(0); // rises
      last = p.variant;
    }
    const sizes = new Set<number>();
    for (let v = 0; v < DUST_VARIANTS; v++) sizes.add(dustPuff(null, 300, () => (v + 0.5) / DUST_VARIANTS).grains.length);
    expect(sizes.size).toBe(DUST_VARIANTS);
  });

  it('two record cards in a row never look the same', () => {
    let last: RecordLook | null = null;
    for (let i = 0; i < 300; i++) {
      const l = recordLook(last);
      if (last) expect(l.key).not.toBe(last.key);
      expect(l.crack).toBeLessThan(CRACK_VARIANTS);
      expect(l.cycle).toBeLessThan(CYCLE_VARIANTS);
      last = l;
    }
  });
});
