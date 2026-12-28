// Sitting: the bench, preacher, wrist-curl and leg machines share this body.
import { Vector3 } from 'three';
import { LEN, V, across, both, chestOf, elbowOf, rad, toeDir, type Arm, type Frame, type Leg, type Pose, type Side } from './figure';
import { box, cyl, disc, group, put, type Materials } from './gear';
import { column } from './cables';
import { shoulderIn, type Girdle } from './stand';

/** Hips on a seat whose top is this high. */
export const onSeat = (top: number, z = 0) => V(0, top + 0.098, z);

/** Feet flat in front of the seat. */
export const feetFlat = (half: number, z: number, turnOut = 10): Record<Side, Leg> =>
  both((s) => ({ ankle: V(s * half, 0.08, z), pole: V(s * 0.1, 1, 0.4), toe: toeDir(s, turnOut) }));

/** A plain padded block to sit on. */
export function stool(m: Materials, top: number, z: number, depth = 0.4, width = 0.36) {
  return group(box(width, 0.07, depth, m.pad, 0, top - 0.035, z), box(0.08, top - 0.1, 0.08, m.frame, 0, (top - 0.1) / 2 + 0.03, z), box(width, 0.05, depth, m.frame, 0, 0.025, z));
}

/** Hands on two handles beside the seat. `grip` is the left one. */
export const seatHands = (C: Frame, grip: Vector3, girdle: Girdle, pole = V(1, -0.8, -0.3)): Record<Side, Arm> =>
  both((s) => {
    const hand = grip.clone().setX(s * grip.x);
    const elbow = elbowOf(shoulderIn(C, s, girdle), hand, pole.clone().setX(s * pole.x));
    return { hand, elbow, girdle, front: V(0, 0.4, 1), thumb: across(V(0, 1, 0.3), elbow, hand), over: V(s, 0, 0) };
  });
/** The handles those hands hold. */
export function seatHandles(m: Materials, arm: Record<Side, Arm>) {
  return group(...Object.values(arm).map((a) => {
    const bar = cyl(0.0155, 0.17, m.steel, 'y', 16);
    bar.quaternion.setFromUnitVectors(V(0, 1, 0), a.thumb!);
    bar.position.copy(a.hand).addScaledVector(a.thumb!, -0.02);
    return bar;
  }));
}

/** The seat of a leg machine: thighs level, back against a pad that leans away a little. */
const LEG_LEAN = -12;
const LEG_GIRDLE: Girdle = [0, -0.012, -0.01];
export const legSeat = (top: number) => onSeat(top, -0.2);
/** Everything but the legs. `grip` is where the left handle sits, seen from the hips. */
export function legSitting(hip: Vector3, grip: Vector3): Omit<Pose, 'leg'> {
  return { hip: hip.clone(), pelvis: LEG_LEAN, chest: LEG_LEAN, head: -2, arm: seatHands(chestOf(hip, LEG_LEAN), hip.clone().add(grip), LEG_GIRDLE, V(0.5, 0, -1)) };
}
/** The seat, back pad, handles and stand of a leg machine, for a seat `depth` long. */
export function legChair(m: Materials, hip: Vector3, grip: Vector3, depth = 0.42) {
  const top = hip.y - 0.098;
  const back = group(box(0.36, 0.62, 0.07, m.pad, 0, 0.3, -0.189));
  back.position.copy(hip); back.rotation.x = rad(LEG_LEAN);
  const seat = box(0.36, 0.07, depth, m.pad, 0, top - 0.035, hip.z - 0.12 + depth / 2);
  const arm = legSitting(hip, grip).arm;
  const h = arm.L.hand;
  const stand = group(box(0.07, top - 0.08, 0.07, m.frame, 0, top / 2 - 0.02, hip.z), box(0.07, 0.05, 0.9, m.frame, 0, 0.025, hip.z), box(0.5, 0.05, 0.06, m.frame, 0, 0.025, hip.z + 0.42), box(0.5, 0.05, 0.06, m.frame, 0, 0.025, hip.z - 0.42), box(0.05, 0.62, 0.05, m.frame, 0, top + 0.16, hip.z - 0.31), box(0.05, 0.05, 0.32, m.frame, 0, top - 0.1, hip.z - 0.17));
  // Each handle stands on a bracket from under the seat.
  for (const s of [1, -1]) stand.add(box(0.03, h.y - top + 0.02, 0.03, m.frame, s * (h.x + 0.045), (h.y + top) / 2 - 0.06, h.z), box(h.x + 0.045, 0.03, 0.03, m.frame, s * (h.x + 0.045) / 2, top - 0.085, h.z), box(0.05, 0.02, 0.03, m.frame, s * (h.x + 0.02), h.y - 0.105, h.z));
  return { seat, back, handles: seatHandles(m, arm), stand };
}
/** A leg level in front of the hips with the shin swung forward by `swing` degrees from hanging. */
export function levelLeg(hip: Vector3, s: number, swing: number): Leg {
  const a = rad(swing);
  const knee = hip.clone().add(V(s * 0.1, 0, Math.sqrt(LEN.thigh ** 2 - 0.01 ** 2)));
  return { knee, ankle: knee.clone().add(V(0, -Math.cos(a), Math.sin(a)).multiplyScalar(LEN.shin)), toe: V(0, Math.sin(a), Math.cos(a)), sole: V(0, Math.cos(a), -Math.sin(a)) };
}
/**
 * The swinging arm of a leg machine, on the lifter's right, turning in line with the knees. A roller sits
 * `down` the shin and `front` of its middle. `tie` is where the wire pulls, in degrees around from the arm.
 */
export function legArm(m: Materials, hip: Vector3, down: number, front: number, tie: number, start: number) {
  const pivot = hip.clone().add(V(0, 0, 0.42));
  const arm = group(put(cyl(0.045, 0.42, m.pad, 'x', 24), -0.01, -down, front), box(0.03, down + 0.04, 0.045, m.steel, -0.255, -down / 2, 0), box(0.03, 0.04, Math.abs(front) + 0.03, m.steel, -0.255, -down, front / 2), put(disc(0.06, 0.04, m.iron), -0.262, 0, 0));
  const crank = box(0.025, 0.15, 0.04, m.steel, -0.295, -Math.cos(rad(tie)) * 0.07, Math.sin(rad(tie)) * 0.07);
  crank.rotation.x = -rad(tie);
  arm.add(crank);
  arm.position.copy(pivot);
  const col = column(m, V(-0.64, 0, hip.z - 0.5), V(0, 0, 1), 0.5, 1.5);
  const end = (swing: number) => { const a = rad(swing + tie); return pivot.clone().add(V(-0.295, -Math.cos(a) * 0.13, Math.sin(a) * 0.13)); };
  const rest = col.pulley.distanceTo(end(start));
  return {
    arm, col,
    swing(knee: Vector3, ankle: Vector3) {
      const a = Math.atan2(ankle.z - knee.z, knee.y - ankle.y);
      arm.rotation.x = -a;
      col.run(end(a * 180 / Math.PI), rest);
    },
  };
}
