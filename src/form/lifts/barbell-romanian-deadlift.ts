import { lerp } from '../figure';
import { barbell, group } from '../gear';
import { holding } from '../hinge';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Romanian Deadlift',
  title: 'Barbell Romanian deadlift',
  main: ['hamstrings', 'glutes'],
  help: ['lower back', 'lats', 'forearms'],
  steady: ['lower back', 'lats', 'forearms'],
  view: { az: 48, el: 10, dist: 3.7, at: [0, 0.82, 0] },
  views: [['Angle', 48], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Stand tall', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Hips back', cue: 'Bar close to your legs', seconds: 2.3, from: 0, to: 1, step: 1 },
    { caption: 'Hips back', cue: 'Hold briefly', seconds: 0.3, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the bar on hooks at about mid-thigh height. Hold it just outside your legs, palms facing you. Lift it off, take two small steps back, and stand tall with your feet about hip width apart. Bend your knees a little.'],
    ['Hips back', 'Take about two seconds to push your hips straight back, as if to close a car door with them. Let the bar slide down close to your legs. Keep your back flat. Stop just below your knees, or sooner if your back starts to round, and hold briefly.'],
    ['Stand up', 'Push your hips forward until you’re standing tall, with the bar close to your legs the whole way. Don’t lean back at the top. After your last rep, walk forward and set the bar back on both hooks.'],
  ],
  lookFor: 'From the side, your knees stay almost still while your hips travel back, and your back stays flat.',
  mistake: 'Bending your knees more and more, which turns it into a squat. Keep the same small bend and reach your hips back. Start light, with a weight you can control, and stop if you feel sharp pain.',

  pose: (d) => holding({
    half: 0.115, turnOut: 8, grip: 0.235, barZ: 0.062, headUp: 0.3,
    shin: lerp(5, -6, d), thigh: lerp(6, 39, d), ahead: lerp(-0.11, 0.025, d ** 0.8),
  }),
  gear(m) {
    const bar = barbell(m);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
