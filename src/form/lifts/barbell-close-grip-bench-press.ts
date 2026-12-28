import { barbellBench, pressing } from '../bench';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Close-Grip Bench Press',
  title: 'Barbell close-grip bench press',
  main: ['triceps', 'chest'],
  help: ['front shoulder'],
  view: { az: 42, el: 20, dist: 3.95, at: [0, 0.62, -0.25] },
  views: [['Angle', 42], ['Side', 90], ['Front', 0], ['Head', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Arms straight', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Hold briefly', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Press', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Have a trained spotter, or set safety bars that let an empty bar touch your chest but catch it if you flatten your back. Lie with eyes under the bar: head, upper back and hips on the bench, feet flat. Pull your shoulder blades back. Grip shoulder width or a bit wider, palms facing your feet, thumbs wrapped. Lift it over your shoulders.'],
    ['Lower', 'Take about two seconds to lower the bar to the bottom of your breastbone, never toward your neck. Keep your elbows closer to your sides than in a regular bench press, with a little space between your arms and ribs. Stop when the bar lightly touches you, and hold briefly.'],
    ['Press', 'Push the bar up and slightly back, until your arms are straight and the bar is above your shoulders. After your last rep, move it back to the uprights and set it down on both hooks.'],
  ],
  lookFor: 'Your elbows stay slightly out from your sides, your wrists stay straight, and the bar stays level.',
  mistake: 'Gripping too narrowly. Keep your hands about shoulder width apart or a bit wider, with your wrists straight. Start light, with a weight you can control, and stop if you feel sharp pain.',

  pose: (d) => pressing({ topHalf: 0.285, lowHalf: 0.285, lowY: 0.717, lowZ: 0.147, tuck: [47, 55], straight: 176 }, d),

  gear: barbellBench,
};
