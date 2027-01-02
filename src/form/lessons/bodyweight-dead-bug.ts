import type { Vector3 } from 'three';
import { V, at, both, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { HOME, OUT, lift as bug, lying, reaching, toward, type Limbs } from '../lifts/bodyweight-dead-bug';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const own = (p: Pose): Pose => { p.at = { ...p.at, sat: V(0, 0, 0) }; return p; };
const rep = (d: number) => own(reaching(d));

/** Knees bent, feet flat on the floor. */
const FOOT_DOWN: Limbs = { arm: 0, thigh: 45, knee: 107.5, foot: 62.5 };
/** A bent knee, the heel just touching the floor. */
const TAP: Limbs = { arm: 74, thigh: 47.5, knee: 100.5, foot: 66 };
/** The left arm and the right leg this far out, toward `to`, and the lower back arched this much. */
export function out(u: number, arch = 0, to = OUT): Pose {
  const far = toward(HOME, to, u);
  return own(lying({ L: { ...HOME, arm: far.arm }, R: { ...far, arm: 0 } }, arch));
}
/** Both knees over the hips (1) or a foot on the floor (0), each leg on its own. */
const legs = (left: number, right: number) => own(lying(both((_s, k) => toward(FOOT_DOWN, HOME, smooth(k === 'R' ? right : left)))));
const kneesUp = (t: number) => legs(part(t, 2.5, 3.8), part(t, 1, 2.3));
const feetDown = (t: number) => legs(1 - part(t, 1.2, 2.3), 1 - part(t, 0.1, 1.2));

// ---- what each step plays
const reach = (t: number) => out(along([[0.4, 0], [2.8, 1]], t)[0]);
const back = (t: number) => { const [d] = along([[0.3, 0.25], [2, 0.5], [2.6, 0.5], [4.8, 0.75], [5.2, 0.75], [6.8, 1]], t); return rep(d); };
const arching = (t: number) => { const [u, arch] = along([[0.3, 0, 0], [1.9, 1, 1], [2.9, 1, 1], [4.2, 0, 0], [4.5, 0, 0], [6.6, 0.8, 0], [7.2, 0.8, 0]], t); return out(u, arch); };
const tapping = (t: number) => out(along([[0.4, 0], [2.4, 1], [2.8, 1], [4.4, 0]], t)[0], 0, TAP);

const once = repSeconds(bug);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...bug.view, dist: bug.view.dist + 0.4 };
const SIDE: View = { az: 90, el: 9, dist: 3.7, at: [0, 0.34, -0.05] };
const LOW_BACK: View = { az: 90, el: 3, dist: 2, at: [0, 0.28, -0.1] };
/** Along the underside of the back, where it meets the mat. */
const under = (F: Frames): Vector3[] => [at(F.P, 0, -0.02, -0.15), at(F.P, 0, 0.13, -0.13), at(F.C, 0, 0.03, -0.13), at(F.C, 0, 0.15, -0.15)].map((v) => v.setX(0.16));
const backMark = (F: Frames): Mark => ({ line: under(F) });

export const lesson: Lesson = {
  name: bug.name,
  lift: bug,
  rests: { ground: {} },
  steps: [
    {
      title: 'Get into place', text: 'Lie on your back, arms straight up over your shoulders. Bring up one knee, then the other. Knees over hips, shins level.',
      seconds: 8.4, still: 5, view: ANGLE, pose: kneesUp,
      marks: (rig, t) => (t > 4.1 ? [{ line: [rig.F.TL.o.clone(), rig.F.SL.o.clone()] }, { line: [rig.F.SL.o.clone(), rig.F.FL.o.clone()] }, { dot: rig.F.SL.o.clone(), label: 'Over your hips', side: -1, dy: -56 }] : []),
    },
    {
      title: 'Settle your back', text: 'Breathe out and tighten your middle. Your lower back rests gently on the mat, and your ribs stay down.',
      seconds: 6.4, still: 3.6, view: SIDE, then: { view: LOW_BACK, from: 0.6 }, pose: (t) => { const p = own(lying({ L: HOME, R: HOME }, 0.35 * (1 - smooth(part(t, 1.2, 2.6))))); p.brace = 0.4 * smooth(part(t, 1.2, 2.6)); return p; },
      marks: (rig, t) => (t > 1 ? [backMark(rig.F), ...(t > 2.6 ? [{ dot: under(rig.F)[1], label: 'Gently down', side: 1 as const, dy: 60 }] : [])] : []),
    },
    {
      title: 'Reach', text: 'Breathe out. Slowly lower one arm past your head and straighten the opposite leg. The other arm and leg stay still.',
      seconds: 7, still: 3.6, view: ANGLE, pose: reach, caption: (t) => (t > 3.2 ? PAUSED : ''),
      marks: (rig, t) => (t > 3 ? [{ line: [rig.F.UL.o.clone(), rig.F.WL.o.clone()], end: true }, { line: [rig.F.TR.o.clone(), rig.F.FR.o.clone()], end: true }] : []),
    },
    {
      title: 'Where to stop', text: 'Stop with your hand and heel just off the floor. Stop sooner if your lower back starts to lift.',
      seconds: 6, still: 3, view: { ...SIDE, dist: 4.7 }, pose: () => out(1), caption: () => PAUSED,
      marks: (rig, t) => [backMark(rig.F), ...(t > 0.8 ? [{ dot: at(rig.F.FR, 0, -0.07, -0.05), label: 'Just off the floor', side: 1 as const, dy: 56 }] : [])],
    },
    {
      title: 'Return and switch', text: 'Breathe in and bring both back together. Settle for a moment, then reach with the other arm and leg.',
      seconds: 7.2, still: 4.9, view: ANGLE, pose: back,
      caption: (t) => (t < 2.3 ? 'Return' : t < 5.1 ? 'Other side' : 'Return'),
    },
    {
      title: 'Arching your back', text: 'Don’t let your lower back lift off the mat. Tighten your middle and reach less far.',
      seconds: 7.4, still: 2.4, view: SIDE, pose: arching,
      badge: (t) => (t > 0.4 && t < 4.1 ? 'Mistake' : t > 4.4 ? 'Correct' : null),
      marks: (rig) => [backMark(rig.F)],
    },
    {
      title: 'Make it easier', text: 'Keep your knee bent and just tap your heel on the floor. Or move only your legs and leave your arms up.',
      seconds: 7.2, still: 2.6, view: ANGLE, pose: tapping,
      marks: (rig, t) => (t > 2.2 && t < 3.2 ? [{ dot: at(rig.F.FR, 0, -0.07, -0.05), label: 'Tap', side: -1, dy: 50 }] : []),
    },
    {
      title: 'Your turn', text: 'Follow along at this pace: slow is the hard part. Stop if you feel pain in your back.',
      seconds: once + 2.5, still: 2.9, view: ANGLE, pose: (t) => (t < once ? rep(momentAt(bug, t).depth) : feetDown(t - once)),
      caption: (t) => { if (t >= once) return 'Finished? Feet down one at a time, then roll to your side'; const p = bug.phases[momentAt(bug, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
