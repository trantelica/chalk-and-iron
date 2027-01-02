import { V, at, both, lerp, pitched, type Pose } from '../figure';
import { barbell, group } from '../gear';
import { hipsOver, MID_FOOT, type Stance } from '../hinge';
import type { Lift } from '../lift';

export const STANCE: Stance = { half: 0.15, turnOut: 10 };
/** Where the bar lies on the back: this far up from the hips, and this far behind them. */
const [UP, BEHIND] = [0.485, 0.092];

/** Bowing from the hips with the bar on the upper back, and always over the middle of the feet. */
export function bowing(shin: number, thigh: number): Pose {
  const { hip, leg } = hipsOver(STANCE, shin, thigh);
  const pitch = ((Math.asin((MID_FOOT - hip.z) / Math.hypot(UP, BEHIND)) + Math.atan(BEHIND / UP)) * 180) / Math.PI;
  const P = pitched(hip, pitch);
  const bar = at(P, 0, UP, -BEHIND);
  return {
    hip, pelvis: pitch, chest: pitch, head: pitch * 0.86, leg, at: { bar },
    arm: both((s) => ({ hand: bar.clone().add(V(s * 0.37, 0, 0)), pole: at(P, 0, -1, -0.35).sub(hip), girdle: [-0.005, 0, -0.012], front: at(P, 0, 1, 0.4).sub(hip), over: at(P, 0, 0.3, -1).sub(hip) })),
  };
}
export const hinging = (d: number) => bowing(lerp(12, -10, d), lerp(-3, 31, d));

export const lift: Lift = {
  name: 'Barbell Good Morning',
  title: 'Barbell good morning',
  note: 'Do it inside a rack, with its safety bars just below the lowest point the bar reaches.',
  main: ['hamstrings', 'lower back'],
  help: ['glutes'],
  view: { az: 52, el: 9, dist: 3.9, at: [0, 0.86, 0] },
  views: [['Angle', 52], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Stand tall', cue: 'Breathe in', seconds: 0.8, from: 0, to: 0, step: 0 },
    { caption: 'Hips back', cue: 'Keep your middle tight', seconds: 2.6, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.7, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Start with an empty bar, inside a rack. Set the safety bars just below your lowest point and test them. Rest the bar on the muscle across your upper back, never on your neck. Grip it evenly, outside your shoulders. Stand tall, step back, feet about shoulder width apart. Bend your knees a little and tighten your middle.'],
    ['Hips back', 'Take two to three seconds to push your hips straight back and let your chest come down. Keep the same small bend in your knees and your back flat. Stop when your hips can’t go further back, or sooner, before your back starts to round. You don’t have to reach level. Hold briefly.'],
    ['Stand up', 'Push your feet into the floor and drive your hips forward until you stand tall. Don’t lean back at the top. After your last rep, walk forward until the bar touches the rack, then bend your knees to set it on both hooks.'],
  ],
  lookFor: 'From the side, your hips travel back while your back keeps one flat shape. The bar stays over the middle of your feet.',
  mistake: 'Rounding your back to get lower. Bow less far and push your hips back instead. Can’t stand up? Bend your knees until the bar rests on the safety bars, then duck out. Go much lighter than you squat, and stop if you feel pain in your back.',
  pose: hinging,
  gear(m) {
    const bar = barbell(m, [[0.16, 0.035, 0.7]]);
    return { root: group(bar.root), parts: { bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); } };
  },
};
