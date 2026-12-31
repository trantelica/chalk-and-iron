import { LEN, V, at, both, chestOf, eased, lerp, rad, type Pose } from '../figure';
import { BAR, carriedBy, pullUpBar } from '../hanging';
import type { Girdle } from '../stand';
import type { Lift } from '../lift';

export const HALF = 0.29;

/** The rep. For the lesson: `set` 1 has the shoulder blades already pulled down in the hang, `swing` turns the whole body forward about the bar, in degrees, `kick` 1 throws the legs up in front, and `over` 1 finishes 3 cm higher. */
export function pulling(d: number, set = 0, swing = 0, kick = 0, over = 0): Pose {
  const e = eased(d);
  const turn = rad(swing);
  const lean = lerp(-3, -14, e) - swing;
  const girdle: Girdle = [lerp(-0.012 * set, -0.012, e), lerp(lerp(0.05, -0.018, set), -0.018, e), lerp(-0.02 * set, -0.02, e)];
  // The elbows bend at an even pace and carry the body with them; it drifts back so that the bar clears the face.
  const bent = rad(lerp(173, 46 - 3 * over, e));
  const reach = Math.sqrt(LEN.upper ** 2 + LEN.fore ** 2 - 2 * LEN.upper * LEN.fore * Math.cos(bent));
  const joint = V(0.185 + girdle[0], 0, lerp(-0.005, -0.16, e));
  joint.y = BAR - Math.sqrt(reach ** 2 - (HALF - joint.x) ** 2 - joint.z ** 2);
  joint.set(joint.x, BAR + (joint.y - BAR) * Math.cos(turn) + joint.z * Math.sin(turn), joint.z * Math.cos(turn) - (joint.y - BAR) * Math.sin(turn));
  const from = carriedBy(V(0, 0, 0), lean, lean, 1, girdle);
  const hip = V(0, joint.y - from.y, joint.z - from.z);
  const legs = rad(lerp(5, 9, e) + swing + 42 * kick);
  const long = 0.832 - 0.13 * Math.max(0, kick);
  const point = rad(38);
  return {
    hip, pelvis: lean, chest: lean, head: lerp(-6, -10, e), at: { 'chin height': at(chestOf(hip, lean), 0, 0.37, 0.06) },
    arm: both((s) => ({ hand: V(s * HALF, BAR, 0), pole: V(s * 0.42, -1, lerp(0.1, 0.05, e)), girdle, front: V(0, 0.4, 1), over: V(0, 0, -1) })),
    leg: both((s) => ({ ankle: V(s * 0.075, hip.y - long * Math.cos(legs), hip.z + long * Math.sin(legs)), pole: V(0, 0, 1), toe: V(0, -Math.sin(point), Math.cos(point)), sole: V(0, Math.cos(point), Math.sin(point)) })),
  };
}

export const lift: Lift = {
  name: 'Bodyweight Pull-Up',
  title: 'Bodyweight pull-up',
  main: ['lats'],
  help: ['mid back', 'biceps', 'rear shoulder', 'forearms'],
  view: { az: 146, el: 6, dist: 4.7, at: [0, 1.32, 0] },
  views: [['Angle', 146], ['Side', 90], ['Back', 180], ['Front', 20]],
  ease: false,
  phases: [
    { caption: 'Hang', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Pull up', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.3, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Use a fixed bar that can hold you, and a steady step to reach it. Hold the bar a little wider than your shoulders, palms facing away from you, thumbs wrapped around. Hang with your arms nearly straight and your feet off the floor. Tighten your middle and keep your legs still.'],
    ['Pull up', 'Pull your shoulder blades down, then drive your elbows down toward your sides. Lean back slightly so the bar passes close in front of your face. Stop when your chin is just over the bar, without reaching with your neck. Hold briefly.'],
    ['Lower', 'Take two to three seconds to lower yourself until your arms are nearly straight. Stay tight at the bottom. Don’t drop into the hang. Finish before your grip starts to slip. After your last rep, put your feet back on the step before you let go.'],
  ],
  lookFor: 'From the side, your body goes up and down as one piece. Your legs don’t swing or kick.',
  mistake: 'Kicking or swinging to get over the bar. If you can’t do a full rep yet, use an assisted pull-up machine or the lat pulldown until you can. Stop if you feel pain in your shoulder or elbow.',

  pose: (d) => pulling(d),
  gear(m) {
    const g = pullUpBar(m);
    return { root: g.root, parts: { bar: g.bar }, move(_p, _F, eye) { g.see(eye); } };
  },
};
