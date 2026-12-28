import { LEN, V, across, at, both, chestOf, elbowOf, lerp, pitched, rad, type Pose } from '../figure';
import { strut } from '../bench';
import { box, cyl, disc, group, nearGlass, put } from '../gear';
import { shoulderIn, type Girdle } from '../stand';
import type { Lift } from '../lift';

/** The rails climb at 45 degrees: UP runs along them, ACROSS over the foot plate toward its top. */
const UP = V(0, Math.SQRT1_2, Math.SQRT1_2);
const ACROSS = V(0, Math.SQRT1_2, -Math.SQRT1_2);
/** The plate tips its top edge away from the lifter, so the ankles bend less. */
const TIP = rad(14);
const TOE = ACROSS.clone().multiplyScalar(Math.cos(TIP)).addScaledVector(UP, Math.sin(TIP));
const FACE = UP.clone().multiplyScalar(-Math.cos(TIP)).addScaledVector(ACROSS, Math.sin(TIP));
const HIP = V(0, 0.42, -0.35);
const LEAN = -62;
const GRIP = V(0.3, HIP.y - 0.01, HIP.z + 0.1);
const GIRDLE: Girdle = [0, -0.01, -0.02];
const along = (d: number) => {
  const knee = rad(lerp(163, 90, d));
  return Math.sqrt(4 * LEN.thigh ** 2 * Math.sin(knee / 2) ** 2 - 0.03 ** 2 - 0.05 ** 2);
};

export const lift: Lift = {
  name: 'Plate-Loaded Machine Angled Leg Press',
  title: 'Angled leg press',
  main: ['quads', 'glutes'],
  help: ['adductors', 'hamstrings'],
  view: { az: 140, el: 24, dist: 4.6, at: [0, 0.72, 0.12] },
  views: [['Angle', 140], ['Side', 90, { el: 10 }], ['Above', 180, { el: 42, dist: 4 }]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Keep your middle tight', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.3, from: 1, to: 1, step: 1 },
    { caption: 'Press', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Load the same light weight on both sides. Sit with your head, back and hips against the pads. Put your feet flat on the middle of the plate, about shoulder width apart, toes turned out a little. Press until your legs are almost straight, then turn the stops out of the way and hold the handles.'],
    ['Lower', 'Take about two seconds to bend your knees and bring the plate down. Keep your knees pointing the same way as your toes. Stop when your knees are bent about square, or sooner if your hips start to lift or curl off the pad.'],
    ['Press', 'Push the plate away with your whole foot until your legs are almost straight. Don’t snap your knees or lock them hard. After your last rep, turn the stops back in and lower the plate onto them before you take your feet off.'],
  ],
  lookFor: 'From the side, your hips and lower back stay on the pad the whole way, and your heels stay on the plate.',
  mistake: 'Going so low that your hips curl off the pad, which strains your lower back. Stop higher, and use less weight. Stop if you feel pain in your knees or back.',

  pose(d) {
    const foot = HIP.clone().addScaledVector(UP, along(d)).addScaledVector(ACROSS, 0.03);
    const C = chestOf(HIP, LEAN);
    const arm: Pose['arm'] = both((s) => {
      const hand = GRIP.clone().setX(s * GRIP.x);
      const elbow = elbowOf(shoulderIn(C, s, GIRDLE), hand, V(s, -0.8, -0.3));
      return { hand, elbow, girdle: GIRDLE, front: V(0, 0.4, 1), thumb: across(V(0, 1, 0.3), elbow, hand), over: V(s, 0, 0) };
    });
    return {
      hip: HIP.clone(), pelvis: LEAN, chest: LEAN, head: LEAN + 16, arm, at: { plate: foot.clone().addScaledVector(FACE, -0.08) },
      leg: both((s) => ({ ankle: foot.clone().setX(s * 0.14), pole: ACROSS.clone().setX(s * 0.28), toe: TOE.clone().add(V(s * 0.2, 0, 0)).normalize(), sole: FACE.clone() })),
    };
  },
  gear(m) {
    // The back pad and the seat follow the body.
    const back = group(box(0.34, 0.86, 0.07, m.pad, 0, 0.36, -0.189));
    const B = pitched(HIP, LEAN);
    back.position.copy(HIP); back.rotation.x = rad(LEAN);
    const seat = group(box(0.36, 0.05, 0.27, m.pad, 0, -0.17, -0.05));
    seat.position.copy(HIP); seat.rotation.x = rad(LEAN);
    const rail = (s: number) => strut(m, V(s * 0.37, 0.04, HIP.z - 0.02), V(s * 0.37, 1.36, HIP.z + 1.3), 0.055);
    const post = (s: number) => box(0.055, 1.34, 0.055, m.frame, s * 0.37, 0.67, HIP.z + 1.3);
    const hold = across(V(0, 1, 0.3), elbowOf(shoulderIn(chestOf(HIP, LEAN), 1, GIRDLE), GRIP, V(1, -0.8, -0.3)), GRIP);
    const grip = (s: number) => {
      const bar = cyl(0.0155, 0.17, m.steel, 'y', 16);
      const way = hold.clone().setX(s * hold.x);
      bar.quaternion.setFromUnitVectors(V(0, 1, 0), way);
      bar.position.copy(GRIP).setX(s * GRIP.x).addScaledVector(way, -0.02);
      return bar;
    };
    const frame = group(rail(1), rail(-1), post(1), post(-1), box(0.8, 0.055, 0.055, m.frame, 0, 0.03, HIP.z + 1.3), box(0.8, 0.055, 0.055, m.frame, 0, 0.03, HIP.z), box(0.055, 0.055, 1.3, m.frame, 0, 0.03, HIP.z + 0.65), strut(m, V(0, 0.03, HIP.z - 0.3), at(B, 0, 0.45, -0.2)), box(0.055, 0.055, 0.4, m.frame, 0, 0.03, HIP.z - 0.15));
    const grips = group(grip(1), grip(-1));
    // Built with y up the rails and z out of the plate toward the lifter.
    const face = group(box(0.62, 0.5, 0.04, m.frame, 0, 0.02, -0.02));
    face.rotation.x = 0;
    const side = (s: number) => { const g = group(put(cyl(0.02, 0.2, m.steel, 'x', 14), s * 0.5, 0, 0)); g.add(put(disc(0.2, 0.05, m.iron), s * 0.46, 0, 0), put(disc(0.2, 0.05, m.iron), s * 0.515, 0, 0)); return g; };
    const [left, right] = [side(1), side(-1)];
    const see = nearGlass(left, right);
    const carriage = group(box(0.8, 0.06, 0.06, m.frame, 0, 0, 0));
    const sled = group(face, left, right, carriage);
    return {
      root: group(back, seat, frame, grips, sled),
      parts: { 'back pad': back, seat, frame, handles: grips, sled },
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
  },
};
