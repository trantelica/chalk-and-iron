import { V, at, both, chestOf, lerp, type Pose } from '../figure';
import { barbell, box, cyl, group, nearGlass, put, type Materials } from '../gear';
import { smooth } from '../lesson';
import type { Lift } from '../lift';

/** The top of the bench, and the hips of someone lying face down on it, head toward +z. */
export const TOP = 0.79;
export const HIP = V(0, TOP + 0.114, -0.3);
export const PITCH = 88.5;
export const GRIP = 0.33;
/** How high the bar hangs, how high it is when it stops just under the bench, and the cradles that hold it between sets. */
const UNDER = TOP - 0.145;
export const CRADLE_X = 0.53;
/** The shoulder blades spread as the arms hang, and come together at the top. */
const bladesAt = (d: number): [number, number, number] => [lerp(0.006, -0.02, d), lerp(0.004, -0.014, d), lerp(0.03, -0.03, d)];

/** The bar this far up (0 hanging to 1 against the bench). `lift` raises the chest off the bench, for the lesson's mistake. */
export function rowing(d: number, lift = 0): Pose {
  const pitch = PITCH - lift;
  const C = chestOf(HIP, PITCH, pitch);
  const girdle = bladesAt(d);
  const sh = at(C, 0.185 + girdle[0], 0.245 + girdle[1], -0.012 + girdle[2]);
  const hang = at(chestOf(HIP, PITCH), 0.185 + bladesAt(0)[0], 0.245 + bladesAt(0)[1], -0.012 + bladesAt(0)[2]);
  const low = hang.y - Math.sqrt(0.6165 ** 2 - (GRIP - hang.x) ** 2);
  const bar = V(0, lerp(low, UNDER, d), hang.z - 0.15 * smooth(d * 0.5 + 0.0) * 2 * 1);
  if (lift) bar.add(V(0, 0, 0));
  return {
    hip: HIP.clone(), pelvis: PITCH, chest: pitch, head: pitch - 4, at: { bar, shoulders: V(0, sh.y, sh.z) },
    arm: both((s) => ({ hand: bar.clone().add(V(s * GRIP, 0, 0)), pole: V(s * 0.72, 0.5, lerp(-0.7, -0.75, d)), girdle, front: V(0, -1, 0), over: V(0, 0, 1) })),
    leg: both((s) => ({ ankle: V(s * 0.1, HIP.y - 0.045, HIP.z - 0.837), pole: V(0, -1, 0), toe: V(0, -0.8, -0.6), sole: V(0, -0.6, 0.8) })),
  };
}
export const HANG = rowing(0).at!.bar.clone();
/** Where the bar rests between sets: a little lower than it hangs in a rep. */
export const RESTING = HANG.clone().add(V(0, -0.025, 0));

/** The high bench, narrow enough for the arms, its legs clear of the bar. */
export function highBench(m: Materials) {
  const bench = group(box(0.28, 0.07, 1.16, m.pad, 0, TOP - 0.035, HIP.z + 0.03), box(0.07, 0.04, 1.06, m.frame, 0, TOP - 0.09, HIP.z + 0.03));
  for (const z of [HIP.z - 0.42, HIP.z + 0.17]) bench.add(box(0.06, TOP - 0.11, 0.06, m.frame, 0, (TOP - 0.11) / 2, z), box(0.5, 0.04, 0.06, m.frame, 0, 0.02, z));
  bench.add(box(0.06, 0.04, 1.1, m.frame, 0, 0.02, HIP.z + 0.1), box(0.5, 0.04, 0.06, m.frame, 0, 0.02, HIP.z + 0.64));
  return bench;
}
/** Two low stands with a cradle each, where the bar waits between sets. */
export function cradles(m: Materials) {
  const [y, z] = [RESTING.y - 0.0145, RESTING.z];
  const [left, right] = ([1, -1] as const).map((s) => group(
    box(0.05, y - 0.02, 0.05, m.frame, s * CRADLE_X, (y - 0.02) / 2, z), box(0.05, 0.02, 0.12, m.steel, s * CRADLE_X, y - 0.01, z), box(0.14, 0.03, 0.34, m.frame, s * CRADLE_X, 0.015, z),
    ...[1, -1].map((e) => box(0.05, 0.035, 0.012, m.steel, s * CRADLE_X, y + 0.0095, z + e * 0.054)),
  ));
  return { root: group(left, right), see: nearGlass(left, right, 0.7) };
}

export const lift: Lift = {
  name: 'Barbell Seal Row',
  title: 'Barbell seal row',
  main: ['mid back', 'lats'],
  help: ['rear shoulder', 'biceps', 'forearms'],
  steady: ['forearms'],
  view: { az: 52, el: 14, dist: 4.2, at: [0, 0.66, -0.1] },
  views: [['Angle', 52], ['Side', 90], ['Front', 14], ['Above', 140, { el: 42 }]],
  ease: true,
  phases: [
    { caption: 'Hang', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Pull', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.3, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Use a high, flat bench that can’t tip, with low stands that hold the bar under your shoulders. Lie face down with your chest, belly and hips on the bench and your head past its end. Grip a little wider than your shoulders, palms facing your feet, thumbs wrapped. Lift the bar just off the stands.'],
    ['Pull', 'Pull your elbows up and back, about halfway between your sides and straight out. Bring the bar toward your lower ribs and squeeze your shoulder blades together. Stop just before the bar touches the bench. Keep your chest down and your legs still. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the bar until your arms are nearly straight and your shoulder blades spread. After your last rep, or if you get stuck, lower it onto both stands, check it’s steady, then let go and slide back off the bench.'],
  ],
  lookFor: 'From the side, your chest and hips stay flat on the bench. Only your arms and shoulder blades move.',
  mistake: 'Lifting your chest off the bench to finish the pull. Keep your breastbone on the pad and use less weight. Start with an empty bar or small plates that clear the floor. Stop if you feel pain in your shoulder or lower back.',
  pose: (d) => rowing(d),
  gear(m) {
    const bar = barbell(m, [[0.19, 0.04, 0.71]]);
    const bench = highBench(m);
    const stands = cradles(m);
    return { root: group(bench, stands.root, bar.root), parts: { bench, stands: stands.root, bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); stands.see(eye); } };
  },
};
