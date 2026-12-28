import { lerp } from '../figure';
import { thighMachine, thighsAt } from '../thighs';
import type { Lift } from '../lift';

const START = 40;

export const lift: Lift = {
  name: 'Pin Machine Hip Adduction',
  title: 'Hip adduction machine',
  main: ['adductors'],
  help: [],
  view: { az: 34, el: 20, dist: 3.7, at: [0, 0.68, 0] },
  views: [['Angle', 34], ['Front', 0, { el: 12 }], ['Above', 0, { el: 58 }], ['Side', 90, { el: 10 }]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Squeeze in', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.5, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.3, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting on their stack, push the pin all the way in at a light weight. Sit back with your hips against the pad, feet on the rests and the pads against the insides of your thighs. Use the lever to open the pads only as far as feels like a mild stretch. Hold the handles.'],
    ['Squeeze in', 'Press your knees toward each other by squeezing your inner thighs. Keep your hips and back against the pads. Stop just before the pads touch, and hold briefly.'],
    ['Return', 'Take two to three seconds to let the pads move apart. Stop at a mild stretch. Keep control and don’t let the weights slam down or pull your legs open. After your last rep, let the weights rest on their stack, then use the lever to bring the pads together before getting out.'],
  ],
  lookFor: 'From the front, both knees move the same distance, and your hips stay still on the seat.',
  mistake: 'Starting too wide or letting the weight pull your legs apart, which can strain your inner thighs. Start narrower and lighter, and open slowly. Stop if you feel pain in your groin or hip.',

  pose: (d) => thighsAt(lerp(START, 9, d)),
  gear: (m) => thighMachine(m, -1, START, 10),
};
