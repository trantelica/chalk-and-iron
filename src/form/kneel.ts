// Kneeling tall on a pad and leaning from the knees, with the thighs, hips and
// trunk in one line: what the Nordic curl and the reverse Nordic curl share.
import { V, both, chestOf, rad, type Leg, type Pose, type Side } from './figure';
import type { Vector3 } from 'three';
import { box, group, type Materials } from './gear';

/** The top of the pad the knees are on. */
export const PAD = 0.04;
const THIGH = 0.42;

/** The hips and the lean of everything above them, for a body leaning this far forward of upright from the knees. `fold` bends it at the hips. */
export function leaning(knee: Vector3, lean: number, fold = 0): Pick<Pose, 'hip' | 'pelvis' | 'chest' | 'head'> {
  const hip = V(0, knee.y + THIGH * Math.cos(rad(lean)), knee.z + THIGH * Math.sin(rad(lean)));
  return { hip, pelvis: lean + fold, chest: lean + fold, head: lean + fold };
}
/** The chest of that body. */
export const chestIn = (b: Pick<Pose, 'hip' | 'pelvis' | 'chest'>) => chestOf(b.hip, b.pelvis, b.chest);

/** On a thicker pad that ends before the feet, toes tucked under on the floor. */
export const THICK = 0.062;
export const TUCKED = { knee: V(0.115, THICK + 0.046, 0), ankle: V(0.115, 0.137, -0.419) };
export const tucked = (): Record<Side, Leg> => both((s) => ({ ankle: TUCKED.ankle.clone().setX(s * TUCKED.ankle.x), knee: TUCKED.knee.clone().setX(s * TUCKED.knee.x), toe: V(0, -1, 0), sole: V(0, 0, 1), toes: V(0, -0.02, 1) }));

/** The tops of the feet flat on the pad. */
export const FLAT_KNEE = V(0.11, PAD + 0.041, 0);
const FLAT_ANKLE = V(0.11, PAD + 0.057, -Math.sqrt(THIGH ** 2 - 0.016 ** 2));
export const flatFeet = (): Record<Side, Leg> => both((s) => ({ ankle: FLAT_ANKLE.clone().setX(s * FLAT_ANKLE.x), knee: FLAT_KNEE.clone().setX(s * FLAT_KNEE.x), toe: V(0, -0.45, -1).normalize(), sole: V(0, -1, 0.45).normalize() }));

/** The pad: under the knees, the shins and, on the thin one, the feet. */
export const kneelingPad = (m: Materials, thick = PAD, long = 0.78, ahead = 0.15) => group(box(0.62, thick - 0.002, long, m.pad, 0, (thick - 0.002) / 2, ahead - long / 2));
