import { LEN, V, both, elbowOf, lerp, rad, toeDir, type Pose } from '../figure';
import { aim, column, wideHandle } from '../cables';
import { group } from '../gear';
import { CHEST, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

const HEIGHT = 1.21;

export const lift: Lift = {
  name: 'Cable Pallof Press',
  title: 'Cable Pallof press',
  main: ['obliques', 'abs'],
  help: ['glutes', 'front shoulder'],
  steady: ['glutes'],
  mapNote: 'The deep muscles around your waist, under the ones shown, work hard here too. Nothing twists: they stop the cable from turning you.',
  view: { az: 322, el: 12, dist: 4.1, at: [0.12, 1.02, 0.1] },
  views: [['Angle', 322], ['Side', 270], ['Front', 0], ['Back', 215]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Press out', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.8, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 1.8, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley at chest height. Clip on a handle and check the clip is closed. Stand side-on to the machine. Hold the handle at your chest with both hands, one above the other, or one over the other if it’s short. Step away until the weights lift. Feet hip to shoulder width apart, knees soft, belly tight, chest facing straight ahead.'],
    ['Press out', 'Push the handle straight out from the middle of your chest until your arms are nearly straight, elbows soft. Keep your shoulders level. The cable will try to turn you toward the machine. Keep your chest and hips facing ahead. Hold briefly.'],
    ['Return', 'Take about two seconds to bring the handle back to your chest. After your last rep, step toward the machine until the weights rest. Then turn around and do the other side.'],
  ],
  lookFor: 'From the front, your hips and shoulders keep facing straight ahead, and the handle stays in line with the middle of your chest.',
  mistake: 'Letting the cable turn your chest or pull your hands sideways. Use less weight and keep your hands in line with the middle of your chest. Stop if you feel pain in your back or shoulder.',

  pose(d) {
    // The arm with the lower grip has further to go, so its shoulder blade slides further forward.
    const blade = (s: number): Girdle => [lerp(0, -0.012, d), -0.01, s > 0 ? 0 : lerp(0, 0.024, d)];
    // The elbows open at an even pace, and the longer reach, of the lower hand, sets how far out the handle goes.
    const bent = rad(lerp(71, 168, d));
    const sh = shoulderIn(CHEST, -1, blade(-1));
    const out = sh.z + Math.sqrt(LEN.upper ** 2 + LEN.fore ** 2 - 2 * LEN.upper * LEN.fore * Math.cos(bent) - sh.x ** 2 - (sh.y - HEIGHT + 0.046) ** 2);
    const arm: Pose['arm'] = both((s) => {
      const hand = V(0, HEIGHT + s * 0.046, out);
      const girdle = blade(s);
      const elbow = elbowOf(shoulderIn(CHEST, s, girdle), hand, V(s * 0.8, lerp(-0.25, -1, d), -0.35));
      return { hand, elbow, girdle, front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(s, 0, 0) };
    });
    return { ...standing(arm, { handle: V(0, HEIGHT, arm.L.hand.z) }), leg: both((s) => ({ ankle: V(s * 0.17, 0.08, -0.03), pole: V(s * 0.16, 0, 1), toe: toeDir(s, 12) })) };
  },
  gear(m) {
    const col = column(m, V(1.3, 0, 0.36), V(-1, 0, 0), HEIGHT);
    const h = wideHandle(m);
    return {
      root: group(col.frame, col.cable, h),
      parts: { column: col.frame, cable: col.cable, handle: h },
      move(p) { col.run(aim(h, p.at!.handle, V(0, 1, 0), col.pulley), 0.75); },
    };
  },
};
