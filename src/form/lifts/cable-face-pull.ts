import { LEN, SIDES, V, across, at, both, chestOf, elbowOf, lerp, toeDir, type Arm, type Side } from '../figure';
import { column, rope } from '../cables';
import { group } from '../gear';
import type { Lift } from '../lift';

const HIP = V(0, 0.9, -0.015);
const LEAN = -3;
const PULLEY_Y = 1.6;

export const lift: Lift = {
  name: 'Cable Face Pull',
  title: 'Cable face pull',
  main: ['rear shoulder'],
  help: ['mid back', 'traps', 'side shoulder'],
  mapNote: 'The small rotator cuff muscles at the back of your shoulders help turn your arms outward.',
  view: { az: 128, el: 14, dist: 4.1, at: [0, 1.06, 0.3] },
  views: [['Angle', 128], ['Side', 90], ['Back', 180], ['Front', 40]],
  ease: true,
  phases: [
    { caption: 'Reach', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Pull', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.5, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley at about forehead height. Clip on the rope and check that the clip is fully closed. Start light. Hold one end in each hand, palms facing each other, thumbs toward the knots. Step back until your arms are long and the weights lift. Stand tall, feet hip width apart, knees soft.'],
    ['Pull', 'Pull toward your forehead and spread the ends of the rope apart. Keep the middle of the rope clear of your face. Your elbows go out at about shoulder height as your hands turn back beside your forehead, higher than your elbows. Keep your wrists straight. Hold briefly.'],
    ['Return', 'Take about two seconds to let your arms straighten in front of you. Keep standing tall. After your last rep, step forward until the weights rest on their stack.'],
  ],
  lookFor: 'At the end, your hands are higher than your elbows, and your elbows are out to the sides.',
  mistake: 'Using too much weight, so you lean back and pull to your chest. Go light enough to finish with your hands beside your forehead. Stop if you feel sharp pain.',

  pose(d) {
    const C = chestOf(HIP, LEAN);
    const arm: Record<Side, Arm> = both((s) => {
      const girdle: [number, number, number] = [lerp(0.004, -0.012, d), lerp(0, 0.004, d), lerp(0.035, -0.035, d)];
      const sh = at(C, s * (0.185 + girdle[0]), 0.245 + girdle[1], -0.012 + girdle[2]);
      const far = V(s * 0.055, 1.49, 0);
      far.z = sh.z + Math.sqrt(((LEN.upper + LEN.fore) * 0.996) ** 2 - (sh.x - far.x) ** 2 - (far.y - sh.y) ** 2);
      const near = sh.clone().add(V(s * 0.17, 0.235, 0.17));
      const hand = far.clone().lerp(near, d);
      // The hands spread as they come back.
      hand.x += s * 0.03 * Math.sin(Math.PI * d);
      return { hand, pole: V(s, lerp(-0.75, -0.18, d), lerp(-0.1, -0.3, d)), girdle, front: V(0, 0.4, 1) };
    });
    for (const [k, s] of SIDES) {
      const a = arm[k];
      const sh = at(C, s * (0.185 + a.girdle![0]), 0.245 + a.girdle![1], -0.012 + a.girdle![2]);
      a.elbow = elbowOf(sh, a.hand, a.pole!);
      a.thumb = across(V(s * lerp(0.05, 0.1, d), lerp(1, 0.75, d), lerp(-0.25, -1, d)), a.elbow, a.hand);
      a.over = V(s, 0, 0);
    }
    return {
      hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: 0, arm, at: { 'between the hands': arm.L.hand.clone().lerp(arm.R.hand, 0.5) },
      leg: both((s) => ({ ankle: V(s * 0.13, 0.08, -0.01), pole: V(s * 0.1, 0, 1), toe: toeDir(s, 10) })),
    };
  },

  gear(m) {
    const col = column(m, V(0, 0, 1.45), V(0, 0, -1), PULLEY_Y);
    const r = rope(m);
    return {
      root: group(col.frame, col.cable, r.root),
      parts: { column: col.frame, cable: col.cable, rope: r.root },
      move(p) {
        const mid = p.at!['between the hands'];
        const wide = p.arm.L.hand.x;
        const pull = col.pulley.clone().sub(mid).normalize();
        const ring = mid.clone().addScaledVector(pull, Math.sqrt(Math.max(0.01, 0.4 ** 2 - wide ** 2)));
        r.lay(ring, SIDES.map(([k]) => ({ hand: p.arm[k].hand, way: p.arm[k].thumb! })));
        col.run(ring, 0.18);
      },
    };
  },
};
