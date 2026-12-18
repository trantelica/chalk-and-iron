import { describe, expect, it } from 'vitest';
import { marqueeTiming, MARQUEE_PX_PER_SECOND, MARQUEE_REST_SECONDS } from '@/components/marquee';
import { totalText, KG_PER_LB } from '@/rules/units';
import { isNetworkFailure, NO_CONNECTION } from '@/rules/cardio';

describe('a long name or note scrolls slowly', () => {
  it('does not scroll text that fits', () => {
    expect(marqueeTiming(0)).toBeNull();
    expect(marqueeTiming(-5)).toBeNull();
  });
  it('slides at 35 pixels a second and rests two seconds at each end', () => {
    for (const distance of [60, 150, 400]) {
      const t = marqueeTiming(distance)!;
      const slide = t.seconds - MARQUEE_REST_SECONDS; // a pass is half a rest, the slide, half a rest
      expect(distance / slide).toBeCloseTo(MARQUEE_PX_PER_SECOND, 0);
      expect(MARQUEE_REST_SECONDS).toBe(2);
      // Each half rest is that share of the pass, so the two halves at an end make the full rest.
      expect(t.seconds * (t.restPercent / 100) * 2).toBeCloseTo(MARQUEE_REST_SECONDS, 1);
    }
  });
});

describe('volume follows the totals unit', () => {
  it('shows pounds as pounds, whole numbers with a thousands comma', () => {
    expect(totalText(1234.5, 'lb')).toBe('1,235 lb');
    expect(totalText(0, 'lb')).toBe('0 lb');
  });
  it('converts to kilograms with the app factor', () => {
    expect(totalText(1000, 'kg')).toBe(`${Math.round(1000 * KG_PER_LB)} kg`);
    expect(totalText(1000, 'kg')).toBe('454 kg');
    expect(totalText(10000, 'kg')).toBe('4,536 kg');
  });
});

describe('cardio offline', () => {
  it('has the plain message', () => {
    expect(NO_CONNECTION).toBe("No connection. Cardio saves only when you're online: try again when you have signal.");
  });
  it('knows what each browser says when a request never arrives', () => {
    for (const m of ['Failed to fetch', 'TypeError: Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed', 'Network request failed']) expect(isNetworkFailure(m), m).toBe(true);
    for (const m of ['That name is already used by another live exercise.', 'new row violates row-level security policy']) expect(isNetworkFailure(m), m).toBe(false);
  });
});
