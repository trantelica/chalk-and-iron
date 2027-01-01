import { LEN, SIDES, V, at, both, lerp, type Frames, type Pose } from '../figure';
import { legMachine, lifterOn, pinOf, rollerAt, turnedOnSeat, type LegMachine } from '../leg-machine';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as extension } from '../lifts/pin-machine-leg-extension';
import { legSeat, levelLeg } from '../sit';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const HIP = legSeat(0.56);
/** The shin's angle with the weights down, and at each end of a rep: the weights never touch down between reps. */
const REST = -12;
const [LOW, HIGH] = [-4, 80];
const MACHINE: LegMachine = { hip: HIP, grip: V(0.29, 0, 0.1), down: 0.33, front: 0.083, tie: 0, rest: REST };
const me = lifterOn(MACHINE);
const rep = (d: number) => me.at(lerp(LOW, HIGH, d));

// ---- in: turned a little to the left with the shins tucked back, round to the front, shins up to the roller, hands to the handles
const TURNED = 34;
const TUCKED = -34;
const IN = 4.8;
function entering(t: number): Pose {
  const [turn, shin] = along([[0.5, TURNED, TUCKED], [2.2, 0, TUCKED], [3.2, 0, REST]], t);
  const back = smooth(part(t, 2, 3.4));
  return turnedOnSeat(me.sitting(both((s) => levelLeg(HIP, s, shin)), lerp(-2, -12, back), part(t, 2.8, IN)), HIP, turn);
}
const IN_PLACE = () => me.sitting(both((s) => levelLeg(HIP, s, REST)));
/** From the roller at rest up to where the reps start. */
const DOWN = 1.9;
const leaving = (t: number) => (t < DOWN ? me.at(along([[0.3, LOW], [DOWN - 0.3, REST]], t)[0]) : entering(IN - (t - DOWN)));
/** Kicking, with the hips coming up off the seat; then a clean rep. */
function kicking(t: number): Pose {
  const [d, up] = along([[0.3, 0, 0], [1.1, 1, 1], [1.5, 1, 1], [2.6, 0, 0], [3.3, 0, 0], [4.8, 1, 0], [5.1, 1, 0], [7.2, 0, 0]], t);
  const p = rep(d);
  if (up) {
    // The hips tip up and forward; the shoulders stay on the pad and the knees on their line.
    const { knee } = p.leg.L;
    p.hip.y += 0.075 * up;
    p.hip.z = knee!.z - Math.sqrt(LEN.thigh ** 2 - (p.hip.y - knee!.y) ** 2);
    p.pelvis -= 13 * up;
    p.chest += 2 * up;
    const { arm } = rep(d);
    for (const [k, s] of SIDES) { p.arm[k] = { ...arm[k], elbow: undefined, pole: V(s * 0.5, 0, -1) }; }
  }
  return p;
}
const stuck = (t: number) => me.at(along([[0.2, LOW], [1.3, 44], [2, 38], [4, LOW], [4.6, REST]], t)[0]);

const once = repSeconds(extension);
const turn = (t: number) => (t < once * 2 ? rep(momentAt(extension, t % once).depth) : me.at(along([[0.1, LOW], [1, REST]], t - once * 2)[0]));
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...extension.view };
const SIDE: View = { az: 90, el: 6, dist: 3.7, at: [0, 0.72, 0.05] };
const LEGS: View = { az: 82, el: 8, dist: 2.4, at: [0, 0.56, 0.24] };
const KNEE = V(0, HIP.y, HIP.z + 0.42);
const path = (F: Frames, by: number): Mark[] => SIDES.map(([k]) => { const f = F[`F${k}`]; const from = at(f, 0, 0, 0.03); return { arrow: [from, from.clone().addScaledVector(f.z, by)] }; });

export const lesson: Lesson = {
  name: extension.name,
  lift: { ...extension, gear: (m) => legMachine(m, MACHINE) },
  rests: { legs: MACHINE },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. Push the pin all the way in, under a light plate.',
      seconds: 5.2, still: 4.6, view: { az: 205, el: 15, dist: 2.3, at: [-0.5, 0.6, -0.85] }, pose: me.picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: pinOf(HIP).add(V(0.02, 0, -0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the back pad', text: 'Move the back pad so your knees will line up with the machine’s hinge. Make sure it locks.',
      seconds: 6.2, still: 4.2, view: { az: 140, el: 22, dist: 2.9, at: [0.25, 0.66, -0.4] }, pose: me.setting,
      marks: (_rig, t) => (t > 3.5 ? [{ dot: me.locked.clone(), label: 'Locked', side: 1, dy: 50 }] : t > 1.2 && t < 3 ? [{ arrow: [V(0.2, 1.3, HIP.z - 0.36), V(0.2, 1.3, HIP.z - 0.2)] }] : []),
    },
    {
      title: 'Get in', text: 'Sit down and turn to the front, with your shins behind the roller. Sit back and hold the handles.',
      seconds: 6, still: 5.4, view: ANGLE, pose: (t) => entering(t),
    },
    {
      title: 'Check your knees', text: 'Your knees should line up with the hinge. If they don’t, move the back pad again.',
      seconds: 5.2, still: 3, view: { az: 318, el: 14, dist: 2.5, at: [-0.05, 0.6, 0.12] }, pose: IN_PLACE,
      marks: () => [{ line: [KNEE.clone().setX(0.24), KNEE.clone().setX(-0.3)], dash: true }, { dot: KNEE.clone().setX(-0.3), label: 'Hinge', side: -1, dy: 84 }],
    },
    {
      title: 'Check the roller', text: 'It sits low on your shins, just above your ankles. If it doesn’t, adjust it.',
      seconds: 5.2, still: 3, view: LEGS, pose: IN_PLACE,
      marks: () => [{ dot: rollerAt(MACHINE, REST).setX(0.2), label: 'Above your ankles', side: -1, dy: -56 }],
    },
    {
      title: 'Get set', text: 'Press your hips and back into the pads. Hold the handles and tighten your middle.',
      seconds: 5.2, still: 3, view: SIDE, pose: (t) => ({ ...IN_PLACE(), brace: smooth((t - 0.6) / 1) }),
      marks: (rig, t) => (t > 0.6 ? [{ line: [outer(rig.F.P.o, 0.24), outer(at(rig.F.C, 0, 0.27, 0), 0.24)] }, { dot: outer(at(rig.F.C, 0, 0.12, 0), 0.24), label: 'Back on the pad', side: -1, dy: -40 }] : []),
    },
    {
      title: 'Straighten', text: 'Breathe out. Push the roller up smoothly. Stop when your legs are almost straight, and hold briefly.',
      seconds: 6.4, still: 4.6, view: SIDE, pose: (t) => me.at(along([[0.3, REST], [0.9, LOW], [2.5, HIGH]], t)[0]), caption: (t) => (t > 3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.5 && t < 2.3 ? path(rig.F, 0.2) : t > 3 ? [{ dot: outer(rig.F.SL.o, 0.18), label: 'Almost straight', side: -1, dy: 56 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take two to three seconds, until your knees are bent about square. Don’t let the weights touch down.',
      seconds: 7, still: 4.2, view: SIDE, pose: (t) => rep(along([[0.4, 1], [2.9, 0]], t)[0]),
      marks: (rig, t) => (t > 0.5 && t < 2.6 ? path(rig.F, -0.2) : t > 3.1 ? [{ line: [outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2), outer(rig.F.FL.o, 0.2)] }] : []),
    },
    {
      title: 'Hips coming up', text: 'Don’t kick the weight up or lift your hips. Stay down on the seat. If you can’t, use less weight.',
      seconds: 7.6, still: 1.3, view: SIDE, pose: kicking,
      badge: (t) => (t > 0.3 && t < 2.7 ? 'Mistake' : t > 3.1 ? 'Correct' : null),
      marks: (rig, t) => [{ ring: outer(at(rig.F.P, 0, -0.02, 0), 0.2), r: 0.1, bad: t < 2.7 }],
    },
    {
      title: 'Get out', text: 'Lower until the weights rest. Only then let go, take your legs out and turn to the side.',
      seconds: DOWN + IN, still: 1.9, view: { ...ANGLE, az: -38, dist: 4.1 }, then: { view: ANGLE, from: 2.2 }, pose: leaving,
      marks: (_rig, t) => (t > 1.3 && t < 2.5 ? [{ dot: V(-0.64, 0.64, HIP.z - 0.44), label: 'Weights down first', side: 1, dy: 96 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Don’t kick. Lower slowly until the weights rest, and use less weight next time.',
      seconds: 5.8, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1.1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your knees.',
      seconds: once * 2 + 2, still: 1.8, view: ANGLE, pose: turn,
      caption: (t) => { if (t >= once * 2) return 'Finished? Let the weights rest'; const p = extension.phases[momentAt(extension, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
