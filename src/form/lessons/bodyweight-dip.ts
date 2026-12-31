import type { Vector3 } from 'three';
import { SIDES, V, both, lerp, type Pose, type Side } from '../figure';
import { box, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as dip, HALF, TOP as BARS, dipping, folded } from '../lifts/bodyweight-dip';
import { FEET } from '../stand';

// ---- two fixed bars, and a step between them
const TOP = 0.36;
const BACK = -0.16;
const FRONT = 0.26;
const WIDE = 0.2;
const HOLDS = V(0, BARS, 0);
/** Where the feet stand: on the floor behind the step, and on it. */
const GROUND = -0.62;
const UPON = -0.01;
const X = 0.1;

// ---- the feet: each goes its own way, so a lesson can say which one moves
type Foot = { ankle: Vector3; toe: Vector3; sole: Vector3 };
const flat = (s: number, y: number, z: number): Foot => ({ ankle: V(s * X, y, z), toe: V(s * 0.12, 0, 1).normalize(), sole: V(0, 1, 0) });
const onStep = (s: number) => flat(s, TOP + 0.08, UPON);
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** From the floor (0) up over the back edge onto the step (1). */
function climbing(s: number, u: number): Foot {
  const y = u < 0.55 ? lerp(0.08, TOP + 0.15, smooth(u / 0.55)) : lerp(TOP + 0.15, TOP + 0.08, smooth((u - 0.55) / 0.45));
  return flat(s, y, lerp(GROUND, UPON, smooth((u - 0.3) / 0.6)));
}
/** From the step (0) up and back, to where it hangs folded behind these hips at this depth (1). */
function leaving(s: 1 | -1, k: Side, u: number, hip: Vector3, d: number): Foot {
  const [a, b] = [onStep(s), folded(hip, d)[k]];
  const [up, behind, turn] = [smooth(u / 0.75), smooth((u - 0.1) / 0.8), smooth((u - 0.25) / 0.75)];
  const point = Math.atan2(b.toe.y, b.toe.z) * turn;
  return {
    ankle: V(lerp(a.ankle.x, b.ankle.x, behind), lerp(a.ankle.y, b.ankle.y, up), lerp(a.ankle.z, b.ankle.z, behind)),
    toe: V(0, Math.sin(point), Math.cos(point)).add(V(s * 0.12 * (1 - turn), 0, 0)).normalize(), sole: V(0, Math.cos(point), -Math.sin(point)),
  };
}
const STANCE: Pose = { hip: V(0, 0, 0), pelvis: 0, chest: 0, head: 0, arm: {} as Pose['arm'], leg: FEET };
/** The body through these places, each foot where `foot` puts it. `held`: the hands are where they stay for the reps. */
function moving(keys: Keys, t: number, foot: (s: 1 | -1, k: Side, hip: Vector3) => Foot, held: boolean): Pose {
  const p = move(keys, t, STANCE);
  p.leg = both((s, k) => ({ ...foot(s, k, p.hip), pole: V(s * 0.012, 0, 1) }));
  p.at = { bar: HOLDS.clone() };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}
const hung = (p: Pose): Pose => ({ ...p, at: { ...p.at, bar: HOLDS.clone() } });

// ---- behind the bars, up onto the step, and tall on straight arms
/** The fist around a bar that runs from front to back. */
const FIST = { front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1) };
const placed = (d: number, sunk = 0): Body => ({ ...bodyOf(dipping(d, sunk)), ...FIST });
const TALL = placed(0);
const upright = (y: number, z: number, hand: number): Body => ({ ...FIST, hip: [y, z], lean: 0, bend: 0, neck: 0, hand: V(HALF, BARS, hand), elbow: V(0.3, -0.6, -0.8), girdle: V(0, 0, 0), knee: V(0, 0, 1), feet: [0, 0] });
const ENDS = -0.24;
const BEFORE = upright(0.911, GROUND + 0.018, ENDS);
const LEANING: Body = { ...upright(0.85, GROUND + 0.26, ENDS), lean: 24, neck: 10 };
const STOOD: Body = { ...upright(0.911 + TOP, UPON + 0.018, ENDS), neck: 6 };
/** Hands in place, elbows a little bent, both feet on the step. */
const HELD: Body = { ...upright(0.908 + TOP, UPON - 0.01, 0), lean: 4, elbow: V(0.25, 0, -1), girdle: V(0, 0.01, 0) };
const CLIMB: Keys = [[0.2, BEFORE], [1.5, { ...upright(0.885, GROUND + 0.09, ENDS), lean: 8 }], [2.3, LEANING], [3.9, STOOD]];
const climb = (t: number) => moving(CLIMB, t, (s, k) => climbing(s, k === 'L' ? part(t, 0.3, 1.6) : part(t, 2.1, 3.7)), false);
const SLIDE: Keys = [[0, STOOD], [1.3, HELD]];
const slide = (t: number) => moving(SLIDE, t, (s) => onStep(s), t >= 1.3);
/** Weight onto the hands, one foot off after the other: 0 stands on the step, 1 is tall on straight arms. */
const RISE: Keys = [[0, HELD], [1, TALL]];
const rising = (u: number, l: number, r: number) => moving(RISE, u, (s, k, hip) => leaving(s, k, k === 'L' ? l : r, hip, 0), true);
/** One foot off, then the other; then the last one back onto the step and off again, so getting back is practiced before the first rep. */
const pushUp = (t: number) => { const [u, r] = along([[2.2, 0, 0], [3.8, 1, 1], [4.8, 1, 1], [6.3, 0, 0], [6.8, 0, 0], [8.3, 1, 1]], t); return rising(u, part(t, 0.4, 1.8), r); };
/** The way back: one foot finds the step, then the other, then the legs take the weight. */
const BACK_ON = 3;
const backOn = (t: number) => rising(1 - smooth(part(t, 0.1, 1.9)), 1 - part(t, 0.5, 2.1), 1 - part(t, 1.6, BACK_ON));
/** The same from partway down: the knees stay bent until both feet are on. */
const HERE = 0.88;
const FROM_LOW: Keys = [[0, placed(HERE)], [3.1, placed(HERE)], [4.7, HELD]];
const fromLow = (t: number) => moving(FROM_LOW, t, (s, k, hip) => leaving(s, k, 1 - (k === 'L' ? part(t, 0, 1.3) : part(t, 1.7, 3)), hip, HERE), true);

const setting = (t: number) => hung(dipping(0, 1 - smooth(part(t, 1.4, 3))));
/** Weight pushed down through both hands, feet still on the floor: does anything move? */
const PUSHING: Body = { ...upright(0.9, GROUND + 0.1, ENDS), lean: 16, neck: 8 };
const testing = (t: number) => (t < 2.4 ? moving([[0.3, BEFORE], [1, PUSHING], [1.6, PUSHING], [2.3, BEFORE]], t, (s) => climbing(s, 0), false) : climb(along([[2.4, 0], [4.1, 1.7], [5, 1.7], [7, 0]], t)[0]));
/** Both hands off the bars, once both feet are on the floor. */
const AWAY: Body = { ...BEFORE, hand: V(0.27, 0.785, GROUND + 0.06), elbow: V(0.4, 0, -1) };
const LANDED = 8;
const getDown = (t: number) => (t < 3.3 ? backOn(t) : t < 4.6 ? slide(1.3 - (t - 3.3)) : t < LANDED ? climb(4.1 - (t - 4.6) * 1.15) : moving([[0, BEFORE], [0.9, AWAY]], t - LANDED, (s) => climbing(s, 0), false));
const TOO_DEEP = 1.34;
const deep = (t: number) => along([[0.3, 0], [1.7, TOO_DEEP], [2.3, TOO_DEEP], [3.7, 0], [4.1, 0], [5.8, 1], [6.1, 1], [7.5, 0]], t)[0];
const STALLS = 2.7;
const stuck = (t: number) => (t < STALLS ? hung(dipping(along([[0.1, 0], [1.2, 1], [1.9, 0.8], [2.3, 0.8], [STALLS, HERE]], t)[0])) : fromLow(t - STALLS));

/** The rep to follow along with: a lowering that takes the two seconds the words say. */
const slow = { ...dip, phases: dip.phases.map((p) => (p.caption === 'Lower' ? { ...p, seconds: 2.8 } : p)) };
const rep = repSeconds(slow);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const SIDE: View = { az: 90, el: 4, dist: 4.6, at: [0, 1.15, -0.05] };
const ANGLE: View = { ...dip.view, dist: 4.6 };
/** Room for the floor behind the step. */
const WHOLE: View = { az: 128, el: 9, dist: 5, at: [0, 1.02, -0.2] };
/** One hand on its bar, from in front and a little above. */
const GRIP: View = { az: -24, el: 27, dist: 1.5, at: [HALF - 0.03, BARS - 0.02, 0] };
const upper = (F: Parameters<NonNullable<Lesson['steps'][number]['marks']>>[0]['F'], x = 0.34): Mark => ({ line: [outer(F.UL.o, x), outer(F.AL.o, x)] });
const ears = (F: Parameters<typeof upper>[0], by: number): Mark[] => SIDES.map(([k, s]) => { const from = F[`U${k}`].o.clone().add(V(s * 0.09, by > 0 ? 0 : 0.09, 0.02)); return { arrow: [from, from.clone().add(V(0, by, 0))] }; });

export const lesson: Lesson = {
  name: dip.name,
  lift: {
    ...dip,
    gear(m) {
      const g = dip.gear!(m);
      const step = group(box(WIDE * 2, 0.05, FRONT - BACK, m.pad, 0, TOP - 0.025, (BACK + FRONT) / 2), ...[1, -1].map((s) => box(0.05, TOP - 0.05, FRONT - BACK - 0.04, m.frame, s * (WIDE - 0.05), (TOP - 0.05) / 2, (BACK + FRONT) / 2)));
      g.root.add(step);
      return g;
    },
  },
  rests: { hook: HOLDS, rails: HALF, step: { top: TOP, back: BACK, front: FRONT, half: WIDE } },
  steps: [
    {
      title: 'Check the bars', text: 'Use fixed bars, shoulder width or a little wider. Put a steady step between them. Test both first.',
      seconds: 7.2, still: 1.3, view: WHOLE, pose: testing,
      marks: (_rig, t) => [...(t > 0.6 && t < 2 ? SIDES.map(([, s]): Mark => ({ arrow: [V(s * (HALF + 0.03), BARS + 0.18, ENDS), V(s * (HALF + 0.03), BARS + 0.04, ENDS)] })) : []), { dot: V(HALF, BARS, -0.29), label: 'Fixed bars', side: -1, dy: -60 }, { dot: V(WIDE, TOP, BACK), label: 'Steady step', side: -1, dy: 46 }],
    },
    {
      title: 'Step up', text: 'Hold the bars and step up. Grip beside your hips, palms facing in, thumbs wrapped around.', seconds: 6.6, still: 6.2, view: { ...WHOLE, az: 48, dist: 5.2 }, then: { view: GRIP, from: 4.7 }, pose: (t) => (t < 4 ? climb(t) : slide(t - 4)),
      marks: (_rig, t) => (t > 5.7 ? [{ dot: V(HALF - 0.02, BARS + 0.01, 0.03), label: 'Thumb around', side: 1, dy: -56 }] : []),
    },
    {
      title: 'Take your weight', text: 'Lift one foot, then the other, and hold. Practice stepping back on. If you can’t hold it, use an assisted dip machine.',
      seconds: 9.2, still: 4.4, view: SIDE, pose: (t) => ({ ...pushUp(t), brace: smooth(t / 0.8) }),
      marks: (rig, t) => ((t > 1.5 && t < 2.6) || (t > 6 && t < 7.1) ? [{ dot: V(WIDE, TOP, 0.05), label: t < 4 ? 'One foot still on' : 'Back on the step', side: 1, dy: 34 }] : (t > 3.7 && t < 5) || t > 8.2 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.05), label: 'Arms straight', side: 1, dy: 0 }] : []),
    },
    {
      title: 'Get set', text: 'Press yourself tall, shoulders away from your ears. Tighten your middle, bend your knees and lean forward a little.',
      seconds: 6, still: 3.4, view: { az: 24, el: 6, dist: 3.3, at: [0, 1.62, 0] }, pose: setting,
      marks: (rig, t) => (t > 1 ? ears(rig.F, -0.13) : []),
    },
    {
      title: 'Lower', text: 'Breathe in and take about two seconds. Let your elbows travel back. Stop sooner if your shoulders feel uncomfortable.',
      seconds: 5.9, still: 1.6, view: SIDE, pose: (t) => hung(dipping(part(t, 0.4, 2.9))),
      marks: (rig, t) => (t > 0.4 && t < 2.6 ? [{ arrow: [outer(rig.F.AL.o, 0.36), outer(rig.F.AL.o, 0.36).add(V(0, -0.02, -0.16))] }] : []),
    },
    {
      title: 'Stop here', text: 'Stop when your upper arms are about level with the floor. You don’t need to go lower.',
      seconds: 5.2, still: 3, view: { ...SIDE, dist: 3.2, at: [0, 1.4, 0] }, pose: () => hung(dipping(1)), caption: () => PAUSED,
      marks: (rig, t) => (t > 0.8 ? [upper(rig.F), { line: [V(0.34, rig.F.AL.o.y, -0.42), V(0.34, rig.F.AL.o.y, 0.3)], dash: true }, { dot: outer(rig.F.AL.o, 0.36), label: 'Upper arm level', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Push up', text: 'Breathe out. Push the bars down until your arms are straight, without snapping your elbows.',
      seconds: 5.4, still: 4, view: ANGLE, pose: (t) => hung(dipping(1 - part(t, 0.5, 2.3))),
      marks: (_rig, t) => (t > 0.4 && t < 2.3 ? SIDES.map(([, s]) => ({ arrow: [V(s * (HALF + 0.03), BARS + 0.16, 0.08), V(s * (HALF + 0.03), BARS + 0.03, 0.08)] })) : []),
    },
    {
      title: 'Dropping too deep', text: 'Don’t go below level, even if you can. Dropping deep can strain the front of your shoulders.',
      seconds: 7.7, still: 2, view: { ...SIDE, dist: 4.1, at: [0, 1.25, -0.02] }, pose: (t) => hung(dipping(deep(t))),
      badge: (t) => (t > 0.5 && t < 3.8 ? 'Mistake' : t > 4 ? 'Correct' : null),
      marks: (rig, t) => [upper(rig.F), { ring: outer(rig.F.UL.o, 0.3), r: 0.075, bad: deep(t) > 1.12 }],
    },
    {
      title: 'Get down', text: 'Put one foot on the step, then the other. Keep hold while you step down backward. Then let go.',
      seconds: 9.3, still: 3.6, view: { ...WHOLE, az: 112, dist: 5.2 }, pose: getDown,
      marks: (rig, t) => (t > 2.9 && t < 4.5 ? [{ dot: rig.F.FL.o.clone().setX(0.15), label: 'Both feet first', side: 1, dy: 30 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t push back up? Put your feet on the step, one at a time. Then stand up with your legs.',
      seconds: 7.8, still: 4.2, view: { ...SIDE, az: 66, el: 9 }, pose: stuck, badge: (t) => (t > 1.5 && t < 2.7 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3.9 ? [{ dot: V(WIDE, TOP, 0.05), label: t < 5.6 ? 'One foot first' : 'Stand with your legs', side: 1, dy: 34 }] : []),
    },
    {
      title: 'Your turn', text: 'Start with a few slow reps, or with push-ups. Stop if your shoulders, elbows or chest hurt.',
      seconds: rep + 3.3, still: 2.4, view: ANGLE, pose: (t) => (t < rep ? hung(dipping(momentAt(slow, t).depth)) : backOn(t - rep)),
      caption: (t) => { if (t >= rep) return 'Finished? Step on, step down, let go'; const p = slow.phases[momentAt(slow, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
