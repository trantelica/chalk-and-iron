import { SIDES, V, across, at, both, chestOf, elbowOf, lerp, pitched, rad, type Pose } from '../figure';
import { column, rope } from '../cables';
import { box, group } from '../gear';
import type { Lift } from '../lift';

/** Knees on a mat, toes tucked under; the hips sit back a little behind the knees and stay there. */
export const KNEE = V(0.115, 0.043, 0);
export const ANKLE = V(0.115, 0.137, -0.4093);
export const SIT = 17;

/** On both knees: how far the thighs tip back from upright, and the lean of the hips, the chest and the head. The hands stay beside the head. */
export function kneeling(pelvis: number, chest: number, head: number, sit = SIT): Pose {
  const HIP = V(0, KNEE.y + 0.42 * Math.cos(rad(sit)), -0.42 * Math.sin(rad(sit)));
  const H = pitched(at(chestOf(HIP, pelvis, chest), 0, 0.33, -0.015), head);
  const arm: Pose['arm'] = both((s) => ({ hand: at(H, s * 0.142, 0.1, 0.07), pole: V(0, 0, 0), front: V(0, 0, 1), over: V(s, 0, 0) }));
  const C = chestOf(HIP, pelvis, chest);
  for (const [k, s] of SIDES) {
    const a = arm[k];
    const sh = at(C, s * 0.185, 0.245 + 0.02, -0.012 + 0.02);
    a.girdle = [0, 0.02, 0.02];
    a.elbow = elbowOf(sh, a.hand, V(s * 0.35, 0, 0).addScaledVector(C.y, -0.6).addScaledVector(C.z, 1));
    // Palms in with the fists up: the thumbs point back, toward the knots.
    a.thumb = across(H.y, a.elbow, a.hand).negate();
  }
  return {
    hip: HIP, pelvis, chest, head, arm, at: { 'between the hands': arm.L.hand.clone().lerp(arm.R.hand, 0.5) },
    leg: both((s) => ({ ankle: V(s * ANKLE.x, ANKLE.y, ANKLE.z), knee: V(s * KNEE.x, KNEE.y, KNEE.z), toe: V(0, -1, 0), sole: V(0, 0, 1), toes: V(0, -0.02, 1) })),
  };
}

export const lift: Lift = {
  name: 'Cable Kneeling Crunch',
  title: 'Cable kneeling crunch',
  main: ['abs'],
  help: ['obliques', 'forearms'],
  steady: ['forearms'],
  view: { az: 58, el: 12, dist: 4.4, at: [0, 0.88, 0.3] },
  views: [['Angle', 58], ['Side', 90], ['Front', 20], ['Back', 205]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Curl down', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley high, clip on the rope and check the clip is closed. Face the machine and take one end in each hand. Step back and kneel carefully on a mat. Hold your hands beside your head, palms facing in, thumbs toward the knots, with the rope off your neck. Push your hips back a little and lean forward until the weights lift.'],
    ['Curl down', 'Round your back to bring your ribs toward your hips, like rolling up a rug from the top. Your hands and head come along. Don’t pull with your arms or sit back onto your heels. Stop when you can’t curl further without moving your hips. Hold briefly.'],
    ['Return', 'Take about two seconds to unroll until your back is long again. Stop before the rope pulls you upright. After your last rep, keep hold of the rope, stand up carefully and step toward the machine. Let the weights rest before you let go.'],
  ],
  lookFor: 'From the side, your hips stay in the same place. Only your back curls and uncurls.',
  mistake: 'Sitting back or bowing from the hips with a straight back. That moves the weight without working your abs much. Use less weight and think ribs to hips. Stop if you feel pain in your back or neck.',

  pose: (d) => kneeling(lerp(20, 31, d), lerp(24, 86, d), lerp(26, 104, d)),

  gear(m) {
    const col = column(m, V(0, 0, 1.12), V(0, 0, -1), 2.02, 2.2);
    const r = rope(m);
    const mat = box(0.6, 0.012, 1, m.pad, 0, 0.003, -0.12);
    return {
      root: group(col.frame, col.cable, r.root, mat),
      parts: { column: col.frame, cable: col.cable, rope: r.root, mat },
      move(p, _F, eye) {
        const mid = p.at!['between the hands'];
        const wide = p.arm.L.hand.x;
        const pull = col.pulley.clone().sub(mid).normalize();
        const ring = mid.clone().addScaledVector(pull, Math.sqrt(0.38 ** 2 - wide ** 2));
        r.lay(ring, SIDES.map(([k]) => ({ hand: p.arm[k].hand, way: p.arm[k].thumb! })));
        col.run(ring, 0.55);
        col.see(eye);
      },
    };
  },
};
