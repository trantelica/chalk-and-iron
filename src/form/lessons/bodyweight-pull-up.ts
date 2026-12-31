import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, type Pose, type Side } from '../figure';
import { box, group } from '../gear';
import { BAR } from '../hanging';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as pullUp, HALF, pulling as asRep } from '../lifts/bodyweight-pull-up';
import { FEET } from '../stand';

// ---- a fixed bar overhead, and a step just behind it
const TOP = 0.36;
const BACK = -0.51;
const FRONT = -0.11;
const WIDE = 0.27;
const HOLDS = V(0, BAR, 0);
/** Where the feet stand: on the floor behind the step, and on it. */
const GROUND = -0.79;
const UPON = -0.26;
const X = 0.11;

// ---- the feet: each goes its own way, so a lesson can say which one moves
type Foot = { ankle: Vector3; toe: Vector3; sole: Vector3 };
const flat = (s: number, y: number, z: number): Foot => ({ ankle: V(s * X, y, z), toe: V(s * 0.12, 0, 1).normalize(), sole: V(0, 1, 0) });
const onFloor = (s: number) => flat(s, 0.08, GROUND);
const onStep = (s: number) => flat(s, TOP + 0.08, UPON);
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** From the floor (0) up over the back edge onto the step (1). */
function climbing(s: number, u: number): Foot {
  const y = u < 0.55 ? lerp(0.08, TOP + 0.15, smooth(u / 0.55)) : lerp(TOP + 0.15, TOP + 0.08, smooth((u - 0.55) / 0.45));
  return flat(s, y, lerp(GROUND, UPON, smooth((u - 0.3) / 0.6)));
}
/** From the step (0) out past its front edge, then down to where it hangs under this hip (1). */
function leaving(s: number, u: number, hip: Vector3): Foot {
  const [a, legs, point] = [onStep(s), rad(5), rad(38)];
  const [along, down] = [smooth(u / 0.7), smooth((u - 0.42) / 0.58)];
  const y = lerp(a.ankle.y + 0.05 * Math.sin(Math.PI * Math.min(1, u / 0.8)), hip.y - 0.832 * Math.cos(legs), down);
  return {
    ankle: V(s * lerp(X, 0.075, along), y, lerp(UPON, hip.z + 0.832 * Math.sin(legs), along)),
    toe: V(0, -Math.sin(point * down), Math.cos(point * down)).add(V(s * 0.12 * (1 - down), 0, 0)).normalize(), sole: V(0, Math.cos(point * down), Math.sin(point * down)),
  };
}
const STANCE: Pose = { hip: V(0, 0, 0), pelvis: 0, chest: 0, head: 0, arm: {} as Pose['arm'], leg: FEET };
/** The body through these places, each foot where `foot` puts it, and the hands on the bar or not. */
function moving(keys: Keys, t: number, foot: (s: 1 | -1, k: Side, hip: Vector3) => Foot, held: boolean): Pose {
  const p = move(keys, t, STANCE);
  p.leg = both((s, k) => ({ ...foot(s, k, p.hip), pole: V(s * 0.1, 0, 1) }));
  p.at = { bar: HOLDS.clone() };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}
/** The rep's own pose, a little higher at the top so that the whole chin shows above the bar. */
const pulling = (d: number, set = 0, swing = 0, kick = 0) => asRep(d, set, swing, kick, 1);
/** With the bar in its place. */
const hung = (p: Pose): Pose => ({ ...p, at: { ...p.at, bar: HOLDS.clone() } });

// ---- up onto the step, and hold of the bar
const HANG = bodyOf(pulling(0));
const LOOSE = { bend: 0, elbow: V(0.4, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0), knee: V(0, 0, 1), feet: [0, 0] as [number, number] };
const upright = (y: number, z: number): Body => ({ ...LOOSE, hip: [y, z], lean: -1, neck: 0, hand: V(0.32, y - 0.12, z + 0.03) });
const BEFORE = upright(0.911, GROUND + 0.018);
const STOOD = upright(0.911 + TOP, UPON + 0.018);
const HELD: Body = { ...HANG, hip: [0.905 + TOP, UPON + 0.07], lean: 4, neck: -12, girdle: V(0, 0.035, 0) };
const LEANING: Body = { ...upright(0.86, GROUND + 0.27), lean: 24, neck: 12, hand: V(0.33, 0.76, GROUND + 0.42) };
const CLIMB: Keys = [[0.2, BEFORE], [1.5, { ...upright(0.885, GROUND + 0.08), lean: 8 }], [2.3, LEANING], [3.8, STOOD]];
const climb = (t: number) => moving(CLIMB, t, (s, k) => climbing(s, k === 'L' ? part(t, 0.3, 1.6) : part(t, 2.2, 3.7)), false);
const HALFWAY: Body = { ...STOOD, hand: V(0.4, 1.76, UPON + 0.34), elbow: V(0.6, -1, 0.1), front: V(0, 0.3, 1), back: V(0.3, 0.4, -1) };
const NEARLY: Body = { ...HELD, hand: V(HALF, BAR - 0.055, -0.045), neck: -12 };
const REACH: Keys = [[0.3, STOOD], [1.5, HALFWAY], [2.5, NEARLY], [3, HELD]];
const LET_GO: Keys = [[0.2, HELD], [0.6, NEARLY], [1.3, HALFWAY], [2.2, STOOD]];
/** Weight onto the hands, one foot off after the other: 0 stands on the step, 1 hangs. */
const HANDS: Keys = [[0, HELD], [1, HANG]];
const hanging = (u: number, l: number, r: number) => moving(HANDS, u, (s, k, hip) => leaving(s, k === 'L' ? l : r, hip), true);
const letDown = (t: number) => hanging(along([[0.4, 0], [1.9, 0.45], [2.9, 0.45], [4.5, 1]], t)[0], part(t, 0.5, 2), part(t, 3, 4.6));
/** The way back: one foot finds the step, then the other, then the legs take the weight. */
const BACK_ON = 3.1;
const backOn = (t: number) => hanging(1 - smooth(part(t, 0.3, BACK_ON)), 1 - part(t, 0.2, 1.7), 1 - part(t, 1.6, BACK_ON));

const setting = (t: number) => hung(pulling(0, along([[0.8, 0], [1.8, 1], [2.8, 1], [3.7, 0], [4.2, 0], [5.2, 1]], t)[0]));
const kicking = (t: number) => {
  const [d, swing, kick] = along([[0.3, 0, 0, 0], [1.7, 0.8, 11, 1], [2.1, 0.8, 11, 1], [3.6, 0, 0, 0], [3.9, 0, 0, 0], [5.4, 1, 0, 0], [5.7, 1, 0, 0], [7.5, 0, 0, 0]], t);
  return hung(pulling(d, 0, swing, kick));
};
const LOW = 3.7;
const stuck = (t: number) => (t < LOW ? hung(pulling(along([[0.2, 0], [1.4, 0.52], [2, 0.48], [LOW, 0]], t)[0])) : backOn(t - LOW + 0.2));

const rep = repSeconds(pullUp);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const SIDE: View = { az: 90, el: 4, dist: 5.3, at: [0, 1.3, -0.1] };
const ANGLE: View = { ...pullUp.view, dist: 5.2, at: [0, 1.3, -0.1] };
/** Room for the floor behind the step. */
const WHOLE: View = { ...ANGLE, dist: 5.9, at: [0, 1.17, -0.3] };
const HIGH: View = { ...ANGLE, dist: 3.1, at: [0, 1.95, 0] };
const legLine = (F: Parameters<NonNullable<Lesson['steps'][number]['marks']>>[0]['F']): Mark => ({ line: [F.TL.o, F.SL.o, F.FL.o].map((o) => outer(o, o.x + 0.07)) });
const shoulders = (F: Parameters<typeof legLine>[0], by: Vector3): Mark[] => SIDES.map(([, s]) => { const from = at(F.C, s * 0.1, 0.17, -0.15); return { arrow: [from, from.clone().add(by)] }; });

export const lesson: Lesson = {
  name: pullUp.name,
  lift: {
    ...pullUp,
    gear(m) {
      const g = pullUp.gear!(m);
      const step = group(box(WIDE * 2, 0.05, FRONT - BACK, m.pad, 0, TOP - 0.025, (BACK + FRONT) / 2), ...[1, -1].map((s) => box(0.05, TOP - 0.05, FRONT - BACK - 0.04, m.frame, s * (WIDE - 0.05), (TOP - 0.05) / 2, (BACK + FRONT) / 2)));
      g.root.add(step);
      return g;
    },
  },
  rests: { hook: HOLDS, step: { top: TOP, back: BACK, front: FRONT, half: WIDE } },
  steps: [
    {
      title: 'Check the bar', text: 'Use a fixed bar that holds you, with a steady step just behind it. Test the step with one foot.',
      seconds: 7.2, still: 3, view: { ...WHOLE, az: 128 }, pose: (t) => climb(along([[1.2, 0], [3.2, 1.75], [4.4, 1.75], [6.6, 0]], t)[0]),
      marks: () => [{ dot: V(0.5, BAR, 0), label: 'Fixed bar', side: -1, dy: 34 }, { dot: V(WIDE, TOP, -0.2), label: 'Steady step', side: -1, dy: 40 }],
    },
    { title: 'Step up', text: 'Step up one foot at a time. Stand tall under the bar.', seconds: 5.2, still: 4.4, view: { ...WHOLE, az: 128 }, pose: climb },
    {
      title: 'Take hold', text: 'Grip a little wider than your shoulders, palms facing away from you. Wrap your thumbs around the bar.',
      seconds: 6.9, still: 6.6, view: HIGH, then: { view: { az: 118, el: -8, dist: 1.2, at: [-HALF, BAR - 0.02, 0] }, from: 4.7 }, pose: (t) => moving(REACH, t, (s) => onStep(s), t >= 3),
      marks: (_rig, t) => (t > 3.2 && t < 4.8 ? [{ dot: V(-HALF - 0.06, BAR, 0) }, { dot: V(HALF + 0.06, BAR, 0), label: 'Wider than shoulders', side: 1, dy: -34 }] : t > 5.7 ? [{ dot: V(-HALF + 0.045, BAR - 0.02, 0.01), label: 'Thumb around', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Hang', text: 'Tighten your middle. Lift one foot to test your hold, then the other. If you can’t hold on, stay on the step.',
      seconds: 7.4, still: 6, view: SIDE, pose: (t) => ({ ...letDown(t), brace: smooth(t / 0.8) }),
      marks: (rig, t) => (t > 1.9 && t < 3.3 ? [{ dot: V(WIDE, TOP, UPON), label: 'One foot still on', side: 1, dy: 30 }] : t > 5 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.04), label: 'Arms nearly straight', side: 1, dy: 0 }] : []),
    },
    {
      title: 'Shoulders first', text: 'Start every pull by drawing your shoulder blades down. Your body rises a little. Then keep going in one smooth pull.',
      seconds: 6.6, still: 6, view: { ...HIGH, az: 165 }, pose: setting,
      marks: (rig, t) => ((t > 0.6 && t < 2.6) || t > 4 ? shoulders(rig.F, V(0, -0.11, 0)) : []),
    },
    {
      title: 'Pull up', text: 'Breathe out and drive your elbows down to your sides. Stop with your chin over the bar, neck long.',
      seconds: 6.6, still: 4.4, view: ANGLE, then: { view: { az: 66, el: 1, dist: 2.3, at: [0, 2.2, -0.05] }, from: 2.4 }, pose: (t) => { const d = part(t, 0.6, 2.4); return hung(pulling(d, 1 - d)); }, caption: (t) => (t > 3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.5 && t < 2.2 ? SIDES.map(([k]) => ({ arrow: [rig.F[`A${k}`].o.clone(), rig.F[`A${k}`].o.clone().add(V(0, -0.17, 0))] })) : t > 3.4 ? [{ line: [V(0, BAR + 0.0155, 0.16), V(0, BAR + 0.0155, -0.26)], dash: true }, { dot: pulling(1).at!['chin height'].clone().setX(0.03), label: 'Chin over the bar', side: -1, dy: -60 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take two to three seconds, until your arms are nearly straight. Don’t drop into the bottom.',
      seconds: 6, still: 4.6, view: SIDE, pose: (t) => hung(pulling(1 - part(t, 0.4, 3.1))),
      marks: (rig, t) => (t > 3.4 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.04), label: 'Arms nearly straight', side: 1, dy: 0 }] : []),
    },
    {
      title: 'Kicking or swinging', text: 'Don’t kick or swing to get over the bar. Keep your legs still and let your back and arms do the work.',
      seconds: 7.7, still: 5.6, view: SIDE, pose: kicking,
      badge: (t) => (t > 0.5 && t < 3.5 ? 'Mistake' : t > 3.7 ? 'Correct' : null), marks: (rig) => [legLine(rig.F)],
    },
    {
      title: 'Get down', text: 'Put one foot back on the step, then the other. Let go only when you stand firmly. Then step down.',
      seconds: 9.4, still: 4, view: { ...SIDE, az: 116, dist: 5.7, at: [0, 1.2, -0.3] }, pose: (t) => (t < 3.4 ? backOn(t) : t < 5.6 ? moving(LET_GO, t - 3.4, (s) => onStep(s), t < 3.6) : climb(9.4 - t)),
      marks: (rig, t) => (t > 3 && t < 5.4 ? [{ dot: rig.F.FL.o.clone().setX(0.16), label: 'Both feet first', side: 1, dy: 20 }] : []),
    },
    {
      title: 'If you get stuck', text: 'If you get stuck, lower yourself slowly. If your grip slips, get your feet on the step at once. Hold on until you stand.',
      seconds: 7.7, still: 5.4, view: SIDE, pose: stuck, badge: (t) => (t > 1.4 && t < 2.6 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3.4 ? [{ dot: V(WIDE, TOP, -0.26), label: 'Feet on the step', side: 1, dy: 30 }] : []),
    },
    {
      title: 'Your turn', text: 'Can’t do a full one yet? Use an assisted pull-up machine or the lat pulldown. Stop if you feel pain.',
      seconds: rep + 3.3, still: 2.5, view: ANGLE, pose: (t) => (t < rep ? hung(pulling(momentAt(pullUp, t).depth)) : backOn(t - rep)),
      caption: (t) => { if (t >= rep) return 'Finished? Feet on the step, then let go'; const n = momentAt(pullUp, t).phase; const p = pullUp.phases[n === 2 ? 1 : n]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
