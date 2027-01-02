import type { Vector3 } from 'three';
import { SIDES, V, at, lerp, type Frames, type Pose, type Side } from '../figure';
import { box, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { TUCKED } from '../kneel';
import { ANCHOR, LANDING, LOW, PALM, curling, lift as curl } from '../lifts/bodyweight-nordic-curl';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const own = (p: Pose): Pose => { p.at = { ...p.at, sat: V(0, 0, 0) }; return p; };
/** The body this far forward of upright, and folded this much at the hips. */
export const leant = (lean: number, fold = 0) => own(curling(lean, fold));
const rep = (d: number) => leant(LOW * d);

// ---- the same lowering onto a bench
const BENCH = V(0, 0.43, 0);
const BENCH_Z = 0.86;
function raised(lean: number): Pose {
  const p = own(curling(lean, 0, { land: V(0.26, PALM + BENCH.y, BENCH_Z - 0.04), from: 8, settle: 20, landed: 40 }));
  p.at!.bench = BENCH.clone();
  return p;
}

// ---- the way out: down, then the hips bend and the hands walk back to all fours, and each foot comes out from under the bar
const WALK: [second: number, lean: number, fold: number][] = [[0.3, LOW, 0], [1.5, 54, 30], [3.2, 8, 79]];
/** When each hand moves, and how far ahead it comes down. */
const HANDS: Record<Side, [from: number, to: number]> = { R: [1.3, 1.9], L: [1.9, 2.5] };
const NEAR = 0.66;
/** When each foot comes out, and where that knee and ankle end: on the floor ahead of the pad. */
const SLIDE: Record<Side, [from: number, to: number]> = { L: [3.8, 5.3], R: [5.5, 7] };
const ANKLE = V(0.115, 0.082, -0.143);
/** The hips this far ahead of the knees on the pad, and as high as the thighs then hold them. */
const over = (z: number) => V(0, TUCKED.knee.y + Math.sqrt(0.42 ** 2 - z ** 2), z);
function gettingOut(t: number): Pose {
  const [lean, fold] = along(WALK, t);
  const p = leant(lean, fold);
  const first = smooth(part(t, SLIDE.L[0] - 0.3, SLIDE.L[1]));
  const last = smooth(part(t, SLIDE.R[0], SLIDE.R[1]));
  if (first > 0) p.hip = over(lerp(p.hip.z, 0.226, first)).lerp(V(0, 0.4655, 0.266), last);
  for (const [k, s] of SIDES) {
    const w = part(t, ...HANDS[k]);
    const a = p.arm[k];
    a.hand = V(s * LANDING.x, PALM + 0.035 * Math.sin(Math.PI * w) ** 2, lerp(LANDING.z, NEAR, smooth(w)));
    // The elbows stay out to the sides, so the arms never pass through straight.
    a.pole!.lerp(V(s, 0.1, -0.5), smooth(part(t, 2, 3)));
    a.open = { fingers: V(0, 0, 1), back: V(0, 1, 0) };
    const u = smooth(part(t, ...SLIDE[k]));
    if (u === 0) continue;
    // The foot points, then the whole leg slides ahead under the bar.
    const turn = (Math.PI / 180) * lerp(90, 32, smooth(part(u, 0, 0.3)));
    const toe = V(0, -Math.sin(turn), -Math.cos(turn));
    const from = p.leg[k];
    p.leg[k] = {
      ankle: V(s * ANKLE.x, lerp(from.ankle.y, ANKLE.y, smooth(part(u, 0.3, 0.9))) + 0.02 * Math.sin(Math.PI * u) ** 2, lerp(from.ankle.z, ANKLE.z, u)), pole: from.knee!.clone().sub(p.hip.clone().setX(s * 0.09).lerp(from.ankle, 0.5)).lerp(V(0, -0.2, 0.2), u), toe, sole: V(0, -Math.cos(turn), Math.sin(turn)),
      toes: from.toes!.clone().lerp(toe, smooth(part(u, 0, 0.12))).normalize(),
    };
  }
  if (t > SLIDE.L[0]) p.at!.free = V(0, 0, 0);
  return p;
}

// ---- what each step plays
const lower = (t: number) => rep(along([[0.4, 0], [5, 0.55]], t)[0]);
const land = (t: number) => rep(along([[0, 0.55], [0.3, 0.55], [1.9, 0.84], [3, 1]], t)[0]);
const pushUp = (t: number) => rep(along([[0.4, 1], [2.6, 0]], t)[0]);
const folding = (t: number) => { const [lean, fold] = along([[0.4, 0, 0], [1.9, 24, 58], [2.9, 24, 58], [4.1, 0, 0], [4.4, 0, 0], [6.9, 40, 0], [7.4, 40, 0]], t); return leant(lean, fold); };
const easier = (t: number) => raised(along([[0.6, 0], [3.4, 48], [3.9, 52], [4.2, 52], [6, 0]], t)[0]);

const once = repSeconds(curl);
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 5, dist: 3.7, at: [0, 0.56, 0.3] };
/** Knees, hips and shoulders. */
const line = (F: Frames): Mark[] => { const pts = [F.SL.o, F.TL.o, F.UL.o].map((v) => outer(v, 0.26)); return [{ line: pts }, ...pts.map((dot) => ({ dot }))]; };

export const lesson: Lesson = {
  name: curl.name,
  lift: {
    ...curl,
    gear(m) {
      const g = curl.gear(m);
      const bench = group(box(1, 0.07, 0.3, m.pad, 0, BENCH.y - 0.035, BENCH_Z + 0.06), ...[1, -1].map((s) => box(0.05, BENCH.y - 0.07, 0.26, m.frame, s * 0.42, (BENCH.y - 0.07) / 2, BENCH_Z + 0.06)));
      g.root.add(bench);
      return { root: g.root, parts: { ...g.parts, bench }, move(p) { bench.visible = !!p.at?.bench; } };
    },
  },
  rests: { ground: { anchor: true } },
  steps: [
    {
      title: 'Hold your ankles down', text: 'Kneel on a pad with clear floor ahead. Hook your legs under a padded bar just above your heels. Pull up hard: it must not move.',
      seconds: 9.4, still: 4, view: ANGLE, then: { view: { az: 62, el: 12, dist: 2, at: [0, 0.24, -0.2] }, from: 1.4 }, pose: (t) => ({ ...leant(0), brace: 0.5 * smooth(part(t, 3, 4)) }),
      marks: (rig, t) => (t > 2.2 ? [{ dot: V(0.22, ANCHOR.y, ANCHOR.z), label: 'Can’t move', side: 1, dy: -50 }, ...(t > 3.2 ? [{ arrow: [outer(rig.F.FL.o, 0.16), outer(rig.F.FL.o, 0.16).add(V(0, 0.13, 0))] as [Vector3, Vector3] }] : [])] : []),
    },
    {
      title: 'Kneel tall', text: 'Knees hip width apart. Tighten your middle and squeeze your buttocks. Knees, hips and shoulders make one straight line.',
      seconds: 7, still: 3.4, view: SIDE, pose: (t) => ({ ...leant(0), brace: 0.6 * smooth(part(t, 0.5, 1.6)) }),
      marks: (rig, t) => (t > 1 ? line(rig.F) : []),
    },
    {
      title: 'Start easier', text: 'First time? Put a sturdy bench that can’t slide where both palms land flat on it. Catch yourself, then push back up.',
      seconds: 7.8, still: 3.9, view: { ...ANGLE, az: 64, dist: 4.2 }, pose: easier,
      marks: (_rig, t) => (t < 2.8 ? [{ dot: V(0.44, BENCH.y, BENCH_Z + 0.06), label: 'Can’t slide', side: 1, dy: 56 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Lean forward from your knees as slowly as you can. Your hips stay straight the whole way.',
      seconds: 6.6, still: 3.4, view: SIDE, pose: lower,
      marks: (rig) => line(rig.F),
    },
    {
      title: 'Catch yourself', text: 'Can’t slow down any more? Put both hands down, wider than your shoulders. Bend your elbows to land softly.',
      seconds: 6.8, still: 2.2, view: { az: 48, el: 14, dist: 3.5, at: [0, 0.4, 0.5] }, pose: land,
      marks: (rig, t) => (t > 1.9 ? SIDES.map(([k, s]): Mark => ({ dot: rig.F[`A${k}`].o.clone(), ...(s > 0 ? { label: 'Elbows bend', side: 1 as const, dy: -60 } : {}) })) : []),
    },
    {
      title: 'Push back up', text: 'Breathe out. Push the floor away and pull your heels up into the bar. Use your hands as much as you need.',
      seconds: 7.4, still: 1.4, view: SIDE, pose: pushUp,
      marks: (rig, t) => (t < 2.8 ? [...line(rig.F)] : []),
    },
    {
      title: 'Folding at the hips', text: 'Don’t bend at your hips to make it easier. Squeeze your buttocks, keep one line and lower less far.',
      seconds: 7.6, still: 2.4, view: SIDE, pose: folding,
      badge: (t) => (t > 0.5 && t < 4 ? 'Mistake' : t > 4.3 ? 'Correct' : null),
      marks: (rig) => line(rig.F),
    },
    {
      title: 'Done or stuck', text: 'Can’t push up? Bend your hips and walk your hands back to all fours. Then slide out one foot at a time from under the bar.',
      seconds: 8.6, still: 2.8, view: { ...ANGLE, az: 70, dist: 4.2, at: [0, 0.5, 0.2] }, pose: gettingOut,
      marks: (rig, t) => (t > 1.2 && t < 3.4 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Walk them back', side: 1, dy: 50 }] : t > 3.8 ? [{ dot: rig.F[t < 5.4 ? 'FL' : 'FR'].o.clone(), label: 'Foot out', side: -1, dy: 46 }] : []),
    },
    {
      title: 'Your turn', text: 'Start with two or three reps. Stop if you feel pain behind your thigh or in your knee.',
      seconds: once + 2, still: 2.4, view: ANGLE, pose: (t) => rep(t < once ? momentAt(curl, t).depth : 0),
      caption: (t) => { if (t >= once) return 'Rest two minutes or more between sets'; const p = curl.phases[momentAt(curl, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
