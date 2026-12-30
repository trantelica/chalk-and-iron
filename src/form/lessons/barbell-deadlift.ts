import { SIDES, V, at, pitched, type Pose } from '../figure';
import { barbell, cyl, group, put } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, feetLines, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as deadlift, pull } from '../lifts/barbell-deadlift';

// ---- the bar on the floor, the body around it
/** The lift itself, with the bar as near the shins as it goes. */
const near = (d: number) => pull(d, 0.066, 7.5, 59.88);
const START = near(0);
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
const standing = (z: number): Body => { const b = bodyOf(near(1)); return { ...b, hip: [b.hip[0], b.hip[1] + z], lean: 1, neck: 0, hand: V(0.32, 0.79, z + 0.03), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0), feet: [z, z] }; };
const TALL = standing(0);
/** Looking down at the feet. */
const LOOKING: Body = { ...TALL, neck: 24 };
/** Hips going back first, hands sliding down the thighs, then the knees bend until the hands reach the bar. */
const HINGE: Body = { ...TALL, hip: [0.875, -0.15], lean: 38, neck: 24, hand: V(0.27, 0.665, 0.17), elbow: V(0.6, 0, -1), front: V(0, 0, 1), back: V(0.5, 0, 1), girdle: V(0, -0.006, 0.002) };
const NEAR_BAR: Body = { ...SET, hip: [SET.hip[0] + 0.03, SET.hip[1] - 0.005], hand: V(0.262, 0.3, 0.145), back: V(0.15, 0, 1) };
const WALK_UP: Keys = [[0.1, standing(-AWAY)], [0.8, { ...standing(-AWAY / 2), hip: [TALL.hip[0] - 0.03, TALL.hip[1] - AWAY / 2], feet: [0, -AWAY] }], [1.6, TALL], [2.3, LOOKING]];
const REACH: Keys = [[0.2, TALL], [1.5, HINGE], [3, NEAR_BAR], [3.5, SET]];
const LEAVE: Keys = [[0.9, SET], [1.4, NEAR_BAR], [2.8, HINGE], [4.1, TALL]];

/** The same place on the bar with the back bent (degrees between the hips and the chest) or the chest sunk. */
function rounded(d: number, bend: number): Pose {
  const p = near(d);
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
  for (const [k] of SIDES) { const g = p.leg[k]; const hip = at(pitched(near(d).hip, near(d).pelvis), k === 'L' ? 0.09 : -0.09, 0, 0); g.pole = g.knee!.clone().sub(hip.lerp(g.ankle, 0.5)); g.knee = undefined; }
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
const rise = (t: number) => along([[0.5, 0], [3.4, 1]], t)[0];
const lower = (t: number) => along([[0.4, 1], [3.4, 0]], t)[0];
/** The plates settle this long before the hands open. */
const LANDED = 3.4;
const tooHeavy = (t: number) => along([[0.4, 0], [1.3, 0.2], [2.3, 0.2], [3.3, 0]], t)[0];

const rep = repSeconds(deadlift);
const MID = 0.064; // the middle of the foot as drawn, from heel to toe, forward of the ankle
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
      const collars = [1, -1].map((s) => put(cyl(0.042, 0.035, m.steel, 'x'), s * 0.752, 0, 0));
      return { root: group(bar.root, ...collars), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); collars.forEach((c) => { c.position.y = p.at!.bar.y; c.position.z = p.at!.bar.z; }); bar.see(eye); } };
    },
  },
  rests: { floor: FLOOR.y },
  steps: [
    {
      title: 'Set the bar', text: 'Use matching full-size light plates, held on with collars. Clear the floor around you.',
      seconds: 5.6, still: 3, view: { ...ANGLE, az: 38, dist: 4.1, at: [0, 0.82, -0.05] }, pose: () => moving([[0, standing(-AWAY)], [1, standing(-AWAY)]], 0),
      marks: () => [{ dot: V(-0.7, FLOOR.y + 0.12, FLOOR.z), label: 'Full-size plates', side: -1, dy: -90 }, { dot: V(0.752, FLOOR.y + 0.03, FLOOR.z), label: 'Collar', side: 1, dy: -70 }, { line: [V(0.45, 0.004, FLOOR.z), V(0.45, FLOOR.y - 0.015, FLOOR.z)], end: true }],
    },
    {
      title: 'Step up to it', text: 'Feet hip width apart. The bar is over your mid-foot, about an inch from your shins.',
      seconds: 5.6, still: 4.4, view: { ...ANGLE, az: 38, dist: 4.1, at: [0, 0.82, -0.05] }, then: { view: { az: 12, el: 46, dist: 1.6, at: [0, 0.12, 0.12] }, from: 1.7 }, pose: (t) => moving(WALK_UP, t),
      marks: (_rig, t) => (t > 2.8 ? [...feetLines(START), { line: [V(-HALF, 0.004, 0.4), V(HALF, 0.004, 0.4)], label: 'Hip width' }, ...SIDES.map(([, s]): Mark => ({ dot: V(s * (HALF + 0.012), FLOOR.y + 0.014, FLOOR.z), ...(s > 0 ? { label: 'Bar over mid-foot', side: 1 as const, dy: -84 } : {}) }))] : []),
    },
    {
      title: 'Reach the bar', text: 'Push your hips back, then bend your knees. Grip just outside your legs, palms facing you, thumbs around.',
      seconds: 6.8, still: 6, view: { ...SIDE, az: 72, el: 6 }, then: { view: { az: -28, el: 14, dist: 1.05, at: [0.17, 0.24, 0.1] }, from: 3.5 }, pose: (t) => moving(REACH, t, t >= 3.5),
      marks: (rig, t) => (t < 1.7 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.16))] }, { dot: outer(rig.F.TL.o, 0.2), label: 'Hips back', side: 1, dy: -40 }] : t > 4.6 ? [{ dot: V(0.3, FLOOR.y + 0.014, FLOOR.z), label: 'Outside your legs', side: 1, dy: -70 }, { dot: V(0.203, FLOOR.y - 0.012, FLOOR.z + 0.02), label: 'Thumb around', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Get tight', text: 'Arms straight, back flat. Breathe in and tighten your middle. Pull gently until you feel tension, but don’t lift yet.',
      seconds: 6.6, still: 3, view: { ...SIDE, dist: 2.5, at: [0, 0.6, 0.02] }, pose: tightening,
      marks: (rig, t) => [spine(rig.F), ...(t > 4.1 ? [{ line: [outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2)] }, { dot: outer(rig.F.TL.o, 0.2), label: 'Hips above knees', side: 1 as const, dy: -84 }, { dot: outer(rig.F.SL.o, 0.2) }] : t > 2 ? [{ dot: at(rig.F.C, 0, 0.12, -0.145).setX(0.02), label: 'Flat back', side: 1 as const, dy: -54 }, { dot: outer(rig.F.AL.o, 0.26), label: 'Arms straight', side: -1 as const, dy: 10 }] : [])],
    },
    {
      title: 'Push the floor away', text: 'Push with your whole foot. Hips and chest rise together, bar close. Breathe out near the top.',
      seconds: 6, still: 1.6, view: SIDE, pose: (t) => near(rise(t)),
      marks: (rig, t) => [midLine(1.5), { dot: near(rise(t)).at!.bar.clone() }, ...(t > 0.4 && t < 2.8 ? [outer(rig.F.TL.o, 0.2), outer(rig.F.UL.o, 0.25)].map((o): Mark => ({ arrow: [o, o.clone().add(V(0, 0.13, 0))] })) : [])],
    },
    {
      title: 'Rounding your back', text: 'Keep your back in its natural shape as you lift. If it starts to round, put the bar down and use less weight.',
      seconds: 7.6, still: 6.8, view: { ...SIDE, dist: 2.9, at: [0, 0.68, 0.02] }, pose: (t) => { const { d, bend } = back(t); return rounded(d, bend); },
      badge: (t) => (t > 0.8 && t < 3.6 ? 'Mistake' : t > 4.5 ? 'Correct' : null), marks: (rig) => [spine(rig.F)],
    },
    {
      title: 'Stand tall', text: 'Finish with your hips and knees straight. Squeeze your glutes. Don’t lean back or shrug.',
      seconds: 5, still: 3, view: SIDE, pose: (t) => near(along([[0, 0.55], [1.5, 1]], t)[0]),
      marks: (rig, t) => (t > 1.4 ? [{ line: [outer(rig.F.UL.o, 0.2), outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2), outer(rig.F.FL.o, 0.2)] }, { dot: outer(rig.F.TL.o, 0.2), label: 'Hips straight', side: 1, dy: -40 }, { dot: outer(rig.F.SL.o, 0.2), label: 'Knees straight', side: 1, dy: 30 }] : []),
    },
    {
      title: 'Lower it', text: 'Hips back, bar close. Bend your knees more once it passes them. Let the plates settle, then let go and stand up.',
      seconds: 8.2, still: 1.8, view: SIDE, pose: (t) => (t < LANDED ? near(lower(t)) : moving(LEAVE, t - LANDED, t < LANDED + 0.9)),
      marks: (rig, t) => [midLine(1.5), { dot: near(lower(t)).at!.bar.clone() }, ...(t > 0.3 && t < 2.1 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.15))] as [ReturnType<typeof V>, ReturnType<typeof V>] }] : [])],
    },
    {
      title: 'If it’s too heavy', text: 'If the bar won’t rise, stop pulling. If it stalls partway, lower it gently and let it settle. Use less weight next time.',
      seconds: 7.6, still: 3.5, view: { ...ANGLE, az: 66 }, pose: (t) => (t < 3.3 ? near(tooHeavy(t)) : moving(LEAVE, t - 3.3, t < 4.2)),
      badge: (t) => (t > 1.1 && t < 2.4 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3.4 && t < 5.6 ? [{ dot: V(0.735, 0.03, FLOOR.z), label: 'Plates on the floor', side: -1, dy: 26 }] : []),
    },
    {
      title: 'Your turn', text: 'Start light. Get tight again before every rep. Stop if you feel pain.',
      seconds: rep + 0.7, still: 1.9, view: ANGLE, pose: (t) => near(t < rep ? momentAt(deadlift, t).depth : 0),
      caption: (t) => { if (t >= rep) return 'Set it down: reset before the next rep'; const p = deadlift.phases[momentAt(deadlift, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
