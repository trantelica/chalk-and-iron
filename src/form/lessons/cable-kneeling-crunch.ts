import type { Vector3 } from 'three';
import { V, at, lerp, type Frames, type Pose } from '../figure';
import { box } from '../gear';
import type { Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { SIT, kneeling, lift as crunch } from '../lifts/cable-kneeling-crunch';
import { AHEAD, easedEnds, fromHips, hangingRope, holdingRope, ropeStation, takingEnds, type RopeStation } from '../rope-station';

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
// ---- then the rope: the clip, and an end in each hand
const GRIP: Pick<Hold, 'pole' | 'thumb'> = { pole: V(0.45, -1, -0.1), thumb: V(0, -0.35, -1).normalize() };
function take(u: number): Pose {
  const { pose, has } = takingEnds(ROPE, GRIP, u);
  shifted(pose, NEAR);
  return has ? held(pose) : easedEnds(ROPE, hung(pose), part(u, 0.7, 1));
}

// ---- back from the machine and down, one knee at a time
const HIGH: Hold = { ...GRIP, hand: V(0.1, 0.6, 0.35), over: V(1, 0, 0) };
// ---- hands to the sides of the head, hips back a little, and a lean forward
const SET = crunch.pose(0);
const BESIDE: Hold = { hand: SET.arm.L.hand.clone().sub(SET.hip), pole: V(0.35, -0.96, 0.67), thumb: SET.arm.L.thumb!, over: V(1, 0, 0) };
function setUp(u: number): Pose {
  if (u >= 1) return rep(0);
  const w = smooth(part(u, 0.45, 1));
  const p = kneeling(lerp(0, 20, w), lerp(0, 24, w), lerp(0, 26, w), lerp(0, SIT, w));
  const g = smooth(u);
  p.arm = fromHips([[0, HIGH], [0.5, { ...BESIDE, hand: V(0.142, 0.655, 0.09) }], [1, BESIDE]], u, p.hip, [0, 0.02 * g, lerp(0.01, 0.02, g)]);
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

const once = repSeconds(crunch);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...crunch.view };
const SIDE: View = { az: 90, el: 6, dist: 3.5, at: [0, 0.72, 0.15] };
const WIDE: View = { az: 66, el: 11, dist: 5.2, at: [0, 1, 0.35] };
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
      title: 'Take the rope', text: 'Clip the rope to a high pulley and check the clip is closed. Hold an end in each hand by the knots, palms facing.',
      seconds: 8.6, still: 3.6, view: WIDE, then: { view: { az: 128, el: 12, dist: 1.7, at: [0, 1.48, 0.88] }, from: 1.2 }, pose: (t) => take(part(t, 0.3, 2)),
      marks: (rig, t) => (t > 2.6 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Thumbs by the knots', side: -1, dy: 100 }] : []),
    },
    {
      title: 'Hands by your head', text: 'Kneel facing the machine. Hands beside your head, rope off your neck. Push your hips back a little, back long.',
      seconds: 6.8, still: 4.4, view: ANGLE, then: { view: SIDE, from: 2.6 }, pose: (t) => setUp(part(t, 0.4, 2.6)),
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
      title: 'Your turn', text: 'Follow along at this pace. Stop if you feel pain in your back or neck.',
      seconds: once * 2 + 2.6, still: 2, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(crunch, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Keep hold, stand, step in, weights down, let go'; const p = crunch.phases[momentAt(crunch, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
