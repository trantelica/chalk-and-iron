import type { Vector3 } from 'three';
import { LEN, STAND, V, both, chestOf, lerp, rad, skeleton, toeDir, type Pose } from '../figure';
import { pair, shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

/** The foot that stands, under the middle of the body. */
export const FOOT = V(0.05, 0.08, 0);
const GIRDLE: Girdle = [-0.004, -0.014, 0];
const REACH = 0.6165;

export interface Single { /** The standing shin's lean forward and thigh's lean back, the trunk's lean, and how far back the free thigh points, in degrees. */ shin: number; thigh: number; lean: number; free: number; /** The free knee's bend. */ knee: number; /** How far the hips have turned open, in degrees. */ open?: number }
export const tipping = (d: number): Single => ({ shin: lerp(5, -3, d), thigh: lerp(8, 24, d), lean: lerp(1, 70, d), free: lerp(-3, 64, d), knee: lerp(34, 9, d ** 0.8) });

/** On the left leg, the right one free. */
export function single(o: Single, d: number): Pose {
  const knee = FOOT.clone().add(V(0.018, Math.cos(rad(o.shin)), Math.sin(rad(o.shin))).normalize().multiplyScalar(LEN.shin));
  const open = o.open ?? 0;
  // The hips turn about the standing hip joint.
  const joint = knee.clone();
  const dx = 0.09 - knee.x;
  const L = Math.sqrt(LEN.thigh ** 2 - dx * dx);
  joint.add(V(dx, L * Math.cos(rad(o.thigh)), -L * Math.sin(rad(o.thigh))));
  const X = skeleton({ ...STAND, pelvis: o.lean, chest: o.lean, roll: open || undefined }).P.x;
  const hip = joint.clone().addScaledVector(X, -0.09);
  const C = open ? skeleton({ ...STAND, hip, pelvis: o.lean, chest: o.lean, roll: open }).C : chestOf(hip, o.lean);
  const back = (a: number) => V(0, -Math.cos(rad(a)), -Math.sin(rad(a)));
  const freeHip = hip.clone().addScaledVector(X, -0.09);
  // An opened hip carries the free leg up and out with it.
  const away = (v: Vector3) => v.add(V(-0.35 * (open / 40), 0.1 * (open / 40), 0)).normalize();
  const freeKnee = freeHip.clone().addScaledVector(away(back(o.free)), LEN.thigh);
  const shin = o.free + o.knee;
  // The free foot hangs level by the floor at the start, and goes on in line with the leg as it rises.
  const tip = lerp(7, shin - 14, d);
  return {
    hip, pelvis: o.lean, chest: o.lean, head: o.lean * 0.86, at: {}, ...(open ? { roll: open } : {}),
    arm: both((s) => {
      const sh = shoulderIn(C, s, GIRDLE);
      const hand = V(s * lerp(0.262, 0.215, d), 0, lerp(sh.z + 0.01, 0.105, d));
      hand.y = sh.y - Math.sqrt(REACH ** 2 - (hand.x - sh.x) ** 2 - (hand.z - sh.z) ** 2);
      return { hand, pole: V(s * 0.5, 0, -1), girdle: GIRDLE, front: V(0, 0, 1) };
    }),
    leg: {
      L: { ankle: FOOT.clone(), knee, toe: toeDir(1, 5) },
      R: { ankle: freeKnee.clone().addScaledVector(away(back(shin)), LEN.shin), knee: freeKnee, toe: V(0, -Math.sin(rad(tip)), Math.cos(rad(tip))), sole: V(0, Math.cos(rad(tip)), Math.sin(rad(tip))) },
    },
  };
}

export const lift: Lift = {
  name: 'Dumbbell Single-Leg Romanian Deadlift',
  title: 'Single-leg Romanian deadlift',
  main: ['hamstrings', 'glutes'],
  help: ['lower back', 'adductors', 'calves', 'forearms'],
  steady: ['lower back', 'adductors', 'calves', 'forearms'],
  mapNote: 'Your standing leg does the work. Switch legs to train both sides.',
  oneLeg: 'L',
  view: { az: 56, el: 9, dist: 4.1, at: [0, 0.8, -0.12] },
  views: [['Angle', 56], ['Side', 90], ['Front', 0], ['Back', 200]],
  ease: true,
  phases: [
    { caption: 'Stand tall', cue: 'Breathe in', seconds: 0.8, from: 0, to: 0, step: 0 },
    { caption: 'Hips back', cue: 'Heel reaches behind you', seconds: 2.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.5, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.8, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Try it with no weight first. Hold a light dumbbell in each hand at your sides, palms facing in. Stand tall, shift onto one foot and bend that knee a little. Press your big toe, little toe and heel into the floor. Lift your other foot just off it. Look at a spot on the floor ahead to help you balance.'],
    ['Hips back', 'Take two to three seconds to push your hips back and reach your free heel behind you. Your body and free leg tip together, like a seesaw. Let the dumbbells come down close to your standing leg. Stop before your back rounds or your hips turn open. Hold briefly.'],
    ['Stand up', 'Push your standing foot into the floor and bring your hips forward until you stand tall. Touch your free foot down whenever you wobble. After your last rep, stand on both feet to put the dumbbells down. Then switch legs.'],
  ],
  lookFor: 'From behind, both sides of your hips stay level and face the floor as you tip.',
  mistake: 'Letting the free hip turn up and open to lift the leg higher. Point the toes of your free foot at the floor and lift it less. Keep wobbling? Rest the toes of your back foot lightly on the floor. Stop if you feel pain in your back or behind your thigh.',
  pose: (d) => single(tipping(d), d),
  gear: (m) => pair(m, () => V(0, 0, 1)),
};
