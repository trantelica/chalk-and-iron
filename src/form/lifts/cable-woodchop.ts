import { V, at, both, elbowOf, lerp, pitched, rad, toeDir, type Pose } from '../figure';
import { aim, column, wideHandle } from '../cables';
import { group } from '../gear';
import type { Girdle } from '../stand';
import type { Lift } from '../lift';

const GIRDLE: Girdle = [-0.01, 0, 0.02];

export const lift: Lift = {
  name: 'Cable Woodchop',
  title: 'Cable woodchop',
  main: ['obliques'],
  help: ['abs', 'glutes', 'front shoulder'],
  view: { az: 305, el: 10, dist: 5, at: [0.42, 1.08, 0.25] },
  views: [['Angle', 305], ['Side', 270], ['Front', 0], ['Back', 215]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Chop down', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set the pulley above your head. Clip on a handle and check the clip is closed. Stand side-on to the machine, feet wider than your shoulders. Turn your chest toward it. Hold the handle with both hands, one above the other, or one over the other if it’s short. Step away until the weights lift. Knees soft, belly tight, arms long.'],
    ['Chop down', 'Turn your chest and hips together, away from the machine, as you bring the handle down across your body to the outside of your far hip. Keep a slight bend in your elbows. If you need to, lift the heel nearest the machine and turn on the ball of that foot. Keep your knees pointing the same way as your toes. Hold briefly.'],
    ['Return', 'Take about two seconds to turn back the same way, until your hands are up by the pulley side again. After your last rep, step toward the machine until the weights rest. Then turn around and do the other side.'],
  ],
  lookFor: 'Your chest and hips turn together as your hands go from above one shoulder to the outside of the other hip. Your elbows stay slightly bent.',
  mistake: 'Pulling with your arms while your chest stays still, or twisting hard with your hips locked in place. Let your hips turn too, and use less weight. Stop if you feel pain in your back.',

  pose(d) {
    const hips = lerp(16, -20, d);
    const chest = lerp(44, -48, d);
    const lean = lerp(2, 20, d);
    const hip = V(lerp(0.03, -0.03, d), lerp(0.885, 0.862, d), lerp(-0.02, -0.06, d));
    const P = pitched(hip, lean * 0.8, hips);
    const C = pitched(at(P, 0, 0.22, -0.01), lean, chest);
    const from = at(C, 0, 0.245, 0.01);
    const yaw = rad(lerp(50, -50, d));
    const rise = rad(lerp(36, -50, d));
    // The hands stay a long reach from between the shoulders.
    const mid = from.clone().add(V(Math.sin(yaw) * Math.cos(rise), Math.sin(rise), Math.cos(yaw) * Math.cos(rise)).multiplyScalar(lerp(0.566, 0.582, d)));
    const out = mid.clone().sub(from).normalize();
    // The grip stands square to the arms, on edge.
    const grip = V(0, 1, 0).addScaledVector(out, -out.y).normalize();
    const arm: Pose['arm'] = both((s) => {
      const hand = mid.clone().addScaledVector(grip, s * 0.046);
      const sh = at(C, s * (0.185 + GIRDLE[0]), 0.245 + GIRDLE[1], -0.012 + GIRDLE[2]);
      const elbow = elbowOf(sh, hand, C.x.clone().multiplyScalar(s * 0.9).add(V(0, -1, 0)));
      return { hand, elbow, girdle: GIRDLE, front: out.clone(), thumb: grip.clone(), over: C.x.clone().multiplyScalar(s) };
    });
    return {
      hip, pelvis: lean * 0.8, chest: lean, head: lerp(-4, 14, d), turn: [hips, chest, lerp(46, -40, d)], arm, at: { handle: mid, 'handle top': mid.clone().addScaledVector(grip, 0.1) },
      leg: both((s) => ({ ankle: V(s * 0.25, 0.08, -0.02), pole: V(s * 0.62, 0, 1), toe: toeDir(s, 15) })),
    };
  },
  gear(m) {
    const col = column(m, V(1.35, 0, 0.95), V(-1, 0, 0), 2.02, 2.2);
    const h = wideHandle(m);
    return {
      root: group(col.frame, col.cable, h),
      parts: { column: col.frame, cable: col.cable, handle: h },
      move(p) { col.run(aim(h, p.at!.handle, p.at!['handle top'].clone().sub(p.at!.handle), col.pulley), 0.6); },
    };
  },
};
