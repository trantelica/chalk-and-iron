import { LEN, V, both, chestOf, lerp, rad, toeDir } from '../figure';
import { box, group } from '../gear';
import { pair, shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

/** The front foot, and where the ball of the back foot rests, laces down, on the bench. */
const FRONT = V(0.1, 0.08, 0.2);
const BENCH = 0.4;
const REAR = V(-0.1, BENCH + 0.066, -0.65);
const GIRDLE: Girdle = [-0.004, -0.012, 0];

export const lift: Lift = {
  name: 'Dumbbell Bulgarian Split Squat',
  title: 'Dumbbell Bulgarian split squat',
  main: ['quads', 'glutes'],
  help: ['adductors', 'hamstrings', 'forearms'],
  steady: ['forearms'],
  mapNote: 'Your front leg does most of the work. Switch legs to train both sides.',
  oneLeg: 'L',
  view: { az: 52, el: 9, dist: 3.9, at: [0, 0.82, -0.12] },
  views: [['Angle', 52], ['Side', 90], ['Front', 0], ['Back', 215]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Keep your middle tight', seconds: 2.1, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.3, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Stand a long step in front of a bench that can’t slide, a light dumbbell in each hand, arms straight down. Put the top of one foot on the bench behind you. Keep your front foot flat and pointing ahead, a little to the side of your back foot, so you don’t wobble. Try it with no weight first.'],
    ['Lower', 'Take about two seconds to bend your front knee and lower your hips, leaning forward a little. Keep your whole front foot down and your knee pointing the same way as your toes. Lower until your front thigh is about level with the floor, or stop sooner if you can’t stay steady.'],
    ['Stand up', 'Push through your whole front foot to stand until your front leg is almost straight. Let your front leg do most of the work. After your last rep, stand steady, bring your back foot to the floor, then set the dumbbells down. Repeat with the other leg in front.'],
  ],
  lookFor: 'From the side, your front heel stays down and your hips lower smoothly. From the front, your knee follows the direction of your toes.',
  mistake: 'Letting your front knee fall inward. Keep it pointing the same way as your toes. If you wobble, set the dumbbells down and practice without weight, holding something steady if needed. Adjust your stance until your front foot stays flat. Stop if you feel pain in your knee or hip.',

  pose(d) {
    const shin = rad(lerp(3, 11, d));
    const thigh = rad(lerp(11, 84, d));
    const knee = FRONT.clone().add(V(0.012 * Math.sin(Math.PI * d), Math.cos(shin), Math.sin(shin)).normalize().multiplyScalar(LEN.shin));
    const dx = knee.x - 0.09;
    const L = Math.sqrt(LEN.thigh ** 2 - dx * dx);
    const hip = V(0, knee.y + L * Math.cos(thigh), knee.z - L * Math.sin(thigh));
    const lean = lerp(5, 17, d);
    const C = chestOf(hip, lean);
    // The back heel rises as the back leg straightens; the foot turns over its toes.
    const tip = rad(lerp(47, 19, d));
    const toe = V(0, -Math.sin(tip), -Math.cos(tip));
    const sole = V(0, -Math.cos(tip), Math.sin(tip));
    // The flatter the foot, the lower it lies: its top stays on the pad.
    const rear = REAR.clone().setY(REAR.y - 0.013 * d).addScaledVector(toe, -0.11).addScaledVector(sole, 0.055);
    return {
      hip, pelvis: lean, chest: lean, head: lean * 0.4,
      arm: both((s) => {
        const sh = shoulderIn(C, s, GIRDLE);
        // The weights hang straight down, a little out from the thighs.
        const hand = V(s * 0.275, 0, sh.z);
        const x = hand.x - sh.x;
        hand.y = sh.y - Math.sqrt(0.6165 ** 2 - x * x);
        return { hand, pole: V(s * 0.5, 0, -1), girdle: GIRDLE };
      }),
      leg: {
        L: { ankle: FRONT.clone(), knee, toe: toeDir(1, 6) },
        R: { ankle: rear, pole: V(-0.02, -1, 0.35), toe, sole, toes: toe },
      },
    };
  },
  gear(m) {
    const bells = pair(m, () => V(0, 0, 1));
    const z = -0.71;
    const bench = group(box(1.1, 0.07, 0.29, m.pad, 0, BENCH - 0.035, z), box(1, 0.04, 0.06, m.frame, 0, BENCH - 0.09, z));
    for (const x of [-0.42, 0.42]) bench.add(box(0.05, 0.32, 0.05, m.frame, x, 0.17, z), box(0.05, 0.04, 0.4, m.frame, x, 0.02, z));
    return { root: group(bench, bells.root), parts: { bench, ...bells.parts }, move: bells.move };
  },
};
