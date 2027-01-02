// Standing still, or sitting up, while the arms work: what the curls, raises
// and presses share.
import { LEN, V, at, both, chestOf, gripOf, rad, toeDir, type Arm, type Frame, type Leg, type Pose, type Side } from './figure';
import { Matrix4, type Vector3 } from 'three';
import { barbell, dumbbell, group, type Gear, type Materials } from './gear';

export type Girdle = [out: number, up: number, front: number];

/** Standing tall, knees soft, the middle of the feet under the body. */
export const FEET: Record<Side, Leg> = both((s) => ({ ankle: V(s * 0.13, 0.08, -0.03), pole: V(s * 0.14, 0, 1), toe: toeDir(s, 12) }));
export const HIP = V(0, 0.911, -0.012);
export const LEAN = -1;
export const CHEST: Frame = chestOf(HIP, LEAN);

export const shoulderIn = (C: Frame, s: number, g: Girdle = [0, 0, 0]) => at(C, s * (0.185 + g[0]), 0.245 + g[1], -0.012 + g[2]);

export const standing = (arm: Record<Side, Arm>, points: Record<string, Vector3> = {}, head = 0): Pose =>
  ({ hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head, leg: both((s) => { const l = FEET[s > 0 ? 'L' : 'R']; return { ankle: l.ankle.clone(), pole: l.pole!.clone(), toe: l.toe.clone() }; }), arm, at: points });

/** An arm given by its angles: the upper arm so far forward of hanging and so far out, and the elbow bent to this inside angle. */
export function armBy(shoulder: Vector3, s: number, o: { forward: number; out: number; elbow: number; handOut?: number }): { elbow: Vector3; hand: Vector3 } {
  const f = rad(o.forward);
  const upper = V(s * Math.sin(rad(o.out)), -Math.cos(rad(o.out)) * Math.cos(f), Math.cos(rad(o.out)) * Math.sin(f));
  const elbow = shoulder.clone().addScaledVector(upper, LEN.upper);
  // The forearm folds up in front of the body, and may slope a little out or in.
  const a = f + rad(180 - o.elbow);
  const h = rad(o.handOut ?? o.out);
  const fore = V(s * Math.sin(h), -Math.cos(h) * Math.cos(a), Math.cos(h) * Math.sin(a));
  return { elbow, hand: elbow.clone().addScaledVector(fore, LEN.fore) };
}

/** The way the hand travels as the elbow bends, for an arm made by armBy. The thumb points this way with palms facing in; the back of the hand faces the other way in an underhand grip. */
export function curling(o: { forward: number; elbow: number }): Vector3 {
  const a = rad(o.forward + 180 - o.elbow);
  return V(0, Math.sin(a), Math.cos(a));
}

/** A barbell carried in both hands at the point the pose calls `bar`. */
export function carried(m: Materials, plates?: Parameters<typeof barbell>[1]): Gear {
  const bar = plates ? barbell(m, plates) : barbell(m);
  return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
}

/** A dumbbell in each hand. `way` gives the direction of the handle for the left (1) and right (-1) hand. `firm`: it turns as the back of the hand does, for a lift that turns the hands over. */
export function pair(m: Materials, way: (p: Pose, side: Side, s: number) => Vector3, size = 1, firm = false): Gear {
  const [left, right] = [dumbbell(m, size), dumbbell(m, size)];
  const z = V(0, 0, 1);
  return {
    root: group(left, right), parts: { 'left dumbbell': left, 'right dumbbell': right },
    move(p) {
      ([['L', 1, left], ['R', -1, right]] as const).forEach(([k, s, db]) => {
        db.position.copy(gripOf(p.arm[k]));
        const to = way(p, k, s).normalize();
        if (!firm) { db.quaternion.setFromUnitVectors(z, to); return; }
        const back = p.arm[k].over!.clone().addScaledVector(to, -p.arm[k].over!.dot(to)).normalize();
        db.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(back.clone().cross(to), back, to));
      });
    },
  };
}
