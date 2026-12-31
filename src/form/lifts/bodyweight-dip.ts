import type { Vector3 } from 'three';
import { LEN, V, both, lerp, rad, type Pose } from '../figure';
import { box, cyl, group, nearGlass, put } from '../gear';
import { hipUnder } from '../hanging';
import type { Girdle } from '../stand';
import type { Lift } from '../lift';

/** The bars: how high, and how far to each side. */
export const TOP = 1.2;
export const HALF = 0.275;

/** The legs under these hips, bent behind, at this depth. */
export const folded = (hip: Vector3, d: number): Pose['leg'] => {
  const thigh = rad(lerp(12, 2, d));
  const shin = rad(lerp(-54, -64, d));
  return both((s) => {
    const knee = V(s * 0.095, hip.y - Math.cos(thigh) * 0.42, hip.z + Math.sin(thigh) * 0.42);
    const ankle = knee.clone().add(V(0, -Math.cos(shin), Math.sin(shin)).multiplyScalar(LEN.shin));
    const b = shin - rad(30);
    return { ankle, knee, toe: V(0, Math.sin(b), Math.cos(b)), sole: V(0, Math.cos(b), -Math.sin(b)) };
  });
};
/** From arms straight (0) to the upper arms about level (1). `sunk` lets the body hang from the shoulders, for a lesson. */
export function dipping(d: number, sunk = 0): Pose {
  const lean = lerp(9, 31, d);
  const girdle: Girdle = [lerp(0, -0.006, d), lerp(-0.022, 0.012, d) + 0.06 * sunk, lerp(0.01, 0.004, d)];
  // The forearm stays close to upright over the bar while the upper arm folds back.
  const fore = rad(lerp(-3, 7, d));
  const elbowBent = lerp(173, 88, d);
  const elbow = V(lerp(0.236, 0.3, d), 0, 0);
  elbow.z = -Math.sin(fore) * LEN.fore;
  elbow.y = TOP + Math.sqrt(LEN.fore ** 2 - elbow.z ** 2 - (elbow.x - HALF) ** 2);
  const sx = 0.185 + girdle[0];
  const dx = sx - elbow.x;
  const r = Math.sqrt(LEN.upper ** 2 - dx * dx);
  const up = -fore + rad(180 - elbowBent);
  const joint = V(sx, elbow.y + r * Math.cos(up), elbow.z + r * Math.sin(up));
  const a = rad(lean);
  const bare = V(0, joint.y - Math.cos(a) * girdle[1] + Math.sin(a) * girdle[2], joint.z - Math.sin(a) * girdle[1] - Math.cos(a) * girdle[2]);
  const hip = hipUnder(bare, lean);
  return {
    hip, pelvis: lean, chest: lean, head: lerp(4, 14, d), at: { shoulders: V(0, joint.y, joint.z) },
    arm: both((s) => ({ hand: V(s * HALF, TOP, 0), elbow: V(s * elbow.x, elbow.y, elbow.z), girdle, front: V(0, 0, 1) })),
    leg: folded(hip, d),
  };
}

export const lift: Lift = {
  name: 'Bodyweight Dip',
  title: 'Bodyweight dip',
  main: ['chest', 'triceps'],
  help: ['front shoulder'],
  view: { az: 48, el: 8, dist: 4.3, at: [0, 1.12, 0] },
  views: [['Angle', 48], ['Side', 90], ['Front', 8], ['Back', 205]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Middle tight', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.3, from: 1, to: 1, step: 1 },
    { caption: 'Push up', cue: 'Breathe out', seconds: 1.5, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Use fixed dip bars about shoulder width apart or a little wider, and a steady step. Hold the bars with your palms facing in, thumbs wrapped around. Push up until your arms are straight and your shoulders are away from your ears. Bend your knees, tighten your middle and lean forward a little.'],
    ['Lower', 'Bend your elbows and take about two seconds to lower yourself, leaning forward as you go. Let your elbows travel back. Stop when your upper arms are about level with the floor, or sooner if your shoulders feel uncomfortable. Hold briefly.'],
    ['Push up', 'Push the bars down until your arms are straight, without snapping your elbows. Keep your shoulders away from your ears. After your last rep, put your feet back on the step before you let go.'],
  ],
  lookFor: 'From the side, your upper arms stop about level with the floor, and your body leans but doesn’t swing.',
  mistake: 'Dropping deeper than you can control, which can strain the front of your shoulders. If you can’t lower and push back up smoothly, use an assisted dip machine or start with push-ups. Stop if you feel pain in your shoulder, elbow or breastbone.',

  pose: (d) => dipping(d),
  gear(m) {
    const [left, right] = ([1, -1] as const).map((s) => group(
      put(cyl(0.0165, 0.62, m.steel, 'z', 16), s * HALF, TOP, 0.02),
      box(0.055, TOP - 0.02, 0.055, m.frame, s * (HALF + 0.09), (TOP - 0.02) / 2, 0.32), box(0.055, TOP - 0.02, 0.055, m.frame, s * (HALF + 0.09), (TOP - 0.02) / 2, -0.28),
      box(0.12, 0.03, 0.04, m.frame, s * (HALF + 0.05), TOP - 0.03, 0.32), box(0.12, 0.03, 0.04, m.frame, s * (HALF + 0.05), TOP - 0.03, -0.28),
      box(0.07, 0.05, 1.1, m.frame, s * (HALF + 0.09), 0.025, 0.02),
    ));
    const bars = group(left, right);
    const across = box(2 * HALF + 0.18, 0.05, 0.06, m.frame, 0, 0.025, 0.5);
    const see = nearGlass(left, right, 0.72);
    return { root: group(bars, across), parts: { bars }, move(_p, _F, eye) { see(eye); } };
  },
};
