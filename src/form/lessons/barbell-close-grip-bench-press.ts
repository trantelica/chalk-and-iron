import type { Vector3 } from 'three';
import { SIDES, V, at } from '../figure';
import type { Lesson, Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import type { View } from '../lift';
import { lift as press } from '../lifts/barbell-close-grip-bench-press';
import { BAR_R, HOOK, HOOKS, NECK, RACK_X, rackBench } from '../rack-bench';

const HALF = 0.285;
const TUCK: [number, number, number] = [47, 55, 66];
/** The top of the safety bars: a little under where the bar touches, and clear of the chest once the back is flat. */
const SAFETY = 0.692;
const { CAUGHT, CHEST_LOW, TOP, LIE_DOWN, REACH, DOWN, holding, rep, outOf, moving, failing, testing, putBack, gear } = rackBench(press, HALF, TUCK, SAFETY, true);

/** The outside of the shoulders, with the arms up. */
const EDGE = 0.261;
/** The hands slide along a bar that is still in the hooks: too close, then back out. */
const NARROW = 0.1;
const width = (t: number) => along([[0.6, HALF], [1.6, NARROW], [3.2, NARROW], [4.3, HALF], [6.7, HALF]], t)[0];
const lower = (t: number) => along([[0.4, 0], [2.6, 1]], t)[0];
const push = (t: number) => along([[0.5, 1], [2.3, 0]], t)[0];
const path = () => Array.from({ length: 13 }, (_, i) => rep(i / 12).at!.bar.clone());

/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { az: 118, el: 16, dist: 3.5, at: [0, 0.66, -0.3] };
const SIDE: View = { az: 90, el: 8, dist: 3.1, at: [0, 0.66, -0.3] };

export const lesson: Lesson = {
  name: press.name,
  lift: { ...press, gear },
  rests: { hook: HOOK, uprights: -1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Set level hooks you can reach without shrugging. Set safety bars just below where the bar touches your chest.',
      seconds: 6.8, still: 3, view: ANGLE, pose: () => holding(HOOK, TUCK[2]),
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Hooks', side: 1, dy: -40 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }, { dot: V(RACK_X, SAFETY, -0.12), label: 'Safety bars', side: -1, dy: 74 }, { dot: V(-RACK_X, SAFETY, -0.12) }],
    },
    {
      title: 'Test the safety bars', text: 'Try an empty bar. It touches your chest, but the safety bars catch it when you flatten your back. If not, adjust and retest.',
      seconds: 7.7, still: 5, view: SIDE, then: { view: { az: 93, el: 5, dist: 2.15, at: [0.1, 0.68, -0.4] }, from: 0.9 }, pose: testing, caption: () => 'A preview. Lying down comes next',
      marks: (_rig, t) => (t > 3.2 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'Safety bars hold it', side: 1, dy: -70 }, { line: [V(0, CHEST_LOW.y - BAR_R, CAUGHT.z + 0.32), V(0, CHEST_LOW.y - BAR_R, CAUGHT.z - 0.06)], dash: true, label: 'Touched here', up: 26 }, { line: [V(0, SAFETY, NECK[1]), V(0, NECK[0], NECK[1])] }, { dot: V(0, (SAFETY + NECK[0]) / 2, NECK[1]), label: 'Neck clear', side: 1, dy: 74 }] : t > 1.7 && t < 2.6 ? [{ dot: V(0.05, CHEST_LOW.y, CHEST_LOW.z), label: 'Touches your chest', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Lie down', text: 'Lie back with your eyes under the bar. Keep your head, upper back and hips down, feet flat.',
      seconds: 5.6, still: 4, view: { ...SIDE, az: 84, el: 10, dist: 3.3 }, pose: (t) => moving(LIE_DOWN, t, HOOK, false),
      marks: (rig, t) => (t > 2.9 ? [{ line: [V(0, HOOK.y, HOOK.z), V(0, 0.64, HOOK.z)], dash: true }, { dot: at(rig.F.H, 0, 0.16, 0.09), label: 'Eyes', side: -1, dy: -62 }] : []),
    },
    {
      title: 'Take your grip', text: 'Pull your shoulder blades together. Hands just outside your shoulders. Wrap your thumbs around the bar.',
      seconds: 6.5, still: 3.7, view: { az: 14, el: 38, dist: 2.5, at: [0, 0.72, -0.5] }, then: { view: { az: 24, el: 12, dist: 0.95, at: [0.27, 0.95, -0.7] }, from: 4 }, pose: (t) => moving(REACH, t, HOOK, t > 3),
      marks: (rig, t) => (t > 0.1 && t < 2 ? SIDES.map(([k, s]): Mark => { const o = rig.F[`U${k}`].o; return { arrow: [o.clone().add(V(s * 0.03, 0.08, 0.03)), o.clone().add(V(-s * 0.075, 0.08, 0.03))] }; }) : t > 3.1 ? [...SIDES.map(([k, s]): Mark => ({ line: [rig.F[`U${k}`].o.clone().setX(s * EDGE), V(s * EDGE, HOOK.y, HOOK.z)], dash: true })), ...(t > 4.9 ? [{ dot: V(HALF - 0.035, HOOK.y - 0.015, HOOK.z), label: 'Thumb around', side: -1 as const, dy: 60 }] : [])] : []),
    },
    {
      title: 'Gripping too close', text: 'Don’t bring your hands close together. That bends your wrists sideways. Fix your grip while the bar is on the hooks.',
      seconds: 6.7, still: 6, view: { az: 6, el: 46, dist: 1.75, at: [0, 0.84, -0.6] }, pose: (t) => holding(HOOK, 30 + (TUCK[2] - 30) * ((width(t) - NARROW) / (HALF - NARROW)), undefined, width(t)),
      badge: (t) => (t > 0.7 && t < 4.2 ? 'Mistake' : t >= 4.3 ? 'Correct' : null),
      marks: (rig, t) => SIDES.flatMap(([k]): Mark[] => [{ line: [rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone(), rig.hands[k].root.position.clone()] }, { ring: rig.F[`W${k}`].o.clone(), r: 0.055, bad: width(t) < HALF - 0.03 }]),
    },
    {
      title: 'Lift it out', text: 'Breathe in and tighten up. Straighten your arms to clear both hooks, then bring it over your shoulders.',
      seconds: 5.6, still: 4.4, view: SIDE, pose: (t) => outOf(along([[0.8, 0], [3.6, 1]], t)[0]),
      marks: (rig, t) => (t > 3.4 ? [{ line: [outer(rig.F.UL.o, 0.2), V(0.2, TOP.y, TOP.z)], dash: true }, { dot: outer(rig.F.UL.o, 0.2), label: 'Shoulder', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Lower', text: 'Take about two seconds. Aim for the lower part of your breastbone, never your neck. Touch lightly.',
      seconds: 5.6, still: 2.8, view: SIDE, pose: (t) => rep(lower(t)), caption: (t) => (t > 3 ? PAUSED : ''),
      marks: () => [{ line: path(), dash: true }, { dot: V(0, CHEST_LOW.y - 0.0145, CHEST_LOW.z), label: 'Touch here', side: -1, dy: -58 }],
    },
    {
      title: 'Check your elbows', text: 'Elbows stay closer to your sides than in a regular bench press. Leave a little space. Keep your wrists straight.',
      seconds: 6.3, still: 2, view: { az: 0, el: 74, dist: 2.6, at: [0, 0.6, -0.36] }, then: { view: { az: 0, el: 22, dist: 2.5, at: [0, 0.68, -0.25] }, from: 3 }, pose: () => rep(1), caption: () => PAUSED,
      marks: (rig, t) => SIDES.flatMap(([k, s]): Mark[] => (t < 3.4
        ? [{ line: [rig.F[`U${k}`].o.clone(), rig.F[`A${k}`].o.clone()] }, { dot: rig.F[`A${k}`].o.clone().lerp(at(rig.F.C, s * 0.15, 0.03, 0), 0.45), ...(s > 0 ? { label: 'A little space', side: 1 as const, dy: 70 } : {}) }]
        : [{ line: [rig.F[`A${k}`].o.clone(), rig.F[`W${k}`].o.clone()] }, { dot: rig.F[`W${k}`].o.clone(), ...(s > 0 ? { label: 'Wrist straight', side: 1 as const, dy: -50 } : {}) }])),
    },
    {
      title: 'Press', text: 'Push the bar up and slightly back, over your shoulders. Breathe out as you press.',
      seconds: 5, still: 1.1, view: SIDE, pose: (t) => rep(push(t)),
      marks: (_rig, t) => { const b = rep(push(t)).at!.bar; return [{ line: path(), dash: true }, ...(t > 0.4 && t < 2 ? [{ arrow: [b.clone(), rep(Math.max(0, push(t) - 0.35)).at!.bar.clone().add(V(0, 0.04, 0))] as [Vector3, Vector3] }] : [])]; },
    },
    {
      title: 'Put it back', text: 'Arms straight, move the bar back until it touches both uprights. Lower it, check both hooks, then let go.',
      seconds: 5.9, still: 3.1, view: ANGLE, pose: putBack,
      marks: (_rig, t) => (t > 2.6 ? HOOKS.map((v, i): Mark => ({ dot: v, ...(i ? {} : { label: 'On both hooks', side: 1 as const, dy: -92 }) })) : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t press it? Lower it and flatten your back. Once both safety bars hold it, let go and slide out.',
      seconds: 9.3, still: 3.9, view: { ...ANGLE, az: 74, at: [0, 0.78, 0.02], dist: 4.15 }, then: { view: { ...ANGLE, az: 90, el: 5, at: [0, 0.78, 0.02], dist: 4 }, from: 4 }, pose: failing,
      badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
      marks: (_rig, t) => (t > DOWN + 0.8 && t < DOWN + 3.7 ? [{ dot: V(-RACK_X, SAFETY, CAUGHT.z), label: 'On both safety bars', side: 1, dy: -70 }, { dot: V(RACK_X, SAFETY, CAUGHT.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty or lighter bar. Always use tested safety bars or a trained spotter. Stop if you feel pain.',
      seconds: 9, still: 2.8, view: { ...ANGLE, az: 60, el: 18, dist: 3.7 }, pose: (t) => (t < 4.6 ? rep(along([[0.4, 0], [2.6, 1], [3, 1], [4.6, 0]], t)[0]) : putBack(t - 4.6)),
      caption: (t) => (t < 0.4 ? 'Ready: arms straight' : t < 2.6 ? 'Lower: breathe in' : t < 3 ? 'Touch lightly' : t < 4.7 ? 'Press: breathe out' : 'Finished? Back on both hooks'),
    },
  ],
};
