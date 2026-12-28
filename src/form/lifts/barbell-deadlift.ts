import { lerp } from '../figure';
import { barbell, group } from '../gear';
import { holding } from '../hinge';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Deadlift',
  title: 'Barbell deadlift',
  main: ['glutes', 'hamstrings', 'lower back'],
  help: ['quads', 'lats', 'traps', 'forearms'],
  steady: ['lats', 'traps', 'forearms'],
  view: { az: 48, el: 10, dist: 3.7, at: [0, 0.8, 0.02] },
  views: [['Angle', 48], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Get tight', cue: 'Breathe in', seconds: 0.9, from: 0, to: 0, step: 0 },
    { caption: 'Stand up', cue: 'Breathe out near the top', seconds: 1.6, from: 0, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Stand tall', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Bar close to your legs', seconds: 1.9, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Stand with the bar over the middle of your feet, close to your shins, feet about hip width apart. Push your hips back and bend your knees until you can grip it just outside your legs, palms facing you. Flatten your back, straighten your arms, and tighten your middle before the bar moves.'],
    ['Stand up', 'Push the floor away with your whole foot. Your hips and chest rise together, and the bar stays close to your legs. Once it passes your knees, drive your hips forward. Finish standing tall, without leaning back.'],
    ['Lower', 'Push your hips back first and let the bar slide down close to your thighs. Once it passes your knees, bend them and set the bar on the floor. Get tight again before the next rep.'],
  ],
  lookFor: 'From the side, your back stays flat and the bar goes straight up and down over the middle of your feet.',
  mistake: 'Rounding your lower back or yanking the bar. Pull your arms straight and get tight first, then push. If your back rounds, use less weight. Start light, and stop if you feel sharp pain.',

  pose(d) {
    const u = Math.min(1, d / 0.62);
    const legs = 1 - (1 - u) ** 1.7;
    return holding({
      half: 0.125, turnOut: 12, grip: 0.245, barZ: 0.082, headUp: 0.35,
      shin: lerp(9.5, 1.5, 1 - (1 - Math.min(1, d / 0.45)) ** 2), thigh: lerp(61, 0, 0.62 * d + 0.38 * d * legs), ahead: lerp(0.032, -0.112, d ** 2.6),
    });
  },
  gear(m) {
    const bar = barbell(m);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
