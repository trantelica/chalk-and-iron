import { SIDES, V, across, both, chestOf, lerp, toeDir, type Frame, type Pose } from '../figure';
import { column, rope } from '../cables';
import { group } from '../gear';
import { armBy, curling, shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const HIP = V(0, 0.875, -0.02);
export const LEAN = 16;
export const GIRDLE: Girdle = [-0.004, 0.03, 0.01];

/** The arms at this point of the rep, for a chest here. `drop` is how many degrees the elbows have sunk forward. */
export function overhead(C: Frame, d: number, drop = 0): Pose['arm'] {
  const o = { forward: lerp(152, 149, d) - drop, out: 3, elbow: lerp(62, 171, d), handOut: lerp(-7, -6, d) };
  return both((s) => {
    const a = armBy(shoulderIn(C, s, GIRDLE), s, o);
    return { ...a, girdle: GIRDLE, front: V(0, 1, 1), thumb: across(curling(o), a.elbow, a.hand), over: V(s, 0, 0) };
  });
}
/** The rep, with the back arched by this many degrees and the elbows dropped: none of either when it is right. */
export function extending(d: number, arch = 0, drop = 0): Pose {
  const [pelvis, chest] = [LEAN + arch * 0.4, LEAN - arch * 0.6];
  const arm = overhead(chestOf(HIP, pelvis, chest), d, drop);
  return {
    hip: HIP.clone(), pelvis, chest, head: 8 - arch * 0.5, arm, at: { 'between the hands': arm.L.hand.clone().lerp(arm.R.hand, 0.5) },
    leg: {
      L: { ankle: V(0.12, 0.08, 0.2), pole: V(0.12, 0, 1), toe: toeDir(1, 8) },
      R: { ankle: V(-0.12, 0.125, -0.3), pole: V(-0.12, 0, 1), toe: V(-0.13, -0.42, 0.9).normalize(), sole: V(0, 0.9, 0.42).normalize(), toes: toeDir(-1, 8) },
    },
  };
}

export const lift: Lift = {
  name: 'Cable Overhead Triceps Extension',
  title: 'Cable overhead triceps extension',
  main: ['triceps'],
  help: ['abs', 'forearms'],
  steady: ['abs', 'forearms'],
  view: { az: 60, el: 10, dist: 4.7, at: [0, 1.06, -0.15] },
  views: [['Angle', 60], ['Side', 90], ['Front', 0], ['Back', 150]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Extend', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley at head height, clip on the rope and check the clip is closed. Hold one end in each hand, palms facing each other. Bring the rope over one shoulder as you turn away. Raise your elbows beside your ears, hands behind your head, cable clear of your neck. Step forward, one foot ahead, and lean forward a little.'],
    ['Extend', 'Keep your elbows pointing up and a little forward. Straighten your arms, without snapping them, until your hands are above and a little in front of your head. Keep your wrists straight, your ribs down and your middle tight. Hold briefly.'],
    ['Return', 'Take about two seconds to bend your elbows and let your hands go back behind your head, as far as is comfortable. After your last rep, keep hold of the rope and step back slowly until the weights rest. Then bring the rope over one shoulder as you turn to face the machine.'],
  ],
  lookFor: 'From the side, your upper arms stay nearly still beside your ears while your elbows bend and straighten. Your lower back keeps the same shape.',
  mistake: 'Arching your lower back or letting your elbows drop forward to finish the rep. Use less weight. Start light, and stop if you feel pain in your elbow or shoulder.',

  pose: (d) => extending(d),
  gear(m) {
    const col = column(m, V(0, 0, -1.25), V(0, 0, 1), 1.62, 2.1);
    const r = rope(m);
    return {
      root: group(col.frame, col.cable, r.root),
      parts: { column: col.frame, cable: col.cable, rope: r.root },
      move(p) {
        const mid = p.at!['between the hands'];
        const wide = p.arm.L.hand.x;
        const pull = col.pulley.clone().sub(mid).normalize();
        const ring = mid.clone().addScaledVector(pull, Math.sqrt(Math.max(0.01, 0.4 ** 2 - wide ** 2)));
        r.lay(ring, SIDES.map(([k]) => ({ hand: p.arm[k].hand, way: p.arm[k].thumb!.clone().negate() })));
        col.run(ring, 0.2);
      },
    };
  },
};
