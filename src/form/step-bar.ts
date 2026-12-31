// Hanging from a fixed bar, for the guided lessons: a steady step just behind
// it, up onto it, hold of the bar, and one foot off or back on at a time.
import type { Vector3 } from 'three';
import { V, both, lerp, rad, type Pose, type Side } from './figure';
import { box, group, type Gear, type Materials } from './gear';
import { BAR, pullUpBar } from './hanging';
import { smooth, type Lesson } from './lesson';
import { along, bodyOf, moving as move, type Body, type Keys } from './lesson-kit';
import { FEET } from './stand';

// ---- a fixed bar overhead, and a step just behind it
export const TOP = 0.36;
export const BACK = -0.51;
export const FRONT = -0.11;
export const WIDE = 0.27;
export const HOLDS = V(0, BAR, 0);
/** Where the feet stand: on the floor behind the step, and on it. */
const GROUND = -0.79;
export const UPON = -0.26;
const X = 0.11;

// ---- the feet: each goes its own way, so a lesson can say which one moves
type Foot = { ankle: Vector3; toe: Vector3; sole: Vector3 };
const flat = (s: number, y: number, z: number): Foot => ({ ankle: V(s * X, y, z), toe: V(s * 0.12, 0, 1).normalize(), sole: V(0, 1, 0) });
const onFloor = (s: number) => flat(s, 0.08, GROUND);
export const onStep = (s: number) => flat(s, TOP + 0.08, UPON);
export const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** From the floor (0) up over the back edge onto the step (1). */
function climbing(s: number, u: number): Foot {
  const y = u < 0.55 ? lerp(0.08, TOP + 0.15, smooth(u / 0.55)) : lerp(TOP + 0.15, TOP + 0.08, smooth((u - 0.55) / 0.45));
  return flat(s, y, lerp(GROUND, UPON, smooth((u - 0.3) / 0.6)));
}
/** How the legs hang: how far each ankle is from the hips and out from the middle, how far forward of straight down, and how far the toes point down, in degrees. */
export interface Hang { long: number; apart: number; legs: number; point: number }
/** From the step (0) out past its front edge, then down to where it hangs under this hip (1). */
function leaving(s: number, u: number, hip: Vector3, hang: Hang): Foot {
  const a = onStep(s);
  const legs = rad(hang.legs);
  const point = rad(hang.point);
  const [along, down] = [smooth(u / 0.7), smooth((u - 0.42) / 0.58)];
  const y = lerp(a.ankle.y + 0.05 * Math.sin(Math.PI * Math.min(1, u / 0.8)), hip.y - hang.long * Math.cos(legs), down);
  return {
    ankle: V(s * lerp(X, hang.apart, along), y, lerp(UPON, hip.z + hang.long * Math.sin(legs), along)),
    toe: V(0, -Math.sin(point * down), Math.cos(point * down)).add(V(s * 0.12 * (1 - down), 0, 0)).normalize(), sole: V(0, Math.cos(point * down), Math.sin(point * down)),
  };
}
const STANCE: Pose = { hip: V(0, 0, 0), pelvis: 0, chest: 0, head: 0, arm: {} as Pose['arm'], leg: FEET };
/** The body through these places, each foot where `foot` puts it, and the hands on the bar or not. */
export function moving(keys: Keys, t: number, foot: (s: 1 | -1, k: Side, hip: Vector3) => Foot, held: boolean): Pose {
  const p = move(keys, t, STANCE);
  p.leg = both((s, k) => ({ ...foot(s, k, p.hip), pole: V(s * 0.1, 0, 1) }));
  p.at = { bar: HOLDS.clone() };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}
/** The bar, and the step behind it. */
export function gear(m: Materials): Gear {
  const g = pullUpBar(m);
  const step = group(box(WIDE * 2, 0.05, FRONT - BACK, m.pad, 0, TOP - 0.025, (BACK + FRONT) / 2), ...[1, -1].map((s) => box(0.05, TOP - 0.05, FRONT - BACK - 0.04, m.frame, s * (WIDE - 0.05), (TOP - 0.05) / 2, (BACK + FRONT) / 2)));
  g.root.add(step);
  return { root: g.root, parts: { bar: g.bar }, move(_p, _F, eye) { g.see(eye); } };
}
export const rests: Lesson['rests'] = { hook: HOLDS, step: { top: TOP, back: BACK, front: FRONT, half: WIDE } };

// ---- up onto the step
const LOOSE = { bend: 0, elbow: V(0.4, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0), knee: V(0, 0, 1), feet: [0, 0] as [number, number] };
const upright = (y: number, z: number): Body => ({ ...LOOSE, hip: [y, z], lean: -1, neck: 0, hand: V(0.32, y - 0.12, z + 0.03) });
const BEFORE = upright(0.911, GROUND + 0.018);
const STOOD = upright(0.911 + TOP, UPON + 0.018);
const LEANING: Body = { ...upright(0.86, GROUND + 0.27), lean: 24, neck: 12, hand: V(0.33, 0.76, GROUND + 0.42) };
const CLIMB: Keys = [[0.2, BEFORE], [1.5, { ...upright(0.885, GROUND + 0.08), lean: 8 }], [2.3, LEANING], [3.8, STOOD]];
export const climb = (t: number) => moving(CLIMB, t, (s, k) => climbing(s, k === 'L' ? part(t, 0.3, 1.6) : part(t, 2.2, 3.7)), false);

/** Hold of the bar, off the step and back onto it, for one lift: how far out each hand is, its hang, and how the legs hang in it. */
export function stepAndBar(half: number, hanging0: Pose, hang: Hang) {
  const HANG = bodyOf(hanging0);
  const HELD: Body = { ...HANG, hip: [0.905 + TOP, UPON + 0.07], lean: 4, neck: -12, girdle: V(0, 0.035, 0) };
  const HALFWAY: Body = { ...STOOD, hand: V(0.4, 1.76, UPON + 0.34), elbow: V(0.6, -1, 0.1), front: V(0, 0.3, 1), back: V(0.3, 0.4, -1) };
  const NEARLY: Body = { ...HELD, hand: V(half, BAR - 0.055, -0.045), neck: -12 };
  const REACH: Keys = [[0.3, STOOD], [1.5, HALFWAY], [2.5, NEARLY], [3, HELD]];
  const LET_GO: Keys = [[0.2, HELD], [0.6, NEARLY], [1.3, HALFWAY], [2.2, STOOD]];
  /** Weight onto the hands, one foot off after the other: 0 stands on the step, 1 hangs. */
  const HANDS: Keys = [[0, HELD], [1, HANG]];
  const hanging = (u: number, l: number, r: number) => moving(HANDS, u, (s, k, hip) => leaving(s, k === 'L' ? l : r, hip, hang), true);
  const letDown = (t: number) => hanging(along([[0.4, 0], [1.9, 0.45], [2.9, 0.45], [4.5, 1]], t)[0], part(t, 0.5, 2), part(t, 3, 4.6));
  /** The way back: one foot finds the step, then the other, then the legs take the weight. */
  const BACK_ON = 3.1;
  const backOn = (t: number) => hanging(1 - smooth(part(t, 0.3, BACK_ON)), 1 - part(t, 0.2, 1.7), 1 - part(t, 1.6, BACK_ON));
  return { REACH, LET_GO, BACK_ON, hanging, letDown, backOn };
}
