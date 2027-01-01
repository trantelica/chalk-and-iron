import { LEN, V, at, both, chestOf, elbowOf, lerp, rad, type Pose } from '../figure';
import { overBall } from '../calves';
import { column } from '../cables';
import { box, cyl, group, put } from '../gear';
import { shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const STEP = 0.16;
export const BALL_Z = 0.03;
const GIRDLE: Girdle = [0, 0.004, 0.01];
/** The handles lean back toward the lifter, so they run straight across the fists with the wrists nearly straight. */
const GRIP = V(0, Math.cos(rad(25)), -Math.sin(rad(25)));
/** Hip to ankle with the knees just short of straight. */
const LEG = 2 * LEN.thigh * Math.sin(rad(172) / 2);
const foot = (s: number, d: number) => overBall(s, 0.1, STEP, BALL_Z, lerp(-13, 38, d));

export const lift: Lift = {
  name: 'Pin Machine Standing Calf Raise',
  title: 'Standing calf raise',
  main: ['calves'],
  help: [],
  mapNote: 'Both calf muscles work here. Keeping your knees nearly straight gives the gastrocnemius, the larger surface muscle, more involvement than in a seated calf raise. The deeper soleus also works throughout.',
  view: { az: 132, el: 8, dist: 4.4, at: [0, 1.02, 0.12] },
  views: [['Angle', 132], ['Side', 90], ['Back', 180], ['Close-up', 118, { el: 8, dist: 1.6, at: [0, 0.34, -0.02] }]],
  ease: true,
  phases: [
    { caption: 'Stretch', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 2 },
    { caption: 'Raise', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.7, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.3, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting, push the pin all the way in at a light weight. Set and lock the pads so you can get under them with a small knee bend. Place the balls of both feet on the step, heels free. Rest the pads on your shoulders, clear of your neck. Grip the handles and stand tall. Check that your heels can lower freely.'],
    ['Raise', 'Push through the balls of your feet and lift your heels as high as feels comfortable. Keep your knees almost straight and your body tall. Hold briefly at the top.'],
    ['Lower', 'Take two to three seconds to lower your heels until you feel a mild stretch in your calves. Don’t bounce. After your last rep, bend your knees until the weights rest on their stack, then step out from under the pads.'],
  ],
  lookFor: 'From the side, your heels move from slightly below the step to well above it. Your knees stay nearly straight and your body rises and falls as one unit.',
  mistake: 'Bouncing through short, fast reps. Lower slowly, pause at the bottom, then raise your heels without a bounce. Use less weight if you need to. Stop if you feel pain in the back of your ankle or your heel.',

  pose(d) {
    const ankle = foot(1, d).ankle;
    const z = lerp(-0.045, -0.02, d);
    const hip = V(0, ankle.y + Math.sqrt(LEG ** 2 - (z - ankle.z) ** 2 - 0.01 ** 2), z);
    const C = chestOf(hip, 1);
    const arm: Pose['arm'] = both((s) => {
      const hand = at(C, s * 0.2, 0.2, 0.36);
      const elbow = elbowOf(shoulderIn(C, s, GIRDLE), hand, V(s * 0.35, -1, 0));
      return { hand, elbow, girdle: GIRDLE, thumb: GRIP.clone(), over: V(s, 0, 0) };
    });
    return { hip, pelvis: 1, chest: 1, head: 0, arm, leg: both((s) => ({ ...foot(s, d), pole: V(s * 0.05, 0, 1) })), at: { yoke: at(C, 0, 0.322, 0) } };
  },
  gear(m) {
    const step = group(box(0.62, STEP, 0.24, m.frame, 0, STEP / 2, BALL_Z + 0.123));
    const col = column(m, V(0, 0, 0.72), V(0, 0, -1), 0.3, 2.05);
    // The yoke: a pad on each shoulder, on arms from a slide on the column.
    const yoke = group(box(0.44, 0.09, 0.06, m.steel, 0, 0.03, 0.6), put(cyl(0.012, 0.09, m.steel, 'y', 12), 0, -0.03, 0.57));
    const bars = group();
    const grip = (s: number) => { const b = put(cyl(0.0155, 0.2, m.steel, 'y', 16), s * 0.2, -0.13, 0.36); b.quaternion.setFromUnitVectors(V(0, 1, 0), GRIP); return b; };
    for (const s of [1, -1]) {
      yoke.add(box(0.1, 0.07, 0.24, m.pad, s * 0.15, 0.035, -0.01), box(0.045, 0.045, 0.6, m.steel, s * 0.15, 0.092, 0.31));
      bars.add(grip(s), box(0.08, 0.03, 0.03, m.steel, s * 0.17, -0.04, 0.318), box(0.03, 0.11, 0.03, m.steel, s * 0.15, 0.025, 0.318));
    }
    let rest = 0;
    return {
      root: group(step, yoke, bars, col.frame, col.cable),
      parts: { step, 'shoulder pads': yoke, handles: bars, column: col.frame },
      move(p, _F, eye) {
        yoke.position.copy(p.at!.yoke); bars.position.copy(p.at!.yoke);
        const tie = p.at!.yoke.clone().add(V(0, -0.06, 0.57));
        rest ||= col.pulley.distanceTo(lift.pose(0).at!.yoke.clone().add(V(0, -0.06, 0.57))) - 0.02;
        col.run(tie, rest);
        col.see(eye);
      },
    };
  },
};
