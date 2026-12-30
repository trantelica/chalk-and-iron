import type { Vector3 } from 'three';
import { FLAT, flatBench, lyingGirdle, lyingLegs } from '../bench';
import { SIDES, V, at, both, lerp, rad, type Pose } from '../figure';
import { barbell, box, cyl, group, nearGlass, put } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import type { View } from '../lift';
import { lift as bench } from '../lifts/barbell-bench-press';

// ---- the rack: hooks over the eyes, safety bars a little under the chest
const HOOK = V(0, 0.955, -0.7);
const SAFETY = 0.676;
const RACK_X = 0.565;
const HALF = 0.375;
const BAR_R = 0.0145;
const CAUGHT = V(0, SAFETY + BAR_R, bench.pose(1).at!.hands.z);
const CHEST_LOW = bench.pose(1).at!.hands;
/** The top of the neck with the back flat, and how far toward the head it is. */
const NECK = [0.59, -0.5] as const;

/** Lying with the hands on a bar that is here. `tuck` is how far the elbows point toward the feet, in degrees from straight out. */
function holding(bar: Vector3, tuck: number, b = FLAT): Pose {
  const a = rad(tuck);
  return {
    hip: b.hip.clone(), pelvis: b.pelvis, chest: b.chest, head: b.head, leg: lyingLegs(b), at: { bar: bar.clone(), rack: V(0, 0, 0) },
    arm: both((s) => { const pole = V(s * Math.cos(a), -0.6, Math.sin(a)); return { hand: bar.clone().setX(s * HALF), pole, girdle: lyingGirdle, front: pole.clone().negate(), over: V(0, 0, -1) }; }),
  };
}
/** The rep itself, from arms straight (0) to the chest (1). */
const rep = (d: number): Pose => { const p = bench.pose(d); p.at = { bar: p.at!.hands.clone(), rack: V(0, 0, 0) }; return p; };
const TOP = rep(0).at!.bar;
/** From the hooks: up past their lip, then over the shoulders. 0 to 1. */
const LIFTED = V(0, HOOK.y + 0.052, HOOK.z);
function outOf(u: number): Pose {
  const over = smooth((u - 0.25) / 0.75);
  return holding(V(0, HOOK.y + (LIFTED.y - HOOK.y) * smooth(u / 0.45) + (TOP.y - LIFTED.y) * over, lerp(HOOK.z, TOP.z, over)), 18);
}

// ---- sitting down, lying back and taking hold; and out from under a bar on the safety bars
function moving(keys: Keys, t: number, bar: Vector3, held: boolean): Pose {
  const p = move(keys, t, bench.pose(0));
  p.at = { bar: bar.clone(), rack: V(0, 0, 0) };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}
const GRIP = bodyOf(holding(HOOK, 18));
const rest = { front: V(0, 0.4, 1), back: V(0.2, 1, 0.2) };
const SEATED: Body = { ...GRIP, hip: [0.545, 0], lean: 2, bend: 0, neck: 4, hand: V(0.24, 0.68, 0.3), elbow: V(0.6, -0.2, -1), ...rest, girdle: V(0, 0, 0) };
const HALFWAY: Body = { ...SEATED, hip: [0.553, 0], lean: -38, bend: -4, neck: -22, hand: V(0.3, 0.72, 0.12), elbow: V(0.7, -0.6, -0.4) };
const LYING: Body = { ...GRIP, hand: V(0.36, 0.72, -0.2), elbow: V(0.8, -0.7, 0.2), front: V(-0.4, 0.8, 0), back: V(0, 0.4, 0.9) };
/** Shoulder blades still loose. */
const LOOSE: Body = { ...LYING, girdle: LYING.girdle.clone().add(V(0.014, 0.004, 0.034)) };
const LIE_DOWN: Keys = [[0.3, SEATED], [1.4, HALFWAY], [2.7, LOOSE]];
const LEVEL: Body = { ...GRIP, hip: [0.557, 0], lean: -89, bend: -2, neck: -93 };
const take = (z: number, tuck: number) => bodyOf(holding(V(0, CAUGHT.y, z), tuck));

const REACH: Keys = [[0.4, LOOSE], [1.4, LYING], [1.9, LYING], [3, GRIP]];

/** A rep that fails: up a little, stuck, down to the chest, back flattened, bar on the safety bars, out toward the feet. */
const STUCK = 0.62;
const DOWN = 2.6;
const FLATTENED: Body = { ...take(CAUGHT.z, 33), hip: LEVEL.hip, lean: LEVEL.lean, bend: LEVEL.bend, neck: LEVEL.neck };
const LET_GO: Body = { ...FLATTENED, hand: V(0.42, 0.56, -0.12), elbow: V(0.8, -0.4, 0.1), front: V(-0.3, 0.8, 0.2), back: V(0.4, 0.8, 0.2), girdle: V(0, 0, 0) };
const SLIDING: Body = { ...LET_GO, hip: [0.55, 0.3], neck: -88, hand: V(0.36, 0.5, 0.12), feet: [0.66, 0.35] };
const CLEAR: Body = { ...SLIDING, hip: [0.5, 0.56], lean: -62, bend: -6, neck: -50, hand: V(0.33, 0.5, 0.42), elbow: V(0.6, 0.2, -1), feet: [0.66, 0.66] };
const RISING: Body = { ...CLEAR, hip: [0.56, 0.5], lean: 24, bend: 0, neck: 14, hand: V(0.27, 0.62, 0.84), elbow: V(0.6, 0, -1), front: V(0, 0.4, 1) };
const UP: Body = { ...RISING, hip: [0.905, 0.655], lean: 1, neck: 0, hand: V(0.32, 0.79, 0.7), front: V(-0.1, 0, 1), back: V(1, 0, 0.2) };
const ESCAPE: Keys = [[DOWN + 0.9, FLATTENED], [DOWN + 1.9, FLATTENED], [DOWN + 2.5, LET_GO], [DOWN + 3.7, SLIDING], [DOWN + 4.7, CLEAR], [DOWN + 5.6, RISING], [DOWN + 6.6, UP]];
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

/** Elbows this far from where they belong toward straight out, the hands and bar unmoved. */
function flared(d: number, much: number): Pose {
  const p = rep(d);
  const a = rad(lerp(lerp(18, 33, d), -14, much));
  // Straight out, the bar comes down higher on the chest.
  const by = V(0, 0, -0.075 * much * d);
  p.at!.bar.add(by);
  for (const [k, s] of SIDES) { p.arm[k].hand.add(by); p.arm[k].pole = V(s * Math.cos(a), -0.6, Math.sin(a)); p.arm[k].front = p.arm[k].pole!.clone().negate(); }
  return p;
}
const elbows = (t: number) => { const [d, much] = along([[0, 0.2, 0], [1.3, 0.85, 1], [3, 0.85, 1], [4, 0.2, 0], [5.3, 0.85, 0], [7.2, 0.85, 0]], t); return { d, much }; };

const lower = (t: number) => along([[0.2, 0], [2.7, 1]], t)[0];
const press = (t: number) => along([[0.5, 1], [2.3, 0]], t)[0];
const putBack = (t: number): Pose => (t < 3.2 ? outOf(1 - along([[0.2, 0], [2.6, 1]], t)[0]) : moving([[3.4, GRIP], [4.4, LYING]], t, HOOK, false));

const ANGLE: View = { az: 118, el: 16, dist: 3.5, at: [0, 0.66, -0.3] };
const SIDE: View = { az: 90, el: 8, dist: 3.1, at: [0, 0.66, -0.3] };
const HOOKS = SIDES.map(([, s]) => V(s * RACK_X, HOOK.y, HOOK.z));

export const lesson: Lesson = {
  name: bench.name,
  lift: {
    ...bench,
    gear(m) {
      const bar = barbell(m, []); // empty, as the lesson says to start
      const [left, right] = ([1, -1] as const).map((s) => group(
        box(0.06, 1.12, 0.06, m.frame, s * RACK_X, 0.56, HOOK.z - 0.05), box(0.06, 0.04, 1.02, m.frame, s * RACK_X, 0.02, HOOK.z + 0.38), box(0.05, SAFETY - 0.045, 0.05, m.frame, s * RACK_X, (SAFETY - 0.045) / 2, -0.03),
        box(0.05, 0.03, 0.075, m.steel, s * RACK_X, HOOK.y - 0.0295, HOOK.z + 0.012), box(0.05, 0.05, 0.012, m.steel, s * RACK_X, HOOK.y - 0.004, HOOK.z + 0.044),
        box(0.045, 0.045, 0.72, m.steel, s * RACK_X, SAFETY - 0.0225, HOOK.z + 0.335),
      ));
      const pad = flatBench(m);
      const see = nearGlass(left, right, 0.75);
      return {
        root: group(pad, left, right, put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 0.12, HOOK.z - 0.05), bar.root), parts: { bench: pad, bar: bar.root },
        move(p, _F, eye) { bar.root.position.copy(p.at!.bar); see(eye); },
      };
    },
  },
  rests: { hook: HOOK, uprights: -1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Set both hooks level, with your elbows slightly bent. Set safety bars level too.',
      seconds: 5.4, still: 3, view: ANGLE, pose: () => holding(HOOK, 18),
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Hooks', side: 1, dy: -40 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }, { dot: V(RACK_X, SAFETY, -0.12), label: 'Safety bars', side: -1, dy: 74 }, { dot: V(-RACK_X, SAFETY, -0.12) }],
    },
    {
      title: 'Test the safety bars', text: 'Use an empty bar. It touches your chest. When you flatten your back, both safety bars keep it off your chest and neck.',
      seconds: 7.4, still: 5, view: SIDE, then: { view: { az: 93, el: 5, dist: 2.15, at: [0.1, 0.68, -0.4] }, from: 0.9 }, pose: testing,
      marks: (_rig, t) => (t > 3.2 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'Safety bars hold it', side: 1, dy: -70 }, { line: [V(0, SAFETY, NECK[1]), V(0, NECK[0], NECK[1])] }, { dot: V(0, (SAFETY + NECK[0]) / 2, NECK[1]), label: 'Neck clear', side: 1, dy: 74 }] : t > 1.7 && t < 2.6 ? [{ dot: V(0.05, CHEST_LOW.y, CHEST_LOW.z), label: 'Touches your chest', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Lie down', text: 'Lie back with your eyes under the bar. Keep your head, upper back and hips down, feet flat.',
      seconds: 5.6, still: 4, view: { ...SIDE, az: 84, el: 10, dist: 3.3 }, pose: (t) => moving(LIE_DOWN, t, HOOK, false),
      marks: (rig, t) => (t > 2.9 ? [{ line: [V(0, HOOK.y, HOOK.z), V(0, 0.64, HOOK.z)], dash: true }, { dot: at(rig.F.H, 0, 0.16, 0.09), label: 'Eyes', side: -1, dy: -62 }] : []),
    },
    {
      title: 'Take your grip', text: 'Pull your shoulder blades together. Grip wider than your shoulders, thumbs around the bar. Keep the bar low in your palms.',
      seconds: 7, still: 3.6, view: { az: 14, el: 38, dist: 2.7, at: [0, 0.72, -0.5] }, then: { view: { az: 24, el: 12, dist: 0.95, at: [0.36, 0.95, -0.7] }, from: 4 }, pose: (t) => moving(REACH, t, HOOK, t > 3),
      marks: (rig, t) => (t > 0.3 && t < 1.8 ? SIDES.map(([k, s]): Mark => { const o = rig.F[`U${k}`].o; return { arrow: [o.clone().add(V(s * 0.03, 0.08, 0.03)), o.clone().add(V(-s * 0.075, 0.08, 0.03))] }; }) : t > 3.1 ? [...SIDES.map(([k, s]): Mark => ({ line: [rig.F[`U${k}`].o.clone().setX(s * 0.2), V(s * 0.2, HOOK.y, HOOK.z)], dash: true })), ...(t > 4.9 ? [{ dot: at(rig.F.WL, 0, 0, 0).setY(HOOK.y - 0.015).setX(HALF - 0.035), label: 'Thumb around', side: -1 as const, dy: 60 }] : [])] : []),
    },
    {
      title: 'Lift it out', text: 'Breathe in and tighten up. Straighten your arms to clear both hooks, then bring it over your shoulders.',
      seconds: 5.6, still: 4.4, view: SIDE, pose: (t) => outOf(along([[0.8, 0], [3.6, 1]], t)[0]),
      marks: (rig, t) => (t > 3.4 ? [{ line: [outer(rig.F.UL.o, 0.2), V(0.2, TOP.y, TOP.z)], dash: true }, { dot: outer(rig.F.UL.o, 0.2), label: 'Shoulder', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Lower', text: 'Lower slowly to your lower chest, never toward your neck. Touch lightly.',
      seconds: 5.6, still: 2.8, view: SIDE, pose: (t) => rep(lower(t)),
      marks: () => [{ line: Array.from({ length: 13 }, (_, i) => rep(i / 12).at!.bar.clone()), dash: true }, { dot: V(0, CHEST_LOW.y - BAR_R, CHEST_LOW.z), label: 'Lower chest', side: 1, dy: -58 }],
    },
    {
      title: 'Check your grip', text: 'At your chest, your wrists should be over your elbows. Rack the bar before you adjust your grip.',
      seconds: 5.6, still: 3, view: { az: 0, el: 24, dist: 2.7, at: [0, 0.68, -0.25] }, pose: () => rep(1),
      marks: (rig) => SIDES.flatMap(([k, s]): Mark[] => [{ line: [rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone()] }, { dot: rig.F[`W${k}`].o.clone(), ...(s > 0 ? { label: 'Wrist', side: 1 as const, dy: -50 } : {}) }, { dot: rig.F[`A${k}`].o.clone(), ...(s > 0 ? { label: 'Elbow', side: 1 as const, dy: 40 } : {}) }]),
    },
    {
      title: 'Elbow position', text: 'Don’t let your elbows go straight out. Tuck them partway toward your sides.',
      seconds: 7.2, still: 6, view: { az: 0, el: 74, dist: 2.7, at: [0, 0.6, -0.36] }, pose: (t) => { const { d, much } = elbows(t); return flared(d, much); },
      badge: (t) => (t > 1 && t < 3.3 ? 'Mistake' : t > 4.4 ? 'Correct' : null),
      marks: (rig, t) => SIDES.flatMap(([k]): Mark[] => [{ line: [rig.F[`U${k}`].o.clone(), rig.F[`A${k}`].o.clone()] }, { ring: rig.F[`A${k}`].o.clone(), r: 0.07, bad: elbows(t).much > 0.4 }]),
    },
    {
      title: 'Press', text: 'Push the bar up and slightly back, over your shoulders. Breathe out as you press.',
      seconds: 5.6, still: 1.1, view: SIDE, pose: (t) => rep(press(t)),
      marks: (_rig, t) => { const b = rep(press(t)).at!.bar; return [{ line: Array.from({ length: 13 }, (_, i) => rep(i / 12).at!.bar.clone()), dash: true }, ...(t > 0.4 && t < 2 ? [{ arrow: [b.clone(), rep(Math.max(0, press(t) - 0.35)).at!.bar.clone().add(V(0, 0.04, 0))] as [Vector3, Vector3] }] : [])]; },
    },
    {
      title: 'Put it back', text: 'Arms straight, move the bar back until it touches both uprights. Lower it, check both hooks, then let go.',
      seconds: 6, still: 3.1, view: ANGLE, pose: putBack,
      marks: (_rig, t) => (t > 2.6 ? HOOKS.map((v, i): Mark => ({ dot: v, ...(i ? {} : { label: 'On both hooks', side: 1 as const, dy: -92 }) })) : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t press it? Lower it and flatten your back. Once both safety bars hold it, let go and slide out.',
      seconds: 9.4, still: 3.9, view: { ...ANGLE, az: 74, at: [0, 0.78, 0.02], dist: 4.15 }, pose: failing,
      badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
      marks: (_rig, t) => (t > DOWN + 0.8 && t < DOWN + 3.7 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'On both safety bars', side: 1, dy: -80 }, { dot: V(-RACK_X, SAFETY, CAUGHT.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty or lighter bar. Always use tested safety bars or a trained spotter. Stop if you feel pain.',
      seconds: 6.7, still: 2.8, view: { ...ANGLE, az: 60, el: 18, dist: 3.7 }, pose: (t) => rep(along([[0.4, 0], [2.4, 1], [2.8, 1], [4.4, 0]], t % 5.4)[0]),
    },
  ],
};
