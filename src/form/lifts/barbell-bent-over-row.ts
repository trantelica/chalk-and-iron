import { V, at, both, chestOf, lerp } from '../figure';
import { barbell, group } from '../gear';
import { holding } from '../hinge';
import type { Lift } from '../lift';

const HOLD = { half: 0.125, turnOut: 10, grip: 0.29, barZ: 0.075, headUp: 0.35, shin: 1, thigh: 46, ahead: 0.02 };

export const lift: Lift = {
  name: 'Barbell Bent-Over Row',
  title: 'Barbell bent-over row',
  main: ['mid back', 'lats'],
  help: ['rear shoulder', 'biceps', 'lower back'],
  steady: ['lower back'],
  view: { az: 52, el: 12, dist: 3.6, at: [0, 0.78, 0] },
  views: [['Angle', 52], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Hang', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Pull', cue: 'Breathe out', seconds: 1.2, from: 0, to: 1, step: 1 },
    { caption: 'Pull', cue: 'Hold briefly', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Stand tall with the bar, hands a little wider than your shoulders, palms facing you, feet about hip width apart. Bend your knees a little, then push your hips back until your chest leans well over and the bar hangs just below your knees. Keep your back flat and your middle tight.'],
    ['Pull', 'Drive your elbows up and back, and bring the bar to the bottom of your ribs. Let your shoulder blades squeeze together. Stop when the bar lightly touches you, and hold briefly.'],
    ['Lower', 'Take about two seconds to lower the bar until your arms are straight. Keep your back flat and still. After your last rep, stand up tall first, then put the bar down.'],
  ],
  lookFor: 'From the side, your back stays at the same slope from start to finish. Only your arms move.',
  mistake: 'Standing up a little with each pull to heave the bar. If your back won’t stay still, use less weight. Start light, and stop if you feel sharp pain.',

  pose(d) {
    const p = holding(HOLD);
    const C = chestOf(p.hip, p.pelvis);
    const low = p.at!.bar;
    const top = at(C, 0, 0.045, 0.138);
    const bar = low.clone().lerp(top, d);
    // Out around the knees first, then in to the ribs.
    bar.z += 0.035 * Math.sin(Math.PI * d);
    const girdle: [number, number, number] = [lerp(0.012, -0.022, d), lerp(0.01, -0.012, d), lerp(0.03, -0.035, d)];
    return {
      ...p, at: { bar, shoulders: p.at!.shoulders, 'bottom of the ribs': at(C, 0, 0.045, 0.118) },
      arm: both((s) => ({ hand: bar.clone().add(V(s * HOLD.grip, 0, 0)), pole: V(s * 0.75, lerp(0.2, 1.1, d), -0.9), girdle, front: V(0, 0, 1), over: V(0, 0, 1) })),
    };
  },
  gear(m) {
    const bar = barbell(m);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
