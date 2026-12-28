import { V, across, at, both, chestOf, elbowOf, lerp, skeleton, type Pose } from '../figure';
import { overBall } from '../calves';
import { column } from '../cables';
import { box, cyl, group, put } from '../gear';
import { onSeat, stool } from '../sit';
import { shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

const SEAT = 0.52;
const STEP = 0.12;
const HIP = onSeat(SEAT, -0.3);
const LEAN = 6;
const GIRDLE: Girdle = [0, 0, 0.015];
/** Where the pad's arm turns, ahead of the knees. */
const PIVOT = V(0, 0.6, 0.72);
const C = chestOf(HIP, LEAN);
/** The pad and the handles above it, as the pad's arm carries them: how far from the pivot. */
const REACH = 0.62;
const foot = (s: number, d: number) => overBall(s, 0.1, STEP, 0.2, lerp(-13, 32, d));

const padAt = (turn: number) => PIVOT.clone().add(V(0, Math.sin(turn), -Math.cos(turn)).multiplyScalar(REACH));

/** The legs alone settle where the pad must be: resting on the thighs just behind the knees. */
function padOn(d: number) {
  const o = both((s) => ({ hand: V(s * 0.2, 0.9, 0) }));
  const F = skeleton({ hip: HIP, pelvis: LEAN, chest: LEAN, head: 0, arm: o, leg: both((s) => ({ ...foot(s, d), pole: V(s * 0.05, 1, 0.5) })) });
  const p = at(F.TL, 0, 0.35, 0.118).setX(0);
  return Math.atan2(p.y - PIVOT.y, PIVOT.z - p.z);
}

export const lift: Lift = {
  name: 'Pin Machine Seated Calf Raise',
  title: 'Seated calf raise',
  main: ['calves'],
  help: [],
  mapNote: 'With your knees bent, the deeper calf muscle, the soleus, does most of the work.',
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
    ['Set up', 'With the weights resting on their stack, push the pin all the way in at a light weight. Sit with the balls of your feet on the step and your heels off its edge. Set the pad snug on your thighs, just behind your knees, not on your kneecaps. Hold the handles. If there’s a stop, lift your heels and move it aside.'],
    ['Raise', 'Push through the balls of your feet and lift your heels as high as feels comfortable. Let your legs lift the pad, not your arms. Hold briefly at the top.'],
    ['Lower', 'Take two to three seconds to lower your heels until you feel a mild stretch in your calves. Don’t bounce. After your last rep, put the stop back or let the weights rest on their stack before you slide your legs out.'],
  ],
  lookFor: 'From the side, your heels go from just below the step to well above it, and your body stays still.',
  mistake: 'Pulling the handles or rocking back to help lift the pad. Sit still, use less weight and pause at the top. Stop if you feel pain in the back of your ankle or your heel.',

  pose(d) {
    const turn = padOn(d);
    const arm: Pose['arm'] = both((s) => {
      const hand = PIVOT.clone().add(V(s * 0.13, Math.sin(turn) * 0.56 + 0.13, -Math.cos(turn) * 0.56));
      const elbow = elbowOf(shoulderIn(C, s, GIRDLE), hand, V(s * 0.6, -1, -0.2));
      return { hand, elbow, girdle: GIRDLE, thumb: across(V(0, 1, 0), elbow, hand), over: V(s, 0, 0) };
    });
    return { hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: 4, arm, leg: both((s) => ({ ...foot(s, d), pole: V(s * 0.05, 1, 0.5) })), at: { pad: padAt(turn) } };
  },
  gear(m) {
    const seat = stool(m, SEAT, HIP.z, 0.32, 0.38);
    const step = group(box(0.5, STEP, 0.22, m.frame, 0, STEP / 2, 0.313), box(0.07, 0.05, 1.1, m.frame, 0, 0.025, 0.2));
    const post = group(box(0.07, PIVOT.y, 0.07, m.frame, 0, PIVOT.y / 2, PIVOT.z), put(cyl(0.05, 0.12, m.iron, 'x', 24), 0, PIVOT.y, PIVOT.z));
    const lever = group(box(0.05, 0.05, REACH - 0.06, m.steel, 0, 0.055, -(REACH - 0.06) / 2), box(0.4, 0.07, 0.13, m.pad, 0, 0, -REACH));
    const bars = group(put(cyl(0.012, 0.3, m.steel, 'x', 12), 0, 0.035, 0));
    for (const s of [1, -1]) bars.add(put(cyl(0.0155, 0.2, m.steel, 'y', 16), s * 0.13, 0.12, 0));
    const col = column(m, V(0, 0, 1.05), V(0, 0, -1), 0.2, 1.5);
    const tie = (turn: number) => PIVOT.clone().add(V(0, Math.sin(turn) * 0.2, -Math.cos(turn) * 0.2));
    const rest = col.pulley.distanceTo(tie(padOn(0))) - 0.02;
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
  },
};
