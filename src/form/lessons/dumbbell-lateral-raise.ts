import { SIDES, V, at, chestOf, type Frames, type Pose } from '../figure';
import { LEFT_ON_FLOOR, fromFloor, onFloor } from '../floor-bells';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, hangingArms, leanedBack, moving, withBells, type Body } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as raise, raised } from '../lifts/dumbbell-lateral-raise';

const START = raise.pose(0);
const { bent, pickUp } = fromFloor(START);
const rep = (d: number): Pose => withBells(raise.pose(d));
/** From hanging at the sides (0) to the start of the rep (1). */
const HANGING: Body = { ...bodyOf(START), hand: hangingArms(bent(0)).L.hand, elbow: V(0.5, 0, -1), front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1), girdle: V(-0.004, -0.012, 0) };
const READY: Body = { ...bodyOf(START), thumb: START.arm.L.thumb!.clone() };
const settling = (t: number): Pose => (t >= 1.5 ? rep(0) : withBells(moving([[0.3, HANGING], [1.5, READY]], t, START)));

// ---- what each step plays
const up = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const down = (t: number) => rep(along([[0.3, 1], [2.7, 0]], t)[0]);
/** The body leaning back to throw the weights up; then a clean rep. */
function swinging(t: number): Pose {
  const [d, much] = along([[0.2, 0, 0], [1.6, 0.9, 1], [2.4, 0.9, 1], [4.1, 0, 0], [4.4, 0, 0], [5.9, 1, 0], [6.3, 1, 0], [8.5, 0, 0]], t);
  return thrown(d, much);
}
/** A moment of the rep with the body leaning back by this much, 0 to 1. */
export function thrown(d: number, much: number): Pose {
  if (!much) return rep(d);
  const p = leanedBack(raise.pose(d), much);
  p.arm = raised(chestOf(p.hip, p.pelvis, p.chest), d);
  return withBells(p);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.3, 0.55], [2, 0.48], [4, 0]], t)[0]);
const PUT = 1.1;
const putDown = (t: number) => (t < PUT ? settling(1.5 - (t / PUT) * 1.2) : pickUp(Math.max(0, 3.8 - (t - PUT))));

const once = repSeconds(raise);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...raise.view };
const FRONT: View = { az: 0, el: 5, dist: 4, at: [0, 1.08, 0] };
const ABOVE: View = { az: 0, el: 64, dist: 3.6, at: [0, 1.3, 0.1] };
const SIDE: View = { az: 84, el: 4, dist: 4, at: [0, 1, 0] };
/** From the shoulder along each arm to the hand. */
const arms = (F: Frames): Mark[] => SIDES.map(([k]) => ({ line: [F[`U${k}`].o.clone(), F[`A${k}`].o.clone(), F[`W${k}`].o.clone()] }));
const trunk = (F: Frames): Mark => ({ line: [at(F.P, 0.19, 0, 0), at(F.C, 0.19, 0, 0), at(F.C, 0.19, 0.27, 0)] });
/** Up and out from each hand. */
const arrows = (p: Pose, next: Pose): Mark[] => SIDES.map(([k]) => { const a = p.arm[k].hand; return { arrow: [a.clone(), a.clone().add(next.arm[k].hand.clone().sub(a).setLength(0.2))] }; });

export const lesson: Lesson = {
  name: raise.name,
  lift: { ...raise, gear: bells },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Clear the space on both sides. Stand with your feet hip width apart, a very light dumbbell outside each foot.',
      seconds: 7.2, still: 3, view: { ...ANGLE, az: 42 }, pose: () => pickUp(0),
      marks: () => [{ dot: LEFT_ON_FLOOR.clone().add(V(0, 0.05, 0)), label: 'Outside your foot', side: 1, dy: -44 }, { dot: onFloor(-1).add(V(0, 0.05, 0)) }],
    },
    {
      title: 'Pick them up', text: 'Bend your hips and knees, back flat. Wrap your thumbs around the handles. Stand up with your legs.',
      seconds: 6.4, still: 2.4, view: { az: 62, el: 14, dist: 2.1, at: [0.12, 0.36, 0.03] }, then: { view: { ...ANGLE, az: 62, dist: 4, at: [0, 0.86, 0] }, from: 2.8 }, pose: (t) => pickUp(t < 2.4 ? t - 0.4 : Math.max(2, t - 0.9)),
    },
    {
      title: 'Get set', text: 'Palms face your legs. Bend your elbows slightly and keep that bend. Relax your neck and tighten your middle.',
      seconds: 6.4, still: 4, view: FRONT, pose: (t) => ({ ...settling(t), brace: smooth((t - 1.6) / 1.2) }),
      marks: (rig, t) => (t > 1.7 ? [...arms(rig.F), { dot: rig.F.AL.o.clone(), label: 'Slight bend', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Raise', text: 'Breathe out. Raise both arms out and slightly forward. Let your elbows and hands rise together.',
      seconds: 5.2, still: 1.3, view: FRONT, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.6 && t < 1.9 ? arrows(up(t), up(t + 0.3)) : t > 2.9 ? [{ dot: at(rig.F.UL, 0.05, 0.08, 0), label: 'Side shoulder', side: 1, dy: -90 }] : []),
    },
    {
      title: 'Check the top', text: 'Stop at shoulder height, or sooner, arms slightly in front. Wrists straight, thumbs level or slightly up.',
      seconds: 6.8, still: 2, view: FRONT, then: { view: ABOVE, from: 2.9 }, pose: () => rep(1), caption: () => PAUSED,
      marks: (rig, t) => (t < 3 ? [{ line: [V(-0.72, rig.F.UL.o.y, 0.14), V(0.72, rig.F.UL.o.y, 0.14)], dash: true }, { dot: rig.F.AL.o.clone(), label: 'Shoulder height', side: -1, dy: 70 }] : t > 3.8 ? [...arms(rig.F), { line: [V(-0.74, rig.F.UL.o.y, rig.F.UL.o.z), V(0.74, rig.F.UL.o.y, rig.F.UL.o.z)], dash: true }, { dot: rig.F.WL.o.clone(), label: 'Slightly in front', side: -1, dy: 80 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take about two seconds to lower them to your sides. Don’t let them drop or rest on your legs.',
      seconds: 6.6, still: 1.5, view: FRONT, pose: down,
      marks: (_rig, t) => (t > 0.5 && t < 2.4 ? arrows(down(t), down(t + 0.3)) : []),
    },
    {
      title: 'Swinging your body', text: 'Don’t lean back, swing or shrug to lift them. Keep your body still. If you can’t, go lighter.',
      seconds: 8.7, still: 2, view: SIDE, pose: swinging,
      badge: (t) => (t < 3.9 ? 'Mistake' : t > 4.3 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F), { line: [V(0.19, 0.91, START.hip.z), V(0.19, 1.5, START.hip.z)], dash: true }],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Don’t shrug or swing. Lower both slowly to your sides, then put them down.',
      seconds: 5.8, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.4 ? 'Stuck' : null),
    },
    {
      title: 'Put them down', text: 'Bend your hips and knees, back flat. Set both on the floor outside your feet, then let go.',
      seconds: 6.4, still: 3.4, view: { ...ANGLE, az: 62, at: [0, 0.86, 0] }, pose: putDown,
      marks: (_rig, t) => (t > PUT + 1.9 && t < PUT + 3.4 ? [{ dot: LEFT_ON_FLOOR.clone().add(V(0, 0.05, 0)), label: 'Down first', side: 1, dy: -44 }] : []),
    },
    {
      title: 'Your turn', text: 'Pick them up again for two slow, even reps. Stop if you feel pain in your shoulders or neck.',
      seconds: once * 2 + 2, still: 1.8, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(raise, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Put them down with your legs'; const p = raise.phases[momentAt(raise, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
