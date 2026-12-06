// Celebrations vary and never play identically twice in a row (spec Section 6).
import { describe, expect, it } from 'vitest';
import { DUST_VARIANTS, LOOK_VARIANTS, dustPuff, pickDifferent, recordLook, type RecordLook } from '../../src/rules/celebrations';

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

  it('two smoke clouds in a row differ in size, and the cloud rises and stays inside its reach', () => {
    let last: number | null = null;
    for (let i = 0; i < 200; i++) {
      const p = dustPuff(last, 300);
      expect(p.variant).not.toBe(last);
      expect(p.variant).toBeLessThan(DUST_VARIANTS);
      for (const b of p.wisps) expect(b.dy).toBeLessThan(0);
      for (const k of p.specks) expect(k.y).toBeLessThanOrEqual(0);
      last = p.variant;
    }
    const cloud = (v: number) => dustPuff(null, 300, () => (v + 0.5) / DUST_VARIANTS);
    const bigger = (a: number, b: number) => { expect(cloud(b).wisps.length).toBeGreaterThan(cloud(a).wisps.length); expect(cloud(b).specks.length).toBeGreaterThan(cloud(a).specks.length); };
    for (let v = 1; v < DUST_VARIANTS; v++) bigger(v - 1, v);
  });

  it('is big and dense but still cheap: at most 20 blurred wisps, many fine specks drawn as one layer', () => {
    for (let v = 0; v < DUST_VARIANTS; v++) {
      const p = dustPuff(null, 300, () => (v + 0.5) / DUST_VARIANTS);
      expect(p.wisps.length).toBeLessThanOrEqual(20);
      expect(p.wisps.length).toBeGreaterThanOrEqual(10);
      expect(p.specks.length).toBeGreaterThanOrEqual(30);
      for (const w of p.wisps) expect(w.size).toBeGreaterThanOrEqual(70);
    }
  });

  it('two record cards in a row never look the same, and all six looks can appear', () => {
    let last: RecordLook | null = null;
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const l = recordLook(last);
      if (last) expect(l.key).not.toBe(last.key);
      expect(l.index).toBeLessThan(LOOK_VARIANTS);
      seen.add(l.key);
      last = l;
    }
    expect(seen.size).toBe(LOOK_VARIANTS);
  });
});
