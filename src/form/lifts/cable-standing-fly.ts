import { LEN, SIDES, V, at, both, chestOf, lerp, rad, toeDir, type Arm, type Side } from '../figure';
import { aim, column, handle } from '../cables';
import { group, nearGlass } from '../gear';
import type { Lift } from '../lift';

const COLUMN = V(1.32, 0, -0.32);
const PULLEY_Y = 1.36;
const HIP = V(0, 0.876, 0);
const LEAN = 8;
/** Wide, a little in front of the shoulders; and together. The angle runs from straight out to the side toward the front. */
const WIDE = 10;
const ELBOW = 158;

export const lift: Lift = {
  name: 'Cable Standing Fly',
  title: 'Cable standing fly',
  main: ['chest'],
  help: ['front shoulder'],
  view: { az: 36, el: 12, dist: 4.9, at: [0, 0.98, 0] },
  views: [['Angle', 36], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Open', cue: 'Breathe in', seconds: 0.5, from: 0, to: 0, step: 0 },
    { caption: 'Bring together', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Bring together', cue: 'Hold briefly', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Open', cue: 'Breathe in', seconds: 2.2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set both pulleys at shoulder height. Take a handle in each hand and step forward until the weights lift off their stacks. Stand with one foot ahead, knees soft. Lean forward a little and tighten your middle. Open your arms just below shoulder height, elbows slightly bent, wrists straight, palms facing forward.'],
    ['Bring together', 'Sweep your arms forward in a wide arc, as if hugging a tree. Keep the same slight bend in your elbows. Bring your hands together in front of your chest, palms facing each other, and hold briefly.'],
    ['Open', 'Take about two seconds to open your arms again. Stop when your hands are level with the front of your chest, or sooner if your shoulders feel uncomfortable. After your last rep, step back until the weights rest on their stacks.'],
  ],
  lookFor: 'The bend in your elbows stays the same from start to finish. Your body stays still, and your shoulders stay away from your ears.',
  mistake: 'Bending and straightening your elbows, which turns it into a press. If you can’t keep the bend still, use less weight. Start light, and stop if you feel sharp pain.',

  pose(d) {
    const C = chestOf(HIP, LEAN);
    const reach = Math.sqrt(LEN.upper ** 2 + LEN.fore ** 2 - 2 * LEN.upper * LEN.fore * Math.cos(rad(ELBOW)));
    const girdle: [number, number, number] = [lerp(-0.008, 0.008, d), -0.008, lerp(-0.025, 0.03, d)];
    const arm: Record<Side, Arm> = both((s) => {
      const sh = at(C, s * (0.185 + girdle[0]), 0.245 + girdle[1], -0.012 + girdle[2]);
      const inside = Math.asin((0.185 + girdle[0] - 0.05) / (reach * 0.985));
      const a = lerp(rad(WIDE), Math.PI / 2 + inside, d);
      // Out to the side, then round to the front, on one shallow sweep down.
      const dir = V(s * Math.cos(a), lerp(-0.1, -0.17, d), Math.sin(a)).normalize();
      const back = V(s * Math.sin(a), -0.55, -Math.cos(a));
      return { hand: sh.clone().addScaledVector(dir, reach), pole: back, girdle, front: V(0, 1, 0.2), thumb: V(0, 1, 0.12).normalize(), over: V(s * Math.sin(a), 0, -Math.cos(a)) };
    });
    return {
      hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: 2, arm,
      leg: { L: { ankle: V(0.11, 0.08, 0.25), pole: V(0.1, 0, 1), toe: toeDir(1, 8) }, R: { ankle: V(-0.12, 0.118, -0.27), pole: V(-0.1, 0, 1), toe: V(-0.17, -0.42, 0.89).normalize(), sole: V(-0.079, 0.908, 0.411).normalize(), toes: toeDir(-1, 11) } },
      at: { 'between the hands': arm.L.hand.clone().lerp(arm.R.hand, 0.5) },
    };
  },

  gear(m) {
    const cols = SIDES.map(([, s]) => column(m, V(s * COLUMN.x, 0, COLUMN.z), V(-s, 0, 0), PULLEY_Y));
    const grips = SIDES.map(() => handle(m));
    const see = nearGlass(cols[0].frame, cols[1].frame);
    return {
      root: group(...cols.flatMap((c) => [c.frame, c.cable]), ...grips),
      parts: { 'left column': cols[0].frame, 'right column': cols[1].frame, 'left handle': grips[0], 'right handle': grips[1], 'left cable': cols[0].cable, 'right cable': cols[1].cable },
      move(p, _F, eye) {
        see(eye);
        SIDES.forEach(([k], i) => cols[i].run(aim(grips[i], p.arm[k].hand, p.arm[k].thumb!, cols[i].pulley), 0.45));
      },
    };
  },
};
