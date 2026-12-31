import { FLAT, flatBench, shoulderAt } from '../bench';
import { SIDES, V, at, rad, type Pose } from '../figure';
import { group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, outer, withBells, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as crusher } from '../lifts/dumbbell-skull-crusher';
import { CLOSE, LIE_BACK, SET, SIT, STANDING, STANDS, carried, moving, sitUp, thighOf } from './dumbbell-bench-press';

const BENCH_TOP = 0.43;
/** The rep itself, from arms straight (0) to the weights beside the head (1). */
const rep = (d: number): Pose => withBells({ ...crusher.pose(d), at: { sat: V(0, 0, 0) } });
const bodyAt = (d: number): Body => { const p = crusher.pose(d); return { ...bodyOf(p), thumb: p.arm.L.thumb!.clone() }; };
const TOP = bodyAt(0);
/** Arms straight up, before they tip back. */
const OVER: Body = { ...TOP, hand: shoulderAt(1, FLAT).add(V(0.03, 0.605, 0)), elbow: V(0.4, 0, 1), thumb: V(0, 0, -1) };
const HALF_UP: Body = { ...SET, hand: V(0.25, 0.95, -0.36), elbow: V(0.5, -0.6, 0.8) };
const UP: Keys = [[0.3, SET], [1.4, HALF_UP], [2.6, OVER], [3, OVER], [4, TOP]];

/** Up to sitting: the dumbbells stand on the thighs before the back leaves the bench, and stay there. */
const sittingUp = (from: number, start: Body, t: number) => carried(moving(sitUp(from, start), t), smooth((t - from - 1.3) / 0.8));
const onThighs = (from: number, start: Body, t: number): Mark[] => { if (t < 2 || t > 3) return []; const T = thighOf(moving(sitUp(from, start), from + t), 'L'); return [{ dot: T.o.clone().addScaledVector(T.way, STANDS.along).setX(0.3), label: 'On your thighs', side: 1, dy: 60 }]; };

/** The elbows swing out around the line from shoulder to hand, which stay where they are, by this many degrees. */
function spread(d: number, by: number): Pose {
  const p = rep(d);
  for (const [k, s] of SIDES) {
    const a = p.arm[k];
    const sh = shoulderAt(s, FLAT);
    const axis = a.hand.clone().sub(sh).normalize();
    a.elbow = a.elbow!.clone().sub(sh).applyAxisAngle(axis, rad(s * by)).add(sh);
  }
  return p;
}
/** Wide enough to see at once, and no wider than people really drift. */
const FLARE = 46;
const spreading = (t: number) => { const [d, by] = along([[0.4, 0.2, 0], [1.8, 0.85, FLARE], [3, 0.85, FLARE], [4.2, 0.2, 0], [4.6, 0.2, 0], [6.2, 0.85, 0], [7.6, 0.85, 0]], t); return { d, by }; };

const lower = (t: number) => along([[0.4, 0], [2.6, 1]], t)[0];
const push = (t: number) => along([[0.4, 1], [2.1, 0]], t)[0];

/** A rep that stalls: part of the way up, held there, then the elbows come down to the sides and the weights to the chest. */
const STALL = 0.66;
const TIRED = bodyAt(STALL);
const stuck = (t: number): Pose => (t < 1.8 ? rep(along([[0.1, 1], [0.9, STALL], [1.8, STALL]], t)[0]) : sittingUp(3, CLOSE, t));
const PULLED_IN: Body = { ...CLOSE, hand: V(0.265, 0.93, -0.38), elbow: V(0.5, -0.6, 0.8), thumb: V(0, -0.5, -0.86) };
const RESCUE: Keys = [[1.8, TIRED], [2.7, PULLED_IN], [3.6, CLOSE]];
const GOT = 3.6;
/** Out past the bench, away from the head. */
const LOW = bodyAt(1);
const WIDE: Body = { ...LOW, hand: LOW.hand.clone().add(V(0.16, -0.06, 0.02)) };

const PAUSED = 'Paused to show you';
const ANGLE: View = { az: 52, el: 16, dist: 3.9, at: [0, 0.68, -0.08] };
const SIDE: View = { az: 90, el: 7, dist: 3.3, at: [0, 0.72, -0.28] };
const HEAD_END: View = { az: 172, el: 22, dist: 2.6, at: [0, 0.68, -0.5] };
const once = repSeconds(crusher);
export const lesson: Lesson = {
  name: crusher.name,
  lift: {
    ...crusher,
    gear(m) {
      const bench = flatBench(m);
      const pair = bells(m);
      return { root: group(bench, pair.root), parts: { bench, ...pair.parts }, move: pair.move };
    },
  },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Use a steady, flat bench. Clear the floor on both sides. Start light, and ask someone experienced to spot you.',
      seconds: 7.2, still: 2, view: { ...ANGLE, dist: 4.3, at: [0, 0.8, -0.05] }, pose: () => moving([[0, STANDING], [1, STANDING]], 0, false),
      marks: () => [{ dot: V(0.3, 0.745, 0.48), label: 'Light dumbbells', side: -1, dy: 90 }, { dot: V(0.145, BENCH_TOP, -0.55), label: 'Doesn’t wobble', side: 1, dy: -60 }],
    },
    {
      title: 'Sit down', text: 'Sit at the end with one dumbbell on each thigh, near your knees. Wrap your thumbs around the handles.',
      seconds: 6.8, still: 6.6, view: { ...ANGLE, dist: 4.1, at: [0, 0.74, 0] }, then: { view: { az: 62, el: 14, dist: 1.15, at: [0.235, 0.72, 0.32] }, from: 4.6 }, pose: (t) => moving(SIT, t, t > 2.2),
      marks: (rig, t) => (t > 3.4 && t < 4.7 ? [{ dot: V(0.235, 0.61, 0.36), label: 'On your thighs', side: 1, dy: 66 }] : t > 5.6 ? [{ dot: rig.hands.L.root.position.clone().add(V(0.02, 0.02, 0.03)), label: 'Thumb around', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Lie back', text: 'Keep the dumbbells close to you. Lie back and lift your knees to help bring them with you.',
      seconds: 5.8, still: 2, view: { ...SIDE, az: 78, el: 10, dist: 3.7, at: [0, 0.7, -0.05] }, pose: (t) => carried(moving(LIE_BACK, t), 1 - smooth((t - 1.5) / 1.1)),
      marks: (rig, t) => (t > 0.9 && t < 2.3 ? [{ arrow: [outer(rig.F.SL.o, 0.3), outer(rig.F.SL.o, 0.3).add(V(0, 0.16, -0.03))] }] : []),
    },
    {
      title: 'Press them up', text: 'Head, upper back and hips down, feet flat. Palms face each other. Press up, then tip your arms back a little.',
      seconds: 7, still: 6, view: { az: 28, el: 24, dist: 3, at: [0, 0.74, -0.25] }, then: { view: SIDE, from: 2.4 }, pose: (t) => moving(UP, t),
      marks: (rig, t) => (t > 4 ? [{ line: [outer(rig.F.UL.o, 0.22), outer(rig.F.UL.o, 0.22).add(V(0, 0.6, 0))], dash: true }, { line: [outer(rig.F.UL.o, 0.22), outer(rig.F.WL.o, 0.22)], label: 'Tipped back a little', up: 34 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Bend only your elbows, for about two seconds. Bring the weights beside your head, never over your face.',
      seconds: 6.6, still: 2.6, view: SIDE, then: { view: HEAD_END, from: 1.7 }, pose: (t) => rep(lower(t)), caption: (t) => (t > 3 ? PAUSED : ''),
      marks: (rig, t) => (t < 1.9 ? [{ ring: outer(rig.F.AL.o, 0.24), r: 0.07 }] : t > 3 ? [{ dot: V(0.12, rig.F.H.o.y + 0.03, rig.F.H.o.z - 0.12), label: 'Clear of your head', side: -1, dy: -125 }] : []),
    },
    {
      title: 'Check the bottom', text: 'Stop at a comfortable stretch. Your elbows still point up, and your wrists stay straight.',
      seconds: 5, still: 2, view: { ...SIDE, dist: 2.5, at: [0, 0.72, -0.56] }, pose: () => rep(1), caption: () => PAUSED,
      marks: (rig) => [{ line: [outer(rig.F.UL.o, 0.24), outer(rig.F.AL.o, 0.24)] }, { dot: outer(rig.F.AL.o, 0.24), label: 'Elbow points up', side: 1, dy: -40 }, { dot: outer(rig.F.WL.o, 0.26), label: 'Wrist straight', side: 1, dy: 66 }],
    },
    {
      title: 'Elbows spreading wide', text: 'Don’t let your elbows spread wide. Keep them about shoulder width apart. If they drift out, use lighter weights.',
      seconds: 7.6, still: 6.8, view: HEAD_END, pose: (t) => { const { d, by } = spreading(t); return spread(d, by); },
      badge: (t) => (t > 0.3 && t < 4.2 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig, t) => SIDES.flatMap(([k]): Mark[] => [{ line: [rig.F[`U${k}`].o.clone(), rig.F[`A${k}`].o.clone()] }, { ring: rig.F[`A${k}`].o.clone(), r: 0.07, bad: spreading(t).by > 10 }]),
    },
    {
      title: 'Straighten', text: 'Breathe out and straighten your arms smoothly. Keep your upper arms nearly still.',
      seconds: 5.2, still: 1.2, view: SIDE, pose: (t) => rep(push(t)),
      marks: (rig, t) => [{ ring: outer(rig.F.AL.o, 0.24), r: 0.07 }, ...(t > 0.3 && t < 1.8 ? [{ arrow: [outer(rep(push(t)).arm.L.hand, 0.26), outer(rep(Math.max(0, push(t) - 0.45)).arm.L.hand, 0.26)] } as Mark] : [])],
    },
    {
      title: 'Sit up safely', text: 'Bring the weights to your chest. Lift your knees to meet them, then rock forward with the weights on your thighs.',
      seconds: 6.6, still: 2.4, view: { ...SIDE, az: 74, el: 10, dist: 3.7, at: [0, 0.7, -0.05] }, pose: (t) => sittingUp(0.3, TOP, t),
      marks: (_rig, t) => onThighs(0.3, TOP, t - 0.3),
    },
    {
      title: 'If you get stuck', text: 'Stuck, but still in control? Bring your elbows to your sides and the weights to your chest. Then sit up.',
      seconds: 7.9, still: 3.4, view: { ...SIDE, az: 74, el: 12, dist: 3.6, at: [0, 0.72, -0.12] }, pose: (t) => (t < 1.8 ? stuck(t) : t < GOT ? moving(RESCUE, t) : sittingUp(GOT - 1.1, CLOSE, t)),
      badge: (t) => (t > 0.7 && t < 1.9 ? 'Stuck' : null),
      marks: (rig, t) => (t > 1.9 && t < 3.3 ? [{ arrow: [outer(rig.F.AL.o, 0.32), outer(rig.F.AL.o, 0.32).add(V(0, -0.12, 0.12))] }] : onThighs(GOT - 1.1, CLOSE, t - GOT + 1.1)),
    },
    {
      title: 'Losing control', text: 'Stop before you lose control. If a weight slips, keep your head clear and never try to catch it.',
      seconds: 6, still: 3, view: { az: 164, el: 24, dist: 3.4, at: [0, 0.42, -0.5] }, pose: (t) => moving([[0.4, LOW], [1.8, WIDE]], t), caption: () => 'If a weight slips',
      marks: (rig, t) => (t > 1.2 ? [{ ring: at(rig.F.H, 0, 0.1, 0.02), r: 0.15, bad: true }, ...([1, -1] as const).flatMap((s): Mark[] => [{ dot: V(s * 0.6, 0.02, WIDE.hand.z), ...(s > 0 ? { label: 'Clear floor', side: -1 as const, dy: 30 } : {}) }])] : []),
    },
    {
      title: 'Your turn', text: 'Start light. Stop with a rep or two left, or sooner if you feel pain.',
      seconds: once + 2.4, still: 2, view: ANGLE, pose: (t) => (t < once ? rep(momentAt(crusher, t).depth) : moving([[once + 0.2, TOP], [once + 1.6, CLOSE]], t)),
      caption: (t) => { if (t >= once) return 'Finished? To your chest, then sit up'; const p = crusher.phases[momentAt(crusher, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
