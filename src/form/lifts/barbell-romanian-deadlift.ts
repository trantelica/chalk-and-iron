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
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.6, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the hooks just below where the bar hangs when you stand tall with straight arms. Grip just outside your legs, palms facing you. Bend your knees a little, tighten your middle and stand up to clear the hooks. Take two small steps back. Stand with your feet hip width apart, the bar against your thighs, knees soft.'],
    ['Hips back', 'Push your hips back over about two seconds. Keep your knees softly bent, your back flat and the bar close to your legs. Look toward the floor as you hinge. Stop when the bar has just cleared your knees, right below your kneecaps. Go no lower. Stop sooner at a strong hamstring stretch, or before your back would round. Hold briefly.'],
    ['Stand up', 'Push your hips forward until you’re standing tall, with the bar close to your legs the whole way. Don’t lean back at the top. After your last rep, walk forward and set the bar back on both hooks.'],
  ],
  lookFor: 'From the side, your knees keep nearly the same small bend as your hips travel back. Your back stays flat, with your neck in line. The bar stays close to your legs and turns just below your kneecaps, or sooner if you need to.',
  mistake: 'Bending your knees more and more, which turns it into a squat. Keep the same small bend and reach your hips back. Start light, with a weight you can control, and stop if you feel pain.',

  pose: (d) => holding({
    half: 0.115, turnOut: 8, grip: 0.235, barZ: lerp(0.06, 0.034, d), headUp: 0.3,
    shin: lerp(5.5, -10.5, d), thigh: lerp(9, 34.5, d), ahead: lerp(-0.125, 0.05, d ** 0.8),
  }),
  gear(m) {
    const bar = barbell(m);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
