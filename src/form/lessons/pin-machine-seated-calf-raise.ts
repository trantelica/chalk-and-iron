import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, type Arm, type Frames, type Leg, type Pose, type Side } from '../figure';
import { box, cyl, group, put } from '../gear';
import { arriving, type Hold } from '../leg-machine';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { DEEP, GIRDLE, HIGH, HIP, LEAN, PIVOT, REACH, STEP, foot, lift as raise, machine, padAt, padOn, seated } from '../lifts/pin-machine-seated-calf-raise';
import { choosing, pinned } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** How low the heels are when the weights rest, a little below the lowest point of a rep, and where the pad's arm is then. */
const REST = -18;
const DOWN = padOn(REST);
/** How far up the pad starts on its post, and how far its knob comes out. */
const PAD_UP = 0.12;
const KNOB_OUT = 0.035;
/** On the pad's arm, seen from where it turns: the grip on top of the post, and the knob on its sleeve. */
const GRIP = V(0, 0.38, -REACH);
const KNOB = V(0, 0.21, -REACH - 0.1);
const onArm = (v: Vector3, turn: number) => v.clone().applyAxisAngle(V(1, 0, 0), turn).add(PIVOT);

/** Where everything is with the weights down and the hands free. `up` is how far the pad is from its place on the post. */
const resting = (up = 0, out = 0): Record<string, Vector3> => ({ pad: padAt(DOWN), sat: V(0, 0, 0), free: V(0, 0, 0), up: V(0, up, 0), lock: V(0, 0, out) });
/** In the rep: the heels this high, the pad on the thighs, both hands on the handles. */
function working(heel: number, lean = LEAN): Pose {
  const p = seated(heel, lean);
  p.at!.sat = V(0, 0, 0);
  return p;
}

// ---- the hands: on the thighs, on the grip of the post and its knob, and on the handles
const THIGH: Hold = { hand: HIP.clone().add(V(0.1, 0.1, 0.2)), pole: V(0.7, 0.1, -1), thumb: V(-1, 0.1, 0.35), over: V(0, 1, 0.1) };
const held = working(REST).arm.L;
const ON: Hold = { hand: held.hand, pole: V(0.6, -1, -0.2), thumb: held.thumb, over: V(1, 0, 0) };
const BESIDE: Hold = { ...ON, hand: held.hand.clone().add(V(0.06, 0.01, -0.01)) };
/** Written as if for the left arm: the right one mirrors it. */
const topGrip = (up: number): Hold => ({ hand: onArm(GRIP.clone().add(V(0.03, up, 0)), DOWN), pole: V(0.8, -0.8, -0.2), thumb: V(-1, 0, 0), over: V(0, 0.9, -0.5) });
const atKnob = (out: number): Hold => ({ hand: onArm(KNOB.clone().add(V(0, 0, -KNOB_OUT * out)), DOWN), pole: V(0.8, -0.7, -0.4), thumb: V(-0.1, 1, 0), over: V(0.9, 0.2, 0.2) });

/** Sitting with the weights down: heels this high, the pad this far up, and each arm. */
const sitting = (heel: number, arm: Pose['arm'], up: number, out = 0, lean = LEAN): Pose => ({ hip: HIP.clone(), pelvis: lean, chest: lean, head: 4, arm, leg: both((s) => foot(s, heel)), at: resting(up, out) });
const onThighs = (): Pose['arm'] => both((s) => arriving([[0, THIGH, 1], [1, THIGH, 1]], 0, s, GIRDLE));

// ---- first the pin, crouched behind the stack
const PIN = V(0, 0.52, 1.155);
const picking = (t: number): Pose => { const p = choosing(t, PIN, -1); p.at = { ...p.at, ...resting(PAD_UP) }; return p; };

// ---- sitting down sideways from the left, then the legs in under the raised pad
const ASIDE = 0.43;
const IN = 5;
type Spot = [at: Vector3, toe: Vector3];
const WAY: Record<Side, [from: number, to: number, mid: Spot]> = {
  R: [2.2, 3.7, [V(0.2, 0.24, 0.06), V(0.75, 0.1, 0.65)]],
  L: [3.1, 4.7, [V(0.34, 0.23, -0.1), V(0.7, 0.1, 0.7)]],
};
function swinging(k: Side, s: 1 | -1, t: number, yaw: number): Leg {
  const end = foot(s, 0);
  const [from, to, mid] = WAY[k];
  if (t >= to) return end;
  const n = flow([[from, [ASIDE, 0.08, HIP.z - 0.1 * s, 1, 0, 0]], [(from + to) / 2, [...mid[0].toArray(), ...mid[1].toArray()]], [to, [...end.ankle.toArray(), ...end.toe.toArray()]]], t);
  const toe = V(n[3], n[4], n[5]).normalize();
  const side = V(0, 1, 0).cross(toe).normalize();
  // Until the foot is on the step the knee points the way the lifter faces.
  const u = smooth(part(t, from, to));
  return { ankle: V(n[0], n[1], n[2]), toe, sole: toe.clone().cross(side), pole: V(Math.sin(yaw), lerp(0.25, 1, u), Math.cos(yaw)).lerp(end.pole!, u) };
}
/** From standing beside the seat to sitting with both feet on the step, heels level. */
function entering(t: number): Pose {
  if (t >= IN) return sitting(0, onThighs(), PAD_UP);
  const [x, y, lean, hands] = flow([[0.3, [0.42, 0.906, 0, 0]], [1.1, [0.25, 0.77, 27, 0.5]], [1.9, [0, HIP.y, 8, 1]], [2.6, [0, HIP.y, LEAN, 1]]], t);
  const yaw = lerp(90, 0, smooth(part(t, 2.1, 4.7)));
  const hip = V(x, y, HIP.z);
  const turned = (v: Vector3) => v.applyAxisAngle(V(0, 1, 0), rad(yaw));
  const SIDE_OF: Hold = { hand: HIP.clone().add(V(0.3, -0.12, 0.03)), pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) };
  const arm = both((s): Arm => {
    const a = arriving([[0, SIDE_OF, 0.5], [1, THIGH, 1]], hands, s, GIRDLE);
    a.hand = turned(a.hand.sub(HIP)).add(hip);
    for (const v of [a.pole!, a.thumb!, a.over!, a.front!]) turned(v);
    return a;
  });
  return { hip, pelvis: lean, chest: lean, head: lerp(0, 4, part(t, 1, 2.6)), turn: [yaw, yaw, yaw], arm, leg: both((s, k) => swinging(k, s, t, rad(yaw))), at: resting(PAD_UP) };
}

// ---- what each step plays
/** Both feet wait on the step, then the heels sink as low as they go. */
const placing = (t: number) => sitting(along([[2.8, 0], [4.4, REST]], t)[0], onThighs(), PAD_UP);
/** From a hold to somewhere else, the hand open all the way. */
const letGo = (from: Hold, to: Hold, u: number, s: 1 | -1) => arriving([[0, from, 0], [0.2, { ...from, hand: from.hand.clone().add(V(0.05, 0.05, -0.05)) }, 1], [1, to, 1]], u, s, [0, 0, lerp(0.02, 0.015, u)]);
/** Knob out, pad down onto the thighs, knob in, and a pull to check. */
function setting(t: number): Pose {
  const [out, up, tug] = along([[1.5, 0, 1, 0], [1.9, 1, 1, 0], [2.2, 1, 1, 0], [3.5, 1, 0, 0], [3.7, 1, 0, 0], [4.1, 0, 0, 0], [4.8, 0, 0, 0], [5.2, 0, 0, 1], [5.6, 0, 0, 0.2], [6, 0, 0, 1], [6.5, 0, 0, 0]], t);
  const u = part(t, 0.2, 1.3);
  const reach = (to: Hold, s: 1 | -1) => arriving([[0, THIGH, 1], [0.8, { ...to, hand: to.hand.clone().add(V(0.05, 0.05, -0.05)) }, 1], [1, to, 0]], u, s, [0, 0, 0.02]);
  // The knob is let go once it is home, so that it can be seen.
  const gone = part(t, 4.1, 4.9);
  return sitting(REST, { L: reach(topGrip(PAD_UP * up), 1), R: gone > 0 ? letGo(atKnob(0), THIGH, gone, -1) : reach(atKnob(out), -1) }, PAD_UP * up, KNOB_OUT * out, LEAN - 7 * tug);
}
/** From the post, and the knob or the thigh, (0) to the handles (1). */
function toHandles(u: number, right: Hold): Pose {
  if (u >= 1) { const p = working(REST); p.at = { ...p.at, sat: V(0, 0, 0) }; return p; }
  const from = (to: Hold, s: 1 | -1) => arriving([[0, to, to === THIGH ? 1 : 0], [0.2, { ...to, hand: to.hand.clone().add(V(0.05, 0.04, -0.04)) }, 1], [0.8, BESIDE, 1], [1, ON, 0]], u, s, [0, 0, lerp(0.02, 0.015, u)]);
  return sitting(REST, { L: from(topGrip(0), 1), R: from(right, -1) }, 0);
}
const HOLDS = 1.5;
const taking = (t: number) => (t < HOLDS ? toHandles(part(t, 0.2, HOLDS), THIGH) : working(along([[2.1, REST], [3.5, 0]], t)[0]));
const lowering = (t: number) => working(along([[0.4, 0], [2.6, DEEP]], t)[0]);
const raising = (t: number) => working(along([[0.5, DEEP], [2.1, HIGH]], t)[0]);
/** Down first; then a heave with the back and arms; then a clean rep. */
function rocking(t: number): Pose {
  const [heel, lean] = along([[0.1, HIGH, LEAN], [1.8, DEEP, LEAN], [2.1, DEEP, LEAN + 5], [3, 14, -12], [3.5, 14, -12], [4.5, DEEP, LEAN], [4.9, DEEP, LEAN], [6.2, HIGH, LEAN], [6.6, HIGH, LEAN], [8.6, DEEP, LEAN]], t);
  return working(heel, lean);
}
const stuck = (t: number) => working(along([[0.2, DEEP], [1.3, 9], [2.1, 7], [3.9, REST]], t)[0]);
/** Hands to the post and the knob, pad up, locked; heels level, legs out, and up. */
const OPEN = 3.6;
function leaving(t: number): Pose {
  if (t < 1.1) return toHandles(1 - part(t, 0.1, 1.1), atKnob(0));
  if (t < OPEN) { const [out, up] = along([[1.1, 0, 0], [1.4, 1, 0], [1.5, 1, 0], [2.5, 1, 1], [2.6, 1, 1], [2.9, 0, 1]], t); const back = part(t, 2.9, OPEN); return sitting(lerp(REST, 0, smooth(part(t, 2.7, OPEN))), { L: letGo(topGrip(PAD_UP * up), THIGH, back, 1), R: letGo(atKnob(out), THIGH, back, -1) }, PAD_UP * up, KNOB_OUT * out); }
  return entering(IN - (t - OPEN));
}

const once = repSeconds(raise);
const turn = (t: number) => (t < once * 2 ? working(lerp(DEEP, HIGH, momentAt(raise, t % once).depth)) : working(along([[0.1, DEEP], [0.9, REST]], t - once * 2)[0]));
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...raise.view };
const SIDE: View = { az: 90, el: 6, dist: 3.7, at: [0, 0.72, 0.15] };
const CLOSE: View = { az: 98, el: 10, dist: 1.7, at: [0, 0.38, 0.12] };
const PADS: View = { az: -72, el: 20, dist: 2, at: [0, 0.84, 0] };
const heels = (F: Frames, by: number): Mark[] => SIDES.map(([k, s]) => { const from = at(F[`F${k}`], s * 0.03, -0.02, -0.06); return { arrow: [from, from.clone().add(V(0, by, 0))] }; });
const trunk = (F: Frames): Mark => ({ line: [outer(F.P.o, 0.22), outer(at(F.C, 0, 0.27, 0), 0.22)] });
const EDGE: Mark = { line: [V(-0.25, STEP, 0.203), V(0.25, STEP, 0.203)], dash: true };
const STACK = V(0.15, 0.6, 1.1);
/** Where the lifted plates come down on the rest. */
const GAP = V(0.14, 0.495, 1.045);
/** Around the part of the shoe that the step holds up. */
const underfoot = (F: Frames): Mark[] => SIDES.map(([k]) => ({ line: [[-0.05, 0.095], [0.05, 0.095], [0.045, 0.17], [-0.045, 0.17], [-0.05, 0.095]].map(([x, z]) => at(F[`F${k}`], x, -0.01, z)) }));

export const lesson: Lesson = {
  name: raise.name,
  lift: {
    ...raise,
    gear(m) {
      const g = machine(m, DOWN);
      const { 'thigh pad': lever, column } = g.parts;
      // The pad rides on a post in a sleeve at the end of its arm, and a sprung knob holds it.
      const cushion = lever.children[1];
      const pad = group(cushion, box(0.026, 0.36, 0.026, m.steel, 0, 0.2, -REACH), put(cyl(0.0155, 0.17, m.steel, 'x', 16), 0, GRIP.y, GRIP.z));
      const knob = group(put(cyl(0.007, 0.07, m.steel, 'z'), 0, 0, 0.035), put(cyl(0.018, 0.03, m.steel, 'z'), 0, 0, 0));
      lever.add(pad, knob, box(0.055, 0.08, 0.055, m.frame, 0, KNOB.y, -REACH), box(0.05, 0.2, 0.03, m.frame, 0, 0.15, -REACH + 0.075), box(0.05, 0.03, 0.06, m.frame, 0, KNOB.y, -REACH + 0.05));
      const pin = pinned(m, column, -1);
      return {
        ...g,
        move(p, f, eye) {
          g.move(p, f, p.at!.pin ? V(0, 0, -1) : eye);
          pad.position.y = p.at!.up?.y ?? 0;
          knob.position.copy(KNOB).z -= p.at!.lock?.z ?? 0;
          pin(p.at!.pin);
        },
      };
    },
  },
  rests: { lap: { pivot: PIVOT, reach: REACH, down: DOWN, grip: V(0.13, 0.13, 0.56), step: { top: STEP, back: 0.203, front: 0.423, half: 0.25 } } },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. With the weights resting, push the pin all the way in.',
      seconds: 5.2, still: 4.6, view: { az: 67, el: 14, dist: 2.3, at: [-0.05, 0.62, PIN.z + 0.12] }, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, 0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Sit down', text: 'Pad low? Pull the knob and lift it. Sit, then swing your legs in, one at a time.',
      seconds: 6, still: 3.4, view: { az: 52, el: 16, dist: 4.1, at: [0.08, 0.72, 0.1] }, pose: entering,
      marks: (_rig, t) => (t < 1.9 ? [{ dot: padAt(DOWN).add(V(0.1, PAD_UP, 0)), label: 'Raised, locked', side: -1, dy: -60 }] : []),
    },
    {
      title: 'Place your feet', text: 'Balls of your feet on the step, hip-width apart, toes forward. Now let your heels sink.',
      seconds: 5.6, still: 2, view: { ...CLOSE, az: 62, el: 30 }, pose: placing,
      marks: (rig, t) => (t > 0.5 && t < 2.8 ? [EDGE, ...underfoot(rig.F), { dot: at(rig.F.FL, 0.045, -0.02, 0.12), label: 'Ball on the step', side: -1, dy: 60 }, { dot: at(rig.F.FL, 0.03, -0.04, -0.06), label: 'Heel free', side: 1, dy: 40 }] : t < 4.4 ? heels(rig.F, -0.09) : []),
    },
    {
      title: 'Set the pad', text: 'Hold the pad and pull the knob. Lower it snugly above your knees. Let it lock, then tug the pad up.',
      seconds: 6.8, still: 4.4, view: PADS, pose: setting,
      marks: (rig, t) => (t > 1.3 && t < 2.1 ? [{ dot: onArm(KNOB, DOWN), label: 'Pull the knob', side: -1, dy: -60 }] : t > 2.2 && t < 3.5 ? [{ arrow: [onArm(V(-0.16, 0.16, -REACH), DOWN), onArm(V(-0.16, 0.04, -REACH), DOWN)] }] : t > 4.5 ? [...(t > 4.9 && t < 6.5 ? [{ arrow: [onArm(GRIP, DOWN).add(V(0, 0.05, 0)), onArm(GRIP, DOWN).add(V(0, 0.17, 0))] as [Vector3, Vector3] }] : []), { dot: onArm(KNOB, DOWN), label: 'Locked', side: -1, dy: -60 }, { dot: at(rig.F.TR, 0.05, 0.37, 0.05), label: 'Above your knees', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Lift the weight', text: 'Hold the handles, then raise your heels to lift the weight. Has yours a safety stop? Ask how it works.',
      seconds: 6.4, still: 4, view: ANGLE, pose: taking,
      marks: (rig, t) => (t > 2.1 && t < 3.6 ? [...heels(rig.F, 0.1), { arrow: [STACK.clone(), STACK.clone().add(V(0, 0.12, 0))] }] : []),
    },
    {
      title: 'Lower your heels', text: 'Breathe in. Take two to three seconds, until you feel a mild stretch. Don’t bounce.',
      seconds: 5.6, still: 3.6, view: CLOSE, pose: lowering,
      marks: (rig, t) => [EDGE, ...(t > 0.2 && t < 2.5 ? heels(rig.F, -0.09) : t > 2.9 ? [{ dot: at(rig.F.SL, 0.05, 0.25, -0.06), label: 'Mild stretch', side: 1 as const, dy: -40 }] : [])],
    },
    {
      title: 'Raise', text: 'Breathe out. Push through the balls of your feet and lift your heels high. Don’t pull with your arms.',
      seconds: 5.9, still: 3.2, view: CLOSE, then: { view: SIDE, from: 3.8 }, pose: raising, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => [EDGE, ...(t > 0.3 && t < 2 ? heels(rig.F, 0.11) : t > 2.3 && t < 3.8 ? [{ dot: at(rig.F.SL, 0.05, 0.2, -0.065), label: 'Calves', side: 1 as const, dy: -40 }] : [])],
    },
    {
      title: 'Rocking back', text: 'Don’t pull on the handles or rock back. Sit tall and still. If you can’t, use less weight.',
      seconds: 8.8, still: 3.2, view: SIDE, pose: rocking,
      badge: (t) => (t > 1.9 && t < 4.4 ? 'Mistake' : t > 4.8 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F)],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Slowly lower your heels until the weights rest. If you can’t, stay seated and call for help.',
      seconds: 5.9, still: 1.8, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3.9 ? [{ dot: GAP.clone(), label: 'Weights down', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Get out', text: 'With the weights resting, pull the knob and raise the pad. Let it lock. Then bring your legs out and stand up.',
      seconds: OPEN + IN + 0.2, still: 2.8, view: { ...PADS, dist: 2.4 }, then: { view: { az: -6, el: 20, dist: 4.3, at: [0.08, 0.72, 0.1] }, from: 3.2 }, pose: leaving,
      marks: (_rig, t) => (t > 1.5 && t < 2.5 ? [{ arrow: [onArm(V(-0.16, 0.04, -REACH), DOWN), onArm(V(-0.16, 0.16, -REACH), DOWN)] }] : t > 2.9 && t < 3.8 ? [{ dot: onArm(KNOB, DOWN), label: 'Locked', side: -1, dy: -60 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your heel or the back of your ankle.',
      seconds: once * 2 + 1.9, still: 1.5, view: ANGLE, pose: turn,
      caption: (t) => { if (t >= once * 2) return 'Finished? Let the weights rest'; const p = raise.phases[momentAt(raise, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
