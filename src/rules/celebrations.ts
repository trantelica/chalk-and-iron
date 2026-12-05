// How celebrations vary (spec Section 6): no celebration plays identically
// twice in a row. Pure, so it is tested directly.

/** A random whole number below `n`, never `last` when there is a choice. */
export function pickDifferent(n: number, last: number | null, rand: () => number = Math.random): number {
  if (n <= 1) return 0;
  const pick = Math.floor(rand() * (n - 1));
  return last === null || last < 0 || last >= n ? Math.floor(rand() * n) : pick >= last ? pick + 1 : pick;
}

/** One soft, blurred wisp of a smoke cloud (never a round ball), as offsets from the middle of the button. */
export interface SmokeWisp { x: number; size: number; dx: number; dy: number; delay: number }
/** One fine speck, as an offset from the middle of the button. */
export interface Speck { x: number; y: number; r: number }
export interface DustPuff { variant: number; wisps: SmokeWisp[]; specks: Speck[] }

/** Three cloud sizes: small, medium, large. Each has its own wisp count, reach and speck count. Big and dense (Nate, 3 Dec). */
const PUFFS = [
  { wisps: 10, specks: 30, size: [70, 110], reach: [60, 110], spread: 110 },
  { wisps: 14, specks: 50, size: [95, 150], reach: [90, 170], spread: 160 },
  { wisps: 18, specks: 70, size: [120, 200], reach: [130, 250], spread: 220 },
] as const;
export const DUST_VARIANTS = PUFFS.length;

/** The smoke cloud of one logged set: many big blurred wisps that overlap into one cloud, and many fine specks, all rising. */
export function dustPuff(last: number | null, width: number, rand: () => number = Math.random): DustPuff {
  const variant = pickDifferent(PUFFS.length, last, rand);
  const p = PUFFS[variant];
  const half = Math.min(width * 0.45, p.spread * 1.2);
  const wisps: SmokeWisp[] = [];
  for (let i = 0; i < p.wisps; i++) {
    const reach = p.reach[0] + rand() * (p.reach[1] - p.reach[0]);
    wisps.push({
      x: Math.round((rand() - 0.5) * 2 * half),
      size: Math.round(p.size[0] + rand() * (p.size[1] - p.size[0])),
      dx: Math.round((rand() - 0.5) * p.spread),
      dy: -Math.round(reach),
      delay: Math.round(rand() * 220),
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
  return { variant, wisps, specks };
}

/** Six record looks, each with its own crack pattern, backdrop and way the name arrives. */
export const LOOK_VARIANTS = 6;
export interface RecordLook { index: number; crack: number; cycle: number; key: string }
export function recordLook(last: RecordLook | null, rand: () => number = Math.random): RecordLook {
  const index = pickDifferent(LOOK_VARIANTS, last ? last.index : null, rand);
  return { index, crack: index, cycle: index % 2, key: String(index) };
}
