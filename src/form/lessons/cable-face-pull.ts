import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, toeDir, type Frames, type Leg, type Pose, type Side } from '../figure';
import type { Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, leanedBack } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as pull } from '../lifts/cable-face-pull';
import { AHEAD, CLIPPED, KNOB, LOCKED, STOOD, clipping, easedEnds, fromHips, hangingRope, hangsAt, holdingRope, ropeStation, settingPulley, takingEnds, type RopeStation } from '../rope-station';
import { choosing } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const COLUMN = V(0, 0, 1.45);
const ROPE: RopeStation = { pulley: V(0, 1.6, 1.32), wound: 0.16, length: 0.4, knots: 1, peg: V(-0.27, 1.45, COLUMN.z), open: true };
/** Where the lifter stands to reach the rope. */
const NEAR = V(0, 0, ROPE.pulley.z - AHEAD);
const held = (p: Pose): Pose => holdingRope(ROPE, p);
const hung = (p: Pose, off?: Vector3): Pose => hangingRope(ROPE, p, 1, off);
/** The demo's rep. `much` leans it back, with the hands dropping toward the chest. */
function rep(d: number, much = 0): Pose {
  const p = pull.pose(d);
  for (const [k] of SIDES) { p.arm[k].elbow = undefined; p.arm[k].hand.y -= 0.13 * much * d; }
  return held(leanedBack(p, much));
}

// ---- first the pin, crouched in front of the stack; then the pulley, the clip, and an end in each hand
const PIN = V(0, 0.52, COLUMN.z - 0.055);
/** The rope still on its peg. */
const waiting = (p: Pose) => { p.at!.eye = ROPE.peg.clone(); return hung(p); };
const TOP = settingPulley(ROPE, 0).at!.raised;
const picking = (t: number): Pose => { const p = choosing(t, PIN, 1); p.at!.raised = TOP.clone(); return waiting(p); };
function setting(t: number): Pose {
  const own = settingPulley(ROPE, t);
  const { raised, knob } = own.at!;
  own.at = {};
  const p = shifted(own, NEAR);
  p.at = { raised, knob };
  return waiting(p);
}
const GRIP: Pick<Hold, 'pole' | 'thumb'> = { pole: V(0.6, -1, -0.1), thumb: V(0, 1, -0.3).normalize() };
function clipOn(t: number): Pose {
  const { pose, clip } = clipping(ROPE, t);
  const tug = pose.at!.tug ?? V(0, 0, 0);
  const p = hung(shifted({ ...pose, at: pose.at!.eye ? { eye: pose.at!.eye } : {} }, NEAR), tug);
  p.at = { ...p.at, clip: V(clip, 0, 0), tug };
  return p;
}
function take(u: number): Pose {
  const { pose, has } = takingEnds(ROPE, GRIP, u);
  shifted(pose, NEAR);
  return has ? held(pose) : easedEnds(ROPE, hung(pose), part(u, 0.45, 1));
}

// ---- three steps back, one foot at a time, until the arms are long
const SET = pull.pose(0);
const LAST = SET.leg.L.ankle.z;
const HALF = LAST + NEAR.z / 2;
const STEPS: Record<Side, [from: number, to: number, z: number][]> = { R: [[0.3, 1.2, HALF], [2.2, 3.1, LAST]], L: [[1.2, 2.2, LAST]] };
function foot(k: Side, s: 1 | -1, t: number): Leg {
  let z = NEAR.z + LAST;
  let up = 0;
  for (const [from, to, end] of STEPS[k]) { const u = part(t, from, to); if (u > 0) { z = lerp(z, end, smooth(u)); up = 0.045 * Math.sin(Math.PI * u); } }
  const w = smooth(part(t, 0.3, 3.1));
  return { ankle: V(s * lerp(0.115, 0.13, w), 0.08 + up, z), pole: V(s * 0.1 * w, 0, 1), toe: toeDir(s, lerp(8, 10, w)) };
}
const TAKEN: Hold = { ...GRIP, hand: hangsAt(ROPE, 1).sub(V(0, STOOD.y, NEAR.z)), over: V(1, 0, 0) };
const a0 = SET.arm.L;
const START: Hold = { hand: a0.hand.clone().sub(SET.hip), pole: a0.pole!, thumb: a0.thumb!, over: a0.over! };
const BACK = 3.2;
function stepBack(t: number): Pose {
  if (t >= BACK) return rep(0);
  const [y, z, lean] = flow([[0.2, [STOOD.y, NEAR.z, 0]], [1.25, [0.852, NEAR.z * 0.74, 2]], [2.2, [0.852, NEAR.z * 0.24, 0]], [BACK, [SET.hip.y, SET.hip.z, SET.pelvis]]], t);
  const hip = V(0, y, z);
  const w = smooth(part(t, 0.2, BACK));
  const g = a0.girdle!;
  return held({ hip, pelvis: lean, chest: lean, head: 0, arm: fromHips([[0.2, TAKEN], [1.3, { ...TAKEN, hand: TAKEN.hand.clone().add(V(0, 0.06, 0.02)) }], [BACK, START]], t, hip, [g[0] * w, g[1] * w, lerp(0.01, g[2], w)]), leg: both((s, k) => foot(k, s, t)) });
}

// ---- what each step plays
const pulling = (t: number) => rep(along([[0.5, 0], [2, 1]], t)[0]);
const returning = (t: number) => rep(along([[0.4, 1], [2.6, 0]], t)[0]);
/** Leaning back to drag the rope to the chest; then a clean rep. */
function leaning(t: number): Pose {
  const [d, much] = along([[0.2, 0, 0], [1.5, 1, 1], [2, 1, 1], [3.3, 0, 0], [3.8, 0, 0], [5.3, 1, 0], [5.8, 1, 0], [7.8, 0, 0]], t);
  return rep(d, much);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.5], [2, 0.45], [4, 0]], t)[0]);
const LOOK = 0.6;
const STANDS = LOOK + BACK - 0.2;
const putBack = (t: number) => (t < STANDS ? stepBack(BACK - Math.max(0, t - LOOK)) : take(1 - part(t, STANDS + 0.6, STANDS + 1.9)));

const once = repSeconds(pull);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...pull.view };
const SIDE: View = { az: 90, el: 6, dist: 4.5, at: [0, 1.02, 0.4] };
const WIDE: View = { az: 62, el: 11, dist: 5.2, at: [0, 1, 0.62] };
const AT_PULLEY: View = { az: -128, el: 8, dist: 2.3, at: [0, 1.52, 1.15] };
const BEHIND: View = { az: 156, el: 8, dist: 2.7, at: [0, 1.36, 0] };
const KNOB_AT = ROPE.pulley.clone().add(KNOB);
const trunk = (F: Frames): Mark => ({ line: [at(F.P, 0.19, 0, 0), at(F.C, 0.19, 0, 0), at(F.C, 0.19, 0.27, 0)] });
const FOREHEAD = (F: Frames) => at(F.H, 0, 0.16, 0);

export const lesson: Lesson = {
  name: pull.name,
  lift: { ...pull, gear: (m) => ropeStation(m, ROPE, COLUMN, 2.1, true) },
  rests: { rope: ROPE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5, still: 4.4, view: { az: -118, el: 10, dist: 3.9, at: [0.05, 0.9, PIN.z - 0.12] }, then: { view: { az: -118, el: 14, dist: 2.3, at: [0.05, 0.62, PIN.z - 0.12] }, from: 1 }, pose: picking,
      marks: (_rig, t) => (t < 1.1 ? [{ dot: ROPE.peg.clone(), label: 'Rope on its peg', side: 1, dy: -50 }] : t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, -0.03)), label: 'All the way in', side: 1, dy: -100 }] : []),
    },
    {
      title: 'Set the pulley', text: 'Pull the knob and slide the pulley to forehead height. Let it lock, then tug to check.',
      seconds: 5.6, still: 4.3, view: AT_PULLEY, pose: setting,
      marks: (rig, t) => (t < 1 ? [{ dot: KNOB_AT.clone().add(TOP), label: 'Pull the knob', side: 1, dy: -50 }]
        : t > 1.2 && t < 2.8 ? [{ arrow: [KNOB_AT.clone().add(V(-0.05, 0.25, -0.1)), KNOB_AT.clone().add(V(-0.05, 0.1, -0.1))] }]
          : t > LOCKED ? [{ dot: KNOB_AT.clone(), label: 'Locked', side: 1, dy: -50 }, { line: [FOREHEAD(rig.F), ROPE.pulley.clone()], dash: true }] : []),
    },
    {
      title: 'Clip on the rope', text: 'Check the cable and rope for damage. Clip the rope on, check it’s closed, then tug gently.',
      seconds: 5.4, still: 2.2, view: { az: 112, el: 4, dist: 1.5, at: [0, 1.38, ROPE.pulley.z - 0.09] }, pose: clipOn,
      marks: (_rig, t) => (t > CLIPPED && t < 2.9 ? [{ dot: V(0, ROPE.pulley.y - ROPE.wound + 0.03, ROPE.pulley.z), label: 'Clip closed', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Take the rope', text: 'Hold one end in each hand. Palms face each other, with your thumbs next to the knots.',
      seconds: 5.2, still: 3.6, view: WIDE, then: { view: { az: 52, el: 46, dist: 1.5, at: [0, 1.1, ROPE.pulley.z - 0.12] }, from: 0.9 }, pose: (t) => take(part(t, 0.3, 2)),
      marks: (rig, t) => (t > 2.6 ? [{ dot: rig.hands.L.root.position.clone().add(V(0, 0.067, -0.02)), label: 'Thumb by the knot', side: -1, dy: 90 }] : []),
    },
    {
      title: 'Step back', text: 'Walk back until your arms are long and the weights lift. Stand tall, feet hip width apart, knees soft.',
      seconds: 6.4, still: 5, view: WIDE, then: { view: SIDE, from: 2.4 }, pose: (t) => ({ ...stepBack(t), brace: smooth((t - 4) / 1) }),
      marks: (rig, t) => (t > 3.8 ? [trunk(rig.F), { dot: rig.F.AL.o.clone().setX(rig.F.AL.o.x + 0.04), label: 'Arms long', side: -1, dy: -50 }] : []),
    },
    {
      title: 'Pull', text: 'Breathe out. Pull toward your forehead and spread the ends apart. Your elbows go out to the sides.',
      seconds: 5.6, still: 3.8, view: ANGLE, then: { view: BEHIND, from: 2.2 }, pose: pulling, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.5 && t < 2 ? SIDES.map(([k, s]): Mark => ({ arrow: [rig.F[`A${k}`].o.clone(), rig.F[`A${k}`].o.clone().add(V(s * 0.16, 0.02, -0.08))] })) : t > 3.1 ? [{ dot: at(rig.F.UL, 0.02, 0.05, -0.05), label: 'Back shoulder', side: -1, dy: 90 }] : []),
    },
    {
      title: 'Check the finish', text: 'Hands beside your forehead and higher than your elbows. Elbows near shoulder height, wrists straight.',
      seconds: 5, still: 3, view: BEHIND, then: { view: { ...BEHIND, az: 180, dist: 3.6 }, from: 0.1 }, pose: () => rep(1), caption: () => PAUSED,
      marks: (rig, t) => (t > 1 ? SIDES.flatMap(([k]): Mark[] => [{ line: [rig.F[`U${k}`].o.clone(), rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone()] }, { dot: rig.F[`W${k}`].o.clone(), ...(k === 'R' ? { label: 'Hand higher', side: 1 as const, dy: -50 } : {}) }, { dot: rig.F[`A${k}`].o.clone(), ...(k === 'R' ? { label: 'Elbow out', side: 1 as const, dy: 60 } : {}) }]) : []),
    },
    {
      title: 'Return', text: 'Breathe in. Take about two seconds to let your arms get long again. Keep standing tall.',
      seconds: 5.2, still: 3.4, view: ANGLE, pose: returning,
      marks: (rig, t) => (t > 0.5 && t < 2.5 ? SIDES.map(([k]): Mark => { const o = rig.F[`W${k}`].o; return { arrow: [o.clone(), o.clone().add(V(0, 0, 0.17))] }; }) : []),
    },
    {
      title: 'Leaning back', text: 'Don’t lean back or pull to your chest. Stand tall and pull to your forehead. If you can’t, use less weight.',
      seconds: 8, still: 1.8, view: SIDE, pose: leaning,
      badge: (t) => (t < 3.3 ? 'Mistake' : t > 3.6 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F)],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Keep hold and let your arms straighten slowly. Use less weight next time.',
      seconds: 5.2, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Keep hold and walk to the machine. Let the weights come to rest before you let go.',
      seconds: STANDS + 2.2, still: STANDS + 0.4, view: WIDE, then: { view: { az: 122, el: 9, dist: 4.4, at: [0, 0.98, 0.85] }, from: 1.4 }, pose: putBack,
      marks: (_rig, t) => (t > STANDS && t < STANDS + 1.5 ? [{ dot: V(0.14, 0.495, COLUMN.z - 0.055), label: 'Weights down', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain.',
      seconds: once * 2 + 1.6, still: 1.6, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(pull, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Walk in. Weights down. Then let go.'; const p = pull.phases[momentAt(pull, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
