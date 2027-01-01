import { BALL, V, both, lerp, rad } from '../figure';
import { box, group } from '../gear';
import type { Lift } from '../lift';

/** The balls of the feet stay here; the ankles roll forward over them as the body goes down. */
export const PLANTED = V(0.09, 0.0215, -0.733);
export const HAND = [0.355, 0.538];
/** Ankle to hip, legs straight; and on to the shoulders. */
export const LEGS = 0.8397;

export const lift: Lift = {
  name: 'Bodyweight Push-Up',
  title: 'Bodyweight push-up',
  main: ['chest', 'triceps'],
  help: ['front shoulder', 'abs'],
  steady: ['abs'],
  view: { az: 52, el: 14, dist: 3.5, at: [0, 0.3, 0.1] },
  views: [['Angle', 52], ['Side', 90], ['Front', 0], ['Back', 140]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Middle tight', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.3, from: 1, to: 1, step: 1 },
    { caption: 'Push up', cue: 'Breathe out', seconds: 1.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Put your hands flat on the floor, clearly wider than your shoulders, fingers pointing forward. Step your feet back until you’re on the balls of your feet. Straighten your arms. Tighten your middle and squeeze your buttocks, so your body makes one straight line from head to heels.'],
    ['Lower', 'Take about two seconds to lower your whole body as one piece. Let your elbows point back and out, about halfway between your sides and straight out. Stop when your upper arms are about level with the floor, and hold briefly.'],
    ['Push up', 'Push the floor away until your arms are straight. Your chest and hips rise together. After your last rep, lower your knees to the floor.'],
  ],
  lookFor: 'From the side, your head, hips and heels stay in one straight line.',
  mistake: 'Letting your hips sag or lift. If you can’t hold the line, put your hands on a sturdy bench or a counter that can’t slide. The higher your hands, the easier it gets. Stop if you feel pain.',

  pose(d) {
    const lean = lerp(70.2, 81.6, d);
    const up = V(0, Math.cos(rad(lean)), Math.sin(rad(lean)));
    const roll = rad(lerp(9, -23, d));
    const toe = V(0, -Math.cos(roll), Math.sin(roll));
    const sole = V(0, Math.sin(roll), Math.cos(roll));
    const ankle = PLANTED.clone().addScaledVector(sole, -BALL[0]).addScaledVector(toe, -BALL[1]);
    const hip = V(0, ankle.y, ankle.z).addScaledVector(up, LEGS);
    return {
      hip, pelvis: lean, chest: lean, head: lean - 4,
      arm: both((s) => ({ hand: V(s * HAND[0], 0.0575, HAND[1]), pole: V(s * 1, 0.35, -0.9), girdle: [lerp(0.01, -0.012, d), 0, lerp(0.02, -0.022, d)], front: V(0, 0, 1), flat: true })),
      leg: both((s) => ({ ankle: V(s * ankle.x, ankle.y, ankle.z), pole: V(0, -1, 0), toe: toe.clone(), sole: sole.clone(), toes: V(0, -0.1, 1) })),
    };
  },

  gear(m) {
    const mat = box(0.75, 0.004, 1.95, m.pad, 0, -0.001, 0.02);
    return { root: group(mat), parts: { mat }, move() {} };
  },
};
