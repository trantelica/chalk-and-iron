import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, type Frames, type Leg, type Pose } from '../figure';
import { box, cyl, group, put, type Gear, type Materials } from '../gear';
import { arriving, legMachine, lifterOn, pinOf, rollerAt, type Hold, type LegMachine } from '../leg-machine';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as curl } from '../lifts/pin-machine-seated-leg-curl';
import { legSeat, levelLeg } from '../sit';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const HIP = legSeat(0.6);
/** The shin's angle with the weights down, and at each end of a rep: the weights never touch down between reps. */
const REST = 82;
const [LONG, BENT] = [75, -6];
const MACHINE: LegMachine = { hip: HIP, grip: V(0.29, 0, 0.1), down: 0.31, front: -0.091, tie: 150, rest: REST };
const me = lifterOn(MACHINE);

// ---- the thigh pad: it swings on a pin at the right, straight up (1) or down across the thighs (0), and a knob locks it
const HINGE = V(-0.232, HIP.y + 0.124, HIP.z + 0.31);
/** Where the left hand holds its free end, and how far the knob stands out before it is pushed home. */
const END = 0.5;
const KNOB_OUT = 0.035;
const UP = 88;
const KNOB = V(-0.045, 0, 0.045);
const swungTo = (open: number, along: number) => { const a = rad(UP * open); return HINGE.clone().add(V(Math.cos(a) * along, Math.sin(a) * along, 0)); };
function machine(m: Materials): Gear {
  const g = legMachine(m, MACHINE);
  g.parts.frame.add(box(0.27, 0.05, 0.05, m.frame, -0.13, HIP.y - 0.2, HIP.z + 0.22), box(0.03, 0.05, 0.12, m.frame, -0.232, HIP.y - 0.2, HIP.z + 0.27), box(0.03, 0.34, 0.05, m.frame, -0.232, HIP.y - 0.05, HIP.z + 0.31), put(cyl(0.032, 0.05, m.iron, 'z', 20), ...HINGE.toArray()));
  const pad = group(put(cyl(0.045, 0.4, m.pad, 'x', 24), 0.232, 0, 0), put(cyl(0.014, 0.56, m.steel, 'x', 12), 0.28, 0, 0));
  pad.position.copy(HINGE);
  const knob = group(put(cyl(0.007, 0.05, m.steel, 'z'), 0, 0, 0.01), put(cyl(0.017, 0.03, m.steel, 'z'), 0, 0, 0.045));
  return {
    root: group(g.root, pad, knob), parts: { ...g.parts, 'thigh pad': pad },
    move(p, F, eye) {
      g.move(p, F, eye);
      pad.rotation.z = rad(UP * (p.at!.gate?.x ?? 0));
      knob.position.copy(HINGE).add(V(KNOB.x, 0, KNOB_OUT * (p.at!.knob?.x ?? 0)));
    },
  };
}

// ---- in: sitting with the pad up, one leg over the roller, then the other, then the pad comes down
const OVER_ROLLER = levelLeg(HIP, 1, REST);
/** One leg: hanging from the seat (0), or lying on the roller (1). The knee comes up first, so the heel clears the roller. */
function crossing(s: number, u: number): Leg {
  if (u >= 1) return levelLeg(HIP, s, REST);
  const hang = levelLeg(HIP, s, -8);
  if (u <= 0) return hang;
  const e = OVER_ROLLER.ankle;
  const [y, z, tip] = flow([[0, [hang.ankle.y, hang.ankle.z, -8]], [0.3, [0.5, 0.15, 5]], [0.58, [0.78, 0.25, 40]], [0.8, [0.79, 0.47, 66]], [1, [e.y, e.z, REST]]], u);
  const a = rad(tip);
  return { ankle: V(s * 0.1, y, z), pole: V(0, 1, 0.3), toe: V(0, Math.sin(a), Math.cos(a)), sole: V(0, Math.cos(a), -Math.sin(a)) };
}
/** Sitting with the weights down: each leg, the lean, and the pad straight up. */
function seated(l: number, r: number, lean = -12, hands = 1): Pose {
  const p = me.sitting({ L: crossing(1, l), R: crossing(-1, r) }, lean, hands);
  p.at!.gate = V(1, 0, 0);
  p.at!.knob = V(1, 0, 0);
  return p;
}
const { THIGH, OVER, BESIDE, ON } = me.holds;
const entering = (t: number) => seated(smooth(part(t, 0.5, 3)), smooth(part(t, 3.3, 5.8)), -12, 1);
/** The left hand brings the pad down, the right pushes the knob in, and both go to the handles. */
const DOWN = 2.75;
const LOCKED = 3.6;
const CLOSED = 5.2;
const grab = (open: number): Hold => ({ hand: swungTo(open, END), pole: V(0.6, -0.9, -0.2), thumb: V(-Math.cos(rad(UP * open)), -Math.sin(rad(UP * open)), 0), over: V(0, 0.2, -1) });
const atKnob = (out: number): Hold => { const k = HINGE.clone().add(V(KNOB.x - 0.005, 0, 0.055 + KNOB_OUT * out)); return { hand: k.setX(-k.x), pole: V(0.7, -0.8, -0.2), thumb: V(0, 0, 1), over: V(1, 0.2, 0) }; };
function closing(t: number): Pose {
  const open = 1 - along([[1.15, 0], [DOWN, 1]], t)[0];
  const out = 1 - along([[3.1, 0], [LOCKED, 1]], t)[0];
  const back = along([[0, 0], [0.7, 1], [LOCKED, 1], [CLOSED, 0]], t)[0];
  const p = seated(1, 1, lerp(-12, 6, back));
  p.head = 4 * back - 2;
  const l = part(t, 0, 1.15);
  p.arm.L = t < 1.15 ? arriving([[0, ON, 0], [0.2, BESIDE, 1], [0.55, OVER, 1], [1, grab(1), 0]], l, 1) : t < DOWN + 0.2 ? arriving([[0, grab(open), 0], [1, grab(open), 0]], 0, 1) : arriving([[DOWN + 0.2, grab(0), 0], [DOWN + 0.6, { ...OVER, hand: OVER.hand.clone().add(V(0.06, 0.04, 0.1)) }, 1], [CLOSED - 0.6, BESIDE, 1], [CLOSED - 0.2, ON, 0]], t, 1);
  p.arm.R = t < 3.1 ? arriving([[1.8, ON, 0], [2, BESIDE, 1], [2.5, OVER, 1], [3, atKnob(1), 0.3]], t, -1) : t < LOCKED + 0.1 ? arriving([[0, atKnob(out), 0.3], [1, atKnob(out), 0.3]], 0, -1) : arriving([[LOCKED + 0.1, atKnob(0), 0.3], [LOCKED + 0.6, OVER, 1], [CLOSED - 0.4, BESIDE, 1], [CLOSED, ON, 0]], t, -1);
  p.at!.gate = V(open, 0, 0);
  p.at!.knob = V(out, 0, 0);
  return p;
}
const IN_PLACE = () => me.sitting(both((s) => levelLeg(HIP, s, REST)));
const rep = (d: number) => me.at(lerp(LONG, BENT, d));
/** The weights down first, then the knob out and the pad up. */
const SET = 1.5;
const OPENED = SET + CLOSED;
const OUT = OPENED + 4;
function leaving(t: number): Pose {
  if (t < SET) return me.at(along([[0.3, LONG], [SET - 0.2, REST]], t)[0]);
  return t < OPENED ? closing(OPENED - t) : seated(1 - smooth(part(t, OPENED + 2, OUT)), 1 - smooth(part(t, OPENED, OPENED + 2)), -12, 1);
}
/** The back arches and the hips slide forward with the pull; then a clean rep. */
function arching(t: number): Pose {
  const [d, much] = along([[0.3, 0, 0], [1.5, 1, 1], [1.9, 1, 1], [3, 0, 0], [3.6, 0, 0], [5.1, 1, 0], [5.4, 1, 0], [7.6, 0, 0]], t);
  const p = rep(d);
  if (much) { p.pelvis += 20 * much; p.chest -= 8 * much; p.head += 4 * much; for (const [k, s] of SIDES) { p.arm[k].elbow = undefined; p.arm[k].pole = V(s * 0.5, 0, -1); } }
  return p;
}
const stuck = (t: number) => me.at(along([[0.2, LONG], [1.3, 34], [2, 40], [4, LONG], [4.6, REST]], t)[0]);

const once = repSeconds(curl);
const turn = (t: number) => (t < once * 2 ? rep(momentAt(curl, t % once).depth) : me.at(along([[0.1, LONG], [1, REST]], t - once * 2)[0]));
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 6, dist: 3.9, at: [0, 0.74, 0.1] };
const LEGS: View = { az: 84, el: 4, dist: 2.5, at: [0, 0.62, 0.32] };
const KNEE = V(0, HIP.y, HIP.z + 0.42);
const path = (F: Frames, by: number): Mark[] => SIDES.map(([k]) => { const f = F[`F${k}`]; const from = at(f, 0, 0, 0.03); return { arrow: [from, from.clone().addScaledVector(f.z, by)] }; });
const across = (v: Vector3): Mark => ({ line: [v.clone().setX(0.24), v.clone().setX(-0.3)], dash: true });

export const lesson: Lesson = {
  name: curl.name,
  lift: { ...curl, gear: machine },
  rests: { legs: MACHINE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. Push the pin all the way in, under a light plate.',
      seconds: 5, still: 4.6, view: { az: 205, el: 15, dist: 2.3, at: [-0.5, 0.6, -0.85] }, pose: me.picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: pinOf(HIP).add(V(0.02, 0, -0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the back pad', text: 'Move the back pad so your knees will line up with the machine’s hinge. Make sure it locks.',
      seconds: 5.8, still: 4.2, view: { az: 140, el: 22, dist: 2.9, at: [0.25, 0.68, -0.4] }, pose: me.setting,
      marks: (_rig, t) => (t > 3.5 ? [{ dot: me.locked.clone(), label: 'Locked', side: 1, dy: 50 }] : t > 1.2 && t < 3 ? [{ arrow: [V(0.2, 1.34, HIP.z - 0.36), V(0.2, 1.34, HIP.z - 0.2)] }] : []),
    },
    {
      title: 'Get in', text: 'Sit down with the thigh pad up out of the way. Lift one leg at a time over the roller.',
      seconds: 6.4, still: 2.2, view: { ...ANGLE, az: 64 }, pose: entering,
    },
    {
      title: 'Check your legs', text: 'Your knees line up with the hinge. The roller sits behind your lower calves. If not, adjust the machine.',
      seconds: 6.2, still: 2, view: { az: 318, el: 16, dist: 2.7, at: [-0.05, 0.62, 0.2] }, then: { view: LEGS, from: 3 }, pose: () => seated(1, 1, -12, 1),
      marks: (_rig, t) => (t < 3.2 ? [across(KNEE), { dot: KNEE.clone().setX(-0.3), label: 'Hinge', side: -1, dy: 56 }] : t > 4 ? [{ dot: rollerAt(MACHINE, REST).setX(0.2), label: 'Behind your calves', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Lower the thigh pad', text: 'Bring it down until it’s snug just above your knees. Lock it, then sit back and hold the handles.',
      seconds: 6, still: 4, view: { az: 30, el: 20, dist: 3, at: [0, 0.86, 0] }, pose: closing,
      marks: (_rig, t) => (t > LOCKED - 0.1 && t < CLOSED ? [{ dot: HINGE.clone().add(V(KNOB.x, 0, 0.06)), label: 'Locked', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out. Pull the roller down and back until your knees are bent about square. Hold briefly.',
      seconds: 6.4, still: 4.6, view: SIDE, pose: (t) => me.at(along([[0.3, REST], [0.9, LONG], [2.5, BENT]], t)[0]), caption: (t) => (t > 3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.5 && t < 2.3 ? path(rig.F, -0.2) : t > 3 ? [{ line: [outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2), outer(rig.F.FL.o, 0.2)] }] : []),
    },
    {
      title: 'Return', text: 'Breathe in. Take two to three seconds, until your legs are almost straight. Don’t let the weight pull them up.',
      seconds: 6.6, still: 4, view: SIDE, pose: (t) => rep(along([[0.4, 1], [2.9, 0]], t)[0]),
      marks: (rig, t) => (t > 0.5 && t < 2.6 ? path(rig.F, 0.2) : t > 3.1 ? [{ dot: outer(rig.F.SL.o, 0.18), label: 'Almost straight', side: -1, dy: 56 }] : []),
    },
    {
      title: 'Arching your back', text: 'Don’t arch your back to pull harder. Keep your hips and back on the pads. If you can’t, use less weight.',
      seconds: 7.8, still: 1.7, view: SIDE, pose: arching,
      badge: (t) => (t > 0.5 && t < 3.1 ? 'Mistake' : t > 3.5 ? 'Correct' : null),
      marks: (rig, t) => [{ line: [outer(rig.F.P.o, 0.24), outer(rig.F.C.o, 0.24), outer(at(rig.F.C, 0, 0.27, 0), 0.24)] }, { ring: outer(rig.F.C.o, 0.24), r: 0.09, bad: t < 3.1 }],
    },
    {
      title: 'Get out', text: 'Let the weights rest first. Then unlock the pad, lift it, and take your legs off one at a time.',
      seconds: OUT, still: 1.4, view: { ...ANGLE, az: -38, dist: 4.1 }, then: { view: { ...ANGLE, az: 30 }, from: 1.8 }, pose: leaving,
      marks: (_rig, t) => (t > 0.9 && t < 2.1 ? [{ dot: V(-0.64, 0.64, HIP.z - 0.44), label: 'Weights down first', side: 1, dy: 96 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Let your legs rise slowly until the weights rest. Use less weight next time.',
      seconds: 5.8, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1.1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain behind your knees or in your thighs.',
      seconds: once * 2 + 2, still: 1.8, view: ANGLE, pose: turn,
      caption: (t) => { if (t >= once * 2) return 'Finished? Let the weights rest'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
