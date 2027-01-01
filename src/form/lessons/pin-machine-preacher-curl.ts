import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, skeleton, toeDir, type Arm, type Frames, type Leg, type Pose, type Side } from '../figure';
import { box, cyl, group, put } from '../gear';
import { arriving, type Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, moving, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { ELBOW, GIRDLE, HIP, LEAN, SLOPE, lift as curl, machine } from '../lifts/pin-machine-preacher-curl';
import { feetFlat } from '../sit';
import { CROUCHED, NOBODY, choosing, faced, pinned } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** How far through a rep the arms are when the weights touch down: a little straighter than the rep goes. */
const DOWN = -0.06;
const BAR = curl.pose(DOWN).at!.bar.clone();
const rep = (d: number): Pose => { const p = curl.pose(d); p.at!.sat = V(0, 0, 0); return p; };
/** How low the seat starts, and how far its knob comes out. */
const LOW = 0.08;
const KNOB_OUT = 0.035;
const KNOB = V(0.11, 0.25, -0.22);
const resting = (low = 0, out = 0): Record<string, Vector3> => ({ bar: BAR.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), seat: V(0, -low, 0), lock: V(out, 0, 0) });

// ---- first the pin, crouched behind the stack; then the seat, crouched on the left
const PIN = V(-0.6, 0.52, -0.855);
const picking = (t: number): Pose => { const p = choosing(t, PIN, 1); p.at = { ...p.at, ...resting(LOW) }; return p; };
function setting(t: number): Pose {
  const [out, low, push] = along([[0.5, 0, 1, 0], [1, 1, 1, 0], [1.4, 1, 1, 0], [2.9, 1, 0, 0], [3.2, 1, 0, 0], [3.6, 0, 0, 0], [4.1, 0, 0, 0], [4.6, 0, 0, 1], [5.1, 0, 0, 0]], t);
  const stands = V(0.44, 0, -0.24);
  /** From the machine to where the lifter crouches, who faces it from the left. */
  const own = (v: Vector3) => { const w = v.sub(stands); return V(w.z, w.y, -w.x); };
  const p = moving([[0, CROUCHED], [1, CROUCHED]], 0, NOBODY);
  p.leg = both((s) => ({ ankle: V(0.02 + s * 0.12, 0.08, -0.1), pole: V(s * 0.25, 0.2, 1), toe: toeDir(s, 14) }));
  p.hip = V(0.02, 0.53, -0.26); p.pelvis = p.chest = 56 + 2 * push; p.head = 8;
  const gone = smooth(part(t, 3.7, 4.2));
  p.arm.R = { hand: own(KNOB.clone().add(V(KNOB_OUT * out + 0.09 * gone, 0.05 * gone, 0))), pole: V(-1, 0.1, -0.2), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(-1, 0, 0), girdle: [0, 0, 0.02], loose: gone };
  p.arm.L = { hand: own(V(0.185, 0.4 - LOW * low - 0.006 * push, -0.1)), pole: V(0.7, -0.8, -0.3), front: V(0, 0, 1), thumb: V(1, 0, 0.1), over: V(0, 0.2, -1), girdle: [0, 0.01, 0.02], loose: 0.4 };
  shifted(faced(p, -90), stands);
  p.at = resting(LOW * low, KNOB_OUT * out);
  return p;
}

// ---- down onto the seat from its left side, and round to the front
const THIGH: Hold = { hand: HIP.clone().add(V(0.13, 0.11, 0.14)), pole: V(0.45, -0.3, -1), thumb: V(-1, 0.1, 0.35), over: V(0, 1, 0.1) };
const FEET = feetFlat(0.17, 0.2, 10);
const ASIDE = 0.43;
const IN = 4.7;
type Spot = [at: Vector3, toe: Vector3];
const WAY: Record<Side, [from: number, to: number, mid: Spot]> = {
  R: [2.1, 3.4, [V(0.07, 0.22, 0.08), V(0.75, 0, 0.65)]],
  L: [3.1, 4.2, [V(0.34, 0.15, 0.03), V(0.75, 0, 0.65)]],
};
function swinging(k: Side, s: 1 | -1, t: number, yaw: number): Leg {
  const end = FEET[k];
  const [from, to, mid] = WAY[k];
  const n = flow([[from, [ASIDE, 0.08, HIP.z - 0.1 * s, 1, 0, 0]], [(from + to) / 2, [...mid[0].toArray(), ...mid[1].toArray()]], [to, [...end.ankle.toArray(), ...end.toe.toArray()]]], t);
  const u = smooth(part(t, from, to));
  return { ankle: V(n[0], n[1], n[2]), toe: V(n[3], n[4], n[5]).normalize(), pole: V(Math.sin(yaw), lerp(0.25, 1, u), Math.cos(yaw)).lerp(end.pole!, u) };
}
const sitting = (arm: Pose['arm']): Pose => ({ hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: 4, arm, leg: feetFlat(0.17, 0.2, 10), at: resting() });
function entering(t: number): Pose {
  const [x, y, lean, hands] = flow([[0.3, [0.42, 0.906, 0, 0]], [1.1, [0.25, 0.77, 27, 0.5]], [1.9, [0, HIP.y, 6, 1]], [IN, [0, HIP.y, 6, 1]]], t);
  const yaw = lerp(90, 0, smooth(part(t, 2, 4.3)));
  const hip = V(x, y, HIP.z);
  const turned = (v: Vector3) => v.applyAxisAngle(V(0, 1, 0), rad(yaw));
  const SIDE_OF: Hold = { hand: HIP.clone().add(V(0.3, -0.12, 0.03)), pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) };
  const arm = both((s): Arm => {
    const a = arriving([[0, SIDE_OF, 0.5], [1, THIGH, 1]], hands, s, [0, 0, 0.01]);
    a.hand = turned(a.hand.sub(HIP)).add(hip);
    for (const v of [a.pole!, a.thumb!, a.over!, a.front!]) turned(v);
    return a;
  });
  return { hip, pelvis: lean, chest: lean, head: lerp(0, 4, part(t, 1, 2.6)), turn: [yaw, yaw, yaw], arm, leg: both((s, k) => swinging(k, s, t, rad(yaw))), at: resting() };
}

// ---- the arms over the top of the pad and down it, hands open under the handle, then round it
const HELD = curl.pose(DOWN).arm.L;
/** Along the forearm, and square to it: the way the handle moves. */
const FORE = HELD.hand.clone().sub(HELD.elbow!).normalize();
const LIFT = V(0, -FORE.z, FORE.y).multiplyScalar(-1);
const PALM_UP = { thumb: HELD.thumb!.clone(), over: HELD.over!.clone() };
const along60 = V(0, -Math.cos(rad(SLOPE)), Math.sin(rad(SLOPE)));
const ON: Hold = { hand: HELD.hand.clone(), pole: along60.clone(), ...PALM_UP };
const onFore = (far: number, up: number, x = 0) => HELD.elbow!.clone().addScaledVector(FORE, far).addScaledVector(LIFT, up).add(V(x, 0, 0));
const UNDER: Hold = { ...ON, hand: onFore(0.312, -0.045) };
const INSIDE: Hold = { ...ON, hand: onFore(0.2, 0.1) };
const ABOVE: Hold = { hand: V(0.2, 1.11, 0.24), pole: V(0.7, -0.6, -0.3), thumb: V(0.3, 1, 0), over: V(0.9, 0, 0.3) };
const TAKEN = 3.2;
function taking(t: number): Pose {
  if (t >= TAKEN) return rep(DOWN);
  const w = smooth(part(t, 0.3, 1.9));
  const p = sitting(both((s) => arriving([[0.2, THIGH, 1], [1, ABOVE, 1], [1.9, INSIDE, 1], [2.4, UNDER, 1], [2.75, ON, 1], [TAKEN, ON, 0]], t, s, [GIRDLE[0] * w, GIRDLE[1] * w, lerp(0.01, GIRDLE[2], w)])));
  const lean = lerp(6, LEAN, w);
  p.pelvis = p.chest = lean;
  return p;
}

// ---- what each step plays
const curling = (t: number) => rep(along([[0.3, DOWN], [0.8, 0], [2.3, 1]], t)[0]);
const lowering = (t: number) => rep(along([[0.4, 1], [3, 0]], t)[0]);
/** Leaning back takes the upper arms off the pad; then a clean rep. */
function leaning(t: number): Pose {
  const [d] = along([[0.2, 0], [1.5, 0.85], [2.5, 0.85], [3.7, 0], [3.9, 0], [5.3, 1], [5.7, 1], [8, 0]], t);
  const [back] = along([[0.6, 0], [1.8, 1], [2.1, 1], [3.1, 0]], t);
  return leant(d, back);
}
/** A moment of the rep with the body leaning back by this much, 0 to 1, and the upper arms coming off the pad with it. */
export function leant(d: number, back: number): Pose {
  const p = rep(d);
  if (!back) return p;
  const on = skeleton(p);
  for (const [k] of SIDES) { const a = p.arm[k]; a.pole = a.elbow!.clone().multiplyScalar(2).sub(on[`U${k}`].o).sub(a.hand).normalize(); a.elbow = undefined; }
  p.pelvis = lerp(LEAN, -8, back); p.chest = lerp(LEAN, -14, back);
  return p;
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.3, 0.5], [2, 0.45], [4, DOWN]], t)[0]);
const LOOK = 1;
const leaving = (t: number) => (t < LOOK + TAKEN - 0.2 ? taking(TAKEN - Math.max(0, t - LOOK)) : entering(IN - (t - LOOK - TAKEN + 0.2)));
const once = repSeconds(curl);
const turn = (t: number) => (t < once * 2 ? rep(momentAt(curl, t % once).depth) : rep(along([[0.1, 0], [0.9, DOWN]], t - once * 2)[0]));
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 6, dist: 3.2, at: [0, 0.86, 0.18] };
const ROOM: View = { az: 44, el: 12, dist: 4.6, at: [0.1, 0.86, -0.05] };
const ARMS: View = { az: 72, el: 20, dist: 2.1, at: [0, 0.95, 0.36] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, 0.3), outer(F.AL.o, 0.3)] });
const HINGE = V(0.29, ELBOW.y, ELBOW.z);

export const lesson: Lesson = {
  name: curl.name,
  lift: {
    ...curl,
    gear(m) {
      const rest = (() => { const a = Math.atan2(BAR.z - ELBOW.z, ELBOW.y - BAR.y) - rad(128); return V(-0.6, 0.9, -0.67).distanceTo(V(-0.3, ELBOW.y - Math.cos(a) * 0.12, ELBOW.z + Math.sin(a) * 0.12)); })();
      const { gear, seat, col } = machine(m, rest);
      // The seat slides on its post, and a sprung knob holds it.
      const [pad, post] = seat.children;
      const [home, foot] = [pad.position.y, post.position.y];
      const sleeve = put(box(0.1, 0.1, 0.1, m.frame, 0, 0, 0), 0, KNOB.y, KNOB.z);
      const pull = group(put(cyl(0.007, 0.09, m.steel, 'x'), -0.045, 0, 0), put(cyl(0.02, 0.035, m.steel, 'x'), 0.005, 0, 0));
      seat.add(sleeve, pull);
      const pin = pinned(m, col.frame, -1);
      return {
        ...gear,
        move(p, f, eye) { gear.move(p, f, eye); pad.position.y = home + (p.at!.seat?.y ?? 0); post.position.y = foot + (p.at!.seat?.y ?? 0); pull.position.copy(KNOB).x += p.at!.lock?.x ?? 0; pin(p.at!.pin); col.see(p.at!.pin ? V(0, 0, 1) : eye); },
      };
    },
  },
  rests: { hook: BAR, half: 0.24 },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start near the top of the stack. Weights resting, push the pin all the way in.',
      seconds: 5.8, still: 4.6, view: { az: 205, el: 15, dist: 2.3, at: [-0.46, 0.6, -0.95] }, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, -0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the seat', text: 'Pull the knob. Move the seat so your upper arms lie flat on the pad. Make sure it locks.',
      seconds: 6.2, still: 4.2, view: { az: 158, el: 20, dist: 2.7, at: [0.24, 0.55, -0.16] }, pose: setting,
      marks: (_rig, t) => (t < 1.1 ? [{ dot: KNOB.clone(), label: 'Pull the knob', side: -1, dy: 60 }] : t > 1.3 && t < 3 ? [{ arrow: [V(0.1, 0.48, -0.1), V(0.1, 0.66, -0.1)] }] : t > 3.7 ? [{ dot: KNOB.clone(), label: 'Locked', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Sit down', text: 'Sit down from the side and turn to face the pad. Put your feet flat on the floor.',
      seconds: IN + 0.9, still: IN, view: ROOM, pose: entering,
      marks: (rig, t) => (t > 4.2 ? SIDES.map(([k]): Mark => ({ dot: at(rig.F[`F${k}`], 0, -0.06, 0.06), ...(k === 'L' ? { label: 'Feet flat', side: 1, dy: 30 } : {}) })) : []),
    },
    {
      title: 'Take the handles', text: 'Lay the backs of your upper arms on the pad. Hold the handles palms up, thumbs around.',
      seconds: 5.6, still: 4.4, view: ANGLE, then: { view: ARMS, from: 1.6 }, pose: taking,
      marks: (rig, t) => (t > 3.4 ? [{ dot: rig.F.WL.o.clone(), label: 'Palms up', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Check your elbows', text: 'Match your elbows to the hinge. If too low, let go and raise the seat. If too high, lower it.',
      seconds: 6.7, still: 2, view: { az: 48, el: 18, dist: 2.3, at: [0, 0.9, 0.3] }, then: { view: { az: 90, el: 3, dist: 2.1, at: [0, 0.9, 0.3] }, from: 2.6 }, pose: () => rep(DOWN),
      marks: () => [{ line: [HINGE.clone(), V(-0.3, ELBOW.y, ELBOW.z)], dash: true }, { dot: HINGE.clone(), label: 'Hinge', side: 1, dy: 60 }, { dot: V(ELBOW.x + 0.05, ELBOW.y, ELBOW.z), label: 'Elbow', side: -1, dy: -70 }],
    },
    {
      title: 'Get set', text: 'Chest close to the pad, wrists straight. Tighten your middle. Stop for sharp elbow or arm pain.',
      seconds: 5.2, still: 3, view: SIDE, pose: (t) => ({ ...rep(DOWN), brace: smooth((t - 0.6) / 1) }),
      marks: (rig, t) => (t > 0.6 ? [{ line: [rig.F.AL.o.clone().setX(0.3), rig.F.WL.o.clone().setX(0.3)] }, { dot: rig.F.WL.o.clone().setX(0.3), label: 'Straight wrist', side: 1, dy: -110 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out. Bend your elbows to bring the handles up. Stop when your forearms are close to upright.',
      seconds: 5.6, still: 3.8, view: SIDE, pose: curling, caption: (t) => (t > 2.5 ? PAUSED : ''),
      marks: (rig, t) => { const o = outer(rig.F.WL.o, 0.3); return t > 0.9 && t < 2.1 ? [upper(rig.F), { arrow: [o, outer(curling(t + 0.35).arm.L.hand, 0.3)] }] : t > 3 ? [upper(rig.F), { dot: at(rig.F.UL, 0.03, 0.17, 0.05), label: 'Biceps', side: -1, dy: -70 }] : []; },
    },
    {
      title: 'Lower', text: 'Breathe in. Take two to three seconds. Stop just before your arms are straight, still on the pad.',
      seconds: 5.8, still: 4.2, view: SIDE, pose: lowering,
      marks: (rig, t) => [upper(rig.F), ...(t > 3.2 ? [{ dot: outer(rig.F.AL.o, 0.3), label: 'Almost straight', side: -1, dy: -110 } as Mark] : [])],
    },
    {
      title: 'Leaning back', text: 'Don’t lean back or lift your arms off the pad. Stay close to it. If you can’t, use less weight.',
      seconds: 8.2, still: 1.9, view: SIDE, pose: leaning,
      badge: (t) => (t < 3.5 ? 'Mistake' : t > 3.8 ? 'Correct' : null),
      marks: (rig) => [upper(rig.F), { line: [outer(rig.F.P.o, 0.3), outer(at(rig.F.C, 0, 0.27, 0), 0.3)] }],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Lower the handles slowly until the weights rest. Use less weight next time.',
      seconds: 5.2, still: 1.7, view: ANGLE, then: { view: { ...ANGLE, az: -36, dist: 4.2, at: [-0.2, 0.84, -0.1] }, from: 2 }, pose: stuck, badge: (t) => (t > 1.1 && t < 2.3 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3.5 ? [{ dot: V(-0.6, 0.64, -0.74), label: 'Weights down', side: 1, dy: 96 }] : []),
    },
    {
      title: 'Get out', text: 'Check that the weights rest. Then let go, slide your arms off the pad, turn to the side and stand up.',
      seconds: LOOK + TAKEN + IN - 0.1, still: 0.7, view: { ...ANGLE, az: -36, dist: 4.2, at: [-0.2, 0.84, -0.1] }, then: { view: ROOM, from: 1.2 }, pose: leaving,
      marks: (_rig, t) => (t < 1.3 ? [{ dot: V(-0.6, 0.64, -0.74), label: 'Weights down first', side: 1, dy: 96 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your elbows or arms.',
      seconds: once * 2 + 1.4, still: 2.2, view: ANGLE, pose: turn,
      caption: (t) => { if (t >= once * 2) return 'Finished? Let the weights rest'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
