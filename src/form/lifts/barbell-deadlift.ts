import { lerp } from '../figure';
import { barbell, group } from '../gear';
import { holding } from '../hinge';
import type { Lift } from '../lift';

/** The body at this depth. `barZ` is how near the ankles the bar may be; the legs push it further out. */
export function pull(d: number, barZ = 0.082, shin = 9.5, thigh = 61) {
  const u = Math.min(1, d / 0.62);
  const legs = 1 - (1 - u) ** 1.7;
  return holding({
    half: 0.125, turnOut: 12, grip: 0.245, barZ, headUp: 0.35,
    shin: lerp(shin, 1.5, 1 - (1 - Math.min(1, d / 0.45)) ** 2), thigh: lerp(thigh, 0, 0.62 * d + 0.38 * d * legs), ahead: lerp(0.032, -0.112, d ** 2.6),
  });
}

export const lift: Lift = {
  name: 'Barbell Deadlift',
  title: 'Barbell deadlift',
  main: ['glutes', 'hamstrings', 'quads'],
  help: ['lower back', 'lats', 'traps', 'forearms'],
  steady: ['lower back', 'lats', 'traps', 'forearms'],
  view: { az: 48, el: 10, dist: 4.05, at: [0, 0.78, 0.02] },
  views: [['Angle', 48], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Get tight', cue: 'Breathe in', seconds: 0.9, from: 0, to: 0, step: 0 },
    { caption: 'Stand up', cue: 'Breathe out near the top', seconds: 1.6, from: 0, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Stand tall', seconds: 0.7, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Bar close to your legs', seconds: 1.9, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Use full-size light plates or stable blocks, so the bar starts about halfway up your shins. Stand with your feet hip width apart, the bar over the middle of them. Push your hips back, bend your knees and grip just outside your legs, palms facing you. Keep your back flat, arms straight and middle tight before you lift.'],
    ['Stand up', 'Push the floor away with your whole foot. Your hips and chest rise together, and the bar stays close to your legs. Once it passes your knees, drive your hips forward. Finish standing tall, without leaning back.'],
    ['Lower', 'Push your hips back and let your knees soften. Keep the bar close to your thighs and your shins nearly upright. Once the bar clears your knees, bend them more and set the plates down gently. Let them settle before you get tight again or let go.'],
  ],
  lookFor: 'From the side, your back stays flat and the bar goes nearly straight up and down over the middle of your feet.',
  mistake: 'Rounding your lower back or yanking the bar. Pull your arms straight and get tight first, then push. If your back rounds, use less weight. Start light, and stop if you feel pain.',

  pose: (d) => pull(d),
  gear(m) {
    const bar = barbell(m);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
