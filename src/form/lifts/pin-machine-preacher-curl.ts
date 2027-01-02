import { V, across, both, chestOf, lerp, rad, type Pose } from '../figure';
import { column } from '../cables';
import { box, cyl, group, put, type Gear, type Materials } from '../gear';
import { feetFlat, onSeat, stool } from '../sit';
import { armBy, curling, shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

const SEAT = 0.43;
export const HIP = onSeat(SEAT, -0.2);
export const LEAN = 16;
export const GIRDLE: Girdle = [-0.006, 0.0, 0.03];
/** How far forward of hanging the upper arms lie on the pad. */
export const SLOPE = 60;
const REST = shoulderIn(chestOf(HIP, LEAN), 1, GIRDLE);
export const ELBOW = armBy(REST, 1, { forward: SLOPE, out: 1, elbow: 90 }).elbow;
/** How far behind the forearms, in the turn, the wire pulls on the machine's arms. */
const TIE = rad(128);
const bending = (d: number) => ({ forward: SLOPE, out: 1, elbow: lerp(162, 58, d), handOut: 1 });

export const lift: Lift = {
  name: 'Pin Machine Preacher Curl',
  title: 'Machine preacher curl',
  main: ['biceps'],
  help: ['forearms'],
  mapNote: 'A muscle under your biceps, the brachialis, helps bend your elbows too.',
  view: { az: 58, el: 14, dist: 3.6, at: [0, 0.8, 0.25] },
  views: [['Angle', 58], ['Side', 90], ['Front', 18], ['Back', 200]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting on their stack, push the pin all the way in at a light weight. Set the seat so your upper arms lie on the sloped pad and your elbows line up with the machine’s hinge. Keep your feet flat and your chest close to the pad. Hold the handles palms up, thumbs wrapped around.'],
    ['Curl', 'Bend your elbows to bring the handles up toward your shoulders. Keep the backs of your upper arms on the pad and your wrists straight. Stop when your forearms are close to upright, and hold briefly.'],
    ['Lower', 'Take two to three seconds to lower the handles until your arms are almost straight. Don’t let the weight pull them straight. After your last rep, let the weights rest on their stack before you let go.'],
  ],
  lookFor: 'From the side, your upper arms stay flat on the pad from start to finish, and your elbows don’t slide.',
  mistake: 'Dropping the handles quickly or letting the weight pull your elbows straight. Lower smoothly and stop just short of straight. Start light, and stop if you feel pain in your elbow or upper arm.',

  pose(d) {
    const o = bending(d);
    const arm: Pose['arm'] = both((s) => {
      const a = armBy(V(s * REST.x, REST.y, REST.z), s, o);
      return { ...a, girdle: GIRDLE, front: V(0, 1, 1), thumb: across(V(s, 0, 0), a.elbow, a.hand), over: curling(o).negate() };
    });
    return { hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: 4, leg: feetFlat(0.17, 0.2, 10), arm, at: { bar: arm.L.hand.clone().lerp(arm.R.hand, 0.5) } };
  },

  gear: (m) => machine(m).gear,
};

/** The machine and the pieces the lesson moves. `rest` is how long its wire is with the weights down. */
export function machine(m: Materials, rest = 0.9) {
  const seat = stool(m, SEAT, -0.22, 0.34, 0.34);
  // The pad lies along the backs of the upper arms, which face down and back.
  const pad = group(box(0.5, 0.17, 0.05, m.pad, 0, 0, 0));
  const mid = REST.clone().lerp(ELBOW, 0.8).setX(0);
  pad.position.copy(mid).add(V(0, -Math.sin(rad(SLOPE)), -Math.cos(rad(SLOPE))).multiplyScalar(0.092));
  pad.rotation.x = -rad(SLOPE);
  const stand = group(box(0.07, 0.5, 0.07, m.frame, 0, 0.27, 0.36), box(0.07, 0.05, 0.75, m.frame, 0, 0.025, 0.08), box(0.5, 0.05, 0.06, m.frame, 0, 0.5, 0.36));
  for (const s of [1, -1]) stand.add(box(0.04, ELBOW.y - 0.42, 0.05, m.frame, s * 0.272, (ELBOW.y + 0.5) / 2 - 0.02, ELBOW.z), box(0.04, 0.05, Math.abs(ELBOW.z - 0.36) + 0.05, m.frame, s * 0.272, 0.5, (ELBOW.z + 0.36) / 2));
  // The arms of the machine turn about the elbows.
  const reach = 0.32;
  const lever = group(put(cyl(0.0155, 0.5, m.steel, 'x', 16), 0, -reach, 0));
  for (const s of [1, -1]) lever.add(box(0.022, reach + 0.02, 0.035, m.steel, s * 0.243, -reach / 2, 0), put(cyl(0.035, 0.05, m.iron, 'x', 24), s * 0.255, 0, 0));
  const crank = box(0.04, 0.13, 0.035, m.steel, -0.3, -Math.cos(TIE) * 0.06, -Math.sin(TIE) * 0.06);
  crank.rotation.x = TIE - Math.PI;
  lever.add(crank);
  lever.position.set(0, ELBOW.y, ELBOW.z);
  // The weights stand behind, on the lifter's right, where they hide nothing.
  const col = column(m, V(-0.6, 0, -0.8), V(0, 0, 1), 0.9, 1.5);
  const gear: Gear = {
    root: group(seat, pad, stand, lever, col.frame, col.cable),
    parts: { seat, 'arm pad': pad, frame: stand, handles: lever, column: col.frame },
    move(p) {
      const h = p.at!.bar;
      const a = Math.atan2(h.z - ELBOW.z, ELBOW.y - h.y);
      lever.rotation.x = -a;
      const t = a - TIE;
      col.run(V(-0.3, ELBOW.y - Math.cos(t) * 0.12, ELBOW.z + Math.sin(t) * 0.12), rest);
    },
  };
  return { gear, seat, col };
}
