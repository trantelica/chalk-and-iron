import type { Vector3 } from 'three';
import { SIDES, V, at, both, chestOf, lerp, toeDir, type Frames, type Leg, type Pose, type Side } from '../figure';
import type { Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { GIRDLE, HIP, LEAN, lift as press, pushing } from '../lifts/cable-rope-pushdown';
import { AHEAD, CLIPPED, STOOD, clipping, easedEnds, fromHips, hangingRope, hangsAt, holdingRope, ropeStation, takingEnds, type RopeStation } from '../rope-station';
import { shoulderIn } from '../stand';
import { choosing } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const COLUMN = V(0, 0, 0.88);
const ROPE: RopeStation = { pulley: V(0, 2.02, 0.75), wound: 0.16, length: 0.4, knots: -1, peg: V(-0.27, 1.45, COLUMN.z), open: true };
/** Where the lifter stands to reach the rope. */
const NEAR = V(0, 0, ROPE.pulley.z - AHEAD);
const held = (p: Pose): Pose => holdingRope(ROPE, p);
const hung = (p: Pose, off?: Vector3): Pose => hangingRope(ROPE, p, 1, off);
const rep = (d: number, swing = 0, over = 0) => held(pushing(d, swing, over));

// ---- first the pin, crouched in front of the stack; then the clip, and an end in each hand
const PIN = V(0, 0.52, COLUMN.z - 0.055);
const picking = (t: number): Pose => { const p = choosing(t, PIN, 1); p.at!.eye = ROPE.peg.clone(); p.at!.sat = V(0, 0, 0); return hung(p); };
const GRIP: Pick<Hold, 'pole' | 'thumb'> = { pole: V(1, -0.6, -0.1), thumb: V(0, 1, -0.1).normalize() };
function clipOn(t: number): Pose {
  const { pose, clip } = clipping(ROPE, t, -6);
  const tug = pose.at!.tug ?? V(0, 0, 0);
  const p = hung(shifted({ ...pose, at: pose.at!.eye ? { eye: pose.at!.eye } : {} }, NEAR), tug);
  p.at = { ...p.at, clip: V(clip, 0, 0), tug };
  return p;
}
function take(u: number): Pose {
  const { pose, has } = takingEnds(ROPE, GRIP, u);
  shifted(pose, NEAR);
  return has ? held(pose) : easedEnds(ROPE, hung(pose), part(u, 0.7, 1));
}

// ---- a step back, one foot at a time, with the hands in front; then the elbows come down to the sides
const SET = pushing(0);
const STEPS: Record<Side, [from: number, to: number]> = { R: [0.4, 1.5], L: [1.6, 2.7] };
function foot(k: Side, s: 1 | -1, t: number): Leg {
  const u = part(t, ...STEPS[k]);
  const w = smooth(u);
  return { ankle: V(s * lerp(0.115, 0.13, w), 0.08 + 0.04 * Math.sin(Math.PI * u), lerp(NEAR.z - 0.01, SET.leg.L.ankle.z, w)), pole: V(s * 0.14 * w, 0, 1), toe: toeDir(s, lerp(8, 12, w)) };
}
const TAKEN: Hold = { ...GRIP, hand: hangsAt(ROPE, 1).sub(V(0, STOOD.y, NEAR.z)), over: V(1, 0, 0) };
const FRONT: Hold = { ...GRIP, hand: V(0.08, 0.38, 0.46), pole: V(0.45, -1, -0.1), thumb: V(0, 1, -0.25).normalize(), over: V(1, 0, 0) };
const START: Hold = { hand: SET.arm.L.hand.clone().sub(HIP), pole: SET.arm.L.elbow!.clone().sub(SET.arm.L.hand.clone().lerp(shoulderIn(chestOf(HIP, LEAN), 1, GIRDLE), 0.5)), thumb: SET.arm.L.thumb!, over: V(1, 0, 0) };
const BACK = 2.9;
function stepBack(t: number): Pose {
  const [y, z] = flow([[0.1, [STOOD.y, NEAR.z]], [1.5, [0.885, 0.17]], [BACK, [HIP.y, HIP.z]]], t);
  const hip = V(0, y, z);
  return held({ hip, pelvis: 0, chest: 0, head: 0, arm: fromHips([[0.1, TAKEN], [BACK, FRONT]], t, hip, [0, 0, 0.01]), leg: both((s, k) => foot(k, s, t)) });
}
/** From the hands in front (0) to the start of the rep (1). */
function setUp(u: number): Pose {
  if (u >= 1) return rep(0);
  const w = smooth(u);
  const p = stepBack(BACK);
  p.pelvis = p.chest = LEAN * w;
  p.head = 4 * w;
  p.arm = fromHips([[0, FRONT], [1, START]], u, p.hip, [GIRDLE[0] * w, GIRDLE[1] * w, lerp(0.01, GIRDLE[2], w)]);
  return held(p);
}

// ---- what each step plays
const push = (t: number) => rep(along([[0.5, 0], [2, 1]], t)[0]);
const rise = (t: number) => rep(along([[0.4, 1], [2.6, 0]], t)[0]);
/** The elbows drift up in front with the rope, then swing down with the body leaning on it; then a clean rep. */
function swinging(t: number): Pose {
  const [d, swing, over] = along([[0.2, 0, 0, 0], [1.4, 0, 42, 0], [1.8, 0, 42, 0], [2.9, 0.9, -8, 13], [3.2, 0.9, -8, 13], [4.3, 0, 0, 0], [4.7, 0, 0, 0], [6.1, 1, 0, 0], [6.5, 1, 0, 0], [8.5, 0, 0, 0]], t);
  return rep(d, swing, over);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.5], [2, 0.45], [4, 0]], t)[0]);
/** Hands in front again, a step to the machine, and the ends let go once the weights rest. */
const UNSET = 1.1;
const STANDS = UNSET + BACK - 0.1;
const putBack = (t: number) => (t < UNSET ? setUp(1 - part(t, 0.2, UNSET)) : t < STANDS ? stepBack(BACK - (t - UNSET)) : take(1 - part(t, STANDS + 0.6, STANDS + 1.9)));

const once = repSeconds(press);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...press.view };
const SIDE: View = { az: 90, el: 6, dist: 4.3, at: [0, 1.1, 0.25] };
const WIDE: View = { az: 66, el: 11, dist: 5, at: [0, 1.04, 0.25] };
const ARMS: View = { az: 56, el: 8, dist: 2.9, at: [0, 1.08, 0.12] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, F.UL.o.x + 0.05), outer(F.AL.o, F.AL.o.x + 0.05)] });
const trunk = (F: Frames): Mark => ({ line: [at(F.P, 0.19, 0, 0), at(F.C, 0.19, 0, 0), at(F.C, 0.19, 0.27, 0)] });

export const lesson: Lesson = {
  name: press.name,
  lift: { ...press, gear: (m) => ropeStation(m, ROPE, COLUMN, 2.2) },
  rests: { rope: ROPE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5.2, still: 4.6, view: { az: -118, el: 10, dist: 3.9, at: [0.05, 0.9, PIN.z - 0.12] }, then: { view: { az: -118, el: 14, dist: 2.3, at: [0.05, 0.62, PIN.z - 0.12] }, from: 1 }, pose: picking,
      marks: (_rig, t) => (t < 1.1 ? [{ dot: ROPE.peg.clone(), label: 'Rope on its peg', side: 1, dy: -50 }] : t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, -0.03)), label: 'All the way in', side: -1, dy: -60 }] : []),
    },
    {
      title: 'Clip on the rope', text: 'Use a high pulley. Check the cable and rope for damage. Clip the rope on, check it’s closed, then tug gently.',
      seconds: 6.6, still: 2.2, view: { az: 112, el: 4, dist: 1.5, at: [0, 1.8, 0.66] }, then: { view: WIDE, from: 4.4 }, pose: clipOn,
      marks: (_rig, t) => (t < 1.1 ? [{ dot: ROPE.pulley.clone(), label: 'High pulley', side: 1, dy: -40 }] : t > CLIPPED && t < 2.9 ? [{ dot: V(0, ROPE.pulley.y - ROPE.wound + 0.03, ROPE.pulley.z), label: 'Clip closed', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Take the rope', text: 'Hold one end in each hand, just above the knots. Palms face each other, thumbs around.',
      seconds: 5.4, still: 3.6, view: WIDE, then: { view: { az: 150, el: 16, dist: 1.7, at: [0.02, 1.48, 0.64] }, from: 1.2 }, pose: (t) => take(part(t, 0.3, 2)),
      marks: (rig, t) => (t > 2.6 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Above the knots', side: -1, dy: 90 }] : []),
    },
    {
      title: 'Step back', text: 'Keep hold and step back, one foot at a time. The weights lift. Feet hip width apart, knees soft.',
      seconds: 6, still: 4.6, view: WIDE, pose: (t) => stepBack(t * 0.9),
      marks: (_rig, t) => (t > 3.4 ? SIDES.map(([k, s]): Mark => ({ dot: V(s * 0.13, 0.05, 0.08), ...(k === 'L' ? { label: 'Hip width', side: 1, dy: -50 } : {}) })) : []),
    },
    {
      title: 'Elbows to your sides', text: 'Pull your elbows down to your sides. Lean forward a little and tighten your middle.',
      seconds: 6.2, still: 4.4, view: WIDE, then: { view: ANGLE, from: 0.8 }, pose: (t) => ({ ...setUp(part(t, 0.5, 2.3)), brace: smooth((t - 2.6) / 1) }),
      marks: (rig, t) => (t > 2.6 ? [upper(rig.F), { dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.05), label: 'By your sides', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Push down', text: 'Breathe out. Push down until your arms are straight, without snapping them. Near the bottom, move the rope ends apart.',
      seconds: 6.4, still: 3.6, view: ANGLE, then: { view: ARMS, from: 2.2 }, pose: push, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 0.5 && t < 2 ? [{ arrow: [rig.F.WL.o.clone(), rig.F.WL.o.clone().add(V(0, -0.17, -0.02))] } as Mark] : t > 2.9 ? [{ dot: at(rig.F.UL, 0.03, 0.15, -0.045), label: 'Triceps', side: -1, dy: -40 }, { dot: rig.hands.L.root.position.clone(), label: 'Ends apart', side: 1, dy: 40 }] as Mark[] : [])],
    },
    {
      title: 'Return', text: 'Breathe in. Take two seconds. Stop with your hands a little above your elbows, before your elbows drift forward.',
      seconds: 6, still: 3.8, view: ARMS, pose: rise,
      marks: (rig, t) => [upper(rig.F), ...(t > 2.8 ? [{ line: [outer(rig.F.AL.o, 0.26), outer(rig.F.AL.o, 0.26).setZ(0.36)], dash: true }, { dot: rig.hands.L.root.position.clone(), label: 'Just above', side: -1, dy: 90 }] as Mark[] : [])],
    },
    {
      title: 'Swinging your elbows', text: 'Don’t swing your elbows or lean on the rope. Keep your upper arms by your sides. If you can’t, use less weight.',
      seconds: 8.8, still: 1.6, view: SIDE, pose: swinging,
      badge: (t) => (t > 0.5 && t < 4 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F), upper(rig.F)],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Keep hold and let your hands rise slowly. Use less weight next time.',
      seconds: 5.6, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Keep hold and step to the machine. Let the weights come to rest before you let go.',
      seconds: STANDS + 2.3, still: 2.4, view: WIDE, pose: putBack,
      marks: (_rig, t) => (t > STANDS && t < STANDS + 1.5 ? [{ dot: V(0.14, 0.495, COLUMN.z - 0.055), label: 'Weights down', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain.',
      seconds: once * 2 + 1.6, still: 1.6, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(press, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Weights down, then let go'; const p = press.phases[momentAt(press, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
