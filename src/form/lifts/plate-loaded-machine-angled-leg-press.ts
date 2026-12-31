import { LEN, V, at, both, chestOf, lerp, pitched, rad } from '../figure';
import { strut } from '../bench';
import { box, cyl, disc, group, nearGlass, put } from '../gear';
import { seatHandles, seatHands } from '../sit';
import type { Vector3 } from 'three';
import type { Gear, Materials } from '../gear';
import type { Lift } from '../lift';

/** The rails climb at 45 degrees: UP runs along them, ACROSS over the foot plate toward its top. */
export const UP = V(0, Math.SQRT1_2, Math.SQRT1_2);
export const ACROSS = V(0, Math.SQRT1_2, -Math.SQRT1_2);
/** The plate tips its top edge away from the lifter, so the ankles bend less. */
const TIP = rad(17);
export const TOE = ACROSS.clone().multiplyScalar(Math.cos(TIP)).addScaledVector(UP, Math.sin(TIP));
export const FACE = UP.clone().multiplyScalar(-Math.cos(TIP)).addScaledVector(ACROSS, Math.sin(TIP));
export const HIP = V(0, 0.42, -0.35);
export const LEAN = -66;
export const GRIP = V(0.3, HIP.y - 0.01, HIP.z + 0.1);
const ARMS = () => seatHands(chestOf(HIP, LEAN), GRIP, [0, -0.01, -0.02]);
/** How far up the rails the feet are from the hips, at this depth. */
export const along = (d: number) => {
  const knee = rad(lerp(163, 76, d));
  return Math.sqrt(4 * LEN.thigh ** 2 * Math.sin(knee / 2) ** 2 - 0.03 ** 2 - 0.05 ** 2);
};

/** How far up the rails the catches hold the sled, just below where the rep starts, and where the safety stops sit, just past where it turns. */
export const HELD = 1.31;
export const LOW = 0.99;

/** A place on the left (1) or right (-1) rail: this far up it, this far off its top, this far out from its middle. */
export const onRail = (s: number, up: number, across: number, x = 0): Vector3 => V(s * (0.37 + x), 0.04, HIP.z - 0.02).addScaledVector(UP, up).addScaledVector(ACROSS, across);

/** The whole machine, with this many plates on each side. */
export function machine(m: Materials, plates = 2): Gear {
  // The back pad and the seat follow the body.
  const back = group(box(0.34, 0.86, 0.07, m.pad, 0, 0.36, -0.181));
  const cushion = group(box(0.24, 0.17, 0.08, m.pad, 0, 0.7, -0.134));
  const B = pitched(HIP, LEAN);
  for (const pad of [back, cushion]) { pad.position.copy(HIP); pad.rotation.x = rad(LEAN); }
  const seat = group(box(0.36, 0.05, 0.27, m.pad, 0, -0.17, -0.05));
  seat.position.copy(HIP); seat.rotation.x = rad(LEAN);
  const rail = (s: number) => strut(m, V(s * 0.37, 0.04, HIP.z - 0.02), V(s * 0.37, 1.36, HIP.z + 1.3), 0.055);
  const post = (s: number) => box(0.055, 1.34, 0.055, m.frame, s * 0.37, 0.67, HIP.z + 1.3);
  const frame = group(rail(1), rail(-1), post(1), post(-1), box(0.8, 0.055, 0.055, m.frame, 0, 0.03, HIP.z + 1.3), box(0.8, 0.055, 0.055, m.frame, 0, 0.03, HIP.z), box(0.055, 0.055, 1.3, m.frame, 0, 0.03, HIP.z + 0.65), strut(m, V(0, 0.03, HIP.z - 0.3), at(B, 0, 0.45, -0.2)), box(0.055, 0.055, 0.4, m.frame, 0, 0.03, HIP.z - 0.15));
  const grips = seatHandles(m, ARMS());
  // On each rail: a catch that swings in under the sled to hold it, shown swung out of its way, with its lever
  // beside the seat; and lower down a fixed safety stop, just past where the sled turns.
  const holds = group();
  for (const s of [1, -1]) {
    holds.add(put(cyl(0.02, 0.07, m.steel, 'x', 20), ...onRail(s, HELD, 0.045, -0.01).toArray()));
    holds.add(strut(m, onRail(s, HELD, 0.045, -0.04), onRail(s, HELD - 0.15, 0.045, -0.04), 0.03));
    holds.add(strut(m, onRail(s, HELD, 0.045, 0.02), onRail(s, 0.42, 0.045, 0.02), 0.012));
    holds.add(strut(m, onRail(s, 0.42, 0.03, 0.02), onRail(s, 0.42, 0.17, 0.02), 0.02));
    const stop = box(0.05, 0.11, 0.05, m.steel, 0, 0, 0);
    stop.position.copy(onRail(s, LOW, 0.07)); stop.rotation.x = -Math.PI / 4;
    holds.add(stop);
  }
  // Built with y up the rails and z out of the plate toward the lifter.
  const face = group(box(0.62, 0.5, 0.04, m.frame, 0, 0.02, -0.02));
  face.rotation.x = 0;
  const side = (s: number) => group(put(cyl(0.02, 0.2, m.steel, 'x', 14), s * 0.5, 0, 0), ...[0.46, 0.515].slice(0, plates).map((x) => put(disc(0.2, 0.05, m.iron), s * x, 0, 0)));
  const [left, right] = [side(1), side(-1)];
  const see = nearGlass(left, right);
  const carriage = group(box(0.8, 0.06, 0.06, m.frame, 0, 0, 0));
  const sled = group(face, left, right, carriage);
  return {
    root: group(back, cushion, seat, frame, grips, holds, sled),
    parts: { 'back pad': back, 'head pad': cushion, catches: holds, seat, frame, handles: grips, sled },
    move(p, _F, eye) {
      const at0 = p.at!.plate;
      face.position.copy(at0);
      face.up.copy(TOE);
      face.lookAt(at0.clone().add(FACE));
      const low = at0.clone().addScaledVector(UP, 0.2).addScaledVector(ACROSS, -0.14);
      for (const g of [left, right, carriage]) g.position.copy(low);
      see(eye);
    },
  };
}

export const lift: Lift = {
  name: 'Plate-Loaded Machine Angled Leg Press',
  title: 'Angled leg press',
  note: 'Before you start, check the safety stops and learn how both catches lock and release',
  main: ['quads', 'glutes'],
  help: ['adductors', 'hamstrings'],
  view: { az: 140, el: 24, dist: 4.6, at: [0, 0.72, 0.06] },
  views: [['Angle', 140], ['Side', 90, { el: 10 }], ['Above', 180, { el: 42, dist: 4 }], ['Catches', 125, { el: 28, dist: 1.9, at: [0.3, 0.84, 0.4] }]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Keep your middle tight', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.6, from: 1, to: 1, step: 1 },
    { caption: 'Press', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Learn how both catches work. With the sled resting on them, set the safety stops, which limit how far it can drop. Start light, the same on both sides. Keep your head, back and hips on the pads. Place your feet flat near the middle, shoulder width apart. Press to take the weight, release both catches, then hold the handles.'],
    ['Lower', 'Take about two seconds to lower the plate. Keep your whole feet down and your knees pointing the same way as your toes. Aim to go a little past a right angle at your knees, as shown. Stop sooner if that’s as far as you can go before your heels lift, your hips curl off the pad, your lower back rounds or you lose control.'],
    ['Press', 'Press through both whole feet until your legs are nearly straight. Don’t snap your knees back. After your last rep, set both catches and slowly lower the plate onto them. Check that both sides are holding the weight before you take your feet off.'],
  ],
  lookFor: 'From the side, your hips and upper back stay on the pad and both heels stay on the plate. In the Catches view, the round pins higher up are the catches, swung out of the way. The square blocks lower down are the safety stops.',
  mistake: 'Going so deep that your hips curl off the pad or your heels lift, or loading so much that you only move a few inches. Use a weight you can control through your full range. Stop before your hips leave the pad or your heels lift off the plate. Stop if you feel pain in your knees or back.',

  pose(d) {
    const foot = HIP.clone().addScaledVector(UP, along(d)).addScaledVector(ACROSS, 0.03);
    const arm = ARMS();
    return {
      hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: LEAN + 6, arm, at: { plate: foot.clone().addScaledVector(FACE, -0.08) },
      leg: both((s) => ({ ankle: foot.clone().setX(s * 0.14), pole: ACROSS.clone().setX(s * 0.28), toe: TOE.clone().add(V(s * 0.2, 0, 0)).normalize(), sole: FACE.clone() })),
    };
  },
  gear: (m) => machine(m),
};
