import type { Vector3 } from 'three';
import { SIDES, V, at, both, chestOf, lerp, pitched, rad, type Leg, type Pose, type Side } from '../figure';
import { barbell, box, cyl, group, put } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as thrust } from '../lifts/barbell-hip-thrust';

// ---- the floor, the bench and where the bar lies between sets
const TOP = thrust.pose(1);
const START = thrust.pose(0);
const FLOOR = 0.225;
/** The edge of the bench: the point of the back that rests on it stays there. */
const EDGE = V(0, 0.37, -0.36);
/** The feet, planted; and with the legs straight out along the floor. */
const IN = START.leg.L.ankle.z;
const OUT = 0.772;
/** The bar in front of the feet's way in, then over the hips, then in their crease with the knees bent. */
const AWAY = 0.58;
const OVER = V(0, FLOOR, 0.022);
const LAP = V(0, 0.312, -0.03);

/** Hips on the floor, leaning back on the bench; the back rounds a little there. */
const SAT = { lean: -34, bend: 12, y: 0.104 };
/** The hips, when the back rests on the edge of the bench at these leans. */
function against(lean: number, chest: number): Vector3 {
  const C = pitched(V(0, 0, 0), chest);
  return EDGE.clone().addScaledVector(C.y, -0.13).addScaledVector(C.z, 0.133).sub(chestOf(V(0, 0, 0), lean, chest).o);
}

/** A leg with its ankle this far out: flat on the floor when planted, on its heel with the toes up once it is nearly straight. */
function leg(s: 1 | -1, z: number): Leg {
  const up = rad(62 * smooth((z - 0.66) / (OUT - 0.66)));
  const out = rad(lerp(18, 30, smooth((z - IN) / (OUT - IN))));
  const way = V(s * Math.sin(out), 0, Math.cos(out));
  return { ankle: V(s * 0.15, 0.08, z), pole: V(s * 0.19, 1, 0.3), toe: way.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)), sole: way.clone().multiplyScalar(-Math.sin(up)).setY(Math.cos(up)) };
}

interface Floor { /** Sitting up off the bench to reach, 0 to 1. */ reach?: number; feet: [left: number, right: number]; bar: Vector3; /** 0 with the hands on the floor, 1 on the bar. */ hold: number; tight?: number }
/** Sitting on the floor in front of the bench. */
function sitting({ reach = 0, feet, bar, hold, tight = 0 }: Floor): Pose {
  const lean = lerp(SAT.lean, 40, reach);
  const chest = lean + lerp(SAT.bend, 10, reach);
  const hip = against(SAT.lean, SAT.lean + SAT.bend).setY(SAT.y);
  const u = smooth(hold);
  return {
    hip, pelvis: lean, chest, head: lerp(lerp(-14, 12, reach), -8, tight), at: { bar: bar.clone(), sat: V(0, 0, 0), ...(hold < 1 ? { free: V(0, 0, 0) } : {}) }, brace: tight,
    arm: both((s) => ({ hand: V(s * 0.33, bar.y, bar.z).lerp(V(s * 0.36, 0.2, 0.05), 1 - u), pole: V(s, lerp(0.1, -0.3, u), lerp(-1, -0.5, u)), girdle: [0, -0.01, 0], front: V(0, 1, 0), over: V(0, 0.8, 0.6) })),
    leg: both((s, k: Side) => leg(s, feet[k === 'L' ? 0 : 1])),
  };
}
const PLANTED: Floor = { feet: [IN, IN], bar: LAP, hold: 1, tight: 1 };
/** From the hips on the floor (0) to where a rep starts (1). */
function rising(u: number): Pose {
  if (u >= 1) return thrust.pose(0);
  const p = sitting(PLANTED);
  const lean = lerp(p.pelvis, START.pelvis, u);
  const chest = lerp(p.chest, START.chest, u);
  const bar = LAP.clone().lerp(START.at!.bar, u);
  const over = p.arm.L.over!.clone().lerp(START.arm.L.over!, u);
  return { ...p, hip: p.hip.clone().lerp(START.hip, u), pelvis: lean, chest, head: lerp(p.head, START.head, u), brace: 1 - u, at: { bar, sat: V(0, 0, 0) }, arm: both((s) => ({ ...START.arm.L, hand: V(s * 0.33, bar.y, bar.z), pole: V(s, -0.3, -0.5), over: over.clone() })) };
}
/** The whole way: -1 with the hips on the floor, 0 where a rep starts, 1 at the top. */
const height = (d: number) => (d < 0 ? rising(d + 1) : thrust.pose(d));

// ---- what each step does
const under = (t: number) => sitting({ feet: [along([[0.4, 0.17], [2.4, OUT]], t)[0], along([[2.5, 0.17], [4.5, OUT]], t)[0]], bar: V(0, FLOOR, AWAY), hold: 0 });
function rollIn(t: number): Pose {
  const [z, reach, hold] = along([[0.1, AWAY, 0, 0], [1.4, AWAY, 1, 1], [1.7, AWAY, 1, 1], [4.6, OVER.z, 0, 1]], t);
  return sitting({ feet: [OUT, OUT], bar: V(0, FLOOR, z), reach, hold });
}
/** The feet come in one at a time, and the first thigh takes the bar with it. */
function plant(t: number): Pose {
  const [l] = along([[0.4, OUT], [2.3, IN]], t);
  const [r] = along([[2.5, OUT], [4.4, IN]], t);
  return sitting({ feet: [l, r], bar: OVER.clone().lerp(LAP, along([[0.4, 0], [2.3, 1]], t)[0]), hold: 1 });
}
/** From the lap back to the floor: legs straight one at a time, then the bar rolls away and the hands come off. */
function leaving(t: number, tight = 0): Pose {
  if (t > 3.2) {
    const [z, reach, hold] = along([[3.3, OVER.z, 0, 1], [5.4, AWAY, 1, 1], [5.7, AWAY, 1, 1], [6.8, AWAY, 0, 0]], t);
    return sitting({ feet: [OUT, OUT], bar: V(0, FLOOR, z), reach, hold });
  }
  const [r] = along([[0, IN], [1.5, OUT]], t);
  const [l] = along([[1.6, IN], [3.1, OUT]], t);
  return sitting({ feet: [l, r], bar: LAP.clone().lerp(OVER, along([[1.6, 0], [3.1, 1]], t)[0]), hold: 1, tight: tight * (1 - smooth(t / 0.8)) });
}

/** The same top, with the lower back arched and the ribs up: hips past level, chest and head thrown back. */
function arched(much: number): Pose {
  const p = thrust.pose(1);
  if (!much) return p;
  const lean = p.pelvis + 7 * much;
  const chest = p.chest - 27 * much;
  const was = p.hip.clone();
  p.hip = against(lean, chest);
  p.pelvis = lean; p.chest = chest; p.head -= 34 * much;
  const by = p.hip.clone().sub(was);
  p.at!.bar.add(by);
  const C = pitched(V(0, 0, 0), chest);
  for (const [k] of SIDES) { p.arm[k].hand.add(by); p.arm[k].over = C.z.clone(); }
  return p;
}
const arch = (t: number) => along([[0.4, 0], [1.6, 1], [3.6, 1], [4.7, 0]], t)[0];
const lifting = (t: number) => along([[0.5, -1], [1.7, 0], [3.5, 1]], t)[0];
const lowering = (t: number) => along([[0.4, 1], [3, 0]], t)[0];
/** A rep that stalls: part of the way up, held there, then the hips go down to the floor. */
const STALLED = 3.4;
const stuck = (t: number) => along([[0, 0], [1, 0.45], [1.7, 0.45], [STALLED, -1]], t)[0];

const rep = repSeconds(thrust);
const SIDE: View = { az: 84, el: 7, dist: 3.5, at: [0, 0.42, 0.02] };
const ANGLE: View = { az: 46, el: 17, dist: 3.8, at: [0, 0.36, 0.06] };
const X = 0.2;
const joint = (v: Vector3) => outer(v, X);
const level = (rig: { F: Record<'UL' | 'TL' | 'SL', { o: Vector3 }> }): Mark => ({ line: [joint(rig.F.UL.o), joint(rig.F.TL.o), joint(rig.F.SL.o)] });

export const lesson: Lesson = {
  name: thrust.name,
  lift: {
    ...thrust,
    gear(m) {
      const bar = barbell(m, [[0.225, 0.045, 0.71]]); // one full-size light plate on each side
      bar.root.add(cyl(0.042, 0.42, m.pad, 'x', 28), ...[1, -1].map((s) => put(cyl(0.042, 0.035, m.steel, 'x'), s * 0.752, 0, 0)));
      const z = EDGE.z - 0.145;
      const bench = group(box(1.1, 0.07, 0.29, m.pad, 0, EDGE.y - 0.035, z), box(1, 0.04, 0.06, m.frame, 0, EDGE.y - 0.09, z));
      for (const x of [-0.42, 0.42]) bench.add(box(0.05, 0.3, 0.05, m.frame, x, 0.16, z), box(0.05, 0.04, 0.4, m.frame, x, 0.02, z));
      return { root: group(bench, bar.root), parts: { bench, bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
    },
  },
  rests: { floor: FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Use a bench that can’t slide. Put full-size light plates, collars and a thick pad on the bar.',
      seconds: 6.6, still: 3, view: ANGLE, pose: () => under(0),
      marks: () => [{ dot: V(0.4, EDGE.y, EDGE.z - 0.1), label: 'Can’t slide', side: 1, dy: -64 }, { dot: V(0.735, FLOOR - 0.12, AWAY + 0.1), label: 'Full-size plates', side: 1, dy: 44 }, { dot: V(0.03, FLOOR + 0.042, AWAY), label: 'Thick pad', side: -1, dy: 84 }, { dot: V(0.752, FLOOR + 0.03, AWAY), label: 'Collar', side: -1, dy: 66 }],
    },
    {
      title: 'Get under the bar', text: 'Sit with your upper back against the bench. Slide one leg at a time under the bar.',
      seconds: 5.6, still: 5, view: { ...ANGLE, az: 62 }, pose: under,
    },
    {
      title: 'Roll it in', text: 'Lean forward and take the bar. Roll it over your legs into the crease of your hips.',
      seconds: 6.2, still: 5.4, view: { ...ANGLE, az: 66 }, pose: rollIn,
      marks: (rig, t) => (t > 4.4 ? [{ dot: at(rig.F.P, 0.06, 0.03, 0.13), label: 'Hip crease', side: -1, dy: -66 }] : []),
    },
    {
      title: 'Place your feet', text: 'Hold the bar still. Bend one knee at a time. Plant your feet flat, about shoulder width apart.',
      seconds: 6, still: 5.4, view: { ...ANGLE, az: 58 }, pose: plant,
      marks: (rig, t) => (t > 4.4 ? SIDES.map(([k, s]): Mark => ({ dot: rig.F[`F${k}`].o.clone().add(V(s * 0.03, -0.03, 0.06)), ...(s > 0 ? { label: 'Feet flat', side: 1 as const, dy: 34 } : {}) })) : []),
    },
    {
      title: 'Get tight', text: 'The bench edge sits just below your shoulder blades. Tuck your chin, breathe in and tighten your middle.',
      seconds: 6, still: 4, view: { ...SIDE, dist: 2.7, at: [0, 0.42, -0.1] }, pose: (t) => sitting({ ...PLANTED, tight: smooth((t - 1) / 1.6) }),
      marks: () => [{ line: [EDGE.clone().setX(0.3), EDGE.clone().setX(0.55)] }, { dot: EDGE.clone().setX(0.42), label: 'Bench edge', side: 1, dy: 60 }],
    },
    {
      title: 'Lift your hips', text: 'Push your heels down and squeeze your glutes. Breathe out as you rise.',
      seconds: 5.6, still: 2.6, view: SIDE, pose: (t) => height(lifting(t)),
      marks: (rig, t) => (t > 0.7 && t < 3.2 ? [{ arrow: [joint(rig.F.TL.o), joint(rig.F.TL.o).add(V(0, 0.16, 0))] }, { arrow: [V(X, 0.09, IN - 0.03), V(X, 0.012, IN - 0.03)] }] : []),
    },
    {
      title: 'Check the top', text: 'Shoulders, hips and knees are about level. Heels under your knees, eyes forward. Hold and keep breathing.',
      seconds: 5.6, still: 3, view: SIDE, pose: () => thrust.pose(1),
      marks: (rig) => [level(rig), { dot: joint(rig.F.UL.o) }, { dot: joint(rig.F.TL.o), label: 'Level', side: 1, dy: -70 }, { dot: joint(rig.F.SL.o) }, { line: [joint(rig.F.SL.o), V(X, 0.01, TOP.leg.L.ankle.z)], dash: true }],
    },
    {
      title: 'Arching your back', text: 'Don’t arch your lower back or throw your head back to go higher. Keep your ribs down and stop at level.',
      seconds: 6.6, still: 5.6, view: { ...SIDE, dist: 3 }, pose: (t) => arched(arch(t)),
      badge: (t) => (t > 1.2 && t < 3.9 ? 'Mistake' : t > 4.7 ? 'Correct' : null), marks: (rig) => [level(rig)],
    },
    {
      title: 'Lower', text: 'Breathe in and lower slowly. Keep your upper back on the bench and the bar steady.',
      seconds: 5, still: 1.8, view: SIDE, pose: (t) => height(lowering(t)),
      marks: (rig, t) => (t > 0.6 && t < 2.6 ? [{ arrow: [joint(rig.F.TL.o), joint(rig.F.TL.o).add(V(0, -0.14, 0))] }] : []),
    },
    {
      title: 'Get out', text: 'Sit your hips on the floor. Straighten one leg at a time until both plates rest on the floor. Roll the bar away over your legs.',
      seconds: 8.6, still: 4.6, view: { ...ANGLE, az: 60 }, pose: (t) => (t < 1.5 ? height(along([[0.2, 0], [1.4, -1]], t)[0]) : leaving(t - 1.5, 1)),
      marks: (_rig, t) => (t > 4.5 && t < 5.2 ? [{ dot: V(0.71, 0.03, OVER.z), label: 'Plates on the floor', side: -1, dy: 40 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish the rep? Lower your hips to the floor, straighten your legs and roll the bar away.',
      seconds: 10.2, still: 1.4, view: { ...ANGLE, az: 66 }, pose: (t) => (t < STALLED ? height(stuck(t)) : leaving(t - STALLED, 1)),
      badge: (t) => (t > 0.8 && t < 1.9 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Start light. Stop if you feel pain in your back, neck or hips.',
      seconds: rep + 0.4, still: 1.9, view: { ...ANGLE, az: 60 }, pose: (t) => thrust.pose(t < rep ? momentAt(thrust, t).depth : 0),
      caption: (t) => { const p = thrust.phases[t < rep ? momentAt(thrust, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
