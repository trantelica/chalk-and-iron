// How celebrations vary (spec Section 6): no celebration plays identically
// twice in a row. Pure, so it is tested directly.

/** A random whole number below `n`, never `last` when there is a choice. */
export function pickDifferent(n: number, last: number | null, rand: () => number = Math.random): number {
  if (n <= 1) return 0;
  const pick = Math.floor(rand() * (n - 1));
  return last === null || last < 0 || last >= n ? Math.floor(rand() * n) : pick >= last ? pick + 1 : pick;
}

export interface DustGrain { size: number; dx: number; dy: number; delay: number; left: number }
export interface DustPuff { variant: number; grains: DustGrain[] }

/** Three puff sizes: small, medium, large. Each has its own grain count and reach. */
const PUFFS = [
  { count: 8, size: [4, 8], reach: [24, 50] },
  { count: 13, size: [5, 11], reach: [34, 72] },
  { count: 18, size: [6, 14], reach: [44, 100] },
] as const;
export const DUST_VARIANTS = PUFFS.length;

/** The grains of one puff, as offsets from the middle of the button. */
export function dustPuff(last: number | null, width: number, rand: () => number = Math.random): DustPuff {
  const variant = pickDifferent(PUFFS.length, last, rand);
  const p = PUFFS[variant];
  const grains: DustGrain[] = [];
  for (let i = 0; i < p.count; i++) {
    const angle = -Math.PI * (0.1 + 0.8 * rand());
    const reach = p.reach[0] + rand() * (p.reach[1] - p.reach[0]);
    grains.push({
      size: Math.round(p.size[0] + rand() * (p.size[1] - p.size[0])),
      dx: Math.round(Math.cos(angle) * reach),
      dy: Math.round(Math.sin(angle) * reach),
      delay: Math.round(rand() * 80),
      left: Math.round((rand() - 0.5) * width * 0.8),
    });
  }
  return { variant, grains };
}

/** Record card looks: three crack patterns and two ways round the color cycle. */
export const CRACK_VARIANTS = 3;
export const CYCLE_VARIANTS = 2;
export interface RecordLook { crack: number; cycle: number; key: string }
export function recordLook(last: RecordLook | null, rand: () => number = Math.random): RecordLook {
  // Three cracks and two cycles make six looks; the next one differs from the last in at least one part.
  const total = CRACK_VARIANTS * CYCLE_VARIANTS;
  const lastIndex = last ? last.crack * CYCLE_VARIANTS + last.cycle : null;
  const i = pickDifferent(total, lastIndex, rand);
  const crack = Math.floor(i / CYCLE_VARIANTS);
  const cycle = i % CYCLE_VARIANTS;
  return { crack, cycle, key: `${crack}-${cycle}` };
}
