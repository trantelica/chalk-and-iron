import type { Vector3 } from 'three';
import { LEN, SIDES, V, both, chestOf, at, lerp, rad, skeleton, type Pose, type Side } from '../figure';
import { barbell, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { CRADLE_X, HANG, HIP, PITCH, RESTING, TOP, cradles, highBench, lift as row, rowing } from '../lifts/barbell-seal-row';

const own = (p: Pose): Pose => { p.at = { ...p.at, sat: V(0, 0, 0) }; return p; };
/** The bar this far up (0 hanging to 1 at the top), the chest this many degrees off the bench. */
export const pulled = (d: number, lift = 0) => own(rowing(d, lift));

// ---- getting on and off: the hips slide along the pad, and past its end the legs come down
const END = HIP.z + 0.03 - 0.58; // the foot end of the bench
const AWAY = END - 0.15; // where the lifter stands
const TALL = 0.915;
/** Knee ahead of a straight line from hip to ankle, in degrees, for a hip this high over a flat foot. */
const bentFor = (hipY: number) => { const L = (hipY - 0.08) / (LEN.thigh + LEN.shin); return (Math.acos(Math.min(1, L)) * 180) / Math.PI; };
const LANDED = bentFor(HIP.y);
/** How far back from straight down the thigh and the shin point when lying, in degrees. */
const LYING = (() => { const F = skeleton(rowing(0)); const back = (a: Vector3, b: Vector3) => (Math.atan2(a.z - b.z, a.y - b.y) * 180) / Math.PI; return [back(F.TL.o, F.SL.o), back(F.SL.o, F.FL.o)] as const; })();
/** When, where the hips are, the lean, how far back the thighs and the shins point, and how far the arms have let go of the bench to hang. */
const OFF: [second: number, z: number, y: number, lean: number, thigh: number, shin: number, hang: number][] = [
  [0, HIP.z, HIP.y, PITCH, ...LYING, 0], [1.9, END + 0.1, HIP.y, PITCH, 84, 60, 0], [2.3, END - 0.02, HIP.y, PITCH - 2, 76, 40, 0], [3.3, AWAY, HIP.y, 62, -LANDED, LANDED, 0], [4.6, AWAY, TALL, 1, -bentFor(TALL), bentFor(TALL), 1],
];
/** Where each hand holds the edge of the pad, and when it moves on: from this second to that, to this far along. */
const HOLDS: Record<Side, [number, number, number][]> = { L: [[0.5, 0.9, -0.28], [1.4, 1.8, -0.62]], R: [[0.9, 1.3, -0.28], [1.8, 2.2, -0.62]] };
const START = 0.06;
function sliding(t: number): Pose {
  const [z, y, lean, over, under, hang] = along(OFF, t);
  // Once the feet are down the knees only straighten.
  const [thigh, shin] = t < 3.3 ? [over, under + 7 * Math.sin(Math.PI * smooth(t - 2.3))] : [-bentFor(y), bentFor(y)];
  const hip = V(0, y, z);
  const C = chestOf(hip, lean);
  const foot = (126.87 - LYING[1]) * smooth((thigh + LANDED) / 100);
  const down = (a: number, s: number) => V(s * 0.012, -Math.cos(rad(a)), -Math.sin(rad(a))).normalize();
  return own({
    hip, pelvis: lean, chest: lean, head: lean * 0.95, at: { bar: RESTING.clone(), free: V(0, 0, 0) },
    leg: both((s) => {
      const knee = V(s * 0.09, y, z).addScaledVector(down(thigh, s), LEN.thigh);
      const a = t < 3.3 ? shin + foot - LANDED * smooth((t - 2.3) / 1) : 0;
      return { knee, ankle: knee.clone().addScaledVector(down(shin, s), LEN.shin), toe: V(0, -Math.sin(rad(a)), Math.cos(rad(a))).normalize(), sole: V(0, Math.cos(rad(a)), Math.sin(rad(a))) };
    }),
    arm: both((s, k) => {
      let on = START;
      let up = 0;
      for (const [a, b, to] of HOLDS[k]) { const w = Math.min(1, Math.max(0, (t - a) / (b - a))); if (w > 0) { on = lerp(on, to, smooth(w)); up = Math.sin(Math.PI * w) ** 2; } }
      const sh = at(C, s * 0.185, 0.235, 0);
      const edge = V(s * (0.165 + 0.05 * up), TOP - 0.03, on);
      const side = V(s * 0.13, -1, 0.05).normalize();
      return { hand: edge.lerp(sh.clone().addScaledVector(side, 0.6), hang), pole: V(s, lerp(0.7, 0, hang), lerp(0, -1, hang)), girdle: [0, -0.01, 0], front: V(0, 0, 1), over: V(s, 0, 0), loose: 0.45 };
    }),
  });
}
/** The hands between the edge of the pad (0) and the resting bar (1). */
function reaching(u: number): Pose {
  if (u >= 1) return lifted(0);
  const p = sliding(0);
  const q = lifted(0);
  for (const [k, s] of SIDES) {
    const [a, b] = [p.arm[k], q.arm[k]];
    const w = smooth(u);
    p.arm[k] = { hand: a.hand.clone().lerp(b.hand.clone().add(V(0, 0.03 * (1 - w), 0)), w).add(V(s * 0.12 * Math.sin(Math.PI * w), 0, 0)), pole: a.pole!.clone().lerp(b.pole!, w), girdle: [0, 1, 2].map((i) => lerp(a.girdle![i], b.girdle![i], w)) as [number, number, number], front: V(0, 0, 1).lerp(V(0, -1, 0), w), over: V(s, 0, 0).lerp(V(0, 0, 1), w).normalize(), loose: 0.45 + 0.4 * smooth(u / 0.3) - 0.85 * smooth((u - 0.8) / 0.2) };
  }
  return p;
}
/** From resting on the stands (0) to hanging from long arms (1). */
function lifted(u: number): Pose {
  const p = pulled(0);
  const by = RESTING.clone().sub(HANG).multiplyScalar(1 - u);
  p.at!.bar.add(by);
  // The shoulders let the arms down the last of the way.
  for (const [k] of SIDES) { p.arm[k].hand.add(by); const g = p.arm[k].girdle!; p.arm[k].girdle = [g[0], g[1], g[2] + 0.025 * (1 - u)]; }
  return p;
}

// ---- what each step plays
const LAST = OFF.at(-1)![0];
const lying = (t: number) => sliding(LAST - (t - 0.5));
const taking = (t: number) => (t < 2.6 ? reaching(Math.min(1, Math.max(0, (t - 0.6) / 1.6))) : lifted(smooth((t - 3) / 1)));
const up = (t: number) => pulled(along([[0.4, 0], [1.9, 1]], t)[0]);
const down = (t: number) => pulled(along([[0.3, 1], [2.8, 0]], t)[0]);
const heaving = (t: number) => { const [d, by] = along([[0.3, 0, 0], [1.1, 0.5, 4], [1.9, 1, 24], [2.8, 1, 24], [3.6, 0.5, 4], [4.3, 0, 0], [4.6, 0, 0], [6.2, 1, 0], [7, 1, 0]], t); return pulled(d, by); };
const done = (t: number) => (t < 1.3 ? lifted(1 - smooth((t - 0.3) / 0.8)) : t < 3 ? reaching(Math.min(1, Math.max(0, 1 - (t - 1.6) / 1.3))) : sliding(t - 3));

const once = repSeconds(row);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...row.view };
const WIDE: View = { az: 58, el: 12, dist: 4.9, at: [0, 0.74, -0.36] };
const SIDE: View = { az: 90, el: 6, dist: 3.5, at: [0, 0.68, -0.05] };
const chestMark = (p: Pose): Mark => ({ line: [-0.1, 0.06, 0.22, 0.38].map((y) => at(chestOf(p.hip, p.pelvis, p.chest), 0, y, 0.12).setX(0.15)) });

export const lesson: Lesson = {
  name: row.name,
  lift: {
    ...row,
    gear(m) {
      const bar = barbell(m, []);
      const [bench, stands] = [highBench(m), cradles(m)];
      return { root: group(bench, stands.root, bar.root), parts: { bench, stands: stands.root, bar: bar.root }, move(p, _F, eye) { bar.root.position.copy(p.at!.bar); stands.see(eye); } };
    },
  },
  rests: { hook: RESTING },
  steps: [
    {
      title: 'Set the bench', text: 'Use a high, flat bench that can’t tip. Two low stands hold the bar under your shoulders, just within reach.',
      seconds: 7.4, still: 3, view: WIDE, pose: () => lying(0),
      marks: (_rig, t) => (t > 0.5 ? [{ dot: V(0.14, TOP, HIP.z + 0.2), label: 'Can’t tip', side: 1, dy: -60 }, { dot: V(CRADLE_X, RESTING.y, RESTING.z), label: 'Low stands', side: 1, dy: 50 }] : []),
    },
    {
      title: 'Lie down', text: 'Lean over the end and slide forward. Your chest, belly and hips rest on the pad, your head past its end.',
      seconds: 7, still: 6, view: WIDE, pose: lying,
      marks: (_rig, t) => (t > 5.3 ? [chestMark(pulled(0))] : []),
    },
    {
      title: 'Take the bar', text: 'Grip a little wider than your shoulders, palms facing your feet, thumbs around. Lift the bar just clear of both stands.',
      seconds: 6.6, still: 4.8, view: { ...ANGLE, az: 36, dist: 3.6, at: [0, 0.6, 0.05] }, pose: taking,
      marks: (_rig, t) => (t > 4 ? [{ dot: V(CRADLE_X, HANG.y, HANG.z), label: 'Clear of both stands', side: 1, dy: 56 }, { dot: V(-CRADLE_X, HANG.y, HANG.z) }] : []),
    },
    {
      title: 'Pull', text: 'Breathe out. Pull your elbows up and back, bar toward your lower ribs. Stop just before it touches the bench.',
      seconds: 7, still: 3.6, view: SIDE, pose: up, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => [chestMark(pulled(0)), { dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.06), ...(t > 2.2 ? { label: 'Elbows up and back', side: -1 as const, dy: -60 } : {}) }],
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower it, until your arms are nearly straight and your shoulder blades spread.',
      seconds: 6, still: 3.6, view: SIDE, pose: down,
      marks: () => [chestMark(pulled(0))],
    },
    {
      title: 'Lifting your chest', text: 'Don’t lift your chest to finish the pull. Keep your breastbone on the pad and use less weight.',
      seconds: 7.6, still: 2.4, view: SIDE, pose: heaving,
      badge: (t) => (t > 0.9 && t < 4.2 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (_rig, t) => [chestMark(heaving(t))],
    },
    {
      title: 'Done or stuck', text: 'Lower the bar onto both stands and check it’s steady. Let go, then slide back until your feet are on the floor.',
      seconds: 8, still: 1.5, view: WIDE, pose: done,
      marks: (_rig, t) => (t > 1.1 && t < 3 ? [{ dot: V(CRADLE_X, RESTING.y, RESTING.z), label: 'On both stands', side: 1, dy: 50 }, { dot: V(-CRADLE_X, RESTING.y, RESTING.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty bar. Stop if you feel pain in your shoulder or lower back.',
      seconds: once + 1.6, still: 2, view: ANGLE, pose: (t) => pulled(t < once ? momentAt(row, t).depth : 0),
      caption: (t) => { const p = row.phases[t < once ? momentAt(row, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
