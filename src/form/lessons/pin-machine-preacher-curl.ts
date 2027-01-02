import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, skeleton, toeDir, type Frames, type Pose } from '../figure';
import { box, cyl, group, put } from '../gear';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, moving, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { ELBOW, LEAN, lift as curl, machine } from '../lifts/pin-machine-preacher-curl';
import { CROUCHED, NOBODY, faced, pinned } from '../weight-pin';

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

// ---- the arms over the top of the pad and down it, hands open under the handle, then round it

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
const once = repSeconds(curl);
const turn = (t: number) => (t < once * 2 ? rep(momentAt(curl, t % once).depth) : rep(along([[0.1, 0], [0.9, DOWN]], t - once * 2)[0]));
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 6, dist: 3.2, at: [0, 0.86, 0.18] };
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
      title: 'Set the seat', text: 'Pull the knob. Move the seat so your upper arms lie flat on the pad. Make sure it locks.',
      seconds: 6.9, still: 4.2, view: { az: 158, el: 20, dist: 2.7, at: [0.24, 0.55, -0.16] }, pose: setting,
      marks: (_rig, t) => (t < 1.1 ? [{ dot: KNOB.clone(), label: 'Pull the knob', side: -1, dy: 60 }] : t > 1.3 && t < 3 ? [{ arrow: [V(0.1, 0.48, -0.1), V(0.1, 0.66, -0.1)] }] : t > 3.7 ? [{ dot: KNOB.clone(), label: 'Locked', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Check your elbows', text: 'Your elbows should match the hinge. If they sit too low, raise the seat. If they sit too high, lower it.',
      seconds: 6.7, still: 2, view: { az: 48, el: 18, dist: 2.3, at: [0, 0.9, 0.3] }, then: { view: { az: 90, el: 3, dist: 2.1, at: [0, 0.9, 0.3] }, from: 2.6 }, pose: () => rep(DOWN),
      marks: () => [{ line: [HINGE.clone(), V(-0.3, ELBOW.y, ELBOW.z)], dash: true }, { dot: HINGE.clone(), label: 'Hinge', side: 1, dy: 60 }, { dot: V(ELBOW.x + 0.05, ELBOW.y, ELBOW.z), label: 'Elbow', side: -1, dy: -70 }],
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
      title: 'Your turn', text: 'Follow along at this pace. Stop if you feel pain in your elbows or arms.',
      seconds: once * 2 + 2.4, still: 2.2, view: ANGLE, pose: turn,
      caption: (t) => { if (t >= once * 2) return 'Done or stuck? Lower slowly, let the weights rest'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
