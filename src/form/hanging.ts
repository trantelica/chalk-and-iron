// Hanging from a bar, or held up on two: the body follows the shoulders, and
// the shoulders follow the hands.
import { V, at, chestOf } from './figure';
import type { Vector3 } from 'three';
import { box, cyl, group, nearGlass, put, type Materials } from './gear';
import type { Girdle } from './stand';

/** The hips that put the shoulder joint (without the shoulder blade's own movement) here. */
export function hipUnder(shoulder: Vector3, pelvis: number, chest = pelvis): Vector3 {
  const from = at(chestOf(V(0, 0, 0), pelvis, chest), 0, 0.245, -0.012);
  return V(0, shoulder.y - from.y, shoulder.z - from.z);
}

/** Where the shoulder joint ends up once the shoulder blade has carried it. */
export const carriedBy = (hip: Vector3, pelvis: number, chest: number, s: number, g: Girdle) =>
  at(chestOf(hip, pelvis, chest), s * (0.185 + g[0]), 0.245 + g[1], -0.012 + g[2]);

/** The height of the pull-up bar's middle. */
export const BAR = 2.3;

/** A pull-up station: a straight bar between two posts, wide enough to hang clear of both. */
export function pullUpBar(m: Materials) {
  const bar = put(cyl(0.0155, 1.5, m.steel, 'x', 16), 0, BAR, 0);
  const [left, right] = ([1, -1] as const).map((s) => group(box(0.07, BAR + 0.06, 0.07, m.frame, s * 0.76, BAR / 2 + 0.03, 0), box(0.09, 0.05, 1.1, m.frame, s * 0.76, 0.025, 0)));
  return { root: group(bar, left, right), bar, see: nearGlass(left, right, 0.8) };
}
