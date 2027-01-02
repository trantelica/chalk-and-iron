import { BALL, LEN, V, at, both, chestOf, lerp, rad, type Leg, type Pose, type Side } from '../figure';
import { box, cyl, group, put, rod, type Materials } from '../gear';
import { shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

/** The ball of the left foot, which stays where it is. */
export const BALL_AT = V(0.11, 0.08 + BALL[0], 0.085);
/** Where the left hand holds the upright handle of the support. */
export const HOLD = V(0.44, 1.02, 0.27);
const POST = HOLD;
const GIRDLE: Girdle = [0, -0.008, 0];

export interface Sissy { /** The heel's rise, the shin's lean forward and the thigh's lean back, in degrees. */ heel: number; shin: number; thigh: number; /** The trunk's lean back; the thighs' own unless the hips bend. */ trunk?: number }
/** The rep: knees forward, heels up, and thighs, hips and trunk leaning back as one. */
export const sissy = (d: number): Sissy => ({ heel: lerp(0, 37, d ** 0.9), shin: lerp(3, 44, d), thigh: lerp(3, 27, d) });

export function legsOf(o: Sissy): { hip: ReturnType<typeof V>; leg: Record<Side, Leg> } {
  const r = rad(o.heel);
  const toe = V(0, -Math.sin(r), Math.cos(r));
  const sole = V(0, Math.cos(r), Math.sin(r));
  const hip = V(0, 0, 0);
  const leg = both((s): Leg => {
    const ankle = BALL_AT.clone().setX(s * BALL_AT.x).addScaledVector(sole, -BALL[0]).addScaledVector(toe, -BALL[1]);
    const knee = ankle.clone().add(V(0, Math.cos(rad(o.shin)), Math.sin(rad(o.shin))).multiplyScalar(LEN.shin));
    const dx = knee.x - s * 0.09;
    const L = Math.sqrt(LEN.thigh ** 2 - dx * dx);
    hip.set(0, knee.y + L * Math.cos(rad(o.thigh)), knee.z - L * Math.sin(rad(o.thigh)));
    return { ankle, knee, toe: toe.clone(), sole: sole.clone(), toes: V(0, 0, 1) };
  });
  return { hip, leg };
}
export function squatting(o: Sissy): Pose {
  const { hip, leg } = legsOf(o);
  const trunk = o.trunk ?? -o.thigh;
  const C = chestOf(hip, trunk);
  const free = shoulderIn(C, -1, GIRDLE);
  const down = V(-0.1, -1, 0.05).normalize();
  return {
    hip, pelvis: trunk, chest: trunk, head: trunk * 0.6, leg, at: { hold: HOLD.clone() },
    arm: {
      L: { hand: HOLD.clone(), pole: V(0.5, -1, -0.3), girdle: GIRDLE, front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(1, 0, 0) },
      R: { hand: at({ o: free, x: V(1, 0, 0), y: down, z: V(0, 0, 1) }, 0, 0.545, 0), pole: V(-0.4, 0, -1), girdle: GIRDLE, front: V(0, 0, 1), flat: true, open: { fingers: down, back: V(-1, 0.1, 0).normalize() } },
    },
  };
}

/** A post bolted to the floor with an upright handle on it. */
export function post(m: Materials, HOLD = POST) {
  const handle = rod([V(HOLD.x, HOLD.y + 0.2, HOLD.z + 0.075), V(HOLD.x, HOLD.y + 0.19, HOLD.z + 0.02), V(HOLD.x, HOLD.y + 0.15, HOLD.z), V(HOLD.x, HOLD.y, HOLD.z), V(HOLD.x, HOLD.y - 0.15, HOLD.z), V(HOLD.x, HOLD.y - 0.19, HOLD.z + 0.02), V(HOLD.x, HOLD.y - 0.2, HOLD.z + 0.075)], 0.0155, m.steel);
  const stand = group(box(0.08, 1.75, 0.08, m.frame, HOLD.x, 0.875, HOLD.z + 0.11), box(0.34, 0.03, 0.34, m.frame, HOLD.x + 0.06, 0.015, HOLD.z + 0.11), ...[1, -1].map((s) => put(cyl(0.014, 0.02, m.steel), HOLD.x + 0.06 + s * 0.12, 0.035, HOLD.z + 0.22)));
  return { root: group(stand, handle), parts: { support: stand, handle } };
}

export const lift: Lift = {
  name: 'Bodyweight Sissy Squat',
  title: 'Sissy squat',
  main: ['quads'],
  help: ['abs', 'glutes', 'calves'],
  steady: ['abs', 'glutes', 'calves'],
  view: { az: -52, el: 9, dist: 3.9, at: [0.06, 0.84, 0.1] },
  views: [['Angle', -52], ['Side', -90], ['Front', 0], ['Back', 205]],
  ease: true,
  phases: [
    { caption: 'Stand tall', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Knees forward', seconds: 2.6, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.6, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Stand beside something fixed that can’t tip or slide, such as a post on a rack. Pull on it to test it. Hold it with one hand at about waist to chest height, thumb wrapped around. Place your feet hip width apart, toes forward. Squeeze your buttocks and tighten your middle, so your thighs and body make one line.'],
    ['Lower', 'Take two to three seconds to bend your knees and let them travel forward over your toes. Your heels rise, and your thighs and body lean back together. Stay on the balls of your feet. Stop while your hips are still straight and your knees feel fine. Hold briefly.'],
    ['Stand up', 'Push through the balls of your feet until your legs are straight and your heels are down. Help with your hand as much as you need. Finish standing tall, and let go only once both feet are flat. Hold with the other hand for your next set.'],
  ],
  lookFor: 'From the side, your knees, hips and shoulders stay in one straight line that leans back as your knees go forward.',
  mistake: 'Sitting your hips back, which turns it into an ordinary squat. Keep your hips straight and go less far. Stuck? Let your hips bend, put your heels down and pull yourself up with your hand. Start with small bends, and stop if you feel pain in your knee.',
  pose: (d) => squatting(sissy(d)),
  gear(m) { return { ...post(m), move() {} }; },
};
