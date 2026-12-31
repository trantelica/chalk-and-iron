// Pressing a barbell on a flat bench in a rack, for the guided lessons: the
// rack and its safety bars, getting under the bar and out again, testing the
// safety bars with an empty bar, and a rep that fails.
import type { Vector3 } from 'three';
import { FLAT, flatBench, lyingGirdle, lyingLegs } from './bench';
import { SIDES, V, both, lerp, rad, type Pose } from './figure';
import { barbell, box, cyl, group, nearGlass, put, type Gear, type Materials } from './gear';
import { smooth } from './lesson';
import { along, bodyOf, moving as move, type Body, type Keys } from './lesson-kit';
import type { Lift } from './lift';

// ---- the rack: hooks over the eyes, safety bars a little under the chest
export const HOOK = V(0, 0.955, -0.7);
export const SAFETY = 0.676;
export const RACK_X = 0.565;
export const BAR_R = 0.0145;
/** The top of the neck with the back flat, and how far toward the head it is. */
export const NECK = [0.59, -0.5] as const;

export const HOOKS = SIDES.map(([, s]) => V(s * RACK_X, HOOK.y, HOOK.z));

/** One lift's own way through all of it: how far out each hand is, and how far the elbows point toward the feet with the arms straight, at the chest, and reaching back to the hooks, in degrees from straight out. `safety` is the top of its safety bars; with `low`, the back flattens a little more and the head stays down until it is out from under the bar. */
export function rackBench(press: Lift, half: number, tuck: [top: number, chest: number, hooks?: number], safety = SAFETY, low = false) {
  const atHooks = tuck[2] ?? tuck[0];
  // Far enough toward the head that the chest clears it on the way out.
  const CAUGHT = V(0, safety + BAR_R, Math.min(-0.32, press.pose(1).at!.hands.z));
  const CHEST_LOW = press.pose(1).at!.hands;
  /** Lying with the hands on a bar that is here. `out` is how far the elbows point toward the feet, in degrees from straight out. */
  function holding(bar: Vector3, out: number, b = FLAT, wide = half): Pose {
    const a = rad(out);
    return {
      hip: b.hip.clone(), pelvis: b.pelvis, chest: b.chest, head: b.head, leg: lyingLegs(b), at: { bar: bar.clone(), rack: V(0, 0, 0) },
      arm: both((s) => { const pole = V(s * Math.cos(a), -0.6, Math.sin(a)); return { hand: bar.clone().setX(s * wide), pole, girdle: lyingGirdle, front: pole.clone().negate(), over: V(0, 0, -1) }; }),
    };
  }
  /** The rep itself, from arms straight (0) to the chest (1). */
  const rep = (d: number): Pose => { const p = press.pose(d); p.at = { bar: p.at!.hands.clone(), rack: V(0, 0, 0) }; return p; };
  const TOP = rep(0).at!.bar;
  /** From the hooks: up past their lip, then over the shoulders. 0 to 1. */
  const LIFTED = V(0, HOOK.y + 0.052, HOOK.z);
  function outOf(u: number): Pose {
    const over = smooth((u - 0.25) / 0.75);
    return holding(V(0, HOOK.y + (LIFTED.y - HOOK.y) * smooth(u / 0.45) + (TOP.y - LIFTED.y) * over, lerp(HOOK.z, TOP.z, over)), lerp(atHooks, tuck[0], over));
  }

  // ---- sitting down, lying back and taking hold; and out from under a bar on the safety bars
  function moving(keys: Keys, t: number, bar: Vector3, held: boolean): Pose {
    const p = move(keys, t, press.pose(0));
    p.at = { bar: bar.clone(), rack: V(0, 0, 0) };
    if (!held) p.at.free = V(0, 0, 0);
    return p;
  }
  const GRIP = bodyOf(holding(HOOK, atHooks));
  const rest = { front: V(0, 0.4, 1), back: V(0.2, 1, 0.2) };
  const SEATED: Body = { ...GRIP, hip: [0.545, 0], lean: 2, bend: 0, neck: 4, hand: V(0.24, 0.68, 0.3), elbow: V(0.6, -0.2, -1), ...rest, girdle: V(0, 0, 0) };
  const HALFWAY: Body = { ...SEATED, hip: [0.553, 0], lean: -38, bend: -4, neck: -22, hand: V(0.3, 0.72, 0.12), elbow: V(0.7, -0.6, -0.4) };
  const LYING: Body = { ...GRIP, hand: V(0.36, 0.72, -0.2), elbow: V(0.8, -0.7, 0.2), front: V(-0.4, 0.8, 0), back: V(0, 0.4, 0.9) };
  /** Shoulder blades still loose. */
  const LOOSE: Body = { ...LYING, girdle: LYING.girdle.clone().add(V(0.014, 0.004, 0.034)) };
  const LIE_DOWN: Keys = [[0.3, SEATED], [1.4, HALFWAY], [2.7, LOOSE]];
  const LEVEL: Body = { ...GRIP, hip: [low ? 0.554 : 0.557, 0], lean: -89, bend: -2, neck: -93 };
  const take = (z: number, out: number) => bodyOf(holding(V(0, CAUGHT.y, z), out));

  const REACH: Keys = [[0.4, LOOSE], [1.4, LYING], [1.9, LYING], [3, GRIP]];

  /** A rep that fails: up a little, stuck, down to the chest, back flattened, bar on the safety bars, out toward the feet. */
  const STUCK = 0.62;
  const DOWN = 2.6;
  const FLATTENED: Body = { ...take(CAUGHT.z, tuck[1]), hip: LEVEL.hip, lean: LEVEL.lean, bend: LEVEL.bend, neck: LEVEL.neck };
  const LET_GO: Body = { ...FLATTENED, hand: V(0.42, 0.56, -0.12), elbow: V(0.8, -0.4, 0.1), front: V(-0.3, 0.8, 0.2), back: V(0.4, 0.8, 0.2), girdle: V(0, 0, 0) };
  const SLIDING: Body = { ...LET_GO, hip: [0.55, 0.3], neck: -88, hand: V(0.36, 0.5, 0.12), feet: [0.66, 0.35] };
  const CLEAR: Body = { ...SLIDING, ...(low ? { hip: [0.45, 0.6], lean: -72, bend: -4, neck: -84 } : { hip: [0.5, 0.56], lean: -62, bend: -6, neck: -50 }), hand: V(0.33, 0.5, 0.42), elbow: V(0.6, 0.2, -1), feet: [0.66, 0.66] };
  const RISING: Body = { ...CLEAR, hip: [0.56, 0.5], lean: 24, bend: 0, neck: 14, hand: V(0.27, 0.62, 0.84), elbow: V(0.6, 0, -1), front: V(0, 0.4, 1) };
  const UP: Body = { ...RISING, hip: [low ? 0.9 : 0.905, 0.655], lean: 1, neck: 0, hand: V(0.32, 0.79, 0.7), front: V(-0.1, 0, 1), back: V(1, 0, 0.2) };
  const ESCAPE: Keys = [[DOWN + 0.9, FLATTENED], [DOWN + 1.9, FLATTENED], [DOWN + 2.5, LET_GO], [DOWN + (low ? 3.4 : 3.7), SLIDING], [DOWN + (low ? 4.4 : 4.7), CLEAR], [DOWN + 5.6, RISING], [DOWN + 6.6, UP]];
  function failing(t: number): Pose {
    if (t < DOWN) return rep(along([[0.1, 1], [1, STUCK], [1.6, STUCK], [DOWN - 0.1, 1]], t)[0]);
    if (t > DOWN + 0.9) return moving(ESCAPE, t, CAUGHT, t < DOWN + 1.9);
    const from = { ...bodyOf(rep(1)) };
    const u = smooth((t - DOWN) / 0.9);
    return moving([[DOWN, from], [DOWN + 0.9, FLATTENED]], t, V(0, lerp(CHEST_LOW.y, CAUGHT.y, u), lerp(CHEST_LOW.z, CAUGHT.z, u)), true);
  }
  /** The empty-bar test: the bar on the chest, then the back flattened until the safety bars have it, and the chest up again. */
  function testing(t: number): Pose {
    if (t < 1.8) return rep(smooth((t - 0.1) / 1.6));
    const u = along([[1.8, 0], [2.4, 0], [3.3, 1]], t)[0];
    return moving([[0, bodyOf(rep(1))], [1, FLATTENED]], u, V(0, lerp(CHEST_LOW.y, CAUGHT.y, u), lerp(CHEST_LOW.z, CAUGHT.z, u)), true);
  }

  /** Back over the hooks, down into them, and the hands off. */
  const putBack = (t: number): Pose => (t < 3.2 ? outOf(1 - along([[0.2, 0], [2.6, 1]], t)[0]) : moving([[3.4, GRIP], [4.4, LYING]], t, HOOK, false));
  /** The bench, the rack and an empty bar, as the lessons say to start. */
  function gear(m: Materials): Gear {
    const bar = barbell(m, []);
    const [left, right] = ([1, -1] as const).map((s) => group(
      box(0.06, 1.12, 0.06, m.frame, s * RACK_X, 0.56, HOOK.z - 0.05), box(0.06, 0.04, 1.02, m.frame, s * RACK_X, 0.02, HOOK.z + 0.38), box(0.05, safety - 0.045, 0.05, m.frame, s * RACK_X, (safety - 0.045) / 2, -0.03),
      box(0.05, 0.03, 0.075, m.steel, s * RACK_X, HOOK.y - 0.0295, HOOK.z + 0.012), box(0.05, 0.05, 0.012, m.steel, s * RACK_X, HOOK.y - 0.004, HOOK.z + 0.044),
      box(0.045, 0.045, 0.72, m.steel, s * RACK_X, safety - 0.0225, HOOK.z + 0.335),
    ));
    const pad = flatBench(m);
    const see = nearGlass(left, right, 0.75);
    return {
      root: group(pad, left, right, put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 0.12, HOOK.z - 0.05), bar.root), parts: { bench: pad, bar: bar.root },
      move(p, _F, eye) { bar.root.position.copy(p.at!.bar); see(eye); },
    };
  }
  return { CAUGHT, CHEST_LOW, TOP, GRIP, LIE_DOWN, REACH, DOWN, holding, rep, outOf, moving, failing, testing, putBack, gear };
}
