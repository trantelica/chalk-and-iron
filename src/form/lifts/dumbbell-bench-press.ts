import { flatBench, pressing } from '../bench';
import { dumbbell, group } from '../gear';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Dumbbell Bench Press',
  title: 'Dumbbell bench press',
  main: ['chest'],
  help: ['triceps', 'front shoulder'],
  view: { az: 42, el: 20, dist: 3.75, at: [0, 0.58, -0.18] },
  views: [['Angle', 42], ['Side', 90], ['Front', 0], ['Head', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Arms straight', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Hold briefly', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Press', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Sit on the end of the bench with a dumbbell standing on each thigh. Lie back and bring them with you, using your knees to help. Rest your head, upper back and hips on the bench, feet flat on the floor. Pull your shoulder blades back. Hold one dumbbell above each shoulder, arms straight, palms facing your feet.'],
    ['Lower', 'Take about two seconds to lower both dumbbells, out and down to the sides of your chest. Keep your elbows about halfway between your sides and straight out. Stop when your elbows are about level with the top of the bench, or sooner if your shoulders feel uncomfortable, and hold briefly.'],
    ['Press', 'Push both dumbbells up and in, until your arms are straight and each is above its shoulder. They don’t need to touch. After your last rep, bring them in close to your sides, raise your knees to meet them, and rock forward to sit up with the weights on your thighs.'],
  ],
  lookFor: 'Your wrists stay straight and above your elbows, and both dumbbells move together.',
  mistake: 'Going too deep for a bigger stretch. Stop with your elbows about level with the bench. Start light, with a weight you can control, and stop if you feel sharp pain.',

  pose: (d) => pressing({ topHalf: 0.2, lowHalf: 0.41, lowY: 0.755, lowZ: 0.165, tuck: [36, 36], straight: 176 }, d),

  gear(m) {
    const bench = flatBench(m);
    // Turned a quarter: held across the body, not along it.
    const [left, right] = [0, 1].map(() => { const d = dumbbell(m); d.rotation.y = Math.PI / 2; return d; });
    return {
      root: group(bench, left, right),
      parts: { bench, 'left dumbbell': left, 'right dumbbell': right },
      move(p) { left.position.copy(p.arm.L.hand); right.position.copy(p.arm.R.hand); },
    };
  },
};
