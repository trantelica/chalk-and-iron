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

/** The ball of the foot, from the ankle: how far up and how far forward. */
export const BALL: [number, number] = [-0.055, 0.11];

/** A point in space with its own x, y and z directions. */
export interface Frame { o: Vector3; x: Vector3; y: Vector3; z: Vector3; /** On a foot whose toes are bent: the same foot, turned about its ball. */ toes?: Frame }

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
  /** For an open hand that isn't on something level: which way its fingers point and its back faces. */
  open?: { fingers: Vector3; back: Vector3 };
  /** Which way the back of a gripping hand faces, when it holds a bar across the body. Left out: thumb forward, palm in. */
  over?: Vector3;
  /** For a grip that is neither: which way the thumb side of the handle points. `over` then says where the back of the hand faces. */
  thumb?: Vector3;
  /** Which way the knuckles point, when the wrist bends on purpose. Left out: straight on from the forearm. */
  knuckles?: Vector3;
  /** How far the fingers and thumb have opened, for a hand about to take hold or that has just let go: 0 closed, 1 open. */
  loose?: number;
}
export interface Leg {
  ankle: Vector3; knee?: Vector3; pole?: Vector3; toe: Vector3; sole?: Vector3;
  /** Which way the toes themselves point, when the heel is up and they stay flat. */
  toes?: Vector3;
}

export interface Pose {
  hip: Vector3;
  /** How far each part leans forward from upright, in degrees. */
  pelvis: number;
  chest: number;
  head: number;
  /** How far the hips, the chest and the head turn to the lifter's left, in degrees. Left out: square to the front. */
  turn?: [hips: number, chest: number, head: number];
  /** How far the chest twists about its own back, in degrees; + brings the right shoulder back. Left out: not at all. */
  twist?: number;
  /** How far the hips and the chest roll about the back's own length, in degrees; + brings the right side up when bowed. Left out: not at all. */
  roll?: number;
  arm: Record<Side, Arm>;
  leg: Record<Side, Leg>;
  /** Where the equipment is, by the name its builder gave it, and any landmark a check needs. */
  at?: Record<string, Vector3>;
  /** How full of air the middle is, 0 to 1. For a lesson; left out: as drawn. */
  brace?: number;
}

type OneFrame = 'P' | 'C' | 'H';
type PairFrame = 'G' | 'U' | 'A' | 'W' | 'T' | 'S' | 'F';
/** P pelvis, C chest, H head; per side: G shoulder blade, U upper arm, A forearm, W wrist, T thigh, S shin, F foot. */
export type FrameName = OneFrame | `${PairFrame}${Side}`;
export type Frames = Record<FrameName, Frame>;

const frame = (o: Vector3, x: Vector3, y: Vector3, z: Vector3): Frame => ({ o, x, y, z });
export const at = (f: Frame, x: number, y: number, z: number) =>
  f.o.clone().addScaledVector(f.x, x).addScaledVector(f.y, y).addScaledVector(f.z, z);

/** A torso frame leaning forward by this many degrees, then turned to the lifter's left. */
export function pitched(o: Vector3, degrees: number, turn = 0): Frame {
  const a = rad(degrees);
  const f = frame(o, V(1, 0, 0), V(0, Math.cos(a), Math.sin(a)), V(0, -Math.sin(a), Math.cos(a)));
  if (turn) for (const v of [f.x, f.y, f.z]) v.applyAxisAngle(V(0, 1, 0), rad(turn));
  return f;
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

/** The elbow for a gripping hand here, bent toward `pole`: for a lift that must know it before the body is posed. */
export const elbowOf = (shoulder: Vector3, hand: Vector3, pole: Vector3) => bend(shoulder, hand, LEN.upper, LEN.fore, pole);

/** Where the fist closes. With a bent wrist, `hand` is the wrist itself and the fist is this far along the knuckles. */
export const gripOf = (a: Arm): Vector3 => (a.knuckles ? a.hand.clone().addScaledVector(a.knuckles, LEN.fore - LEN.wrist) : a.hand);

/** The part of a foot that stays planted: the ball when the heel is up, or else the ankle, which cannot move without the foot sliding. */
export function plantedAt(g: Leg): Vector3 {
  if (!g.toes) return g.ankle.clone();
  const toe = g.toe.clone().normalize();
  return g.ankle.clone().addScaledVector(g.sole ?? V(0, 1, 0), BALL[0]).addScaledVector(toe, BALL[1]);
}

export function skeleton(p: Pose): Frames {
  const F = {} as Frames;
  const turn = p.turn ?? [0, 0, 0];
  F.P = pitched(p.hip, p.pelvis, turn[0]);
  if (p.roll) for (const v of [F.P.x, F.P.z]) v.applyAxisAngle(F.P.y, -rad(p.roll));
  F.C = pitched(at(F.P, 0, 0.22, -0.01), p.chest, turn[1]);
  if (p.roll) for (const v of [F.C.x, F.C.z]) v.applyAxisAngle(F.C.y, -rad(p.roll * 0.6));
  F.H = pitched(at(F.C, 0, 0.33, -0.015), p.head, turn[2]);
  if (p.twist) for (const v of [F.C.x, F.C.z]) v.applyAxisAngle(F.C.y, -rad(p.twist));
  for (const [k, s] of SIDES) {
    const a = p.arm[k];
    const g = p.leg[k];
    const girdle = a.girdle ?? [0, 0, 0];
    const G = frame(at(F.C, s * girdle[0], girdle[1], girdle[2]), F.C.x, F.C.y, F.C.z);
    const shoulder = at(G, s * 0.185, 0.245, -0.012);
    const elbow = a.elbow ?? bend(shoulder, a.hand, LEN.upper, a.flat || a.knuckles ? LEN.wrist : LEN.fore, a.pole ?? V(0, 0, -1));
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
    const foot = F[`F${k}`] = frame(g.ankle.clone(), up.clone().cross(g.toe).multiplyScalar(s), up.clone(), g.toe.clone());
    if (g.toes) {
      const z = g.toes.clone().normalize();
      const y = up.clone().addScaledVector(z, -up.dot(z)).normalize();
      foot.toes = frame(at(foot, 0, BALL[0], BALL[1]).addScaledVector(y, -BALL[0]).addScaledVector(z, -BALL[1]), foot.x, y, z);
    }
  }
  return F;
}

/** This direction, squared off against a limb: which way a handle points in a fist at the end of that forearm. */
export function across(dir: Vector3, elbow: Vector3, hand: Vector3): Vector3 {
  const y = hand.clone().sub(elbow).normalize();
  return dir.clone().addScaledVector(y, -dir.dot(y)).normalize();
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
