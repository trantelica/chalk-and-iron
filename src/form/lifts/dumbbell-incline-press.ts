import { INCLINE, inclineBench, pressing } from '../bench';
import { dumbbell, group } from '../gear';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Dumbbell Incline Press',
  title: 'Dumbbell incline press',
  main: ['chest'],
  help: ['front shoulder', 'triceps'],
  view: { az: 42, el: 16, dist: 3.75, at: [0, 0.72, -0.05] },
  views: [['Angle', 42], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Arms straight', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Press', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the bench low, about 30 degrees. Sit with a dumbbell on each thigh and use your knees to help as you lie back. Keep your head, upper back and hips on the bench, feet flat, shoulder blades gently together. Wrap your thumbs around the handles. Start with straight arms above your shoulders, palms facing forward.'],
    ['Lower', 'Take about two seconds to lower the dumbbells to either side of your chest. Keep your elbows about halfway between your sides and straight out, and your wrists above your elbows. Stop when your elbows are just below your shoulders, or sooner if your shoulders feel uncomfortable, and hold briefly.'],
    ['Press', 'Press both dumbbells up and slightly inward until your arms are straight and the weights are above your shoulders. They don’t need to touch. After your last rep, bring them in close to your sides, raise your knees to meet them, and sit up with the weights on your thighs.'],
  ],
  lookFor: 'From the side, your forearms stay close to upright the whole way. Your hips stay on the seat.',
  mistake: 'Setting the bench too steep. A steeper bench shifts more of the work to the front of your shoulders. Keep it closer to flat than to upright. Start light, with a weight you can control, and stop if you feel sharp pain.',

  pose: (d) => pressing({ topHalf: 0.2, lowHalf: 0.4, lowY: 1.03, lowZ: 0.13, tuck: [36, 40], straight: 176 }, d, INCLINE),

  gear(m) {
    const bench = inclineBench(m);
    const [left, right] = [0, 1].map(() => { const d = dumbbell(m); d.rotation.y = Math.PI / 2; return d; });
    return {
      root: group(bench, left, right),
      parts: { bench, 'left dumbbell': left, 'right dumbbell': right },
      move(p) { left.position.copy(p.arm.L.hand); right.position.copy(p.arm.R.hand); },
    };
  },
};
