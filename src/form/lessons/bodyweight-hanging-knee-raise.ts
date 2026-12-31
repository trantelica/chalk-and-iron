import { SIDES, V, at, eased, rad, type Pose } from '../figure';
import { BAR } from '../hanging';
import type { Lesson, Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as raise } from '../lifts/bodyweight-hanging-knee-raise';
import { HOLDS, TOP, UPON, WIDE, climb, gear, moving, onStep, part, rests, stepAndBar } from '../step-bar';

const HALF = 0.25;
/** The rep, from hanging (0) to the knees up and the hips curled (1). `swing` turns the whole body forward about the bar, in degrees. */
function rep(d: number, swing = 0): Pose {
  const p = raise.pose(d);
  const X = V(1, 0, 0);
  // Hanging, the legs stay a little in front of the hips, clear of the step.
  const front = rad(-5 * (1 - eased(d)));
  for (const [k] of SIDES) { const g = p.leg[k]; const hip = p.hip.clone().setX(g.knee!.x); for (const v of [g.knee!, g.ankle]) v.sub(hip).applyAxisAngle(X, front).add(hip); g.toe.applyAxisAngle(X, front); g.sole!.applyAxisAngle(X, front); }
  const turn = (v: Pose['hip']) => v.sub(HOLDS).applyAxisAngle(X, rad(-swing)).add(HOLDS);
  if (swing) {
    turn(p.hip);
    p.pelvis -= swing; p.chest -= swing;
    for (const [k] of SIDES) { const g = p.leg[k]; turn(g.ankle); turn(g.knee!); g.toe.applyAxisAngle(X, rad(-swing)); g.sole!.applyAxisAngle(X, rad(-swing)); p.arm[k].pole!.applyAxisAngle(X, rad(-swing)); }
  }
  p.at = { bar: HOLDS.clone() };
  return p;
}
const HUNG = rep(0);
const [far, down] = [HUNG.leg.L.ankle.z - HUNG.hip.z, HUNG.hip.y - HUNG.leg.L.ankle.y];
const { REACH, LET_GO, letDown, backOn, hanging } = stepAndBar(HALF, HUNG, { long: Math.hypot(far, down), apart: HUNG.leg.L.ankle.x, legs: (Math.atan2(far, down) * 180) / Math.PI, point: 39 });

const swinging = (t: number) => { const [d, swing] = along([[0.3, 0, 0], [1.5, 0.85, 16], [1.9, 0.85, 16], [3.4, 0, 0], [3.8, 0, 0], [5.4, 1, 0], [5.7, 1, 0], [8.6, 0, 0]], t); return rep(d, swing); };
/** The grip starts to go part of the way up: legs down at once, and back onto the step. */
const LOW = 2.6;
const tiring = (t: number) => (t < LOW ? rep(along([[0.2, 0], [1.2, 0.5], [1.5, 0.5], [LOW, 0]], t)[0]) : backOn(t - LOW + 0.2));

/** Pulling down on the bar with both feet still on the step, before one leaves it. */
const PULLED = 1.7;
const once = repSeconds(raise);
/** Said while the figure hangs still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const SIDE: View = { az: 90, el: 4, dist: 5.3, at: [0, 1.3, -0.1] };
const ANGLE: View = { ...raise.view, dist: 5.2, at: [0, 1.3, -0.1] };
/** Room for the floor behind the step. */
const WHOLE: View = { ...ANGLE, az: 128, dist: 5.9, at: [0, 1.17, -0.3] };
const HIGH: View = { az: 146, el: 6, dist: 3.1, at: [0, 1.95, 0] };
type Rigged = Parameters<NonNullable<Lesson['steps'][number]['marks']>>[0]['F'];
/** From the hands to the hips: straight down when nothing swings. */
const plumb = (F: Rigged): Mark[] => [{ line: [V(0.3, BAR, 0), V(0.3, 0.6, 0)], dash: true }, { line: [V(0.3, BAR, 0), outer(F.P.o, 0.3)] }];
/** Down the front of the body, from the ribs to the hips: it gets shorter as the hips curl up. */
const front = (F: Rigged, curled: boolean): Mark[] => { const [ribs, hips] = [at(F.C, 0, 0.06, 0.12).setX(0.18), at(F.P, 0, -0.02, 0.11).setX(0.18)]; return [{ line: [ribs, hips] }, { dot: ribs, label: 'Ribs', side: -1, dy: -34 }, { dot: hips, ...(curled ? { label: 'Hips', side: -1 as const, dy: 40 } : {}) }]; };

export const lesson: Lesson = {
  name: raise.name,
  lift: { ...raise, gear },
  rests,
  steps: [
    {
      title: 'Check the bar', text: 'Check that the bar is secure. Use a steady step just behind it. Test the step with one foot.',
      seconds: 7.2, still: 3, view: WHOLE, pose: (t) => climb(along([[1.2, 0], [3.2, 1.75], [4.4, 1.75], [6.6, 0]], t)[0]),
      marks: () => [{ dot: V(0.5, BAR, 0), label: 'Fixed bar', side: -1, dy: 34 }, { dot: V(WIDE, TOP, -0.2), label: 'Steady step', side: -1, dy: 40 }],
    },
    { title: 'Step up', text: 'Step up one foot at a time. Stand tall under the bar.', seconds: 5.2, still: 4.4, view: WHOLE, pose: climb },
    {
      title: 'Take hold', text: 'Grip just wider than your shoulders, palms facing away. Wrap your thumbs around the bar.',
      seconds: 6.7, still: 6.6, view: HIGH, then: { view: { az: 118, el: -8, dist: 1.2, at: [-HALF, BAR - 0.02, 0] }, from: 4.5 }, pose: (t) => moving(REACH, t, (s) => onStep(s), t >= 3),
      marks: (_rig, t) => (t > 3.2 && t < 4.6 ? [{ dot: V(-HALF, BAR + 0.03, 0) }, { dot: V(HALF, BAR + 0.03, 0), label: 'Just past shoulders', side: 1, dy: -34 }] : t > 5.5 ? [{ dot: V(-HALF + 0.045, BAR - 0.02, 0.01), label: 'Thumb around', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Hang', text: 'Pull down to test the bar. Lift one foot, then the other. Shoulders a little away from your ears, hang still.',
      seconds: 7.6, still: 6, view: SIDE, pose: (t) => (t < PULLED ? hanging(along([[0.3, 0], [0.9, 0.22], [1.2, 0.22], [PULLED, 0]], t)[0], 0, 0) : letDown(t - PULLED + 0.4)),
      marks: (rig, t) => (t > 0.2 && t < 1.2 ? [-1, 1].map((s): Mark => ({ arrow: [V(s * 0.36, BAR + 0.02, 0), V(s * 0.36, BAR - 0.16, 0)] })) : t > PULLED + 1.5 && t < PULLED + 2.9 ? [{ dot: V(WIDE, TOP, UPON), label: 'One foot still on', side: 1, dy: 30 }] : t > PULLED + 4.4 ? plumb(rig.F) : []),
    },
    {
      title: 'Raise your knees', text: 'Tighten up and breathe out. Raise your knees to hip height, or a little higher if you stay still.',
      seconds: 6.2, still: 4, view: ANGLE, then: { view: { ...SIDE, dist: 3.6, at: [0, 1.4, 0.3] }, from: 2.2 }, pose: (t) => rep(part(t, 0.8, 2.6)), caption: (t) => (t > 3 ? PAUSED : ''),
      marks: (rig, t) => (t > 3 ? [{ line: [V(0.12, rig.F.TL.o.y, rig.F.TL.o.z - 0.15), V(0.12, rig.F.TL.o.y, rig.F.SL.o.z + 0.15)], dash: true }, { dot: outer(rig.F.SL.o, 0.14), label: 'Hip height or higher', side: -1, dy: -50 }] : []),
    },
    {
      title: 'Curl your hips', text: 'Don’t only lift your legs. As your knees rise, gently curl your hips toward your ribs. Keep the rest steady.',
      seconds: 7.2, still: 4, view: { ...SIDE, dist: 2.3, at: [0, 1.32, 0.05] }, pose: (t) => rep(along([[0.4, 0.3], [2.8, 1], [4, 1], [5.4, 0.3], [7.2, 0.3]], t)[0]),
      marks: (rig, t) => front(rig.F, t > 1.9 && t < 4.3),
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower your legs until they hang straight. Stop any swing before going again.',
      seconds: 6, still: 4.6, view: SIDE, pose: (t) => rep(1 - part(t, 0.5, 2.8)),
      marks: (rig, t) => (t > 3 ? [...plumb(rig.F), { dot: outer(rig.F.FL.o, 0.16), label: 'Still', side: 1, dy: 0 }] : []),
    },
    {
      title: 'Swinging your legs', text: 'Don’t swing to get your knees up. Move slowly, and raise them only as high as you can control.',
      seconds: 8.7, still: 5.8, view: SIDE, pose: swinging,
      badge: (t) => (t > 0.2 && t < 3.5 ? 'Mistake' : t > 3.7 ? 'Correct' : null), marks: (rig) => plumb(rig.F),
    },
    {
      title: 'Get down', text: 'Put one foot back on the step, then the other. Let go only when you stand firmly. Then step down.',
      seconds: 9.4, still: 4, view: { ...SIDE, az: 116, dist: 5.7, at: [0, 1.2, -0.3] }, pose: (t) => (t < 3.4 ? backOn(t) : t < 5.6 ? moving(LET_GO, t - 3.4, (s) => onStep(s), t < 3.6) : climb(9.4 - t)),
      marks: (rig, t) => (t > 3 && t < 5.4 ? [{ dot: rig.F.FL.o.clone().setX(0.16), label: 'Both feet first', side: 1, dy: 20 }] : []),
    },
    {
      title: 'If your grip gets weak', text: 'Stop before your grip gives out. Lower your legs and put both feet on the step. Hold on until you stand firmly.',
      seconds: 8.4, still: 5, view: SIDE, pose: tiring, badge: () => null,
      marks: (_rig, t) => (t > 0.9 && t < 2 ? [{ dot: V(HALF, BAR, 0), label: 'Grip getting weak', side: 1, dy: 40 }] : t > LOW + 2.6 ? [{ dot: V(WIDE, TOP, UPON), label: 'Feet on the step', side: 1, dy: 30 }] : []),
    },
    {
      title: 'Your turn', text: 'Can’t do one with control yet? Start with reverse crunches on the floor. Stop if your back or shoulders hurt.',
      seconds: once + 3.3, still: 2.5, view: ANGLE, pose: (t) => (t < once ? rep(momentAt(raise, t).depth) : backOn(t - once)),
      caption: (t) => { if (t >= once) return 'Finished? Both feet firmly on the step'; const p = raise.phases[momentAt(raise, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
