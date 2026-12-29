import { V, both, chestOf, eased, lerp, pitched, toeDir, type Pose } from '../figure';
import { barbell, box, cyl, group } from '../gear';
import type { Lift } from '../lift';

/** The edge of the bench under the shoulder blades: the body turns over it. */
const BENCH = 0.37;
const EDGE = V(0, BENCH, -0.36);
const ANKLE = V(0.15, 0.08, 0.42);
/** How far the face is tipped back from upright, the whole rep. */
const HEAD = -32;

export const lift: Lift = {
  name: 'Barbell Hip Thrust',
  title: 'Barbell hip thrust',
  main: ['glutes'],
  help: ['hamstrings', 'quads', 'adductors', 'abs'],
  steady: ['abs'],
  view: { az: 60, el: 12, dist: 3.9, at: [0, 0.45, 0] },
  views: [['Angle', 60], ['Side', 90], ['Front', 20], ['Close-up', 78, { el: 8, dist: 2.3, at: [0, 0.36, 0.14] }]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Lift', cue: 'Breathe out, push your heels down', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Squeeze and keep breathing', seconds: 1, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Use a bench that can’t slide. Start light, with collars and a thick bar pad. Sit with the bench edge just below your shoulder blades. Roll the bar to your hip crease. If it won’t clear your legs, use full-size light plates or get help. Hold it with both hands. Plant your feet flat, shoulder width apart, heels under your knees at the top.'],
    ['Lift', 'Tuck your chin and look forward. Push down through your heels and squeeze your glutes to raise your hips. Let your upper back pivot on the bench without throwing your head or chest back. Stop when your shoulders, hips and knees are about level, heels below your knees. Keep your ribs down, squeeze your glutes hard and hold briefly.'],
    ['Lower', 'Take about two seconds to lower your hips as far as you comfortably can, with your upper back supported and the bar steady. After your last rep, lower until the plates rest on the floor, then roll the bar away over your legs.'],
  ],
  lookFor: 'From the side, at the top, your heels are below your knees, and your shoulders, hips and knees form a nearly straight line. Your chin stays tucked, your eyes look forward and your head never rocks back.',
  mistake: 'Swinging your chest or arching your lower back to lift the bar higher. Push through your heels, stop when your hips are level with your shoulders, and squeeze your glutes there. Stop if you feel pain in your back, neck or hips.',

  pose(d) {
    // The hips do the moving. The chest only tips on the edge of the bench as they rise, and at the top the
    // hips tuck under: the squeeze. The head keeps still, chin tucked, eyes forward over the bar.
    const chestLean = lerp(-54, -80, d);
    const lean = lerp(-50, -84, d) - 7 * eased(Math.max(0, (d - 0.55) / 0.45));
    const C = pitched(V(0, 0, 0), chestLean);
    const P = pitched(V(0, 0, 0), lean);
    // The point of the back that rests on the bench stays there.
    const chest = EDGE.clone().addScaledVector(C.y, -0.13).addScaledVector(C.z, 0.133);
    const hip = chest.clone().sub(chestOf(V(0, 0, 0), lean).o);
    const leg: Pose['leg'] = both((s) => ({ ankle: V(s * ANKLE.x, ANKLE.y, ANKLE.z), pole: V(s * 0.19, 1, 0.3), toe: toeDir(s, 18) }));
    // The padded bar rests in the crease between the belly and the thighs, and settles onto the hips as the crease opens.
    const flat = Math.hypot(ANKLE.y - hip.y, ANKLE.z - hip.z);
    const toKnee = Math.atan2(ANKLE.y - hip.y, ANKLE.z - hip.z) + Math.acos(flat / (2 * 0.417));
    const crease = V(0, Math.sin(toKnee), Math.cos(toKnee)).add(P.y).addScaledVector(P.z, 0.25).normalize();
    const bar = hip.clone().addScaledVector(crease, 0.144 + 0.063 * (1 - d) ** 2.7);
    return {
      hip, pelvis: lean, chest: chestLean, head: HEAD, at: { bar },
      arm: both((s) => ({ hand: V(s * 0.33, bar.y, bar.z), pole: V(s, -0.3, -0.5), girdle: [0, -0.01, 0], front: V(0, 1, 0), over: C.z.clone() })),
      leg,
    };
  },
  gear(m) {
    const bar = barbell(m);
    bar.root.add(cyl(0.042, 0.42, m.pad, 'x', 28));
    const z = EDGE.z - 0.145;
    const bench = group(box(1.1, 0.07, 0.29, m.pad, 0, BENCH - 0.035, z), box(1, 0.04, 0.06, m.frame, 0, BENCH - 0.09, z));
    for (const x of [-0.42, 0.42]) bench.add(box(0.05, 0.3, 0.05, m.frame, x, 0.16, z), box(0.05, 0.04, 0.4, m.frame, x, 0.02, z));
    return {
      root: group(bench, bar.root), parts: { bench, bar: bar.root },
      move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); },
    };
  },
};
