// The figure behind every form demo (docs/FORM_DEMOS.md): joints in, bones out.
// Pure math, so the checks in tests/form run it with no screen. Units are
// meters. The lifter faces +z, up is +y, the lifter's left is +x (side s = 1).
import { Vector3 } from 'three';

export type Side = 'L' | 'R';
export const SIDES: [Side, 1 | -1][] = [['L', 1], ['R', -1]];
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
/** Slow at both ends, for a pose that runs at an even pace in between. */
export const eased = (d: number) => d * d * (3 - 2 * d);

/** Bone lengths. `fore` runs to the middle of the grip, `wrist` to the wrist of a flat hand. */
export const LEN = { thigh: 0.42, shin: 0.42, upper: 0.3, fore: 0.32, wrist: 0.25 };

/** A point in space with its own x, y and z directions. */
export interface Frame { o: Vector3; x: Vector3; y: Vector3; z: Vector3 }

export interface Arm {
  hand: Vector3;
  /** Give the elbow itself, or the direction it points. */
  elbow?: Vector3;
  pole?: Vector3;
  /** How far the shoulder blade carries the shoulder: outward, up, forward. */
  girdle?: [number, number, number];
  front?: Vector3;
  /** The hand lies flat on something instead of gripping. */
  flat?: boolean;
  /** Which way the back of a gripping hand faces, when it holds a bar across the body. Left out: thumb forward, palm in. */
  over?: Vector3;
}
export interface Leg { ankle: Vector3; knee?: Vector3; pole?: Vector3; toe: Vector3; sole?: Vector3 }

export interface Pose {
  hip: Vector3;
  /** How far each part leans forward from upright, in degrees. */
  pelvis: number;
  chest: number;
  head: number;
  arm: Record<Side, Arm>;
  leg: Record<Side, Leg>;
  /** Where the equipment is, by the name its builder gave it, and any landmark a check needs. */
  at?: Record<string, Vector3>;
}

type OneFrame = 'P' | 'C' | 'H';
type PairFrame = 'G' | 'U' | 'A' | 'W' | 'T' | 'S' | 'F';
/** P pelvis, C chest, H head; per side: G shoulder blade, U upper arm, A forearm, W wrist, T thigh, S shin, F foot. */
export type FrameName = OneFrame | `${PairFrame}${Side}`;
export type Frames = Record<FrameName, Frame>;

const frame = (o: Vector3, x: Vector3, y: Vector3, z: Vector3): Frame => ({ o, x, y, z });
export const at = (f: Frame, x: number, y: number, z: number) =>
  f.o.clone().addScaledVector(f.x, x).addScaledVector(f.y, y).addScaledVector(f.z, z);

/** A torso frame leaning forward by this many degrees. */
export function pitched(o: Vector3, degrees: number): Frame {
  const a = rad(degrees);
  return frame(o, V(1, 0, 0), V(0, Math.cos(a), Math.sin(a)), V(0, -Math.sin(a), Math.cos(a)));
}
/** The chest above a hip, for lifts that place a bar against the body. */
export const chestOf = (hip: Vector3, pelvis: number, chest = pelvis) => pitched(at(pitched(hip, pelvis), 0, 0.22, -0.01), chest);

/** y runs from a to b, z is the front, x points outward. */
function limb(a: Vector3, b: Vector3, front: Vector3, s: number): Frame {
  const y = b.clone().sub(a).normalize();
  const z = front.clone().addScaledVector(y, -front.dot(y)).normalize();
  const x = y.clone().cross(z).multiplyScalar(-s);
  return frame(a.clone(), x, y, z);
}
/** Where the elbow or knee must be. If the hand is out of reach the limb comes out too long, and the checks catch it. */
function bend(a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3): Vector3 {
  const d = b.clone().sub(a);
  const L = Math.min(d.length(), (l1 + l2) * 0.9995);
  d.normalize();
  const k = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, k).addScaledVector(p, h);
}

export function skeleton(p: Pose): Frames {
  const F = {} as Frames;
  F.P = pitched(p.hip, p.pelvis);
  F.C = pitched(at(F.P, 0, 0.22, -0.01), p.chest);
  F.H = pitched(at(F.C, 0, 0.33, -0.015), p.head);
  for (const [k, s] of SIDES) {
    const a = p.arm[k];
    const g = p.leg[k];
    const girdle = a.girdle ?? [0, 0, 0];
    const G = frame(at(F.C, s * girdle[0], girdle[1], girdle[2]), F.C.x, F.C.y, F.C.z);
    const shoulder = at(G, s * 0.185, 0.245, -0.012);
    const elbow = a.elbow ?? bend(shoulder, a.hand, LEN.upper, a.flat ? LEN.wrist : LEN.fore, a.pole ?? V(0, 0, -1));
    const front = shoulder.clone().lerp(a.hand, 0.5).sub(elbow).normalize().addScaledVector(a.front ?? F.C.z, 0.12);
    F[`G${k}`] = G;
    F[`U${k}`] = limb(shoulder, elbow, front, s);
    const A = F[`A${k}`] = limb(elbow, a.hand, front, s);
    F[`W${k}`] = frame(a.hand.clone(), A.x, A.y, A.z);
    const hip = at(F.P, s * 0.09, 0, 0);
    const knee = g.knee ?? bend(hip, g.ankle, LEN.thigh, LEN.shin, g.pole ?? V(0, 0, 1));
    const kneeFront = knee.clone().sub(hip.clone().lerp(g.ankle, 0.5)).addScaledVector(g.toe, 0.1);
    F[`T${k}`] = limb(hip, knee, kneeFront, s);
    F[`S${k}`] = limb(knee, g.ankle, kneeFront, s);
    const up = g.sole ?? V(0, 1, 0);
    F[`F${k}`] = frame(g.ankle.clone(), up.clone().cross(g.toe).multiplyScalar(s), up.clone(), g.toe.clone());
  }
  return F;
}

/** Toes turned out by this many degrees. */
export const toeDir = (s: number, degrees: number) => V(s * Math.sin(rad(degrees)), 0, Math.cos(rad(degrees)));
/** Builds the left and right half of a pose from one recipe. */
export const both = <T>(make: (s: 1 | -1, k: Side) => T): Record<Side, T> => ({ L: make(1, 'L'), R: make(-1, 'R') });

/** Standing at rest: the muscle map, and the length each muscle counts as unstretched. */
export const STAND: Pose = {
  hip: V(0, 0.915, 0), pelvis: 0, chest: 0, head: 0,
  arm: both((s) => ({ hand: V(s * 0.33, 0.79, 0.05), pole: V(s * 0.3, 0, -1), front: V(-s * 0.1, 0, 1) })),
  leg: both((s) => ({ ankle: V(s * 0.115, 0.08, -0.01), pole: V(0, 0, 1), toe: toeDir(s, 12) })),
};
