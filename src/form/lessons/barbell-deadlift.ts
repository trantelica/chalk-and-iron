import { SIDES, V, at, pitched, type Pose } from '../figure';
import { barbell, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, feetLines, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as deadlift } from '../lifts/barbell-deadlift';

// ---- the bar on the floor, the body around it
const START = deadlift.pose(0);
const FLOOR = START.at!.bar;
const HALF = START.leg.L.ankle.x;
/** Away from the bar by this much, for walking up to it. */
const AWAY = 0.3;

function moving(keys: Keys, t: number, held = false): Pose {
  const p = move(keys, t, START);
  p.at = { bar: FLOOR.clone() };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}
const SET = bodyOf(START);
const standing = (z: number): Body => { const b = bodyOf(deadlift.pose(1)); return { ...b, hip: [b.hip[0], b.hip[1] + z], lean: 1, neck: 0, hand: V(0.32, 0.79, z + 0.03), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0), feet: [z, z] }; };
const TALL = standing(0);
/** Looking down at the feet. */
const LOOKING: Body = { ...TALL, neck: 24 };
/** Hips going back first, hands sliding down the thighs, then the knees bend until the hands reach the bar. */
const HINGE: Body = { ...TALL, hip: [0.875, -0.15], lean: 38, neck: 24, hand: V(0.27, 0.665, 0.17), elbow: V(0.6, 0, -1), front: V(0, 0, 1), back: V(0.5, 0, 1), girdle: V(0, -0.006, 0.002) };
const NEAR_BAR: Body = { ...SET, hip: [SET.hip[0] + 0.03, SET.hip[1] - 0.005], hand: V(0.262, 0.3, 0.145), back: V(0.15, 0, 1) };
const WALK_UP: Keys = [[0.1, standing(-AWAY)], [0.8, { ...standing(-AWAY / 2), hip: [TALL.hip[0] - 0.03, TALL.hip[1] - AWAY / 2], feet: [0, -AWAY] }], [1.6, TALL], [2.3, LOOKING]];
const REACH: Keys = [[0.2, TALL], [1.5, HINGE], [3, NEAR_BAR], [3.5, SET]];
const LEAVE: Keys = [[0.6, SET], [1.1, NEAR_BAR], [2.6, HINGE], [3.9, TALL]];

/** The same place on the bar with the back bent (degrees between the hips and the chest) or the chest sunk. */
function rounded(d: number, bend: number): Pose {
  const p = deadlift.pose(d);
  if (!bend) return p;
  // The shoulders stay where they were; the hips' part of the back tips back and the chest curls over.
  const shoulder = (hips: number, chest: number) => at(pitched(at(pitched(p.hip, hips), 0, 0.22, -0.01), chest), 0, 0.233, -0.008);
  const was = shoulder(p.pelvis, p.chest);
  p.pelvis -= bend * 0.55;
  p.chest += bend * 0.45;
  p.head += bend * 0.5;
  const now = shoulder(p.pelvis, p.chest);
  // The curl shortens the back, so the hips come a little nearer: the legs follow on their own.
  p.hip.add(was.sub(now).setX(0).multiplyScalar(0.85));
  for (const [k] of SIDES) { const g = p.leg[k]; const hip = at(pitched(deadlift.pose(d).hip, deadlift.pose(d).pelvis), k === 'L' ? 0.09 : -0.09, 0, 0); g.pole = g.knee!.clone().sub(hip.lerp(g.ankle, 0.5)); g.knee = undefined; }
  return p;
}
const back = (t: number) => { const [d, bend] = along([[0, 0, 0], [1, 0, 44], [2.4, 0.3, 54], [3.4, 0.3, 54], [4.4, 0, 0], [4.9, 0, 0], [6.2, 0.3, 0], [7.4, 0.3, 0]], t); return { d, bend }; };

/** Loose arms and a soft chest, then pulled tight: the plates do not move. */
function tightening(t: number): Pose {
  const u = smooth((t - 0.8) / 1.1);
  const p = rounded(0, 30 * (1 - u));
  p.brace = smooth((t - 2.2) / 1.2);
  return p;
}
const rise = (t: number) => along([[0.5, 0], [2.6, 1], [3.1, 1], [4.7, 0]], t)[0];
const lower = (t: number) => along([[0.4, 1], [2.9, 0], [3.7, 0], [5.2, 1]], t)[0];
const tooHeavy = (t: number) => along([[0.4, 0], [1.3, 0.2], [2.3, 0.2], [3.3, 0]], t)[0];

const rep = repSeconds(deadlift);
const MID = 0.055; // the middle of the foot, forward of the ankle
const SIDE: View = { az: 90, el: 3, dist: 3.6, at: [0, 0.82, 0.04] };
const ANGLE: View = { az: 52, el: 10, dist: 4, at: [0, 0.78, 0.02] };
const midLine = (top: number): Mark => ({ line: [V(0, top, MID), V(0, 0.004, MID)], dash: true });
/** Along the back, from the hips to the base of the neck. */
const spine = (F: { P: Parameters<typeof at>[0]; C: Parameters<typeof at>[0] }): Mark => ({ line: [at(F.P, 0, 0.02, -0.15), at(F.P, 0, 0.13, -0.135), at(F.C, 0, 0.03, -0.135), at(F.C, 0, 0.15, -0.145), at(F.C, 0, 0.27, -0.12)].map((v) => v.setX(0.02)) });

export const lesson: Lesson = {
  name: deadlift.name,
  lift: {
    ...deadlift,
    gear(m) {
      const bar = barbell(m, [[0.225, 0.045, 0.71]]); // one full-size light plate on each side
      return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
    },
  },
  rests: { floor: FLOOR.y },
  steps: [
    {
      title: 'Set the bar', text: 'Use full-size light plates, so the bar starts about halfway up your shins. Clear the floor around you.',
      seconds: 5.2, still: 3, view: { ...ANGLE, az: 62, dist: 4.1, at: [0, 0.82, -0.05] }, pose: () => moving([[0, standing(-AWAY)], [1, standing(-AWAY)]], 0),
      marks: () => [{ dot: V(-0.7, FLOOR.y + 0.12, FLOOR.z), label: 'Full-size plates', side: -1, dy: -90 }, { line: [V(0.45, 0.004, FLOOR.z), V(0.45, FLOOR.y - 0.015, FLOOR.z)], end: true }],
    },
    {
      title: 'Step up to it', text: 'Stand with your feet hip width apart and the bar over the middle of them, close to your shins.',
      seconds: 5.2, still: 4, view: { ...ANGLE, az: 62, dist: 4.1, at: [0, 0.82, -0.05] }, then: { view: { az: 12, el: 46, dist: 1.6, at: [0, 0.12, 0.12] }, from: 1.7 }, pose: (t) => moving(WALK_UP, t),
      marks: (_rig, t) => (t > 2.8 ? [...feetLines(START), { line: [V(-HALF, 0.004, 0.4), V(HALF, 0.004, 0.4)], label: 'Hip width' }, ...SIDES.map(([, s]): Mark => ({ dot: V(s * (HALF + 0.012), FLOOR.y + 0.014, FLOOR.z), ...(s > 0 ? { label: 'Bar over mid-foot', side: 1 as const, dy: -84 } : {}) }))] : []),
    },
    {
      title: 'Reach the bar', text: 'Push your hips back, then bend your knees. Grip just outside your legs, palms facing you, thumbs around the bar.',
      seconds: 5.8, still: 4.6, view: { ...SIDE, az: 72, el: 6 }, pose: (t) => moving(REACH, t, t >= 3.5),
      marks: (rig, t) => (t < 1.7 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.16))] }, { dot: outer(rig.F.TL.o, 0.2), label: 'Hips back', side: 1, dy: -40 }] : t > 3.6 ? [{ dot: V(0.245, FLOOR.y + 0.02, FLOOR.z + 0.03), label: 'Outside your legs', side: -1, dy: 34 }] : []),
    },
    {
      title: 'Get tight', text: 'Flatten your back. Pull your arms straight, but don’t lift yet. Breathe in and tighten your middle.',
      seconds: 5.4, still: 4, view: { ...SIDE, dist: 2.5, at: [0, 0.6, 0.02] }, pose: tightening,
      marks: (rig, t) => [spine(rig.F), ...(t > 2 ? [{ dot: at(rig.F.C, 0, 0.12, -0.145).setX(0.02), label: 'Flat back', side: 1 as const, dy: -54 }, { dot: outer(rig.F.AL.o, 0.26), label: 'Arms straight', side: -1 as const, dy: 10 }] : [])],
    },
    {
      title: 'Push the floor away', text: 'Push with your whole foot. Hips and chest rise together, and the bar stays close to your legs. Breathe out near the top.',
      seconds: 6.2, still: 1.3, view: SIDE, pose: (t) => deadlift.pose(rise(t)),
      marks: (rig, t) => [midLine(1.5), { dot: deadlift.pose(rise(t)).at!.bar.clone() }, ...(t > 0.4 && t < 2.2 ? [outer(rig.F.TL.o, 0.2), outer(rig.F.UL.o, 0.25)].map((o): Mark => ({ arrow: [o, o.clone().add(V(0, 0.13, 0))] })) : [])],
    },
    {
      title: 'Rounding your back', text: 'Don’t let your back bend. Set it flat before you pull, and keep it flat. If it rounds, use less weight.',
      seconds: 7.6, still: 6.8, view: { ...SIDE, dist: 2.9, at: [0, 0.68, 0.02] }, pose: (t) => { const { d, bend } = back(t); return rounded(d, bend); },
      badge: (t) => (t > 0.8 && t < 3.6 ? 'Mistake' : t > 4.5 ? 'Correct' : null), marks: (rig) => [spine(rig.F)],
    },
    {
      title: 'Stand tall', text: 'Finish with your hips and knees straight. Squeeze your glutes. Don’t lean back or shrug.',
      seconds: 5, still: 3, view: SIDE, pose: (t) => deadlift.pose(along([[0, 0.55], [1.5, 1]], t)[0]),
      marks: (rig, t) => (t > 1.4 ? [{ line: [outer(rig.F.UL.o, 0.2), outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2), outer(rig.F.FL.o, 0.2)] }, { dot: outer(rig.F.TL.o, 0.2), label: 'Hips straight', side: 1, dy: -40 }, { dot: outer(rig.F.SL.o, 0.2), label: 'Knees straight', side: 1, dy: 30 }] : []),
    },
    {
      title: 'Lower it', text: 'Hips back first, with the bar close to your thighs. Once it passes your knees, bend them more and set it down gently.',
      seconds: 6, still: 1.7, view: SIDE, pose: (t) => deadlift.pose(lower(t)),
      marks: (rig, t) => [midLine(1.5), { dot: deadlift.pose(lower(t)).at!.bar.clone() }, ...(t > 0.3 && t < 1.9 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.15))] as [ReturnType<typeof V>, ReturnType<typeof V>] }] : [])],
    },
    {
      title: 'If it’s too heavy', text: 'If it won’t move, or your back starts to round, stop. Lower it the same way, let the plates settle, then let go.',
      seconds: 7.6, still: 3.5, view: { ...ANGLE, az: 66 }, pose: (t) => (t < 3.3 ? deadlift.pose(tooHeavy(t)) : moving(LEAVE, t - 3.3, t < 3.9)),
      badge: (t) => (t > 1.1 && t < 2.4 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3.4 && t < 5.6 ? [{ dot: V(0.735, 0.03, FLOOR.z), label: 'Plates on the floor', side: -1, dy: 26 }] : []),
    },
    {
      title: 'Your turn', text: 'Start light. Get tight again before every rep. Stop if you feel pain.',
      seconds: rep, still: 1.9, view: ANGLE, pose: (t) => deadlift.pose(momentAt(deadlift, t).depth), caption: (t) => { const p = deadlift.phases[momentAt(deadlift, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
