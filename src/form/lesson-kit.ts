// What the guided lessons share: a body as plain numbers, so it can move from
// one place to the next without a stop or a jump, and the small clocks and
// pointers every lesson needs.
import type { Vector3 } from 'three';
import { SIDES, V, at, both, pitched, skeleton, type Pose } from './figure';
import { dumbbell, group, type Gear, type Materials } from './gear';
import { smooth, type Mark } from './lesson';

/** Hip up and forward, lean, how much further the chest leans than the hips, neck, then the left arm and leg (the right ones mirror them), then each foot's place. */
export interface Body { hip: [number, number]; lean: number; bend: number; neck: number; hand: Vector3; elbow: Vector3; front: Vector3; back: Vector3; girdle: Vector3; knee: Vector3; feet: [number, number]; /** Both feet this far off the floor. */ up?: number; /** Which way the thumb side of a dumbbell's handle points. */ thumb?: Vector3 }
export function bodyOf(p: Pose): Body {
  const a = p.arm.L;
  const g = p.leg.L;
  const hip = at(pitched(p.hip, p.pelvis), 0.09, 0, 0);
  const F = a.pole && a.front ? null : skeleton(p);
  return {
    hip: [p.hip.y, p.hip.z], lean: p.pelvis, bend: p.chest - p.pelvis, neck: p.head, hand: a.hand,
    elbow: a.pole ?? F!.AL.o.clone().sub(F!.UL.o.clone().lerp(a.hand, 0.5)).normalize(), front: a.front ?? F!.C.z, back: a.over ?? V(1, 0, 0), girdle: V(...(a.girdle ?? [0, 0, 0])),
    knee: g.knee ? g.knee.clone().sub(hip.lerp(g.ankle, 0.5)) : g.pole!, feet: [g.ankle.z, p.leg.R.ankle.z],
  };
}
export type Keys = [second: number, body: Body][];
const flat = (b: Body) => [...b.hip, b.lean, b.bend, b.neck, ...[b.hand, b.elbow, b.front, b.back, b.girdle, b.knee].flatMap((v) => v.toArray()), ...b.feet, b.up ?? 0, ...(b.thumb ?? V(0, 0, 0)).toArray()];
/** Through every body in turn without stopping, and never past one: a slope is kept only where the number goes on the same way. */
function through(keys: Keys, t: number): number[] {
  const all = keys.map(([when, b]) => ({ when, n: flat(b) }));
  const x = Math.min(all.at(-1)!.when, Math.max(all[0].when, t));
  let i = 1;
  while (i < all.length - 1 && x > all[i].when) i++;
  const [a, b] = [all[i - 1], all[i]];
  const w = b.when - a.when;
  const u = (x - a.when) / w;
  const rate = (j: number, c: number) => (all[j].n[c] - all[j - 1].n[c]) / (all[j].when - all[j - 1].when);
  const slope = (j: number, c: number) => { if (j < 1 || j > all.length - 2) return 0; const [r, s] = [rate(j, c), rate(j + 1, c)]; return r * s > 0 ? (2 * r * s) / (r + s) : 0; };
  return a.n.map((from, c) => from * (1 + 2 * u) * (1 - u) ** 2 + b.n[c] * u * u * (3 - 2 * u) + w * (slope(i - 1, c) * u * (1 - u) ** 2 - slope(i, c) * u * u * (1 - u)));
}
/** The body at this second, with feet as wide apart and turned out as in `stance`. A foot lifts as it goes from its first place to its last. */
export function moving(keys: Keys, t: number, stance: Pose): Pose {
  const n = through(keys, t);
  const v = (i: number, s: 1 | -1) => V(n[i] * s, n[i + 1], n[i + 2]);
  const [first, last] = [keys[0][1].feet, keys.at(-1)![1].feet];
  const lift = (j: number, z: number) => (first[j] === last[j] ? 0 : 0.035 * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - first[j]) / (last[j] - first[j])))));
  return {
    hip: V(0, n[0], n[1]), pelvis: n[2], chest: n[2] + n[3], head: n[4],
    arm: both((s) => ({ hand: v(5, s), pole: v(8, s), front: v(11, s), over: v(14, s), girdle: [n[17], n[18], n[19]], ...(keys[0][1].thumb ? { thumb: v(26, s).normalize() } : {}) })),
    leg: both((s, k) => { const j = k === 'L' ? 0 : 1; const z = n[23 + j]; return { ankle: V(stance.leg[k].ankle.x, 0.08 + n[25] + lift(j, z), z), pole: v(20, s), toe: stance.leg[k].toe.clone() }; }),
  };
}

/** Down, hold, up, wait, over and over: 0 to 1 and back. */
export const loop = (down: number, hold: number, up: number, rest: number) => (t: number) => {
  const x = t % (down + hold + up + rest);
  return x < down ? smooth(x / down) : x < down + hold ? 1 : x < down + hold + up ? 1 - smooth((x - down - hold) / up) : 0;
};
/** One time through, then still until the step is over. */
export const once = (f: (t: number) => number, seconds: number) => (t: number) => (t < seconds ? f(t) : f(0));
/** Several numbers through a list of moments, resting at each one. */
export function along(keys: [second: number, ...values: number[]][], t: number): number[] {
  const x = Math.min(keys.at(-1)![0], Math.max(keys[0][0], t));
  let i = 1;
  while (i < keys.length - 1 && x > keys[i][0]) i++;
  const [a, b] = [keys[i - 1], keys[i]];
  const u = smooth((x - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((from, j) => from + (b[j + 1] - from) * u);
}

/** Floor lines from under the heel through the second toe. */
export const feetLines = (p: Pose): Mark[] => SIDES.map(([k]) => {
  const g = p.leg[k];
  const o = g.ankle.clone().setY(0.004);
  return { line: [o.clone().addScaledVector(g.toe, -0.07), o.clone().addScaledVector(g.toe, 0.34)], end: true };
});
/** The same spot, moved out to where the viewer sees it. */
export const outer = (v: Vector3, x: number) => v.clone().setX(x);

/** The height of a dumbbell's middle when it lies on the floor. */
export const BELL_FLOOR = 0.0575;
/** The same pose with a dumbbell in each fist. The point at the end of each handle says how it is turned. */
export function withBells(p: Pose): Pose {
  p.at = { ...p.at };
  for (const [k, s, name] of [['L', 1, 'left'], ['R', -1, 'right']] as const) {
    const a = p.arm[k];
    p.at[name] = a.hand.clone();
    p.at[`${name} end`] = a.hand.clone().addScaledVector(a.thumb ?? (a.over ? V(-s, 0, 0) : V(0, 0, 1)), 0.1);
  }
  return p;
}
/** Two dumbbells, wherever the pose says they are. */
export function bells(m: Materials): Gear {
  const [left, right] = [dumbbell(m), dumbbell(m)];
  return {
    root: group(left, right), parts: { 'left dumbbell': left, 'right dumbbell': right },
    move(p) { for (const [o, name] of [[left, 'left'], [right, 'right']] as const) { o.position.copy(p.at![name]); o.quaternion.setFromUnitVectors(V(0, 0, 1), p.at![`${name} end`].clone().sub(p.at![name]).normalize()); } },
  };
}
