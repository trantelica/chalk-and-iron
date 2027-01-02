import { V, across, both, lerp } from '../figure';
import { inclineBench, inclined, lyingGirdle, lyingLegs, shoulderAt } from '../bench';
import { group } from '../gear';
import { armBy, curling, pair } from '../stand';
import type { Lift } from '../lift';

export const RISE = 55;
/** Leaning back into the pad a little more than for a press, so the upper back and head rest on it. */
export const BODY = { ...inclined(RISE), pelvis: RISE - 83, chest: RISE - 106, head: RISE - 92 };

export const lift: Lift = {
  name: 'Dumbbell Incline Curl',
  title: 'Dumbbell incline curl',
  main: ['biceps'],
  help: ['forearms'],
  mapNote: 'A muscle under your biceps, the brachialis, helps bend your elbows too.',
  view: { az: 48, el: 12, dist: 3.6, at: [0, 0.72, 0.02] },
  views: [['Angle', 48], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Hang', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Lock the bench a little more upright than halfway, about 55 degrees. Sit with a light dumbbell on each thigh, feet flat, then lean back until your head, upper back and hips are on it. Lower the weights to hang straight down beside the bench, palms facing forward, thumbs wrapped around the handles.'],
    ['Curl', 'Bend both elbows to curl the dumbbells toward your shoulders. Keep your palms facing up and your wrists straight. Let your upper arms hang nearly still. Stop before you need to swing your elbows forward, and hold briefly.'],
    ['Lower', 'Take about two seconds to lower the dumbbells until your arms are almost straight. Stop sooner if the front of your shoulders feels uncomfortable. After your last rep, bring the weights to your thighs before you sit up.'],
  ],
  lookFor: 'From the side, your upper arms stay nearly upright while your forearms swing up and down. Your back stays against the bench.',
  mistake: 'Swinging your elbows forward to finish the curl, so your shoulders help lift the weights. Use lighter dumbbells than for a standing curl. Stop if you feel pain, especially at the front of your shoulder.',

  pose(d) {
    return {
      hip: BODY.hip.clone(), pelvis: BODY.pelvis, chest: BODY.chest, head: BODY.head, leg: lyingLegs(BODY),
      arm: both((s) => {
        const o = { forward: lerp(-3, 3, d), out: 15, elbow: lerp(168, 46, d), handOut: lerp(14, 20, d) + 6 * Math.sin(Math.PI * d) };
        const a = armBy(shoulderAt(s, BODY), s, o);
        return { ...a, girdle: lyingGirdle, front: V(0, 0, 1), thumb: across(V(s, 0, 0), a.elbow, a.hand), over: curling(o).negate() };
      }),
    };
  },
  gear(m) {
    const bench = inclineBench(m, RISE);
    const bells = pair(m, (p, k) => p.arm[k].thumb!.clone());
    return { root: group(bench, bells.root), parts: { bench, ...bells.parts }, move: bells.move };
  },
};
