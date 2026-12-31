import { FLAT, flatBench } from '../bench';
import { V, both, lerp, type Pose } from '../figure';
import { group } from '../gear';
import type { Lesson, Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, moving as move, outer, withBells, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as press } from '../lifts/dumbbell-bench-press';

const BENCH_TOP = 0.43;
/** The rep itself, from arms straight (0) to the elbows level with the bench (1). */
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
// ---- standing, sitting with a dumbbell upright on each thigh, lying with them beside the chest
const STANDING: Body = { ...TOP, hip: [0.888, 0.335], lean: 2, bend: 0, neck: 0, hand: V(0.3, 0.745, 0.35), elbow: V(0.3, 0, -1), front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1), girdle: V(0, 0, 0), knee: V(0.3, 0.2, 1) };
const SITTING_DOWN: Body = { ...STANDING, hip: [0.7, 0.13], lean: 34, neck: 12, hand: V(0.33, 0.565, 0.33) };
const SEATED: Body = { ...STANDING, hip: [0.545, 0], lean: 4, neck: 4, hand: V(0.36, 0.47, 0.06), knee: TOP.knee };
const ON_THIGHS: Body = { ...SEATED, lean: 0, neck: 4, hand: V(0.235, 0.742, 0.32), elbow: V(0.35, -1, -0.5), thumb: V(0, 1, 0) };
/** Around the outside of the thigh, on the way up onto it. */
const SWINGING: Body = { ...SEATED, lean: 6, hand: V(0.4, 0.6, 0.24), elbow: V(0.6, -0.4, -0.8), thumb: V(0, 0.5, 0.86) };
const ROCKING: Body = { ...ON_THIGHS, hip: [0.556, 0], lean: -40, bend: -4, neck: -24, hand: V(0.245, 0.9, 0.1), elbow: V(0.4, -0.8, 0.5), thumb: V(0, 0.72, -0.7), knee: V(0.12, 1, 0.1), feet: [0.26, 0.26], up: 0.17 };
const CLOSE: Body = { ...TOP, girdle: V(0, 0, 0), hand: V(0.275, 0.745, -0.2), elbow: V(0.45, -1, 0.5), front: V(-0.3, 1, -0.3), back: V(1, 0, 0), thumb: V(0, 0, -1) };
/** Shoulder blades drawn back and down. */
const SET: Body = { ...CLOSE, girdle: TOP.girdle };
const HALF_UP: Body = { ...SET, hand: V(0.25, 0.95, -0.36), elbow: V(0.7, -0.6, 0.6), thumb: V(-0.75, 0, -0.66), back: V(0.66, 0, -0.75) };
const KNEES_UP: Body = { ...CLOSE, knee: V(0.12, 1, 0.1), feet: [0.16, 0.16], up: 0.36 };

const SIT: Keys = [[0.2, STANDING], [1.2, SITTING_DOWN], [2.2, SEATED], [2.4, SEATED], [3.2, SWINGING], [4, ON_THIGHS]];
const LIE_BACK: Keys = [[0.6, ON_THIGHS], [2, ROCKING], [3.6, CLOSE]];
/** Down to the sides of the chest, knees up to meet them, then forward to sit. */
const sitUp = (from: number): Keys => [[from, LOW], [from + 1.1, CLOSE], [from + 2.1, KNEES_UP], [from + 3.2, ROCKING], [from + 4.3, ON_THIGHS]];

const lower = (t: number) => along([[0.3, 0], [2.9, 1]], t)[0];
const push = (t: number) => along([[0.4, 1], [2.3, 0]], t)[0];
/** Past the bench: the elbows sink and the hands with them. */
function deep(d: number, much: number): Pose {
  const p = press.pose(d);
  for (const a of Object.values(p.arm)) a.hand.y -= 0.12 * much;
  p.at = { sat: V(0, 0, 0) };
  return withBells(p);
}
const sinking = (t: number) => { const [d, much] = along([[0.1, 0.35, 0], [1.5, 1, 1], [3.1, 1, 1], [4.3, 1, 0], [6.4, 1, 0]], t); return { d, much }; };
/** A rep that stalls: part of the way up, held there, then back down. */
const STALLED = 2.6;
const stuck = (t: number) => along([[0.1, 1], [1, 0.62], [1.6, 0.62], [STALLED, 1]], t)[0];

const ANGLE: View = { az: 52, el: 16, dist: 3.9, at: [0, 0.68, -0.08] };
const SIDE: View = { az: 90, el: 7, dist: 3.4, at: [0, 0.68, -0.16] };
const FEET_END: View = { az: 14, el: 20, dist: 3.1, at: [0, 0.68, -0.25] };
const once = repSeconds(press);

export const lesson: Lesson = {
  name: press.name,
  lift: {
    ...press,
    gear(m) {
      const bench = flatBench(m);
      const pair = bells(m);
      return { root: group(bench, pair.root), parts: { bench, ...pair.parts }, move: pair.move };
    },
  },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Use a flat bench that doesn’t wobble. Start with two light dumbbells.',
      seconds: 5, still: 2, view: { ...ANGLE, dist: 4.3, at: [0, 0.8, -0.05] }, pose: () => moving([[0, STANDING], [1, STANDING]], 0, false),
      marks: () => [{ dot: V(0.3, 0.745, 0.48), label: 'Light dumbbells', side: -1, dy: 90 }, { dot: V(0.145, BENCH_TOP, -0.55), label: 'Doesn’t wobble', side: 1, dy: -60 }],
    },
    {
      title: 'Sit down', text: 'Sit on the end of the bench. Stand one dumbbell on each thigh, near your knees.',
      seconds: 5.4, still: 4.6, view: { ...ANGLE, dist: 4.1, at: [0, 0.74, 0] }, pose: (t) => moving(SIT, t, t > 2.2),
      marks: (rig, t) => (t > 4.1 ? [{ dot: V(0.235, 0.61, 0.36), label: 'On your thighs', side: 1, dy: 66 }] : []),
    },
    {
      title: 'Lie back', text: 'Keep the dumbbells close to you. Lie back and lift your knees to help bring them with you.',
      seconds: 5.8, still: 2, view: { ...SIDE, az: 78, el: 10, dist: 3.7, at: [0, 0.7, -0.05] }, pose: (t) => moving(LIE_BACK, t),
      marks: (rig, t) => (t > 0.9 && t < 2.3 ? [{ arrow: [outer(rig.F.SL.o, 0.3), outer(rig.F.SL.o, 0.3).add(V(0, 0.16, -0.03))] }] : []),
    },
    {
      title: 'Get set', text: 'Head, upper back and hips on the bench, feet flat. Pull your shoulder blades back and down.',
      seconds: 5.6, still: 4, view: SIDE, pose: (t) => moving([[1, CLOSE], [2.4, SET]], t),
      marks: (rig) => [{ dot: rig.F.H.o.clone().add(V(0.08, -0.06, -0.15)), label: 'Head', side: 1, dy: -84 }, { dot: V(0.145, BENCH_TOP + 0.02, -0.42), label: 'Upper back', side: 1, dy: 70 }, { dot: V(0.145, BENCH_TOP + 0.02, -0.02), label: 'Hips', side: -1, dy: 56 }, { dot: rig.F.FL.o.clone().add(V(0.03, -0.03, 0.05)), label: 'Feet flat', side: 1, dy: 26 }],
    },
    {
      title: 'Press them up', text: 'Turn your palms toward your feet. Press both up until your arms are straight, one above each shoulder.',
      seconds: 6.2, still: 5, view: FEET_END, pose: (t) => moving([[0.4, SET], [1.8, HALF_UP], [3.4, TOP]], t),
      marks: (rig, t) => (t > 3.5 ? (['L', 'R'] as const).map((k): Mark => ({ line: [rig.F[`U${k}`].o.clone(), rig.F[`W${k}`].o.clone()], dash: true })) : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Lower slowly, out and down to the sides of your chest, until your elbows are about level with the bench.',
      seconds: 7, still: 3.6, view: FEET_END, pose: (t) => rep(lower(t)),
      marks: (rig, t) => (t > 2.5 ? [{ line: [V(-0.56, BENCH_TOP, rig.F.AL.o.z), V(0.56, BENCH_TOP, rig.F.AL.o.z)], dash: true }, { dot: rig.F.AL.o.clone(), label: 'Level with the bench', side: -1, dy: 62 }, { dot: rig.F.AR.o.clone() }] : []),
    },
    {
      title: 'Check your arms', text: 'Wrists straight and over your elbows. Point your elbows about halfway between your sides and straight out.',
      seconds: 5.6, still: 3, view: { az: 0, el: 34, dist: 2.7, at: [0, 0.62, -0.3] }, pose: () => rep(1),
      marks: (rig) => (['L', 'R'] as const).flatMap((k): Mark[] => [{ line: [rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone()] }, { dot: rig.F[`W${k}`].o.clone(), ...(k === 'L' ? { label: 'Wrist', side: 1 as const, dy: -50 } : {}) }, { dot: rig.F[`A${k}`].o.clone(), ...(k === 'L' ? { label: 'Elbow', side: 1 as const, dy: 44 } : {}) }]),
    },
    {
      title: 'Going too deep', text: 'Don’t let your elbows drop far below the bench. Stop about level with it, or sooner if your shoulders feel uncomfortable.',
      seconds: 6.6, still: 5.6, view: { az: 8, el: 8, dist: 2.9, at: [0, 0.6, -0.25] }, pose: (t) => { const { d, much } = sinking(t); return deep(d, much); },
      badge: (t) => (t > 1.2 && t < 3.4 ? 'Mistake' : t > 4.4 ? 'Correct' : null),
      marks: (rig, t) => [{ line: [V(-0.56, BENCH_TOP, rig.F.AL.o.z), V(0.56, BENCH_TOP, rig.F.AL.o.z)], dash: true }, ...(['L', 'R'] as const).map((k): Mark => ({ ring: rig.F[`A${k}`].o.clone(), r: 0.07, bad: sinking(t).much > 0.4 }))],
    },
    {
      title: 'Press', text: 'Push both up and in, over your shoulders. Breathe out as you press.',
      seconds: 5, still: 1.3, view: FEET_END, pose: (t) => rep(push(t)),
      marks: (_rig, t) => (t > 0.3 && t < 2 ? (['L', 'R'] as const).map((k): Mark => { const a = rep(push(t)).arm[k].hand; return { arrow: [a.clone(), rep(Math.max(0, push(t) - 0.4)).arm[k].hand.clone().add(V(0, 0.03, 0))] }; }) : []),
    },
    {
      title: 'Sit up safely', text: 'Bring both in close to your sides. Lift your knees to meet them, then rock forward until you’re sitting.',
      seconds: 7.2, still: 3.9, view: { ...SIDE, az: 74, el: 10, dist: 3.7, at: [0, 0.7, -0.05] }, pose: (t) => (t < 2 ? rep(along([[0.1, 0], [1.9, 1]], t)[0]) : moving(sitUp(2), t)),
    },
    {
      title: 'If you get stuck', text: 'Can’t press one? Don’t twist to save it. Lower both to the sides of your chest, lift your knees and sit up.',
      seconds: 7.8, still: 1.3, view: { ...ANGLE, az: 58, dist: 3.8 }, pose: (t) => (t < STALLED ? rep(stuck(t)) : moving(sitUp(STALLED), t)),
      badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Start light and move both together. Stop if you feel pain.',
      seconds: once + 0.6, still: 2, view: ANGLE, pose: (t) => rep(t < once ? momentAt(press, t).depth : 0),
      caption: (t) => { const p = press.phases[t < once ? momentAt(press, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
