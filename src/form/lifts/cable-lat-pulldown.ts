import { LEN, V, at, both, chestOf, eased, lerp, toeDir, type Pose } from '../figure';
import { box, cyl, group, put, rod } from '../gear';
import type { Lift } from '../lift';

/** Where the cable leaves the pulley, and how far back the weight stack stands. */
const PULLEY = V(0, 2.1, -0.03);
const STACK_Z = 0.98;

/** The body and the bar, from arms long (0) to the bar at the chest (1). `back` leans the trunk back this much further, for a lesson. */
export function pulling(d: number, back = 0): Pose {
  const e = eased(d);
  const hip = V(0, 0.545, 0);
  const lean = -14 - back;
  const C = chestOf(hip, lean);
  const girdle: [number, number, number] = [lerp(0, -0.012, e), lerp(0.05, -0.018, e), lerp(0, -0.022, e)];
  const shoulder = at(C, 0.185, 0.295, -0.012);
  const half = 0.31;
  // Finishes just below the collarbone, a finger's width off the chest.
  const end = at(C, 0, 0.236, 0.152);
  const top = V(0, 0, -0.045);
  top.y = shoulder.y + Math.sqrt(((LEN.upper + LEN.fore) * 0.9992) ** 2 - (half - shoulder.x) ** 2 - (top.z - shoulder.z) ** 2);
  const bar = top.clone().lerp(end, e);
  bar.z += 0.045 * Math.sin(Math.PI * e);
  return {
    hip, pelvis: lean, chest: lean, head: lerp(-10, -5, e), at: { bar, top, collarbone: at(C, 0, 0.262, 0.06) },
    arm: both((s) => ({ hand: bar.clone().add(V(s * half, 0, 0)), pole: V(s * 0.5, -1, lerp(0.1, -0.1, e)), girdle, front: V(0, 0.4, 1), over: V(0, 0, -1) })),
    leg: both((s) => ({ ankle: V(s * 0.15, 0.08, 0.385), pole: V(s * 0.1, 1, 0.8), toe: toeDir(s, 10) })),
  };
}

export const lift: Lift = {
  name: 'Cable Lat Pulldown',
  title: 'Cable lat pulldown',
  main: ['lats'],
  help: ['mid back', 'biceps', 'rear shoulder'],
  view: { az: 146, el: 10, dist: 4.75, at: [0, 1.14, 0.2] },
  views: [['Angle', 146], ['Side', 90], ['Back', 180]],
  ease: false,
  phases: [
    { caption: 'Reach', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Pull down', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Pull down', cue: 'Hold briefly', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Let it rise', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Sit with your feet flat and the pad snug on your thighs. Hold the bar a little wider than your shoulders, palms facing away from you. Lift your chest and lean back slightly.'],
    ['Pull down', 'Pull your elbows down toward your sides, letting your shoulder blades move down and back as you pull. Bring the bar to your upper chest, in front of your neck.'],
    ['Let it rise', 'Take about two seconds to let the bar rise, until your arms are straight. Keep your chest lifted.'],
  ],
  lookFor: 'Your chest stays lifted and your body stays almost still.',
  mistake: 'Leaning far back and swinging the bar down. Set a slight lean before you start and hold it there. If you have to swing, use less weight.',

  pose: (d) => pulling(d),

  gear(m) {
    const z = STACK_Z;
    const seat = group(box(0.34, 0.07, 0.4, m.pad, 0, 0.42, 0), box(0.06, 0.4, 0.06, m.frame, 0, 0.2, 0), box(0.07, 0.05, 1.25, m.frame, 0, 0.025, 0.45), box(0.5, 0.05, 0.07, m.frame, 0, 0.025, -0.12));
    const pad = group(put(cyl(0.062, 0.5, m.pad, 'x'), 0, 0.668, 0.29), put(cyl(0.016, 0.56, m.steel, 'x'), 0, 0.668, 0.29), box(0.05, 0.66, 0.05, m.frame, 0, 0.34, 0.47), box(0.05, 0.05, 0.2, m.frame, 0, 0.668, 0.385));
    const tower = group(box(0.46, 0.06, 0.09, m.frame, 0, 2.15, z), box(0.07, 0.07, 1.06, m.frame, 0, 2.17, 0.5), box(0.66, 0.05, 0.09, m.frame, 0, 0.025, z));
    for (const s of [1, -1]) tower.add(box(0.05, 2.16, 0.07, m.frame, s * 0.2, 1.08, z), put(cyl(0.009, 2.05, m.steel), s * 0.11, 1.08, z));
    for (const wheel of [0.022, z - 0.02]) tower.add(put(cyl(0.052, 0.024, m.steel, 'x'), 0, 2.1, wheel));
    const plate = (i: number) => box(0.3, 0.046, 0.11, m.iron, 0, 0.62 - i * 0.05, z);
    const lifted = group(...[0, 1, 2, 3, 4, 5].map(plate));
    tower.add(lifted, ...[6, 7, 8, 9, 10].map(plate));
    const cable = cyl(0.0055, 1, m.line, 'y', 8);
    const back = cyl(0.0055, 1, m.line, 'y', 8);
    const bar = group(
      rod([[-0.56, -0.085], [-0.47, -0.035], [-0.41, 0], [-0.2, 0], [0.2, 0], [0.4, 0], [0.47, -0.035], [0.56, -0.085]].map(([x, y]) => V(x, y, 0)), 0.0145, m.steel),
      put(cyl(0.012, 0.07, m.steel), 0, 0.035, 0),
    );
    return {
      root: group(seat, pad, tower, cable, back, bar),
      parts: { seat, pad, tower, bar, cable },
      move(p) {
        const { bar: b, top } = p.at!;
        bar.position.copy(b);
        const from = V(0, b.y + 0.06, b.z);
        const run = PULLEY.clone().sub(from);
        cable.position.copy(from.clone().lerp(PULLEY, 0.5));
        cable.scale.y = run.length();
        cable.quaternion.setFromUnitVectors(V(0, 1, 0), run.normalize());
        const drop = top.y - b.y;
        lifted.position.y = drop;
        back.position.set(0, (0.645 + drop + PULLEY.y) / 2, z);
        back.scale.y = PULLEY.y - 0.645 - drop;
      },
    };
  },
};
