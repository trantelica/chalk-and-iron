import { barbellBench, pressing } from '../bench';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Bench Press',
  title: 'Barbell bench press',
  main: ['chest'],
  help: ['triceps', 'front shoulder'],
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
    ['Set up', 'Have a trained spotter, or set safety bars that let an empty bar touch your chest but catch it when you flatten your back. Lie with eyes under the bar: head, upper back and hips on the bench, feet flat. Pull your shoulder blades back. Grip wider than your shoulders, palms facing your feet, thumbs wrapped. Lift the bar over your shoulders.'],
    ['Lower', 'Take about two seconds to lower the bar to your lower chest, never toward your neck. Keep your elbows about halfway between your sides and straight out. Stop when the bar lightly touches your chest, and hold briefly.'],
    ['Press', 'Push the bar up and slightly back, until your arms are straight and the bar is above your shoulders. After your last rep, move it back to the uprights and set it down on both hooks.'],
  ],
  lookFor: 'Your wrists stay straight and the bar stays level. At the bottom, your forearms look nearly upright from the front. If they lean in or out, change how wide you grip.',
  mistake: 'Letting your elbows go straight out to the sides. Bring them partway in. Start light, with a weight you can control, and stop if you feel sharp pain.',

  pose: (d) => pressing({ topHalf: 0.375, lowHalf: 0.375, lowY: 0.721, lowZ: 0.12, tuck: [18, 33], straight: 176 }, d),

  gear: barbellBench,
};
