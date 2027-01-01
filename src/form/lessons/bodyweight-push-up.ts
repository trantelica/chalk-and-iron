import type { Vector3 } from 'three';
import { BALL, SIDES, V, at, both, chestOf, lerp, rad, type Frames, type Leg, type Pose, type Side } from '../figure';
import { box, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, flow } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { shoulderIn } from '../stand';
import { HAND, LEGS, PLANTED, lift as push } from '../lifts/bodyweight-push-up';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** How high the wrist of a flat hand is above what it lies on. */
const PALM = 0.0575;
const bare = (p: Pose): Pose => ({ ...p, at: { ...p.at } });
const rep = (d: number): Pose => bare(push.pose(d));
const [TOP, LOW] = [rep(0), rep(1)];

// ---- a body on hands and balls of the feet or knees, as plain numbers
/** A foot by its ball: how far forward and how high that is, and how far the foot has rolled back from upright, in degrees. */
function footAt(s: number, z: number, up: number, roll: number): Pick<Leg, 'ankle' | 'toe' | 'sole' | 'toes'> {
  const a = rad(roll);
  const toe = V(0, -Math.cos(a), Math.sin(a));
  const sole = V(0, Math.sin(a), Math.cos(a));
  return { ankle: V(s * PLANTED.x, PLANTED.y + up, z).addScaledVector(sole, -BALL[0]).addScaledVector(toe, -BALL[1]), toe, sole, toes: V(0, -0.1, 1) };
}
/** A knee on the mat, and where its foot's ball then is, standing upright on bent toes. */
const KNEE = 0.045;
const kneeFor = (ball: number) => { const ankle = footAt(1, ball, 0, 0).ankle; return V(PLANTED.x, KNEE, ankle.z + Math.sqrt(0.42 ** 2 - (ankle.y - KNEE) ** 2)); };
const hipOver = (knee: Vector3, degrees: number) => V(0, knee.y + 0.42 * Math.sin(rad(degrees)), knee.z + 0.42 * Math.cos(rad(degrees)));
/** Which way a knee on the mat bends off the line from hip to ankle. */
const DOWN = V(0, -0.78, 0.63);
const STRAIGHT = V(0, -1, 0);
interface On { hip: Vector3; lean: number; neck: number; girdle: [number, number, number]; hands: Record<Side, Vector3>; leg: Record<Side, Leg> }
const on = (o: On): Pose => ({
  hip: o.hip, pelvis: o.lean, chest: o.lean, head: o.lean + o.neck, at: {}, leg: o.leg,
  arm: both((s, k) => ({ hand: o.hands[k], pole: V(s, 0.35, -0.9), girdle: o.girdle, front: V(0, 0, 1), flat: true })),
});

// ---- hands and knees, the hands out to their places, and the feet back one at a time
const WIDE_HANDS = both((s) => V(s * HAND[0], PALM, HAND[1]));
/** The ball of each foot while the knees are right under the hips. */
const NEAR_BALL = TOP.hip.z - kneeFor(0).z;
const ALL_FOURS = { hip: hipOver(kneeFor(NEAR_BALL), 90), lean: 75.5 };
const kneeling = (s: number): Leg => ({ ...footAt(s, NEAR_BALL, 0, 0), pole: DOWN.clone() });
const LOOSE: On['girdle'] = [0.01, 0, 0.02];
/** From kneeling tall, hands by the thighs, down onto hands and knees. The hips sit back a little on the way, so the knees carry the weight until the hands do. */
function kneelingDown(t: number): Pose {
  const w = smooth(part(t, 0.6, 2.6));
  const o = { hip: hipOver(kneeFor(NEAR_BALL), 90 + 14 * Math.sin(Math.PI * w)), lean: lerp(4, ALL_FOURS.lean, w) };
  const shoulder = (hip: Vector3, lean: number, s: 1 | -1) => shoulderIn(chestOf(hip, lean), s, LOOSE);
  const p = on({ ...o, neck: -4 * w, girdle: LOOSE, leg: both((s) => kneeling(s)), hands: both((s) => {
    const to = V(s * 0.2, PALM, HAND[1]).sub(shoulder(ALL_FOURS.hip, ALL_FOURS.lean, s));
    return shoulder(o.hip, o.lean, s).add(V(s * 0.07, -0.52, 0.06).lerp(to, w));
  }) });
  const turn = rad(90 * smooth(part(w, 0.1, 0.95)));
  for (const [k, s] of SIDES) { p.arm[k].pole = V(s * lerp(0.3, 1, w), 0.35 * w, -0.9); p.arm[k].open = { fingers: V(0, -Math.cos(turn), Math.sin(turn)), back: V(s * Math.cos(turn), Math.sin(turn) ** 2, Math.sin(turn) * Math.cos(turn)).normalize() }; }
  return p;
}
function placing(t: number): Pose {
  const go: Record<Side, number> = { R: part(t, 0.5, 1.5), L: part(t, 1.7, 2.7) };
  return on({
    ...ALL_FOURS, neck: -4, girdle: [0.01, 0, 0.02], leg: both((s) => kneeling(s)),
    hands: both((s, k) => V(s * lerp(0.2, HAND[0], smooth(part(go[k], 0.15, 0.85))), PALM + 0.045 * Math.sin(Math.PI * go[k]) ** 2, HAND[1])),
  });
}
const FEET: Record<Side, [number, number]> = { R: [0.5, 1.7], L: [1.9, 3.1] };
const BACK = 3.3;
function steppingBack(t: number): Pose {
  if (t >= BACK) return rep(0);
  // Over the knee that is still down, and only then on to where a push-up starts.
  const over = hipOver(kneeFor(NEAR_BALL), lerp(90, 94, smooth(part(t, 0.4, 1.6))));
  const [y, z, lean] = flow([[0.4, [over.y, over.z, ALL_FOURS.lean]], [1.6, [over.y, over.z, 76.5]], [2.15, [over.y, over.z, 76.5]], [BACK, [TOP.hip.y, TOP.hip.z, TOP.pelvis]]], t);
  return on({
    hip: V(0, y, z), lean, neck: -4, girdle: [0.01, 0, 0.02], hands: WIDE_HANDS,
    leg: both((s, k) => { const u = part(t, ...FEET[k]); const w = smooth(u); return { ...footAt(s, lerp(NEAR_BALL, PLANTED.z, w), 0.05 * Math.sin(Math.PI * u) ** 2, lerp(0, 9, w)), pole: DOWN.clone().lerp(STRAIGHT, w) }; }),
  });
}

// ---- the hips drop, and the back bends with them
/** How far below the straight line the hips sink, 0 to 1. The feet, the hands and the shoulders' height stay. */
export function sagging(d: number, much: number): Pose {
  const p = rep(d);
  if (!much) return p;
  const lean = p.pelvis + 9 * much;
  const ankle = p.leg.L.ankle;
  p.hip = V(0, ankle.y + LEGS * Math.cos(rad(lean)), ankle.z + LEGS * Math.sin(rad(lean)));
  p.pelvis -= 4 * much;
  p.chest -= 25 * much;
  p.head -= 8 * much;
  return p;
}

// ---- a rep that stalls: down again, then the knees to the mat, and up onto hands and knees
const KNEES = kneeFor(PLANTED.z);
const LOW_HIP = hipOver(KNEES, 25);
const HIGH_HIP = hipOver(KNEES, 68);
const STALL = 0.55;
const [FALLS, LANDS, UP_AGAIN] = [3, 4, 6];
function stuck(t: number): Pose {
  if (t < FALLS) return rep(along([[0.1, 1], [1, STALL], [1.8, STALL + 0.05], [FALLS, 1]], t)[0]);
  const w = smooth(part(t, FALLS, LANDS));
  const u = smooth(part(t, LANDS + 0.3, UP_AGAIN));
  const hip = t < LANDS ? LOW.hip.clone().lerp(LOW_HIP, w) : hipOver(KNEES, lerp(25, 68, u));
  return on({
    hip, lean: t < LANDS ? lerp(LOW.pelvis, 79, w) : lerp(79, 84, u), neck: -4,
    girdle: [lerp(-0.012, 0.01, u), 0, lerp(-0.022, 0.02, u)], hands: WIDE_HANDS,
    leg: both((s) => ({ ...footAt(s, PLANTED.z, 0, lerp(-23, 0, w)), pole: STRAIGHT.clone().lerp(DOWN, w) })),
  });
}

// ---- the end of a set: the knees to the mat, then the hips back over them
function finishing(t: number): Pose {
  if (t <= 0) return rep(0);
  const w = smooth(part(t, 0, 1.2));
  const u = smooth(part(t, 1.3, 2.4));
  const first = hipOver(KNEES, 45);
  return on({
    hip: t < 1.2 ? TOP.hip.clone().lerp(first, w) : hipOver(KNEES, lerp(45, 68, u)), lean: t < 1.2 ? lerp(TOP.pelvis, 64, w) : lerp(64, 84, u), neck: -4,
    girdle: LOOSE, hands: WIDE_HANDS,
    leg: both((s) => ({ ...footAt(s, PLANTED.z, 0, lerp(9, 0, w)), pole: STRAIGHT.clone().lerp(DOWN, w) })),
  });
}

// ---- the same push-up with the hands on a bench
const BENCH = V(0, 0.43, 0);
const [HIGH_TOP, HIGH_LOW] = [49.5, 61];
function raised(d: number): Pose {
  const p = rep(d);
  const lean = lerp(HIGH_TOP, HIGH_LOW, d);
  const foot = footAt(1, PLANTED.z, 0, lerp(24, 8, d));
  p.hip = V(0, foot.ankle.y, foot.ankle.z).addScaledVector(V(0, Math.cos(rad(lean)), Math.sin(rad(lean))), LEGS);
  p.pelvis = p.chest = lean;
  p.head = lean - 4;
  p.leg = both((s) => ({ ...footAt(s, PLANTED.z, 0, lerp(24, 8, d)), pole: STRAIGHT.clone() }));
  p.arm = both((s, k) => ({ ...p.arm[k], hand: V(s * HAND[0], PALM + BENCH.y, RAISED_Z), pole: V(s, 0.1, -1) }));
  p.at = { bench: BENCH.clone() };
  return p;
}
const RAISED_Z = 0.34;

// ---- what each step plays
const once = repSeconds(push);
const lower = (t: number) => rep(along([[0.5, 0], [2.6, 1]], t)[0]);
const up = (t: number) => rep(along([[0.4, 1], [1.9, 0]], t)[0]);
const sag = (t: number) => sagging(...(along([[0.3, 0, 0], [1.3, 0, 1], [2.3, 0, 1], [3.3, 0, 0], [3.8, 0, 0], [5.7, 1, 0], [6, 1, 0], [7.5, 0, 0]], t) as [number, number]));
const easier = (t: number) => raised(along([[1.6, 0], [3.5, 1], [3.8, 1], [5.2, 0]], t)[0]);

/** Said while the figure stays still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...push.view };
const SIDE: View = { az: 90, el: 6, dist: 3.6, at: [0, 0.4, 0.05] };
const FROM_ABOVE: View = { az: 30, el: 52, dist: 3, at: [0, 0.2, 0.3] };
/** Head, hips and heels. */
const line = (F: Frames): Mark[] => { const pts = [at(F.H, 0, 0.14, 0), at(F.P, 0, 0, 0), F.FL.o.clone()].map((v) => v.setX(0.16)); return [{ line: pts }, ...pts.map((dot) => ({ dot }))]; };
const upper = (F: Frames): Mark[] => SIDES.map(([k]) => ({ line: [F[`U${k}`].o.clone(), F[`A${k}`].o.clone()] }));

export const lesson: Lesson = {
  name: push.name,
  lift: {
    ...push,
    gear(m) {
      const { root, parts } = push.gear(m);
      const bench = group(box(1.1, 0.07, 0.3, m.pad, 0, BENCH.y - 0.035, RAISED_Z + 0.07), ...[1, -1].map((s) => box(0.05, BENCH.y - 0.07, 0.26, m.frame, s * 0.45, (BENCH.y - 0.07) / 2, RAISED_Z + 0.07)));
      root.add(bench);
      return { root, parts: { ...parts, bench }, move(p) { bench.visible = !!p.at?.bench; } };
    },
  },
  rests: { palms: PALM },
  steps: [
    {
      title: 'Hands and knees', text: 'Kneel on a mat, then put both hands down. Stop if your wrists, elbows or shoulders hurt.',
      seconds: 6.4, still: 5, view: { ...ANGLE, dist: 4.1, at: [0, 0.48, 0.1] }, then: { view: ANGLE, from: 1.6 }, pose: kneelingDown,
      marks: (rig, t) => (t > 2.8 ? [{ dot: V(-0.2, 0.05, HAND[1] + 0.05) }, { dot: V(0.2, 0.05, HAND[1] + 0.05), label: 'Hands', side: 1, dy: 40 }, { dot: rig.F.SR.o.clone() }, { dot: rig.F.SL.o.clone(), label: 'Knees', side: 1, dy: 50 }] : []),
    },
    {
      title: 'Place your hands', text: 'Move your hands clearly wider than your shoulders. Lay them flat, fingers pointing forward.',
      seconds: 5.8, still: 4.2, view: ANGLE, then: { view: FROM_ABOVE, from: 0.3 }, pose: placing,
      marks: (_rig, t) => (t > 3 ? SIDES.map(([, s]): Mark => ({ line: [V(s * HAND[0], 0.03, HAND[1] + 0.02), V(s * HAND[0], 0.03, HAND[1] + 0.3)], end: true })) : []),
    },
    {
      title: 'Step your feet back', text: 'Straighten your arms. Step back onto the balls of your feet, one foot at a time.',
      seconds: 5.6, still: 2, view: ANGLE, then: { view: SIDE, from: 2.6 }, pose: steppingBack,
      marks: (rig, t) => (t > 0.3 && t < 1.5 ? [{ arrow: [rig.F.FR.o.clone().setX(-0.09), rig.F.FR.o.clone().add(V(0, 0, -0.22))] }] : t > 1.8 && t < 2.9 ? [{ arrow: [rig.F.FL.o.clone(), rig.F.FL.o.clone().add(V(0, 0, -0.22))] }] : []),
    },
    {
      title: 'One straight line', text: 'Tighten your middle and squeeze your buttocks. Head, hips and heels make one straight line.',
      seconds: 5.8, still: 3.6, view: SIDE, pose: (t) => ({ ...rep(0), brace: 0.6 * smooth((t - 0.6) / 1.2) }),
      marks: (rig, t) => (t > 1 ? line(rig.F) : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower your whole body. Your elbows point back and out, about halfway.',
      seconds: 6.4, still: 4, view: { az: 200, el: 50, dist: 3.2, at: [0, 0.24, 0.26] }, pose: lower, caption: (t) => (t > 2.8 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.6 ? [...upper(rig.F), ...(t > 1.4 ? [{ dot: rig.F.AL.o.clone(), label: 'Back and out', side: -1, dy: 50 } as Mark] : [])] : []),
    },
    {
      title: 'Push up', text: 'Stop when your upper arms are about level with the floor. Breathe out and push the floor away, all in one piece.',
      seconds: 7.2, still: 1, view: { az: 64, el: 6, dist: 3.4, at: [0, 0.34, 0.15] }, then: { view: SIDE, from: 2 }, pose: (t) => up(t - 1.9),
      marks: (rig, t) => (t < 2.2 ? [...upper(rig.F).slice(0, 1), { line: [rig.F.UL.o.clone(), rig.F.AL.o.clone().setY(rig.F.UL.o.y)], dash: true }, { dot: rig.F.AL.o.clone(), label: 'About level', side: 1, dy: -50 }] : t > 2.6 ? line(rig.F) : []),
    },
    {
      title: 'Hips sagging', text: 'Don’t let your hips sag or lift. Squeeze your buttocks and keep one line. If you can’t, stop the set.',
      seconds: 7.8, still: 1.8, view: SIDE, pose: sag,
      badge: (t) => (t > 0.5 && t < 3 ? 'Mistake' : t > 3.6 ? 'Correct' : null),
      marks: (rig) => line(rig.F),
    },
    {
      title: 'If you get stuck', text: 'Can’t push back up? Lower your knees and push up from there, or lower your chest to the mat and rest.',
      seconds: 7, still: 4.1, view: ANGLE, pose: stuck, badge: (t) => (t > 0.9 && t < 2.2 ? 'Stuck' : null),
      marks: (rig, t) => (t > LANDS - 0.2 && t < LANDS + 1.3 ? [{ dot: rig.F.SR.o.clone() }, { dot: rig.F.SL.o.clone(), label: 'Knees down', side: 1, dy: 50 }] : []),
    },
    {
      title: 'Make it easier', text: 'Too hard? Put your hands on a sturdy bench that can’t slide. The higher your hands, the easier it gets.',
      seconds: 7, still: 1.2, view: { ...ANGLE, az: 66, dist: 3.9, at: [0, 0.5, 0] }, pose: easier,
      marks: (_rig, t) => (t < 2.6 ? [{ dot: V(0.5, BENCH.y, RAISED_Z + 0.07), label: 'Can’t slide', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Then lower your knees to the mat.',
      seconds: once * 2 + 3.2, still: 2, view: ANGLE, pose: (t) => (t < once * 2 ? rep(momentAt(push, t % once).depth) : finishing(t - once * 2 - 0.3)),
      caption: (t) => { if (t >= once * 2) return 'Finished? Knees down, hips back'; const p = push.phases[momentAt(push, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
