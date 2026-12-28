import { LEN, V, at, chestOf, eased, lerp, rad, toeDir } from '../figure';
import { box, dumbbell, group } from '../gear';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Dumbbell One-Arm Row',
  title: 'Dumbbell one-arm row',
  main: ['lats', 'mid back'],
  help: ['rear shoulder', 'biceps'],
  oneSide: 'R',
  view: { az: 232, el: 24, dist: 3.1, at: [-0.03, 0.66, 0.16] },
  views: [['Angle', 232], ['Side', 270], ['Front', 330], ['Back', 180]],
  ease: false,
  phases: [
    { caption: 'Hang', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Pull', cue: 'Breathe out', seconds: 1.2, from: 0, to: 1, step: 1 },
    { caption: 'Pull', cue: 'Hold briefly', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Put one hand and the knee on the same side on the bench. Your hand goes under your shoulder, your knee under your hip, and your foot hangs relaxed off the end. Plant your other foot on the floor, out to the side. Keep your back flat and close to level. Let the dumbbell hang under your other shoulder, palm facing in.'],
    ['Pull', 'Drive your elbow up and back beside your ribs. Bring the dumbbell toward your waist. Stop when your elbow is about level with your back, and hold briefly.'],
    ['Lower', 'Take about two seconds to lower it, until your arm is straight. Keep your back still. Finish your reps, then switch sides.'],
  ],
  lookFor: 'Your chest and hips stay facing the floor as your elbow moves up and back.',
  mistake: 'Twisting your body to heave the weight up. If your chest turns away from the floor, use a lighter dumbbell.',

  pose(d) {
    const hip = V(0, 0.893, -0.02);
    const pitch = 76;
    const C = chestOf(hip, pitch);
    const e = eased(d);
    const girdle: [number, number, number] = [lerp(0.012, -0.022, e), lerp(0.022, -0.008, e), lerp(0.03, -0.03, e)];
    const shoulder = at(C, -0.185 - girdle[0], 0.245 + girdle[1], -0.012 + girdle[2]);
    // The upper arm swings back past the ribs; the forearm stays close to plumb under the elbow.
    const swing = rad(lerp(1, 84, e));
    const tip = rad(lerp(3, 7, e) + 9 * Math.sin(Math.PI * e));
    const flare = Math.sin(rad(lerp(3, 24, e)));
    const elbow = shoulder.clone().add(V(-flare, -Math.cos(swing), -Math.sin(swing)).normalize().multiplyScalar(LEN.upper));
    const hand = elbow.clone().add(V(-0.09 * e, -Math.cos(tip), Math.sin(tip)).normalize().multiplyScalar(LEN.fore));
    const hold = at(C, 0.185, 0.245, -0.012);
    return {
      hip, pelvis: pitch, chest: pitch, head: 66, at: { dumbbell: hand.clone() },
      arm: {
        R: { hand, elbow, girdle, front: V(0, 0, 1) },
        L: { hand: V(0.18, 0.48, hold.z + 0.03), pole: V(0.35, 0, -1), front: V(0, 0, 1), flat: true },
      },
      leg: {
        // Kneeling: the foot hangs relaxed off the end of the bench, sole up and back.
        L: { ankle: V(0.105, 0.485, -0.37), knee: V(0.1, 0.478, 0.05), toe: V(0, -1, -1).normalize(), sole: V(0, -1, 1).normalize() },
        R: { ankle: V(-0.2, 0.08, -0.12), pole: V(-0.15, 0, 1), toe: toeDir(-1, 12) },
      },
    };
  },

  gear(m) {
    const bench = group(box(0.29, 0.065, 1.1, m.pad, 0.11, 0.39, 0.24), box(0.05, 0.04, 0.95, m.frame, 0.11, 0.34, 0.24));
    for (const z of [-0.2, 0.68]) bench.add(box(0.05, 0.33, 0.05, m.frame, 0.11, 0.175, z), box(0.42, 0.04, 0.05, m.frame, 0.11, 0.02, z));
    const db = dumbbell(m);
    return { root: group(bench, db), parts: { bench, dumbbell: db }, move(p) { db.position.copy(p.at!.dumbbell); } };
  },
};
