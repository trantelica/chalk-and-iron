import { V, at, both, chestOf, lerp, type Pose } from '../figure';
import { barbell, group } from '../gear';
import { hang, holding, shoulderOver, type Hold } from '../hinge';
import type { Lift } from '../lift';

export const HOLD = { half: 0.125, turnOut: 10, grip: 0.29, barZ: 0.075, headUp: 0.35, shin: 1, thigh: 46, ahead: 0.02 };

/** The rep, for a lifter who stands like this: the lift's own way, or a lesson's mistake. */
export function rowing(d: number, o: Hold = HOLD): Pose {
  const p = holding(o);
  const C = chestOf(p.hip, p.pelvis);
  // Hanging from nearly straight arms with the shoulder blades let go.
  const low = V(0, hang(shoulderOver(p.hip, p.pelvis, [0.012, 0.01, 0.03]), o.grip, p.at!.bar.z, 0.992), p.at!.bar.z);
  const top = at(C, 0, 0.012, 0.136);
  const bar = low.clone().lerp(top, d);
  // Out around the knees first, then in to the ribs.
  bar.z += 0.035 * Math.sin(Math.PI * d);
  const girdle: [number, number, number] = [lerp(0.012, -0.022, d), lerp(0.01, -0.012, d), lerp(0.03, -0.035, d)];
  return {
    ...p, at: { bar, shoulders: p.at!.shoulders, 'bottom of the ribs': at(C, 0, 0.012, 0.116) },
    arm: both((s) => ({ hand: bar.clone().add(V(s * o.grip, 0, 0)), pole: V(s * 0.75, lerp(0.2, 1.1, d), -0.9), girdle, front: V(0, 0, 1), over: V(0, 0, 1) })),
  };
}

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
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Start with a light bar on a rack at mid-thigh height. Grip it a little wider than your shoulders, palms facing you. Stand up, step clear and set your feet hip width apart. Tighten your middle, bend your knees and push your hips back. Keep your back flat and your neck in line with it. Let the bar hang below your knees.'],
    ['Pull', 'Drive your elbows up and back, and bring the bar toward the top of your stomach, just below your ribs. Let your shoulder blades come together. Stop when the bar reaches you, or comes close without lifting your chest. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the bar until your arms hang long. Keep your back flat and your hips still. After your last rep, push through your feet and stand tall with the bar close to your legs. Walk it back to the rack and make sure both ends are supported before you let go.'],
  ],
  lookFor: 'From the side, your back stays at the same slope through the whole rep. Your arms and shoulder blades move while your hips and knees stay still.',
  mistake: 'Standing up a little with each pull to heave the bar. If your back won’t stay still, use less weight. Start light, and stop if you feel pain.',

  pose: (d) => rowing(d),
  gear(m) {
    const bar = barbell(m);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
