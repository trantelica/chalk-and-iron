// Sitting: the bench, preacher, wrist-curl and leg machines share this body.
import { V, both, toeDir, type Leg, type Side } from './figure';
import { box, group, type Materials } from './gear';

/** Hips on a seat whose top is this high. */
export const onSeat = (top: number, z = 0) => V(0, top + 0.098, z);

/** Feet flat in front of the seat. */
export const feetFlat = (half: number, z: number, turnOut = 10): Record<Side, Leg> =>
  both((s) => ({ ankle: V(s * half, 0.08, z), pole: V(s * 0.1, 1, 0.4), toe: toeDir(s, turnOut) }));

/** A plain padded block to sit on. */
export function stool(m: Materials, top: number, z: number, depth = 0.4, width = 0.36) {
  return group(box(width, 0.07, depth, m.pad, 0, top - 0.035, z), box(0.08, top - 0.1, 0.08, m.frame, 0, (top - 0.1) / 2 + 0.03, z), box(width, 0.05, depth, m.frame, 0, 0.025, z));
}
