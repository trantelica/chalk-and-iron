import type { Vector3 } from 'three';
import { SIDES, V, at, both, chestOf, lerp, rad, type Frames, type Leg, type Pose, type Side } from '../figure';
import { arriving, type Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, flow } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { GIRDLE, HIP, LEAN, extending, lift as press, overhead } from '../lifts/cable-overhead-triceps-extension';
import { AHEAD, CLIPPED, KNOB, LOCKED, STOOD, clipping, easedEnds, hangingRope, hangsAt, holdingRope, ropeStation, settingPulley, takingEnds, type RopeStation } from '../rope-station';
import { choosing, faced } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const COLUMN = V(0, 0, -1.25);
const ROPE: RopeStation = { pulley: V(0, 1.62, -1.12), wound: 0.16, length: 0.4, knots: -1, peg: V(0.27, 1.45, COLUMN.z) };
/** Where the lifter stands, facing the machine, to reach the rope. */
const NEAR = V(0, 0, ROPE.pulley.z + AHEAD);
const held = (p: Pose): Pose => { const q = holdingRope(ROPE, p); q.at!.sat = V(0, 0, 0); return q; };
const hung = (p: Pose, off?: Vector3): Pose => { const q = hangingRope(ROPE, p, -1, off); q.at!.sat = V(0, 0, 0); return q; };
/** From the station's own place to this machine. */
const there = (p: Pose): Pose => shifted(faced(p, 180), NEAR);
const rep = (d: number, arch = 0, drop = 0) => held(extending(d, arch, drop));

// ---- first the pin, crouched in front of the stack; then the pulley, the clip, and an end in each hand
const PIN = V(0, 0.52, COLUMN.z + 0.055);
/** The rope still on its peg. */
const waiting = (p: Pose) => { p.at!.eye = ROPE.peg.clone(); return hung(p); };
const TOP = settingPulley(ROPE, 0).at!.raised;
const picking = (t: number): Pose => { const p = choosing(t, PIN, -1); p.at!.raised = TOP.clone(); return waiting(p); };
function setting(t: number): Pose {
  const own = settingPulley(ROPE, t);
  const { raised, knob } = own.at!;
  own.at = {};
  const p = there(own);
  p.at = { raised, knob };
  return waiting(p);
}
const GRIP: Pick<Hold, 'pole' | 'thumb'> = { pole: V(0.45, -1, -0.1), thumb: V(0, 1, 0.2).normalize() };
function clipOn(t: number): Pose {
  const { pose, clip } = clipping(ROPE, t);
  const { eye, tug = V(0, 0, 0) } = pose.at!;
  pose.at = eye ? { eye } : {};
  const p = hung(there(pose), tug);
  p.at = { ...p.at, clip: V(clip, 0, 0), tug };
  return p;
}
function take(u: number): Pose {
  const { pose, has } = takingEnds(ROPE, GRIP, u);
  there(pose);
  return has ? held(pose) : easedEnds(ROPE, hung(pose), part(u, 0.7, 1));
}
const [BRISK, CLIPS] = [1.12, 4.2];
/** The clip first, then both ends. */
const collecting = (t: number) => (t < CLIPS ? clipOn(t * BRISK) : take(part(t, CLIPS, CLIPS + 1.7)));

// ---- a step back, and round to face away with the rope going over the left shoulder
/** Where the feet end up, ready for the step forward: each ankle, and its toes. */
const BACK = -0.333;
type Place = [x: number, z: number, faces: number];
type Move = [from: number, to: number, place: Place];
const FROM: Record<Side, Place> = { L: [-0.115, NEAR.z + 0.01, 188], R: [0.115, NEAR.z + 0.01, 172] };
const FEET: Record<Side, Move[]> = {
  R: [[0.3, 1.2, [0.03, -0.29, 100]], [2.1, 2.9, [-0.12, BACK, -8]]],
  L: [[1.2, 2.1, [0.04, -0.6, 70]], [2.9, 3.8, [0.12, BACK, 8]]],
};
function foot(k: Side, t: number): Leg {
  let [x, z, a] = FROM[k];
  let up = 0;
  for (const [from, to, [tx, tz, ta]] of FEET[k]) { const u = part(t, from, to); if (u > 0) { const w = smooth(u); [x, z, a] = [lerp(x, tx, w), lerp(z, tz, w), lerp(a, ta, w)]; up = 0.05 * Math.sin(Math.PI * u); } }
  const toe = V(Math.sin(rad(a)), 0, Math.cos(rad(a)));
  // The toes turn out a little from where the knee points.
  const knee = rad(a - (k === 'L' ? 1 : -1) * lerp(8, 8 - 6.843, smooth(part(t, 1.2, 3.8))));
  return { ankle: V(x, 0.08 + up, z), toe, pole: V(Math.sin(knee), 0, Math.cos(knee)) };
}
/** The hands as seen from the hips of someone facing straight ahead. */
const AWAY = overhead(chestOf(STOOD, 0), 0).L;
const TAKEN: Hold = { ...GRIP, hand: hangsAt(ROPE, 1).setZ(AHEAD).sub(STOOD), over: V(1, 0, 0) };
/** Close in while the lifter steps back, so that the rope stays taut. */
const CLOSE_IN: Hold = { ...GRIP, hand: V(0.05, 0.14, 0.27), over: V(1, 0, 0) };
const RISING: Hold = { hand: V(0.1, 0.5, 0.27), pole: V(0.5, -0.5, 0.5), thumb: V(0, 0.8, -0.6), over: V(1, 0, 0) };
const ABOVE: Hold = { hand: V(0.12, 0.98, 0.14), pole: V(0.3, 0.2, 0.9), thumb: V(0, 0, -1), over: V(1, 0, 0) };
const BEHIND: Hold = { hand: AWAY.hand.clone().sub(STOOD), pole: AWAY.elbow!.clone().sub(AWAY.hand.clone().lerp(V(0.181, 0.469, -0.002).add(STOOD), 0.5)), thumb: AWAY.thumb!, over: V(1, 0, 0) };
const TURNED = 4.2;
/** The knees stay a little soft once the lifter has turned around. */
const TALL = 0.898;
function turning(t: number): Pose {
  const [y, z, lean] = flow([[0.1, [STOOD.y, NEAR.z, 0]], [1.1, [0.86, -0.51, 2]], [2, [0.865, -0.43, 2]], [3, [0.875, -0.37, 1]], [TURNED, [TALL, BACK + 0.01, 0]]], t);
  const yaw = 180 * (1 - smooth(part(t, 0.4, 3.6)));
  const own: Pose = { hip: V(0, 0, 0), pelvis: lean, chest: lean, head: 0, leg: both(() => ({ ankle: V(0, 0, 0), toe: V(0, 0, 1) })), arm: both((s) => arriving([[0.1, TAKEN, 0], [1, CLOSE_IN, 0], [1.9, RISING, 0], [2.8, ABOVE, 0], [3.9, BEHIND, 0]], t, s, [GIRDLE[0] * part(t, 1, 3.6), GIRDLE[1] * smooth(part(t, 0.9, 2.3)), 0.01])) };
  shifted(faced(own, yaw), V(0, y, z));
  own.leg = both((_s, k) => foot(k, t));
  return held(own);
}
// ---- one foot ahead, the weights up, and a little lean
const SET = extending(0);
const SPLIT = 2;
function stepping(t: number): Pose {
  if (t >= SPLIT) return rep(0);
  const u = part(t, 0.1, SPLIT);
  const w = smooth(u);
  const lean = LEAN * smooth(part(u, 0.3, 1));
  const hip = V(0, lerp(TALL, HIP.y, smooth(part(u, 0, 0.5))) - 0.01 * Math.sin(Math.PI * u) ** 2, lerp(BACK + 0.01, HIP.z, w));
  const L = smooth(part(u, 0.05, 0.75));
  const heel = rad(25 * smooth(part(u, 0.4, 1)));
  const ahead = V(Math.sin(rad(-8)), 0, Math.cos(rad(-8)));
  const toe = ahead.clone().multiplyScalar(Math.cos(heel)).add(V(0, -Math.sin(heel), 0));
  const sole = V(0, Math.cos(heel), 0).addScaledVector(ahead, Math.sin(heel));
  const ball = V(-0.12, 0.025, BACK).addScaledVector(ahead, 0.11);
  const rear: Leg = { ankle: ball.addScaledVector(sole, 0.055).addScaledVector(toe, -0.11), toe, sole, toes: ahead, pole: V(-0.12, 0, 1) };
  const to = SET.leg.R;
  // The last of the way goes to exactly where the demo has it.
  rear.ankle.lerp(to.ankle, smooth(part(u, 0.4, 1)));
  const n = { hip, pelvis: lean, chest: lean, head: lerp(0, SET.head, w), arm: overhead(chestOf(hip, lean), 0), leg: { L: { ankle: V(0.12, 0.08 + 0.045 * Math.sin(Math.PI * part(u, 0.05, 0.75)), lerp(BACK, 0.2, L)), toe: SET.leg.L.toe.clone(), pole: V(0.12, 0, 1) }, R: rear } };
  return held(n);
}

// ---- what each step plays
const extend = (t: number) => rep(along([[0.5, 0], [2, 1]], t)[0]);
const bend = (t: number) => rep(along([[0.4, 1], [2.8, 0]], t)[0]);
/** The back arches and the elbows drop to finish it; then a clean rep. */
function arching(t: number): Pose {
  const [d, a] = along([[0.2, 0, 0], [1.6, 0.85, 1], [2.3, 0.85, 1], [3.5, 0, 0], [3.9, 0, 0], [5.3, 1, 0], [5.7, 1, 0], [7.8, 0, 0]], t);
  return rep(d, 27 * a, 24 * a);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.5], [2, 0.44], [3.9, 0]], t)[0]);
/** Back a step, round to the machine with the rope over the shoulder, and the ends let go once the weights rest. */
const EASY = 0.9;
const STANDS = 0.2 + SPLIT + TURNED / EASY;
const putBack = (t: number) => (t < 0.2 + SPLIT ? stepping(SPLIT - (t - 0.2)) : t < STANDS ? turning(TURNED - (t - 0.2 - SPLIT) * EASY) : take(1 - part(t, STANDS + 0.6, STANDS + 2)));

const once = repSeconds(press);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...press.view };
const SIDE: View = { az: 90, el: 6, dist: 4.5, at: [0, 1.06, -0.15] };
const WIDE: View = { az: 74, el: 12, dist: 5, at: [0, 1, -0.5] };
const ARMS: View = { az: 90, el: 6, dist: 2.7, at: [0, 1.5, 0.02] };
const AT_PULLEY: View = { az: 66, el: 9, dist: 2, at: [0.04, 1.6, -0.98] };
const left = (v: Vector3, x = 0.28) => v.clone().setX(x);
const upper = (F: Frames): Mark => ({ line: [F.UL.o.clone(), F.AL.o.clone()] });
const trunk = (F: Frames): Mark => ({ line: [left(F.P.o, 0.2), left(at(F.C, 0, 0, 0), 0.2), left(at(F.C, 0, 0.27, 0), 0.2)] });
const KNOB_AT = V(0.13, ROPE.pulley.y, COLUMN.z + 0.075);

export const lesson: Lesson = {
  name: press.name,
  lift: { ...press, gear: (m) => ropeStation(m, ROPE, COLUMN, 2.1, true) },
  rests: { rope: ROPE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5.2, still: 4.6, view: { az: 62, el: 14, dist: 2.3, at: [-0.05, 0.62, PIN.z + 0.12] }, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, 0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the pulley', text: 'Pull the knob and slide the pulley to head height. Let it lock, then tug to check.',
      seconds: 5.8, still: 4.3, view: AT_PULLEY, pose: setting,
      marks: (rig, t) => (t < 1 ? [{ dot: KNOB_AT.clone().add(TOP), label: 'Pull the knob', side: -1, dy: -60 }]
        : t > 1.2 && t < 2.8 ? [{ arrow: [KNOB_AT.clone().add(V(0.05, 0.25, 0.1)), KNOB_AT.clone().add(V(0.05, 0.1, 0.1))] }]
          : t > LOCKED ? [{ dot: KNOB_AT.clone(), label: 'Locked', side: 1, dy: -50 }, { line: [rig.F.H.o.clone().add(V(0, 0.1, 0)), ROPE.pulley.clone()], dash: true }] : []),
    },
    {
      title: 'Take the rope', text: 'Clip on the rope, check the clip is closed, then tug. Take one end in each hand, palms facing, thumbs on top.',
      seconds: 7.4, still: 2, view: { az: 76, el: 5, dist: 1.5, at: [0, 1.4, -1] }, then: { view: { az: 66, el: 14, dist: 1.9, at: [0, 1.14, -0.9] }, from: 3.8 }, pose: collecting,
      marks: (rig, t) => (t > CLIPPED / BRISK && t < 2.6 ? [{ dot: V(0, ROPE.pulley.y - ROPE.wound + 0.03, ROPE.pulley.z), label: 'Clip closed', side: -1, dy: -70 }] : t > 6.1 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Thumbs on top', side: -1, dy: 70 }] : []),
    },
    {
      title: 'Turn around', text: 'Step back. Lift the rope over one shoulder as you turn away, with small steps. Keep the cable off your neck.',
      seconds: 6.9, still: 2.6, view: WIDE, pose: (t) => turning(t * 0.8),
      marks: (rig, t) => (t > 5 ? [{ dot: at(rig.F.C, 0, 0.36, -0.06), label: 'Cable off your neck', side: 1, dy: 80 }] : []),
    },
    {
      title: 'Get set', text: 'Step forward until the cable is tight. Put one foot ahead and lean a little. Keep your elbows up beside your ears.',
      seconds: 7, still: 5, view: WIDE, then: { view: ANGLE, from: 1.6 }, pose: (t) => ({ ...stepping(t - 0.3), brace: smooth((t - 2.6) / 1) }),
      marks: (rig, t) => (t > 3 ? [upper(rig.F), { dot: rig.F.AL.o.clone(), label: 'Elbows up', side: -1, dy: -40 }, { dot: V(0.12, 0.06, 0.25), label: 'One foot ahead', side: 1, dy: -40 }] : []),
    },
    {
      title: 'Extend', text: 'Breathe out. Straighten your arms without snapping them. Only your forearms move; your ribs stay down.',
      seconds: 5.2, still: 3.6, view: ARMS, pose: extend, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 0.5 && t < 2 ? SIDES.slice(0, 1).map(([k]): Mark => { const h = rig.F[`W${k}`].o; const e = rig.F[`A${k}`].o; const r = h.clone().sub(e); return { arrow: [h.clone(), h.clone().add(V(0, -r.z, r.y).normalize().multiplyScalar(0.17))] }; }) : t > 2.6 ? [{ dot: at(rig.F.UL, 0.03, 0.15, -0.045), label: 'Triceps', side: -1 as const, dy: 60 }] : [])],
    },
    {
      title: 'Return', text: 'Breathe in. Take two seconds to bend your elbows, as far as is comfortable. Keep your elbows still.',
      seconds: 5.6, still: 3.6, view: ARMS, pose: bend,
      marks: (rig, t) => [upper(rig.F), ...(t > 2.9 ? [{ ring: rig.F.AL.o.clone(), r: 0.06 }] : [])],
    },
    {
      title: 'Arching your back', text: 'Don’t arch your back or let your elbows drop forward to finish. If you can’t keep still, use less weight.',
      seconds: 8.2, still: 2, view: SIDE, pose: arching,
      badge: (t) => (t > 0.4 && t < 3.5 ? 'Mistake' : t > 3.8 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F), upper(rig.F)],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Bend your elbows slowly, then step back to the machine. Use less weight next time.',
      seconds: 5.2, still: 1.8, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Step back. Bring the rope over your shoulder as you turn to the machine. Let go only when the weights rest.',
      seconds: STANDS + 2.2, still: 3.4, view: WIDE, pose: putBack,
      marks: (_rig, t) => (t > STANDS && t < STANDS + 1.5 ? [{ dot: V(0.14, 0.495, COLUMN.z + 0.055), label: 'Weights down', side: -1, dy: -50 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your elbows or shoulders.',
      seconds: once * 2 + 1.6, still: 2, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(press, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Weights down, then let go'; const p = press.phases[momentAt(press, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
