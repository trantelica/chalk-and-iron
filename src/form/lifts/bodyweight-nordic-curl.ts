import type { Vector3 } from 'three';
import { V, at, both, lerp, type Pose } from '../figure';
import { box, cyl, group, put, type Materials } from '../gear';
import { THICK, TUCKED, chestIn, kneelingPad, leaning, tucked } from '../kneel';
import { smooth } from '../lesson';
import type { Lift } from '../lift';

/** How far the body leans when the chest is a hand's width from the floor, and when the hands land. */
export const LOW = 79;
export const LAND = 66;
/** Where the hands land. The wrist of a flat hand is this high. */
export const PALM = 0.0575;
export const LANDING = V(0.29, PALM, 0.855);
/** The padded bar over the lower legs, just above the heels. */
export const ANCHOR = V(0, 0.221, -0.345);

/** Leaning this far from the knees. Until they land, the hands wait in front of the chest, palms forward. `on` lands them on something else, and sooner. */
export function curling(lean: number, fold = 0, on: { land: Vector3; from: number; settle: number; landed: number } = { land: LANDING, from: 26, settle: 46, landed: LAND }): Pose {
  const { land } = on;
  const b = leaning(TUCKED.knee, lean, fold);
  const C = chestIn(b);
  const w = smooth((lean - on.from) / (on.landed - on.from));
  const mix = (a: Vector3, z: Vector3) => a.clone().lerp(z, w).normalize();
  return {
    ...b, head: b.chest - lerp(0, 9, w), leg: tucked(), at: {},
    arm: both((s) => {
      const carried = C.o.clone().addScaledVector(C.x, s * 0.25).addScaledVector(C.y, 0.17).addScaledVector(C.z, 0.33);
      const fingers = mix(C.y.clone().addScaledVector(C.z, 0.35), V(0, 0, 1));
      const back = mix(C.z.clone().negate().addScaledVector(C.y, 0.35), V(0, 1, 0));
      back.addScaledVector(fingers, -back.dot(fingers)).normalize();
      // First the arms reach down and ahead, moving with the body; then each hand settles on its own spot on the floor.
      const sh = at(C, s * 0.185, 0.245, 0);
      const ready = carried.add(sh.clone().multiplyScalar(-1)).lerp(V(s * 0.1, -0.46, 0.11), w).add(sh);
      return { hand: ready.lerp(land.clone().setX(s * land.x), smooth((lean - on.settle) / (on.landed - on.settle))), pole: C.y.clone().negate().add(V(s * 0.75, 0, 0)), girdle: [0, 0, lerp(0.005, 0, w)], front: V(0, 0, 1), flat: true, open: { fingers, back } };
    }),
  };
}

/** The pad and the padded bar that holds the lower legs, on a frame that stands on the floor. */
export function anchor(m: Materials) {
  const pad = kneelingPad(m, THICK, 0.36, 0.09);
  const roller = group(put(cyl(0.045, 0.44, m.pad, 'x'), ANCHOR.x, ANCHOR.y, ANCHOR.z), put(cyl(0.014, 0.7, m.steel, 'x'), ANCHOR.x, ANCHOR.y, ANCHOR.z));
  const frame = group(...[1, -1].flatMap((s) => [box(0.05, ANCHOR.y + 0.03, 0.06, m.frame, s * 0.345, (ANCHOR.y + 0.03) / 2, ANCHOR.z), box(0.05, 0.035, 0.84, m.frame, s * 0.345, 0.0175, -0.26)]));
  return { root: group(pad, roller, frame), parts: { pad, 'ankle bar': roller, frame } };
}

export const lift: Lift = {
  name: 'Bodyweight Nordic Curl',
  title: 'Nordic curl',
  main: ['hamstrings'],
  help: ['glutes', 'lower back', 'chest', 'triceps'],
  steady: ['glutes', 'lower back'],
  mapNote: 'Your chest and triceps help only at the floor, when your hands catch you and push you back up.',
  view: { az: 58, el: 9, dist: 3.9, at: [0, 0.56, 0.24] },
  views: [['Angle', 58], ['Side', 90], ['Front', 18], ['Back', 215]],
  ease: true,
  phases: [
    { caption: 'Kneel tall', cue: 'Breathe in', seconds: 0.8, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'As slowly as you can', seconds: 4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Push up', cue: 'Breathe out', seconds: 1.9, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Kneel on a pad, knees hip width apart. Hook your lower legs under a padded bar that can’t move, just above your heels, toes tucked under. Pull up against it hard to test it. Kneel tall with your hips straight, your middle and buttocks tight, and your hands open in front of your chest. Clear the floor ahead.'],
    ['Lower', 'Lean forward from your knees as slowly as you can, in one line from knees to shoulders. When you can’t slow yourself any more, catch the floor with both hands. Bend your elbows to let your chest down softly, until it’s about a hand’s width from the floor.'],
    ['Push up', 'Push the floor away with your hands and pull your heels up into the bar until you’re kneeling tall again. Use your hands as much as you need. After your last rep, sit back toward your heels and slide your feet out.'],
  ],
  lookFor: 'From the side, your knees, hips and shoulders stay in one straight line all the way down.',
  mistake: 'Bending at the hips, which makes it easier and takes work off your hamstrings. Squeeze your buttocks and keep your hips straight. Too hard? Catch yourself on a sturdy bench that can’t slide. Start with two or three reps, and stop if you feel pain behind your thigh or in your knee.',
  pose: (d) => curling(lerp(0, LOW, d)),
  gear(m) { return { ...anchor(m), move() {} }; },
};
