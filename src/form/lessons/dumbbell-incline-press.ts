import { INCLINE, inclineBench, lyingGirdle, shoulderAt } from '../bench';
import { SIDES, V, across, at, chestOf, pitched, skeleton, type Pose } from '../figure';
import { group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, moving as move, outer, withBells, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as press } from '../lifts/dumbbell-incline-press';

/** The rep itself, from arms straight (0) to the elbows just below the shoulders (1). */
const rep = (d: number): Pose => withBells({ ...press.pose(d), at: { sat: V(0, 0, 0) } });
/** Across the body, as in the rep: the thumbs point at each other. */
const ACROSS = { thumb: V(-1, 0, 0), back: V(0, 0, -1) };
const TOP: Body = { ...bodyOf(press.pose(0)), ...ACROSS };
const LOW: Body = { ...bodyOf(press.pose(1)), ...ACROSS };

function moving(keys: Keys, t: number, sat = true): Pose {
  const p = move(keys, t, press.pose(0));
  if (sat) p.at = { sat: V(0, 0, 0) };
  return withBells(p);
}
// ---- standing in front of the seat, sitting with a dumbbell upright on each thigh, lying back with them beside the chest
const FOOT = INCLINE.ankle.z;
const STANDING: Body = { ...TOP, hip: [0.888, FOOT - 0.015], lean: 2, bend: 0, neck: 0, hand: V(0.3, 0.745, FOOT), elbow: V(0.3, 0, -1), front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1), girdle: V(0, 0, 0), knee: V(0.3, 0.2, 1) };
const SITTING_DOWN: Body = { ...STANDING, hip: [0.7, 0.23], lean: 34, neck: 12, hand: V(0.33, 0.565, 0.43) };
const SEATED: Body = { ...STANDING, hip: [0.553, 0.1], lean: 4, neck: 4, hand: V(0.36, 0.47, 0.16), knee: TOP.knee };
const ON_THIGHS: Body = { ...SEATED, lean: 0, neck: 4, hand: V(0.235, 0.742, 0.42), elbow: V(0.35, -1, -0.5), thumb: V(0, 1, 0) };
/** Around the outside of the thigh, on the way up onto it. */
const SWINGING: Body = { ...SEATED, lean: 6, hand: V(0.4, 0.6, 0.34), elbow: V(0.6, -0.4, -0.8), thumb: V(0, 0.5, 0.86) };
const ROCKING: Body = { ...ON_THIGHS, hip: [0.56, 0.06], lean: -26, bend: -8, neck: -20, hand: V(0.245, 0.93, 0.2), elbow: V(0.4, -0.8, 0.5), thumb: V(0, 0.8, -0.6), knee: V(0.12, 1, 0.1), feet: [FOOT - 0.09, FOOT - 0.09], up: 0.17 };
/** Beside the chest: this far out, down the body and in front of it, from the shoulder. */
const chest = chestOf(INCLINE.hip, INCLINE.pelvis, INCLINE.chest);
const beside = (x: number, down: number, front: number) => shoulderAt(1, INCLINE).setX(x).addScaledVector(chest.y, -down).addScaledVector(chest.z, front);
const CLOSE: Body = { ...TOP, girdle: V(0, 0, 0), hand: beside(0.275, 0.24, 0.13), elbow: V(0.45, -1, 0), front: V(-0.3, 1, 0.1), back: V(1, 0, 0), thumb: chest.y.clone() };
/** Shoulder blades drawn back and down. */
const SET: Body = { ...CLOSE, girdle: V(...lyingGirdle) };
/** With the handle squared off against the forearm, whichever way that points. */
const squared = (b: Body): Body => { const p = move([[0, b], [1, b]], 0, press.pose(0)); return { ...b, thumb: across(b.thumb!, skeleton(p).AL.o, b.hand) }; };
const HALF_UP = squared({ ...SET, hand: beside(0.27, 0.05, 0.34), elbow: V(0.7, -0.6, 0.4), thumb: V(-0.75, 0.33, -0.57), back: V(0.66, 0.37, -0.65) });
const KNEES_UP: Body = { ...CLOSE, knee: V(0.12, 1, 0.1), feet: [FOOT - 0.19, FOOT - 0.19], up: 0.36 };
/** Out past the bench, away from the face. */
const WIDE: Body = { ...LOW, hand: LOW.hand.clone().add(V(0.1, -0.03, 0)) };

const SIT: Keys = [[0.2, STANDING], [1.2, SITTING_DOWN], [2.2, SEATED], [2.4, SEATED], [3.2, SWINGING], [4, ON_THIGHS]];
const LIE_BACK: Keys = [[0.5, ON_THIGHS], [1.7, ROCKING], [3.2, CLOSE]];
/** Down to the sides of the chest, knees up to meet them, then forward to sit. */
const sitUp = (from: number): Keys => [[from, LOW], [from + 1.1, CLOSE], [from + 2, KNEES_UP], [from + 3, ROCKING], [from + 4, ON_THIGHS]];

/** Where a dumbbell stands on its thigh: along it from the hip, out from it and to the side, as when sitting. */
const thighOf = (p: Pose, k: 'L' | 'R') => { const F = skeleton(p); const o = F[`T${k}`].o; const way = F[`S${k}`].o.clone().sub(o).normalize(); return { o, way, out: way.clone().cross(V(1, 0, 0)).normalize() }; };
const STANDS = (() => { const p = move([[0, ON_THIGHS], [1, ON_THIGHS]], 0, press.pose(0)); const T = thighOf(p, 'L'); const v = p.arm.L.hand.clone().sub(T.o); return { along: v.dot(T.way), out: v.dot(T.out), side: v.x }; })();
/** The same moment with each dumbbell standing on its thigh, by this much. */
function carried(p: Pose, much: number): Pose {
  if (much <= 0) return p;
  for (const [k, s] of SIDES) {
    const T = thighOf(p, k);
    const a = p.arm[k];
    a.hand = a.hand.clone().lerp(T.o.clone().addScaledVector(T.way, STANDS.along).addScaledVector(T.out, STANDS.out).setX(T.o.x + s * STANDS.side), much);
    a.thumb = a.thumb!.clone().lerp(T.out, much).normalize();
  }
  return withBells(p);
}

const lower = (t: number) => along([[0.3, 0], [2.9, 1]], t)[0];
const push = (t: number) => along([[0.4, 1], [2.3, 0]], t)[0];
/** The hips off the seat by this much, 0 to 1, with the upper back still on the pad. */
function bridged(d: number, much: number): Pose {
  const p = press.pose(d);
  const base = (q: Pose) => at(pitched(q.hip, q.pelvis), 0, 0.22, -0.01);
  const was = base(p);
  p.pelvis -= 28 * much;
  p.hip.add(was.sub(base(p)));
  p.at = { sat: V(0, 0, 0) };
  return withBells(p);
}
const lifting = (t: number) => { const [d, much] = along([[0.2, 0, 0], [1.6, 1, 0], [2.8, 0.45, 1], [3.2, 0.45, 1], [4.3, 1, 0], [4.7, 1, 0], [6.4, 0, 0]], t); return { d, much }; };
/** A rep that stalls: part of the way up, held there, then back down. */
const STALLED = 2.6;
const stuck = (t: number) => along([[0.1, 1], [1, 0.62], [1.6, 0.62], [STALLED, 1]], t)[0];

/** Up to sitting: the dumbbells ride on the thighs from the moment the knees meet them. */
const sittingUp = (from: number, t: number) => carried(moving(sitUp(from), t), smooth((t - from - 1.2) / 0.8));
const onThighs = (t: number): Mark[] => { if (t < 2 || t > 3) return []; const T = thighOf(moving(sitUp(0), t), 'L'); return [{ dot: T.o.clone().addScaledVector(T.way, STANDS.along).setX(0.3), label: 'On your thighs', side: 1, dy: 60 }]; };

const ANGLE: View = { az: 52, el: 14, dist: 4, at: [0, 0.76, 0.02] };
const SIDE: View = { az: 90, el: 7, dist: 3.5, at: [0, 0.78, -0.05] };
const FEET_END: View = { az: 14, el: 16, dist: 3.3, at: [0, 0.8, -0.1] };
const once = repSeconds(press);
/** Along the back pad, from its foot. */
const pad = (u: number) => V(0.145, 0.44, -0.082).addScaledVector(pitched(V(0, 0, 0), -60).y, u);

export const lesson: Lesson = {
  name: press.name,
  lift: {
    ...press,
    gear(m) {
      const bench = inclineBench(m);
      const pair = bells(m);
      return { root: group(bench, pair.root), parts: { bench, ...pair.parts }, move: pair.move };
    },
  },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set the bench', text: 'Set the back to about 30 degrees and lock it. Clear the floor on both sides. Start light.',
      seconds: 7.4, still: 3, view: { ...SIDE, az: 74, el: 8, dist: 4.4, at: [0, 0.82, 0] }, pose: () => moving([[0, STANDING], [1, STANDING]], 0, false),
      marks: () => [{ line: [pad(0), pad(0).add(V(0, 0, -0.62))], dash: true }, { line: [pad(0), pad(0.72)], label: 'About 30 degrees', up: 40 }],
    },
    {
      title: 'Sit down', text: 'Sit with one dumbbell on each thigh, near your knees. Wrap your thumbs around the handles.',
      seconds: 5.8, still: 4.6, view: { ...ANGLE, dist: 4.2, at: [0, 0.78, 0.1] }, pose: (t) => moving(SIT, t, t > 2.2),
      marks: (_rig, t) => (t > 4.1 ? [{ dot: V(0.235, 0.61, 0.46), label: 'On your thighs', side: 1, dy: 66 }] : []),
    },
    {
      title: 'Lie back', text: 'Keep the dumbbells close. Lie back and lift your knees to help bring them with you.',
      seconds: 5.4, still: 1.7, view: { ...SIDE, az: 76, el: 9, dist: 3.8 }, pose: (t) => carried(moving(LIE_BACK, t), 1 - smooth((t - 1.2) / 1.1)),
      marks: (rig, t) => (t > 0.8 && t < 2.1 ? [{ arrow: [outer(rig.F.SL.o, 0.3), outer(rig.F.SL.o, 0.3).add(V(0, 0.16, -0.03))] }] : []),
    },
    {
      title: 'Get set', text: 'Head, upper back and hips on the bench, feet flat. Pull your shoulder blades back and down.',
      seconds: 5.2, still: 4, view: SIDE, pose: (t) => moving([[1, CLOSE], [2.4, SET]], t),
      marks: (rig) => [{ dot: rig.F.H.o.clone().add(V(0.08, -0.02, -0.12)), label: 'Head', side: 1, dy: -70 }, { dot: pad(0.44), label: 'Upper back', side: 1, dy: 76 }, { dot: V(0.145, 0.46, 0.06), label: 'Hips', side: -1, dy: 60 }, { dot: rig.F.FL.o.clone().add(V(0.03, -0.03, 0.05)), label: 'Feet flat', side: 1, dy: 26 }],
    },
    {
      title: 'Press them up', text: 'Turn your palms toward your feet. Press until your arms are nearly straight, one weight over each shoulder.',
      seconds: 6.2, still: 5, view: FEET_END, then: { view: { ...FEET_END, az: 0 }, from: 5.2 }, pose: (t) => moving([[0.4, SET], [1.8, HALF_UP], [3.4, TOP]], t),
      marks: (rig, t) => (t > 3.5 ? (['L', 'R'] as const).map((k): Mark => ({ line: [rig.F[`U${k}`].o.clone(), rig.F[`W${k}`].o.clone()], dash: true })) : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Lower slowly to the sides of your chest. Stop when your elbows are just below your shoulders.',
      seconds: 6, still: 4, view: { ...FEET_END, az: 0 }, pose: (t) => rep(lower(t)), caption: (t) => (t > 3.2 ? 'Paused to show you' : ''),
      marks: (rig, t) => (t > 2.7 ? [{ line: [V(-0.52, rig.F.UL.o.y, rig.F.UL.o.z), V(0.52, rig.F.UL.o.y, rig.F.UL.o.z)], dash: true }, { dot: rig.F.AL.o.clone(), label: 'Just below shoulders', side: -1, dy: 66 }, { dot: rig.F.AR.o.clone() }] : []),
    },
    {
      title: 'Check your arms', text: 'Wrists straight and over your elbows. Point your elbows about halfway between your sides and straight out.',
      seconds: 5.6, still: 2, view: { az: 0, el: 28, dist: 2.8, at: [0, 0.8, -0.2] }, then: { view: { az: 0, el: 68, dist: 3, at: [0, 0.8, -0.2] }, from: 2.4 }, pose: () => rep(1), caption: () => 'Paused to show you',
      marks: (rig, t) => (t > 3 ? (['L', 'R'] as const).map((k): Mark => ({ line: [rig.F[`U${k}`].o.clone(), rig.F[`A${k}`].o.clone()], ...(k === 'L' ? { label: 'Halfway', up: 26 } : {}) })) : (['L', 'R'] as const).flatMap((k): Mark[] => [{ line: [rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone()] }, { dot: rig.F[`W${k}`].o.clone(), ...(k === 'L' ? { label: 'Wrist', side: 1 as const, dy: -50 } : {}) }, { dot: rig.F[`A${k}`].o.clone(), ...(k === 'L' ? { label: 'Elbow', side: 1 as const, dy: 44 } : {}) }])),
    },
    {
      title: 'Press', text: 'Push both up and slightly in, over your shoulders. Breathe out as you press.',
      seconds: 5, still: 1.3, view: FEET_END, pose: (t) => rep(push(t)),
      marks: (_rig, t) => (t > 0.3 && t < 2 ? (['L', 'R'] as const).map((k): Mark => { const a = rep(push(t)).arm[k].hand; return { arrow: [a.clone(), rep(Math.max(0, push(t) - 0.4)).arm[k].hand.clone().add(V(0, 0.03, 0))] }; }) : []),
    },
    {
      title: 'Lifting your hips', text: 'Don’t lift your hips to finish a rep. Keep them on the seat. If they come up, use less weight.',
      seconds: 6.8, still: 3, view: { ...SIDE, az: 80 }, pose: (t) => { const { d, much } = lifting(t); return bridged(d, much); },
      badge: (t) => (t > 1.5 && t < 4.4 ? 'Mistake' : t > 4.6 ? 'Correct' : null),
      marks: (rig, t) => [{ line: [V(0.145, 0.45, -0.06), V(0.145, 0.45, 0.3)] }, { ring: outer(rig.F.P.o, 0.16), r: 0.1, bad: lifting(t).much > 0.3 }],
    },
    {
      title: 'Sit up safely', text: 'Lower the weights to your sides, palms in, and lift your knees to meet them. Rock forward to sit up.',
      seconds: 7, still: 3.9, view: { ...SIDE, az: 74, el: 10, dist: 3.8, at: [0, 0.8, 0] }, pose: (t) => (t < 2 ? rep(along([[0.1, 0], [1.9, 1]], t)[0]) : sittingUp(2, t)),
      marks: (_rig, t) => onThighs(t - 2),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Don’t twist. If you still have control, lower both weights and use your thighs to sit up.',
      seconds: 7.4, still: 1.3, view: { ...ANGLE, az: 58, dist: 3.9 }, pose: (t) => (t < STALLED ? rep(stuck(t)) : sittingUp(STALLED, t)),
      marks: (_rig, t) => onThighs(t - STALLED),
      badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
    },
    {
      title: 'Losing control', text: 'Keep both weights away from your face. Let them go out to the sides, clear of your body.',
      seconds: 5.6, still: 3, view: { ...FEET_END, dist: 3.8, at: [0, 0.62, -0.1] }, pose: (t) => moving([[0.4, LOW], [1.8, WIDE]], t),
      marks: (_rig, t) => (t > 1.2 ? ([1, -1] as const).flatMap((s): Mark[] => [{ arrow: [V(s * 0.66, 0.9, WIDE.hand.z), V(s * 0.74, 0.14, WIDE.hand.z)] }, { dot: V(s * 0.75, 0.02, WIDE.hand.z), ...(s > 0 ? { label: 'Clear floor', side: 1 as const, dy: 30 } : {}) }]) : []),
    },
    {
      title: 'Your turn', text: 'Start light and move both together. Stop if you feel pain.',
      seconds: once + 0.6, still: 2, view: ANGLE, pose: (t) => rep(t < once ? momentAt(press, t).depth : 0),
      caption: (t) => { const p = press.phases[t < once ? momentAt(press, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
