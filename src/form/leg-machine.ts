// What the leg extension and the seated leg curl lessons share: the machine
// with a back pad that slides and locks, and everything the lifter does on it
// besides the rep.
import type { Vector3 } from 'three';
import { V, both, lerp, rad, toeDir, type Arm, type Leg, type Pose, type Side } from './figure';
import { box, cyl, group, put, type Gear, type Materials } from './gear';
import { shifted, type Mark } from './lesson';
import { along, flow, moving } from './lesson-kit';
import { legArm, legChair, legSitting, levelLeg } from './sit';
import { CROUCHED, NOBODY, choosing, faced, pinned } from './weight-pin';

/** The machine, and where its roller is from the knee: `down` the shin and `front` of its middle. `rest` is the shin's angle with the weights down, in degrees forward of hanging. */
export interface LegMachine { hip: Vector3; grip: Vector3; down: number; front: number; tie: number; rest: number }

/** How far back the pad starts, and how far its knob comes out. */
const PAD_BACK = 0.09;
const KNOB_OUT = 0.04;
/** Behind the seat: the collar that slides on the rail, and the knob on its left side. */
const collar = (hip: Vector3) => V(0, hip.y - 0.198, hip.z - 0.36);
const knob = (hip: Vector3) => collar(hip).add(V(0.13, 0, 0));
/** Where the pin sits, on the back of the stack. */
export const pinOf = (hip: Vector3) => V(-0.64, 0.52, hip.z - 0.555);

export function legMachine(m: Materials, { hip, grip, down, front, tie, rest }: LegMachine): Gear {
  const { seat, back, handles, stand } = legChair(m, hip, grip);
  const { arm, col, swing } = legArm(m, hip, down, front, tie, rest);
  const top = hip.y - 0.098;
  // The pad's post rides on a longer rail, and a sprung knob holds it.
  const [post, rail] = [stand.children[4], stand.children[5]];
  stand.remove(rail);
  stand.add(box(0.045, 0.045, 0.5, m.steel, 0, top - 0.1, hip.z - 0.27), box(0.05, top - 0.12, 0.05, m.frame, 0, top / 2 - 0.04, hip.z - 0.49));
  const c = collar(hip);
  const pull = group(put(cyl(0.007, 0.11, m.steel, 'x'), 0.055, 0, 0), put(cyl(0.018, 0.06, m.steel, 'x'), 0.13, 0, 0));
  const ride = group(post, box(0.075, 0.08, 0.1, m.frame, 0, c.y, c.z), box(0.04, 0.05, 0.1, m.frame, 0, c.y + 0.06, c.z + 0.02), pull);
  const pin = pinned(m, col.frame, -1);
  return {
    root: group(seat, back, handles, stand, ride, arm, col.frame, col.cable),
    parts: { seat, 'back pad': back, handles, frame: stand, carriage: ride, roller: arm, column: col.frame },
    move(p, _F, eye) {
      const a = rad((p.at!.turn?.x ?? rest / 100) * 100);
      swing(V(0, 0, 0), V(0, -Math.cos(a), Math.sin(a)));
      const z = p.at!.pad?.z ?? 0;
      back.position.copy(hip).z += z;
      ride.position.z = z;
      pull.position.copy(c).x += p.at!.lock?.x ?? 0;
      pin(p.at!.pin);
      // Seen from behind while the pin is set, the stack itself is the point.
      col.see(p.at!.pin ? V(0, 0, 1) : eye);
    },
  };
}

/** The middle of the roller with the shin swung this far. */
export function rollerAt({ hip, down, front }: LegMachine, swing: number): Vector3 {
  const a = rad(swing);
  return V(0, hip.y - Math.cos(a) * down + Math.sin(a) * front, hip.z + 0.42 + Math.sin(a) * down + Math.cos(a) * front);
}

export type Hold = Pick<Arm, 'hand' | 'pole' | 'thumb' | 'over'>;
const numbers = (h: Hold) => [h.hand, h.pole!, h.thumb!, h.over!].flatMap((v) => v.toArray());
/** An arm on its way through these holds, each with how open the hand is. Written for the left arm; the right mirrors it. */
export function arriving(way: [second: number, hold: Hold, loose: number][], t: number, s: 1 | -1, girdle: Arm['girdle'] = [0, -0.012, -0.01]): Arm {
  const n = flow(way.map(([when, h, loose]) => [when, [...numbers(h), loose]]), t);
  const v = (i: number) => V(n[i] * s, n[i + 1], n[i + 2]);
  return { hand: v(0), pole: v(3), thumb: v(6).normalize(), over: v(9).normalize(), front: V(0, 0.4, 1), girdle, loose: Math.max(0, n[12]) };
}

/** The lifter on this machine. */
export function lifterOn(g: LegMachine) {
  const { hip, grip } = g;
  const seated = legSitting(hip, grip);
  const held = seated.arm.L;
  /** On the handle, beside it, over it, and on top of the thigh. */
  const ON: Hold = { hand: held.hand, pole: V(0.5, 0, -1), thumb: held.thumb, over: V(1, 0, 0) };
  const BESIDE: Hold = { ...ON, hand: held.hand.clone().add(V(0.05, 0.03, 0.01)) };
  const OVER: Hold = { hand: hip.clone().add(V(0.27, 0.2, 0.14)), pole: V(0.7, 0, -1), thumb: V(-0.5, 0.7, 0.5), over: V(0.8, 0.6, 0) };
  const THIGH: Hold = { hand: hip.clone().add(V(0.1, 0.1, 0.2)), pole: V(0.7, 0.1, -1), thumb: V(-1, 0.1, 0.35), over: V(0, 1, 0.1) };
  /** From the thighs (0) to the handles (1). */
  const arms = (u: number, lean = -12): Record<Side, Arm> => both((s, k) => (u >= 1 && lean === -12 ? legSitting(hip, grip).arm[k] : arriving([[0, THIGH, 1], [0.4, OVER, 1], [0.8, BESIDE, 1], [1, ON, 0]], u, s)));
  /** Where everything is when nobody lifts: the weights down, the hands free to move. */
  const resting = (): Record<string, Vector3> => ({ sat: V(0, 0, 0), free: V(0, 0, 0), turn: V(g.rest / 100, 0, 0) });
  /** In the rep: shins and roller swung this far, hands on the handles. */
  const at = (swing: number): Pose => ({ ...legSitting(hip, grip), leg: both((s) => levelLeg(hip, s, swing)), at: { sat: V(0, 0, 0), turn: V(swing / 100, 0, 0) } });
  /** Sitting with the weights down: the lean, how far the hands have gone to the handles, and the legs. */
  const sitting = (leg: Record<Side, Leg>, lean = -12, hands = 1): Pose => ({ hip: hip.clone(), pelvis: lean, chest: lean, head: lerp(0, -2, lean / -12), arm: arms(hands, lean), leg, at: resting() });

  /** Where the knob is once the pad is in place. */
  const locked = knob(hip);
  /** Crouched behind the stack, moving the pin. */
  const picking = (t: number): Pose => { const p = choosing(t, pinOf(hip), 1); p.at = { ...p.at, ...resting(), pad: V(0, 0, -PAD_BACK) }; return p; };
  /** Crouched at the left of the machine: knob out, pad forward, knob in, and a push to check. */
  const setting = (t: number): Pose => {
    const [out, far, lean] = along([[0.5, 0, 1, 0], [1, 1, 1, 0], [1.4, 1, 1, 0], [2.9, 1, 0, 0], [3.2, 1, 0, 0], [3.6, 0, 0, 0], [4.1, 0, 0, 0], [4.6, 0, 0, 1], [5.1, 0, 0, 1], [5.6, 0, 0, 0]], t);
    const stands = V(0.685, 0, hip.z - 0.22);
    /** From the machine to where the lifter crouches, who faces it from the left. */
    const own = (v: Vector3) => { const w = v.sub(stands); return V(w.z, w.y, -w.x); };
    const z = -PAD_BACK * far;
    const p = moving([[0, CROUCHED], [1, CROUCHED]], 0, NOBODY);
    p.leg = both((s) => ({ ankle: V(0.02 + s * 0.12, 0.08, -0.1), pole: V(s * 0.25, 0.2, 1), toe: toeDir(s, 14) }));
    p.hip = V(0.02, 0.56, -0.24); p.pelvis = p.chest = 48 + 3 * lean; p.head = 8;
    p.arm.R = { hand: own(knob(hip).add(V(KNOB_OUT * out, 0, z))), pole: V(-0.5, -0.8, -0.6), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(-1, 0, 0), girdle: [0, 0, 0.02] };
    p.arm.L = { hand: own(hip.clone().add(V(0.195, 0.42, -0.27 + z))), pole: V(0.7, -0.8, -0.3), front: V(0, 0, 1), thumb: V(-0.1, 1, 0.1), over: V(1, 0, 0), girdle: [0, 0.01, 0.02], loose: 0.5 };
    shifted(faced(p, -90), stands);
    p.at = { ...resting(), pad: V(0, 0, z), lock: V(KNOB_OUT * out, 0, 0) };
    return p;
  };
  return { at, sitting, arms, resting, picking, setting, locked, holds: { ON, BESIDE, OVER, THIGH } };
}
/** How far round to the left the lifter sits down, in front of the left handle and clear of the roller. */
export const SIDEWAYS = 34;
/** From standing at the front left corner of the seat (0) to sitting on it turned to the left (1). `sits` is that sitting pose. */
export function sittingDown(u: number, hip: Vector3, sits: Pose): Pose {
  const end = turnedOnSeat(sits, hip, SIDEWAYS);
  if (u >= 1) return end;
  const [x, y, z, lean, hands] = flow([[0, [0.41, 0.9, 0.25, 2, 0]], [0.3, [0.33, 0.83, 0.2, 18, 0.35]], [0.62, [0.14, hip.y + 0.03, 0.03, 16, 0.8]], [1, [hip.x, hip.y, hip.z, sits.chest, 1]]], u);
  const own: Pose = { ...sits, hip: hip.clone(), pelvis: lean, chest: lean, head: -lean / 3, leg: both((s) => levelLeg(hip, s, 0)), at: undefined };
  const side = V(0.3, -0.1, 0.03);
  own.arm = both((s) => {
    const thigh: Hold = { hand: V(0.1, 0.1, 0.2), pole: V(0.7, 0.1, -1), thumb: V(-1, 0.1, 0.35), over: V(0, 1, 0.1) };
    const a = arriving([[0, { hand: side, pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) }, 0.5], [1, thigh, 1]], hands, s);
    a.hand.add(hip);
    return a;
  });
  const p = turnedOnSeat(own, hip, SIDEWAYS);
  shifted(p, V(x, y, z).sub(hip));
  const [ahead, left] = [V(Math.sin(rad(SIDEWAYS)), 0, Math.cos(rad(SIDEWAYS))), V(Math.cos(rad(SIDEWAYS)), 0, -Math.sin(rad(SIDEWAYS)))];
  p.leg = both((s, k) => {
    const from = V(0.41, 0.08, 0.25).addScaledVector(left, 0.1 * s);
    const to = end.leg[k];
    // Each foot leaves the floor once the seat holds the lifter; the right one comes in past the free end of the roller.
    const lifts = s > 0 ? 0.6 : 0.66;
    const mid = from.clone().lerp(to.ankle, 0.5).add(s > 0 ? V(0, 0.02, 0) : V(0.09, -0.02, -0.05));
    const n = flow([[lifts, [...from.toArray(), ...ahead.toArray(), 0, 1, 0]], [(1 + lifts) / 2, [...mid.toArray(), ...ahead.clone().lerp(to.toe, 0.5).toArray(), ...V(0, 1, 0).lerp(to.sole!, 0.5).toArray()]], [1, [...to.ankle.toArray(), ...to.toe.toArray(), ...to.sole!.toArray()]]], u);
    return { ankle: V(n[0], n[1], n[2]), toe: V(n[3], n[4], n[5]).normalize(), sole: V(n[6], n[7], n[8]).normalize(), pole: ahead.clone().add(V(0, 0.4, 0)) };
  });
  p.at = sits.at;
  return p;
}
/** The machine's hinge, the outside of the knee beside it, and the line both knees and the hinge should be on. Seen from the side the two spots become one. */
export const lineUp = (knee: Vector3): Mark[] => [{ line: [knee.clone().setX(0.24), knee.clone().setX(-0.3)], dash: true }, { dot: knee.clone().setX(-0.3), label: 'Hinge', side: -1, dy: 84 }, { dot: knee.clone().setX(-0.17), label: 'Knee', side: 1, dy: -70 }];
/** Turned to the left about the seat by this many degrees. */
export function turnedOnSeat(p: Pose, hip: Vector3, degrees: number): Pose {
  if (!degrees) return p;
  const at = p.at;
  p.at = undefined;
  const by = hip.clone().setY(0);
  shifted(faced(shifted(p, by.clone().negate()), degrees), by);
  p.at = at;
  return p;
}
