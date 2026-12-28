import { lerp } from '../figure';
import { thighMachine, thighsAt } from '../thighs';
import type { Lift } from '../lift';

const START = 8;

export const lift: Lift = {
  name: 'Pin Machine Hip Abduction',
  title: 'Hip abduction machine',
  main: ['glutes'],
  help: [],
  sideHip: true,
  mapNote: 'The muscles doing most of the work, the gluteus medius and minimus, sit high on the outside of your hips.',
  view: { az: 34, el: 20, dist: 3.7, at: [0, 0.68, 0] },
  views: [['Angle', 34], ['Front', 0, { el: 12 }], ['Above', 0, { el: 58 }], ['Side', 90, { el: 10 }]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Press out', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.5, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.3, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting, push the pin all the way in at a light weight. Sit back with your feet on the rests. Set and secure a comfortable starting width, with the pads against your outer thighs just above your knees. Keep your fingers clear of moving parts and hold the handles.'],
    ['Press out', 'Press your knees apart against the pads. Keep your hips and back against the machine. Stop when you can’t go wider without leaning or lifting your hips, and hold briefly.'],
    ['Return', 'Take two to three seconds to let your knees come back together. Don’t let the weights drop. After your last rep, let the weights rest on their stack before you take your legs out.'],
  ],
  lookFor: 'From the front, both knees move the same distance, and your hips stay still on the seat.',
  mistake: 'Rocking your body or throwing your knees apart to move more weight. Use less weight and move smoothly both ways. Stop if you feel pain in your hip or lower back.',

  pose: (d) => thighsAt(lerp(START, 36, d)),
  gear: (m) => thighMachine(m, 1, START, 192),
};
