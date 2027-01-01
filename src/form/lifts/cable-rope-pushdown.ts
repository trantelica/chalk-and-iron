import { SIDES, V, across, both, chestOf, lerp, toeDir, type Pose } from '../figure';
import { column, rope } from '../cables';
import { group } from '../gear';
import { armBy, curling, shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const HIP = V(0, 0.9, -0.06);
export const LEAN = 9;
export const GIRDLE: Girdle = [0, -0.014, 0];

/** The rep, with the elbows swung forward and the body leaning further over by this many degrees: none of either when it is right. */
export function pushing(d: number, swing = 0, over = 0): Pose {
  const lean = LEAN + over;
  const C = chestOf(HIP, lean);
  const o = { forward: lerp(9, 5, d) + swing, out: 4, elbow: lerp(76, 174, d), handOut: lerp(-9, 6, d * d) };
  const arm: Pose['arm'] = both((s) => {
    const a = armBy(shoulderIn(C, s, GIRDLE), s, o);
    return { ...a, girdle: GIRDLE, front: V(0, 0, 1), thumb: across(curling(o).add(V(-s * 0.15 * d, 0, 0)), a.elbow, a.hand), over: V(s, 0, 0) };
  });
  return {
    hip: HIP.clone(), pelvis: lean, chest: lean, head: 4, arm, at: { 'between the hands': arm.L.hand.clone().lerp(arm.R.hand, 0.5) },
    leg: both((s) => ({ ankle: V(s * 0.13, 0.08, -0.03), pole: V(s * 0.14, 0, 1), toe: toeDir(s, 12) })),
  };
}

export const lift: Lift = {
  name: 'Cable Rope Pushdown',
  title: 'Cable rope pushdown',
  main: ['triceps'],
  help: ['forearms'],
  steady: ['forearms'],
  view: { az: 56, el: 12, dist: 4.1, at: [0, 1.06, 0.2] },
  views: [['Angle', 56], ['Side', 90], ['Front', 24], ['Back', 200]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Push down', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley above your head, clip on the rope and check the clip is closed. Hold one end in each hand, just above the knots, palms facing each other. Step back, feet about hip width apart, knees soft, leaning forward a little. Pull your elbows to your sides, so the weights lift.'],
    ['Push down', 'Keep your elbows by your sides and push your hands down until your arms are straight, without snapping them. Near the bottom, let the ends of the rope move apart, one beside each thigh. Keep your wrists straight. Hold briefly.'],
    ['Return', 'Take about two seconds to let your hands come back up. Stop when they’re a little higher than your elbows, before your elbows drift forward. After your last rep, step toward the machine and let the rope rise slowly until the weights rest on their stack. Then let go.'],
  ],
  lookFor: 'From the side, your upper arms stay nearly still beside your body while your elbows bend and straighten.',
  mistake: 'Swinging your elbows forward or back, or leaning on the rope to push it down. Use less weight and keep your upper arms beside your body. Stop if you feel pain in your elbow.',

  pose: (d) => pushing(d),
  gear(m) {
    const col = column(m, V(0, 0, 0.88), V(0, 0, -1), 2.02, 2.2);
    const r = rope(m);
    return {
      root: group(col.frame, col.cable, r.root),
      parts: { column: col.frame, cable: col.cable, rope: r.root },
      move(p, _F, eye) {
        const mid = p.at!['between the hands'];
        const wide = p.arm.L.hand.x;
        const pull = col.pulley.clone().sub(mid).normalize();
        const ring = mid.clone().addScaledVector(pull, Math.sqrt(Math.max(0.01, 0.4 ** 2 - wide ** 2)));
        r.lay(ring, SIDES.map(([k]) => ({ hand: p.arm[k].hand, way: p.arm[k].thumb!.clone().negate() })));
        col.run(ring, 0.1);
        col.see(eye);
      },
    };
  },
};
