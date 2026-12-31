import type { Vector3 } from 'three';
import { SIDES, V, at, lerp, rad, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import type { View } from '../lift';
import { lift as bench } from '../lifts/barbell-bench-press';
import { BAR_R, HOOK, HOOKS, NECK, RACK_X, SAFETY, rackBench } from '../rack-bench';

const HALF = 0.375;
const { CAUGHT, CHEST_LOW, TOP, LIE_DOWN, REACH, DOWN, holding, rep, outOf, moving, failing, testing, putBack, gear } = rackBench(bench, HALF, [18, 33]);

/** Elbows this far from where they belong toward straight out, the hands and bar unmoved. */
function flared(d: number, much: number): Pose {
  const p = rep(d);
  const a = rad(lerp(lerp(18, 33, d), -14, much));
  // Straight out, the bar comes down higher on the chest.
  const by = V(0, 0, -0.075 * much * d);
  p.at!.bar.add(by);
  for (const [k, s] of SIDES) { p.arm[k].hand.add(by); p.arm[k].pole = V(s * Math.cos(a), -0.6, Math.sin(a)); p.arm[k].front = p.arm[k].pole!.clone().negate(); }
  return p;
}
const elbows = (t: number) => { const [d, much] = along([[0, 0.2, 0], [1.3, 0.85, 1], [3, 0.85, 1], [4, 0.2, 0], [5.3, 0.85, 0], [7.2, 0.85, 0]], t); return { d, much }; };

const lower = (t: number) => along([[0.2, 0], [2.7, 1]], t)[0];
const press = (t: number) => along([[0.5, 1], [2.3, 0]], t)[0];

const ANGLE: View = { az: 118, el: 16, dist: 3.5, at: [0, 0.66, -0.3] };
const SIDE: View = { az: 90, el: 8, dist: 3.1, at: [0, 0.66, -0.3] };

export const lesson: Lesson = {
  name: bench.name,
  lift: { ...bench, gear },
  rests: { hook: HOOK, uprights: -1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Set both hooks level, with your elbows slightly bent. Set safety bars level too.',
      seconds: 5.4, still: 3, view: ANGLE, pose: () => holding(HOOK, 18),
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Hooks', side: 1, dy: -40 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }, { dot: V(RACK_X, SAFETY, -0.12), label: 'Safety bars', side: -1, dy: 74 }, { dot: V(-RACK_X, SAFETY, -0.12) }],
    },
    {
      title: 'Test the safety bars', text: 'Use an empty bar. It touches your chest. When you flatten your back, both safety bars keep it off your chest and neck.',
      seconds: 7.4, still: 5, view: SIDE, then: { view: { az: 93, el: 5, dist: 2.15, at: [0.1, 0.68, -0.4] }, from: 0.9 }, pose: testing,
      marks: (_rig, t) => (t > 3.2 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'Safety bars hold it', side: 1, dy: -70 }, { line: [V(0, SAFETY, NECK[1]), V(0, NECK[0], NECK[1])] }, { dot: V(0, (SAFETY + NECK[0]) / 2, NECK[1]), label: 'Neck clear', side: 1, dy: 74 }] : t > 1.7 && t < 2.6 ? [{ dot: V(0.05, CHEST_LOW.y, CHEST_LOW.z), label: 'Touches your chest', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Lie down', text: 'Lie back with your eyes under the bar. Keep your head, upper back and hips down, feet flat.',
      seconds: 5.6, still: 4, view: { ...SIDE, az: 84, el: 10, dist: 3.3 }, pose: (t) => moving(LIE_DOWN, t, HOOK, false),
      marks: (rig, t) => (t > 2.9 ? [{ line: [V(0, HOOK.y, HOOK.z), V(0, 0.64, HOOK.z)], dash: true }, { dot: at(rig.F.H, 0, 0.16, 0.09), label: 'Eyes', side: -1, dy: -62 }] : []),
    },
    {
      title: 'Take your grip', text: 'Pull your shoulder blades together. Grip wider than your shoulders, thumbs around the bar. Keep the bar low in your palms.',
      seconds: 7, still: 3.6, view: { az: 14, el: 38, dist: 2.7, at: [0, 0.72, -0.5] }, then: { view: { az: 24, el: 12, dist: 0.95, at: [0.36, 0.95, -0.7] }, from: 4 }, pose: (t) => moving(REACH, t, HOOK, t > 3),
      marks: (rig, t) => (t > 0.3 && t < 1.8 ? SIDES.map(([k, s]): Mark => { const o = rig.F[`U${k}`].o; return { arrow: [o.clone().add(V(s * 0.03, 0.08, 0.03)), o.clone().add(V(-s * 0.075, 0.08, 0.03))] }; }) : t > 3.1 ? [...SIDES.map(([k, s]): Mark => ({ line: [rig.F[`U${k}`].o.clone().setX(s * 0.2), V(s * 0.2, HOOK.y, HOOK.z)], dash: true })), ...(t > 4.9 ? [{ dot: at(rig.F.WL, 0, 0, 0).setY(HOOK.y - 0.015).setX(HALF - 0.035), label: 'Thumb around', side: -1 as const, dy: 60 }] : [])] : []),
    },
    {
      title: 'Lift it out', text: 'Breathe in and tighten up. Straighten your arms to clear both hooks, then bring it over your shoulders.',
      seconds: 5.6, still: 4.4, view: SIDE, pose: (t) => outOf(along([[0.8, 0], [3.6, 1]], t)[0]),
      marks: (rig, t) => (t > 3.4 ? [{ line: [outer(rig.F.UL.o, 0.2), V(0.2, TOP.y, TOP.z)], dash: true }, { dot: outer(rig.F.UL.o, 0.2), label: 'Shoulder', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Lower', text: 'Lower slowly to your lower chest, never toward your neck. Touch lightly.',
      seconds: 5.6, still: 2.8, view: SIDE, pose: (t) => rep(lower(t)),
      marks: () => [{ line: Array.from({ length: 13 }, (_, i) => rep(i / 12).at!.bar.clone()), dash: true }, { dot: V(0, CHEST_LOW.y - BAR_R, CHEST_LOW.z), label: 'Lower chest', side: 1, dy: -58 }],
    },
    {
      title: 'Check your grip', text: 'At your chest, your wrists should be over your elbows. Rack the bar before you adjust your grip.',
      seconds: 5.6, still: 3, view: { az: 0, el: 24, dist: 2.7, at: [0, 0.68, -0.25] }, pose: () => rep(1),
      marks: (rig) => SIDES.flatMap(([k, s]): Mark[] => [{ line: [rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone()] }, { dot: rig.F[`W${k}`].o.clone(), ...(s > 0 ? { label: 'Wrist', side: 1 as const, dy: -50 } : {}) }, { dot: rig.F[`A${k}`].o.clone(), ...(s > 0 ? { label: 'Elbow', side: 1 as const, dy: 40 } : {}) }]),
    },
    {
      title: 'Elbow position', text: 'Don’t let your elbows go straight out. Tuck them partway toward your sides.',
      seconds: 7.2, still: 6, view: { az: 0, el: 74, dist: 2.7, at: [0, 0.6, -0.36] }, pose: (t) => { const { d, much } = elbows(t); return flared(d, much); },
      badge: (t) => (t > 1 && t < 3.3 ? 'Mistake' : t > 4.4 ? 'Correct' : null),
      marks: (rig, t) => SIDES.flatMap(([k]): Mark[] => [{ line: [rig.F[`U${k}`].o.clone(), rig.F[`A${k}`].o.clone()] }, { ring: rig.F[`A${k}`].o.clone(), r: 0.07, bad: elbows(t).much > 0.4 }]),
    },
    {
      title: 'Press', text: 'Push the bar up and slightly back, over your shoulders. Breathe out as you press.',
      seconds: 5.6, still: 1.1, view: SIDE, pose: (t) => rep(press(t)),
      marks: (_rig, t) => { const b = rep(press(t)).at!.bar; return [{ line: Array.from({ length: 13 }, (_, i) => rep(i / 12).at!.bar.clone()), dash: true }, ...(t > 0.4 && t < 2 ? [{ arrow: [b.clone(), rep(Math.max(0, press(t) - 0.35)).at!.bar.clone().add(V(0, 0.04, 0))] as [Vector3, Vector3] }] : [])]; },
    },
    {
      title: 'Put it back', text: 'Arms straight, move the bar back until it touches both uprights. Lower it, check both hooks, then let go.',
      seconds: 6, still: 3.1, view: ANGLE, pose: putBack,
      marks: (_rig, t) => (t > 2.6 ? HOOKS.map((v, i): Mark => ({ dot: v, ...(i ? {} : { label: 'On both hooks', side: 1 as const, dy: -92 }) })) : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t press it? Lower it and flatten your back. Once both safety bars hold it, let go and slide out.',
      seconds: 9.4, still: 3.9, view: { ...ANGLE, az: 74, at: [0, 0.78, 0.02], dist: 4.15 }, pose: failing,
      badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
      marks: (_rig, t) => (t > DOWN + 0.8 && t < DOWN + 3.7 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'On both safety bars', side: 1, dy: -80 }, { dot: V(-RACK_X, SAFETY, CAUGHT.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty or lighter bar. Always use tested safety bars or a trained spotter. Stop if you feel pain.',
      seconds: 6.7, still: 2.8, view: { ...ANGLE, az: 60, el: 18, dist: 3.7 }, pose: (t) => rep(along([[0.4, 0], [2.4, 1], [2.8, 1], [4.4, 0]], t % 6.7)[0]),
    },
  ],
};
