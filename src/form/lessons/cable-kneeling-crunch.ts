import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, type Frames, type Leg, type Pose, type Side } from '../figure';
import { box } from '../gear';
import { arriving, type Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { KNEE, SIT, kneeling, lift as crunch } from '../lifts/cable-kneeling-crunch';
import { AHEAD, CLIPPED, STOOD, clipping, easedEnds, hangingRope, hangsAt, holdingRope, ropeStation, takingEnds, type RopeStation } from '../rope-station';
import { choosing } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const COLUMN = V(0, 0, 1.12);
const ROPE: RopeStation = { pulley: V(0, 2.02, 0.99), wound: 0.16, length: 0.38, knots: 1, peg: V(-0.27, 1.45, COLUMN.z) };
/** Where the lifter stands to reach the rope. */
const NEAR = V(0, 0, ROPE.pulley.z - AHEAD);
const held = (p: Pose): Pose => { const q = holdingRope(ROPE, p); q.at!.sat = V(0, 0, 0); return q; };
const hung = (p: Pose, off?: Vector3): Pose => { const q = hangingRope(ROPE, p, 1, off); q.at!.sat = V(0, 0, 0); return q; };

/** The rep: 0 long, 1 curled. */
const rep = (d: number) => held(crunch.pose(d));

// ---- first the pin, crouched in front of the stack
const PIN = V(0, 0.52, COLUMN.z - 0.055);
const picking = (t: number): Pose => { const p = choosing(t, PIN, 1); p.at!.eye = ROPE.peg.clone(); return hung(p); };
// ---- then the rope: the clip, and an end in each hand
const GRIP: Pick<Hold, 'pole' | 'thumb'> = { pole: V(0.45, -1, -0.1), thumb: V(0, -0.35, -1).normalize() };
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

// ---- back from the machine and down, one knee at a time
/** A foot by its ball: how far forward that is, how high the foot is lifted, its heel in degrees, and the toes turned out. */
function onBall(s: number, z: number, up: number, heel: number, out: number): Leg {
  const [a, o] = [rad(heel), rad(out)];
  const ahead = V(s * Math.sin(o), 0, Math.cos(o));
  const toe = ahead.clone().multiplyScalar(Math.cos(a)).add(V(0, -Math.sin(a), 0));
  const sole = V(0, Math.cos(a), 0).addScaledVector(ahead, Math.sin(a));
  return { ankle: V(s * (0.115 + 0.11 * Math.sin(o)), 0.025 + up, z).addScaledVector(sole, 0.055).addScaledVector(toe, -0.11), toe, sole, toes: ahead };
}
const START = NEAR.z - 0.01 + 0.11 * Math.cos(rad(8));
const TUCKED = -0.4643;
const FRONT_FOOT = 0.43;
type Move = [from: number, to: number, z: number, heel: number];
const FEET: Record<Side, Move[]> = { R: [[0.45, 1.12, 0.36, 0], [1.65, 2.4, TUCKED, 45], [2.4, 3.6, TUCKED, 90]], L: [[1.12, 1.72, FRONT_FOOT, 0], [3.9, 5.1, TUCKED, 90]] };
/** Which way the knee bends off the line from hip to ankle: forward on a foot, and as the demo has it once it is down. */
const KNEELS = V(KNEE.x - 0.1025, KNEE.y - 0.3, 0.205);
function foot(k: Side, s: 1 | -1, t: number): Leg {
  let [z, heel, up] = [START, 0, 0];
  for (const [from, to, end, h] of FEET[k]) { const u = part(t, from, to); if (u > 0) { up = z === end ? 0 : (heel === h ? 0.05 : 0.07) * Math.sin(Math.PI * u); z = lerp(z, end, smooth(u)); heel = lerp(heel, h, smooth(u)); } }
  const down = k === 'R' ? smooth(part(t, 2, 3.2)) : smooth(part(t, 4.3, 4.9));
  return { ...onBall(s, z, up, heel, lerp(8, 0, part(t, 0.3, 1.6))), pole: V(s * 0.02, 0.3, 1).lerp(V(s * KNEELS.x, KNEELS.y, KNEELS.z), down) };
}
const [BEGIN, DOWN] = [0.1, 5.2];
const HIPS: [number, number[]][] = [[BEGIN, [STOOD.y, NEAR.z, 0, 0]], [0.95, [0.862, 0.5, 1, 2]], [1.6, [0.855, 0.31, 2, 3]], [2.4, [0.765, -0.02, 6, 2]], [3.6, [0.4625, 0, 3, 0]], [3.9, [0.4625, 0, 2, 0]], [DOWN, [0.4625, 0, 0, 0]]];
const FIRST = hangsAt(ROPE, 1).sub(V(0, STOOD.y, NEAR.z));
/** The hands as seen from the hips: at the hanging ends, then held high in front of the face. */
const TAKEN: Hold = { ...GRIP, hand: FIRST, over: V(1, 0, 0) };
const HIGH: Hold = { ...GRIP, hand: V(0.1, 0.6, 0.35), over: V(1, 0, 0) };
const along2 = (way: [number, Hold][], t: number, hip: Vector3, girdle: [number, number, number]) => both((s) => { const a = arriving(way.map(([w, h]) => [w, h, 0]), t, s, girdle); a.hand.add(hip); return a; });
function kneelDown(t: number): Pose {
  const [y, z, lean, head] = flow(HIPS, t);
  const hip = V(0, y, z);
  return held({ hip, pelvis: lean, chest: lean, head, arm: along2([[BEGIN, TAKEN], [1.8, HIGH], [DOWN, HIGH]], t, hip, [0, 0, 0.01]), leg: both((s, k) => foot(k, s, t)) });
}
// ---- hands to the sides of the head, hips back a little, and a lean forward
const SET = crunch.pose(0);
const BESIDE: Hold = { hand: SET.arm.L.hand.clone().sub(SET.hip), pole: V(0.35, -0.96, 0.67), thumb: SET.arm.L.thumb!, over: V(1, 0, 0) };
function setUp(u: number): Pose {
  if (u >= 1) return rep(0);
  const w = smooth(part(u, 0.45, 1));
  const p = kneeling(lerp(0, 20, w), lerp(0, 24, w), lerp(0, 26, w), lerp(0, SIT, w));
  const g = smooth(u);
  p.arm = along2([[0, HIGH], [0.5, { ...BESIDE, hand: V(0.142, 0.655, 0.09) }], [1, BESIDE]], u, p.hip, [0, 0.02 * g, lerp(0.01, 0.02, g)]);
  return held(p);
}

// ---- what each step plays
const curl = (t: number) => rep(along([[0.5, 0], [2.3, 1]], t)[0]);
const uncurl = (t: number) => rep(along([[0.4, 1], [2.9, 0]], t)[0]);
/** The hips go back to the heels with a straight back; then a clean rep. */
function sittingBack(t: number): Pose {
  const [b, d] = along([[0.2, 0, 0], [1.7, 1, 0], [2.3, 1, 0], [3.4, 0, 0], [3.8, 0, 0], [5.4, 0, 1], [5.8, 0, 1], [7.9, 0, 0]], t);
  return d > 0 ? rep(d) : held(kneeling(lerp(20, 44, b), lerp(24, 47, b), lerp(26, 50, b), lerp(SIT, 50, b)));
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.3, 0.55], [2.1, 0.5], [4.2, 0]], t)[0]);
/** Up again the way they came down, to the machine, and the ends let go once the weights rest. */
const [UNSET, QUICKER] = [1.5, 1.02];
const STANDS = UNSET + (DOWN - BEGIN) / QUICKER;
const putBack = (t: number) => (t < UNSET ? setUp(1 - part(t, 0.2, UNSET)) : t < STANDS ? kneelDown(DOWN - (t - UNSET) * QUICKER) : take(1 - part(t, STANDS + 0.6, STANDS + 1.9)));

const once = repSeconds(crunch);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...crunch.view };
const SIDE: View = { az: 90, el: 6, dist: 3.5, at: [0, 0.72, 0.15] };
const WIDE: View = { az: 66, el: 11, dist: 5.2, at: [0, 1, 0.35] };
const UP_CLOSE: View = { az: 112, el: 4, dist: 1.5, at: [0, 1.8, 0.9] };
/** Along the front of the body, from the hips to the ribs. */
const front = (F: Frames): Vector3[] => [at(F.P, 0, 0.02, 0.13), at(F.P, 0, 0.14, 0.13), at(F.C, 0, 0.06, 0.135), at(F.C, 0, 0.16, 0.13)].map((v) => outer(v, 0.16));
const thigh = (F: Frames): Mark[] => [{ line: [outer(F.SL.o, 0.24), outer(F.P.o, 0.24)] }, { line: [V(0.24, 0.02, SET.hip.z), V(0.24, 0.62, SET.hip.z)], dash: true }];

export const lesson: Lesson = {
  name: crunch.name,
  lift: {
    ...crunch,
    gear(m) {
      const g = ropeStation(m, ROPE, COLUMN, 2.2);
      const mat = box(0.6, 0.012, 1, m.pad, 0, 0.003, -0.12);
      g.root.add(mat);
      return { ...g, parts: { ...g.parts, mat } };
    },
  },
  rests: { rope: ROPE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5.2, still: 4.6, view: { az: -118, el: 14, dist: 2.3, at: [0.05, 0.62, PIN.z - 0.12] }, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, -0.03)), label: 'All the way in', side: -1, dy: -60 }] : []),
    },
    {
      title: 'Clip on the rope', text: 'Use a high pulley. Clip on the rope, check the clip is closed, then tug.',
      seconds: 6.2, still: 2.2, view: UP_CLOSE, then: { view: WIDE, from: 4.4 }, pose: clipOn,
      marks: (_rig, t) => (t < 1.1 ? [{ dot: ROPE.pulley.clone(), label: 'High pulley', side: 1, dy: -40 }] : t > CLIPPED && t < 2.9 ? [{ dot: V(0, ROPE.pulley.y - ROPE.wound + 0.03, ROPE.pulley.z), label: 'Clip closed', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Take the rope', text: 'Hold one end in each hand, palms facing each other. Thumbs around, next to the knots.',
      seconds: 5.4, still: 3.6, view: WIDE, then: { view: { az: 128, el: 12, dist: 1.7, at: [0, 1.48, 0.88] }, from: 1.2 }, pose: (t) => take(part(t, 0.3, 2)),
      marks: (rig, t) => (t > 2.6 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Thumbs by the knots', side: -1, dy: 100 }] : []),
    },
    {
      title: 'Kneel down', text: 'Step back and kneel on a mat, one knee at a time. Keep hold: the weights lift as you go down.',
      seconds: 6.6, still: 3.8, view: WIDE, pose: kneelDown,
      marks: (rig, t) => (t > 3.4 && t < 4.2 ? [{ dot: rig.F.SR.o.clone(), label: 'One knee first', side: -1, dy: 50 }] : t > 5.3 ? [{ dot: outer(KNEE, 0.15), label: 'Hip-width', side: -1, dy: 46 }] : []),
    },
    {
      title: 'Get set', text: 'Hands beside your head, rope off your neck. Push your hips back a little and lean forward, back long.',
      seconds: 6.2, still: 4.4, view: ANGLE, then: { view: SIDE, from: 2.6 }, pose: (t) => setUp(part(t, 0.4, 2.6)),
      marks: (rig, t) => (t > 3.6 ? [{ dot: outer(rig.F.WL.o, 0.2), label: 'Beside your head', side: 1, dy: -50 }, ...thigh(rig.F)] : []),
    },
    {
      title: 'Curl down', text: 'Breathe out. Round your back and bring your ribs toward your hips. Your arms only hold on; your hips stay still.',
      seconds: 7.2, still: 3.6, view: SIDE, pose: curl, caption: (t) => (t > 2.5 ? PAUSED : ''),
      marks: (rig, t) => { const f = front(rig.F); return [...thigh(rig.F).slice(1), ...(t > 0.5 && t < 2.4 ? [{ arrow: [f[3], f[3].clone().lerp(f[0], 0.6)] as [Vector3, Vector3] }] : t > 3 ? [{ line: [f[3], f[0]] }, { dot: f[3], label: 'Ribs', side: -1 as const, dy: 60 }, { dot: f[0], label: 'Hips', side: 1 as const, dy: 60 }] : [])]; },
    },
    {
      title: 'Uncurl', text: 'Breathe in. Take two seconds to unroll until your back is long. Don’t let the rope pull you up.',
      seconds: 6, still: 3.6, view: SIDE, pose: uncurl,
      marks: (rig, t) => [...thigh(rig.F).slice(1), ...(t > 3.1 ? [{ line: [at(rig.F.P, 0, 0.02, -0.15), at(rig.F.P, 0, 0.13, -0.135), at(rig.F.C, 0, 0.15, -0.145), at(rig.F.C, 0, 0.27, -0.12)].map((v) => outer(v, 0.1)) }, { dot: outer(at(rig.F.C, 0, 0.1, -0.14), 0.1), label: 'Back long', side: 1 as const, dy: -40 }] : [])],
    },
    {
      title: 'Sitting back', text: 'Don’t sit back onto your heels with a straight back. Keep your hips still and curl. If you can’t, use less weight.',
      seconds: 8.2, still: 2, view: SIDE, pose: sittingBack,
      badge: (t) => (t > 0.4 && t < 3.4 ? 'Mistake' : t > 3.7 ? 'Correct' : null),
      marks: (rig) => thigh(rig.F),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Keep hold and slowly uncurl. Use less weight next time.',
      seconds: 6, still: 1.9, view: ANGLE, pose: stuck, badge: (t) => (t > 1.1 && t < 2.4 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Keep hold. One foot forward, stand up and step to the machine. Let go only when the weights rest.',
      seconds: STANDS + 2.1, still: 3, view: WIDE, pose: putBack,
      marks: (_rig, t) => (t > STANDS && t < STANDS + 1.4 ? [{ dot: V(0.14, 0.495, COLUMN.z - 0.055), label: 'Weights down', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your back or neck.',
      seconds: once * 2 + 1.6, still: 2, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(crunch, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Keep hold and stand up'; const p = crunch.phases[momentAt(crunch, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
