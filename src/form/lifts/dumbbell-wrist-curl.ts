import { V, both, lerp, rad, type Pose } from '../figure';
import { flatBench } from '../bench';
import { group } from '../gear';
import { feetFlat } from '../sit';
import { pair, type Girdle } from '../stand';
import type { Lift } from '../lift';

const HIP = V(0, 0.527, -0.2);
const LEAN = 34;
/** From the knuckles below the wrists (0) to above them (1), in degrees from level. */
const [DOWN, UP] = [-34, 43];
const GIRDLE: Girdle = [-0.02, -0.012, 0.03];

/** The curl at this point of the rep, the wrists this far up off the thighs. */
export function wristCurl(d: number, up = 0): Pose {
  const leg = feetFlat(0.17, 0.235, 10);
  return {
    hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: 18, leg,
    arm: both((s) => {
      // Along the top of the thigh, the wrist just past the knee.
      const wrist = V(s * 0.165, 0.576 + up, 0.264 - up * 0.2);
      const a = rad(lerp(DOWN, UP, d));
      const out = V(0, Math.sin(a), Math.cos(a));
      return { hand: wrist, pole: V(s * 0.6, -0.5, -1), girdle: GIRDLE, front: V(0, 1, 0), knuckles: out, thumb: V(s, 0, 0), over: V(0, -Math.cos(a), Math.sin(a)) };
    }),
  };
}

/** How big the dumbbells are beside the usual ones. */
export const SMALL = 0.72;
export const lift: Lift = {
  name: 'Dumbbell Wrist Curl',
  title: 'Dumbbell wrist curl',
  main: ['forearms'],
  help: [],
  mapNote: 'The muscles on the palm side of your forearms do the work. Turning your palms down would work the other side.',
  view: { az: 52, el: 20, dist: 2.9, at: [0, 0.62, 0.12] },
  views: [['Angle', 52], ['Close-up', 108, { el: 16, dist: 1.25, at: [0.165, 0.65, 0.2] }], ['Side', 90], ['Front', 0]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.1, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 1.7, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Sit on the end of a bench, feet flat and shoulder width apart. Hold light dumbbells, thumbs wrapped. Rest your forearms on your thighs, palms up, wrists just past your knees. Or kneel facing the long side of a bench. Rest both forearms across it, palms up, with your wrists just past the far edge.'],
    ['Curl', 'Keep your forearms resting on your thighs or the bench. Bend only your wrists to bring your knuckles up toward you. Curl as far as feels comfortable without lifting your forearms or loosening your grip. Hold briefly.'],
    ['Lower', 'Take almost two seconds to lower the dumbbells until your hands are a little below your wrists. Don’t let the weights pull your wrists down hard. After your last rep, straighten your wrists, then set the weights down.'],
  ],
  lookFor: 'From the side, your forearms stay supported on your thighs, or on the bench. Your elbows stay still. Only your hands move.',
  mistake: 'Using too much weight, so your forearms lift or the weights drop at the bottom. Go light: this is a small movement. Stop if you feel pain in your wrist.',

  pose: (d) => wristCurl(d),
  gear(m) {
    const bench = flatBench(m);
    bench.position.z = -0.1;
    const bells = pair(m, () => V(1, 0, 0), SMALL);
    return { root: group(bench, bells.root), parts: { bench, ...bells.parts }, move: bells.move };
  },
};
