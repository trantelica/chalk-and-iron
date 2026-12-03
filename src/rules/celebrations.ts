// How celebrations vary (spec Section 6): no celebration plays identically
// twice in a row. Pure, so it is tested directly.

/** A random whole number below `n`, never `last` when there is a choice. */
export function pickDifferent(n: number, last: number | null, rand: () => number = Math.random): number {
  if (n <= 1) return 0;
  const pick = Math.floor(rand() * (n - 1));
  return last === null || last < 0 || last >= n ? Math.floor(rand() * n) : pick >= last ? pick + 1 : pick;
}

/** One soft, blurred haze blob of a smoke cloud, as offsets from the middle of the button. */
export interface SmokeBlob { x: number; size: number; dx: number; dy: number; delay: number }
/** One fine speck, as an offset from the middle of the button. */
export interface Speck { x: number; y: number; r: number }
export interface DustPuff { variant: number; blobs: SmokeBlob[]; specks: Speck[] }

/** Three cloud sizes: small, medium, large. Each has its own blob count, reach and speck count. */
const PUFFS = [
  { blobs: 4, specks: 12, size: [26, 40], reach: [26, 48], spread: 36 },
  { blobs: 5, specks: 20, size: [34, 54], reach: [40, 76], spread: 56 },
  { blobs: 6, specks: 30, size: [44, 72], reach: [56, 110], spread: 80 },
] as const;
export const DUST_VARIANTS = PUFFS.length;

/** The smoke cloud of one logged set: a few blurred haze blobs and many fine specks, all rising. */
export function dustPuff(last: number | null, width: number, rand: () => number = Math.random): DustPuff {
  const variant = pickDifferent(PUFFS.length, last, rand);
  const p = PUFFS[variant];
  const half = Math.min(width * 0.4, p.spread * 1.5);
  const blobs: SmokeBlob[] = [];
  for (let i = 0; i < p.blobs; i++) {
    const reach = p.reach[0] + rand() * (p.reach[1] - p.reach[0]);
    blobs.push({
      x: Math.round((rand() - 0.5) * 2 * half),
      size: Math.round(p.size[0] + rand() * (p.size[1] - p.size[0])),
      dx: Math.round((rand() - 0.5) * p.spread),
      dy: -Math.round(reach),
      delay: Math.round(rand() * 160),
    });
  }
  const specks: Speck[] = [];
  for (let i = 0; i < p.specks; i++) {
    specks.push({
      x: Math.round((rand() - 0.5) * 2 * (half + p.spread * 0.3)),
      y: -Math.round(rand() * p.reach[1] * 0.9),
      r: 1 + Math.round(rand()),
    });
  }
  return { variant, blobs, specks };
}

/** Six record looks, each with its own crack pattern, backdrop and way the name arrives. */
export const LOOK_VARIANTS = 6;
export interface RecordLook { index: number; crack: number; cycle: number; key: string }
export function recordLook(last: RecordLook | null, rand: () => number = Math.random): RecordLook {
  const index = pickDifferent(LOOK_VARIANTS, last ? last.index : null, rand);
  return { index, crack: index, cycle: index % 2, key: String(index) };
}
