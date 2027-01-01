import { V, across, at, both, chestOf, elbowOf, lerp, skeleton, type Leg, type Pose } from '../figure';
import { overBall } from '../calves';
import { column } from '../cables';
import { box, cyl, group, put, type Gear, type Materials } from '../gear';
import { onSeat, stool } from '../sit';
import { shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

const SEAT = 0.52;
export const STEP = 0.12;
export const HIP = onSeat(SEAT, -0.3);
export const LEAN = 6;
export const GIRDLE: Girdle = [0, 0, 0.015];
/** Where the pad's arm turns, ahead of the knees. */
export const PIVOT = V(0, 0.6, 0.72);
/** The pad and the handles above it, as the pad's arm carries them: how far from the pivot. */
export const REACH = 0.62;
/** How high the heels are at each end of the rep, in degrees from level. */
export const [DEEP, HIGH] = [-13, 32];
/** The foot with its heel this high. */
export const foot = (s: number, heel: number): Leg => ({ ...overBall(s, 0.1, STEP, 0.2, heel), pole: V(s * 0.05, 1, 0.5) });

export const padAt = (turn: number) => PIVOT.clone().add(V(0, Math.sin(turn), -Math.cos(turn)).multiplyScalar(REACH));

/** The legs alone settle where the pad must be: resting on the thighs just behind the knees. */
export function padOn(heel: number) {
  const o = both((s) => ({ hand: V(s * 0.2, 0.9, 0) }));
  const F = skeleton({ hip: HIP, pelvis: LEAN, chest: LEAN, head: 0, arm: o, leg: both((s) => foot(s, heel)) });
  const p = at(F.TL, 0, 0.35, 0.105).setX(0);
  return Math.atan2(p.y - PIVOT.y, PIVOT.z - p.z);
}

/** Sitting with the heels this high and the pad on the thighs, hands on the handles that go up and down with it. */
export function seated(heel: number, lean = LEAN): Pose {
  const turn = padOn(heel);
  const C = chestOf(HIP, lean);
  const arm: Pose['arm'] = both((s) => {
    const hand = PIVOT.clone().add(V(s * 0.13, Math.sin(turn) * 0.56 + 0.13, -Math.cos(turn) * 0.56));
    const elbow = elbowOf(shoulderIn(C, s, GIRDLE), hand, V(s * 0.6, -1, -0.2));
    return { hand, elbow, girdle: GIRDLE, thumb: across(V(0, 1, 0), elbow, hand), over: V(s, 0, 0) };
  });
  return { hip: HIP.clone(), pelvis: lean, chest: lean, head: 4, arm, leg: both((s) => foot(s, heel)), at: { pad: padAt(turn) } };
}

/** The machine, with its weights down when the pad's arm is turned this far, less this much wire. */
export function machine(m: Materials, down: number, spare = 0): Gear {
  // The back of the seat stands a little higher, so the hips stay held as the thighs rise off the front.
  const seat = stool(m, SEAT + 0.013, HIP.z - 0.03, 0.26, 0.38);
  seat.add(box(0.38, 0.03, 0.115, m.pad, 0, SEAT + 0.0065, HIP.z - 0.1025));
  const step = group(box(0.5, STEP, 0.22, m.frame, 0, STEP / 2, 0.313), box(0.07, 0.05, 1.1, m.frame, 0, 0.025, 0.2));
  const post = group(box(0.07, PIVOT.y, 0.07, m.frame, 0, PIVOT.y / 2, PIVOT.z), put(cyl(0.05, 0.12, m.iron, 'x', 24), 0, PIVOT.y, PIVOT.z));
  const lever = group(box(0.05, 0.05, REACH - 0.06, m.steel, 0, 0.055, -(REACH - 0.06) / 2), box(0.4, 0.07, 0.13, m.pad, 0, 0, -REACH));
  const bars = group(put(cyl(0.012, 0.3, m.steel, 'x', 12), 0, 0.035, 0));
  for (const s of [1, -1]) bars.add(put(cyl(0.0155, 0.2, m.steel, 'y', 16), s * 0.13, 0.12, 0));
  // The wire pulls on a crank that hangs beside the post and turns with the pad.
  lever.add(box(0.03, 0.4, 0.04, m.steel, 0.055, -0.17, 0));
  const col = column(m, V(0, 0, 1.1), V(0, 0, -1), PIVOT.y - 0.35, 1.5);
  const tie = (turn: number) => PIVOT.clone().add(V(0.055, -Math.cos(turn) * 0.35, -Math.sin(turn) * 0.35));
  const rest = col.pulley.distanceTo(tie(down)) - spare;
  return {
    root: group(seat, step, post, lever, bars, col.frame, col.cable),
    parts: { seat, step, frame: post, 'thigh pad': lever, handles: bars, column: col.frame },
    move(p, _F, eye) {
      const turn = Math.asin((p.at!.pad.y - PIVOT.y) / REACH);
      lever.position.copy(PIVOT); lever.rotation.x = turn;
      bars.position.copy(PIVOT).add(V(0, Math.sin(turn) * 0.56, -Math.cos(turn) * 0.56));
      col.run(tie(turn), rest);
      col.see(eye);
    },
  };
}

export const lift: Lift = {
  name: 'Pin Machine Seated Calf Raise',
  title: 'Seated calf raise',
  main: ['calves'],
  help: [],
  mapNote: 'Bent knees shift the emphasis toward the soleus, the deeper calf muscle. The gastrocnemius still helps, but it contributes less than when your knees are straight.',
  view: { az: 118, el: 10, dist: 4, at: [0, 0.7, 0.2] },
  views: [['Angle', 118], ['Side', 90], ['Back', 150], ['Close-up', 104, { el: 8, dist: 1.6, at: [0, 0.36, 0.12] }]],
  ease: true,
  phases: [
    { caption: 'Stretch', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 2 },
    { caption: 'Raise', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.7, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.3, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting, push the pin all the way in at a light weight. Sit with the balls of your feet on the step and your heels free. Secure the pad snugly across the tops of your thighs, just above your kneecaps toward your hips. Hold the handles. If there’s a safety stop, raise your heels slightly to release it.'],
    ['Raise', 'Push through the balls of your feet and lift your heels as high as feels comfortable. Let your legs lift the pad, not your arms. Hold briefly at the top.'],
    ['Lower', 'Lower your heels over two to three seconds until you feel a mild calf stretch. Don’t bounce. To finish, raise your heels enough to re-engage the safety stop, then lower gently onto it. If there’s no stop, lower until the stack rests. Make sure the weight is supported before sliding your legs out.'],
  ],
  lookFor: 'From the side, your heels move from slightly below the step to well above it. Your knees and the pad rise together while your hips stay on the seat and your torso stays steady.',
  mistake: 'Pulling the handles or rocking back to help lift the pad. Sit still, use less weight and pause at the top. Stop if you feel pain in the back of your ankle or your heel.',

  pose: (d) => seated(lerp(DEEP, HIGH, d)),
  gear: (m) => machine(m, padOn(DEEP), 0.02),
};
