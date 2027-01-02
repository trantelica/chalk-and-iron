import { V, both, lerp, type Pose } from '../figure';
import { FLAT_KNEE, chestIn, flatFeet, kneelingPad, leaning } from '../kneel';
import type { Lift } from '../lift';

/** How far back the body leans at the far end, in degrees. */
export const BACK = 32;

/** Leaning back this far from the knees, arms reaching ahead. `sit` folds the hips and `arch` bends the back, for the lesson's mistakes. */
export function leaningBack(back: number, sit = 0, arch = 0): Pose {
  const b = leaning(FLAT_KNEE, -back, sit);
  b.chest -= arch;
  b.head = b.chest + lerp(0, 8, back / BACK);
  const C = chestIn(b);
  return {
    ...b, leg: flatFeet(), at: {},
    arm: both((s) => ({
      hand: C.o.clone().addScaledVector(C.x, s * 0.17).addScaledVector(C.y, 0.215).addScaledVector(C.z, 0.515), pole: C.y.clone().negate().add(V(s * 0.5, 0, 0)), girdle: [0, -0.006, 0.01], front: C.y.clone(), flat: true,
      open: { fingers: C.z.clone(), back: C.y.clone() },
    })),
  };
}

export const lift: Lift = {
  name: 'Bodyweight Reverse Nordic Curl',
  title: 'Reverse Nordic curl',
  main: ['quads'],
  help: ['abs', 'glutes'],
  steady: ['abs', 'glutes'],
  view: { az: 62, el: 9, dist: 3.6, at: [0, 0.62, -0.1] },
  views: [['Angle', 62], ['Side', 90], ['Front', 14], ['Back', 205]],
  ease: true,
  phases: [
    { caption: 'Kneel tall', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lean back', cue: 'Hips stay straight', seconds: 3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Come up', cue: 'Breathe out', seconds: 1.7, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Kneel on a thick pad with your knees hip width apart and the tops of your feet flat behind you. Kneel tall, so your shoulders are over your hips and your hips over your knees. Reach your arms straight ahead, palms down. Tighten your middle and squeeze your buttocks. Keep the space behind you clear.'],
    ['Lean back', 'Take about three seconds to lean back from your knees only. Thighs, hips and shoulders move together in one straight line. Stop at about a third of the way to the floor, or sooner if your hips start to bend, your back starts to arch or your knees hurt. Hold briefly.'],
    ['Come up', 'Push your shins and feet into the pad to bring your whole body back up in one piece, until you’re kneeling tall. Stuck? Bend at your hips, bring your chest forward and sit back onto your heels. After your last rep, put your hands on the floor ahead and stand up one foot at a time.'],
  ],
  lookFor: 'From the side, your knees, hips and shoulders stay in one straight line as you lean back and as you come up.',
  mistake: 'Sitting back toward your heels or arching your back to go lower. Squeeze your buttocks and lean back less. Too hard? Hold a sturdy post in front of you with both hands. Go a little further over weeks, not in one day, and stop if you feel pain in your knee.',
  pose: (d) => leaningBack(BACK * d),
  gear(m) { const pad = kneelingPad(m); return { root: pad, parts: { pad }, move() {} }; },
};
