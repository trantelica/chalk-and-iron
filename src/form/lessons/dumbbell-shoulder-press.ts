import type { Vector3 } from 'three';
import { V, at, both, lerp, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, hangingArms, leanedBack, moving as move, reachTo, swung, withBells, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as press } from '../lifts/dumbbell-shoulder-press';

const rep = (d: number): Pose => withBells(press.pose(d));
const READY = press.pose(0);

// ---- the dumbbells on the floor, one just outside each foot
const LEFT_ON_FLOOR = V(0.28, BELL_FLOOR, 0.05);
const onFloor = (s: number) => LEFT_ON_FLOOR.clone().setX(s * LEFT_ON_FLOOR.x);
/** Standing (0) down to the dumbbells (1), arms still to come. */
function bent(u: number): Omit<Pose, 'arm'> {
  const lean = lerp(READY.pelvis, 59, u);
  const { leg } = press.pose(0);
  return { hip: V(0, lerp(READY.hip.y, 0.4, u), lerp(READY.hip.z, -0.25, u)), pelvis: lean, chest: lean, head: lean * 0.45, leg };
}
/** Bend down, take hold, stand up; the hands close at 1.9 seconds. */
function pickUp(t: number): Pose {
  const u = along([[0.2, 0], [1.6, 1], [2.2, 1], [3.8, 0]], t)[0];
  const b = bent(u);
  const held = t >= 1.9;
  const hang = hangingArms(b);
  const w = smooth((u - 0.35) / 0.65);
  const arm = both((s, k) => ({ ...hang[k], hand: swung(b, s, hang[k].hand, onFloor(s), w, reachTo(bent(1), LEFT_ON_FLOOR)) }));
  if (held) return withBells({ ...b, arm });
  return { ...b, arm, at: { free: V(0, 0, 0), left: onFloor(1), 'left end': onFloor(1).add(V(0, 0, 0.1)), right: onFloor(-1), 'right end': onFloor(-1).add(V(0, 0, 0.1)) } };
}

// ---- from hanging to the shoulders, one arm and then the other
const HANGING: Body = { ...bodyOf(READY), hand: hangingArms(bent(0)).L.hand, elbow: V(0.5, 0, -1), front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1), girdle: V(-0.004, -0.012, 0) };
const HALFWAY: Body = { ...HANGING, hand: V(0.265, 1.05, 0.215), elbow: V(0.25, -0.6, -1), thumb: V(0, 0.9, 0.35) };
const AT_SHOULDER: Body = { ...HANGING, hand: V(0.262, 1.36, 0.17), elbow: V(0.35, -1, 0.05), front: V(0, 0.4, -1), thumb: V(0, 0.35, -1), girdle: V(0, 0, 0) };
const OPEN: Body = { ...bodyOf(READY), thumb: V(-1, 0, 0), back: V(0, 0, -1) };
const RAISE: Keys = [[0, HANGING], [0.9, HALFWAY], [1.8, AT_SHOULDER]];
const TURN: Keys = [[0.4, AT_SHOULDER], [1.9, OPEN]];
/** Each arm on its own clock. */
function arms(keys: Keys, left: number, right: number): Pose {
  const p = move(keys, left, READY);
  p.arm.R = move(keys, right, READY).arm.R;
  return withBells(p);
}
const raising = (t: number) => arms(RAISE, t - 0.4, t - 2.7);
const LOWERED = 1.4;
/** Elbows in, one down and then the other, then both to the floor. */
function putDown(t: number): Pose {
  if (t < LOWERED) return arms(TURN, 1.9 - t * 1.1, 1.9 - t * 1.1);
  if (t < 4.7) return arms(RAISE, 1.8 - (t - LOWERED) * 1.2, 1.8 - (t - LOWERED - 1.5) * 1.2);
  return pickUp(Math.max(0, 3.8 - (t - 4.7)));
}

const FAILS = 0.36;
const stuck = (t: number) => along([[0.2, 0], [1.1, FAILS], [1.9, FAILS], [3.6, 0]], t)[0];
/** Sinking past the shoulders with the hands just outside the elbows, so that nothing is under the weights. */
const SLIPPING: Body = { ...bodyOf(press.pose(0.45)), thumb: V(-1, 0, 0), back: V(0, 0, -1) };
const SINKING: Body = { ...OPEN, hand: V(0.55, 1.43, 0.13), elbow: V(0.4, -1, 0.1) };
const DROP = V(0.58, 0.02, 0.14);

const back = (t: number) => { const [d, much] = along([[0, 0.3, 0], [1.4, 0.65, 1], [3, 0.65, 1], [4.1, 0.65, 0], [6, 1, 0], [7, 1, 0]], t); return { d, much }; };
const leaning = (d: number, much: number) => withBells(leanedBack(press.pose(d), much));
const up = (t: number) => along([[0.5, 0], [2.6, 1]], t)[0];
const down = (t: number) => along([[0.5, 1], [2.7, 0]], t)[0];

/** The rep to follow along with: a hold long enough to read, and a lowering that takes the two seconds the words say. */
const slow = { ...press, phases: press.phases.map((p) => (p.caption === 'Hold' ? { ...p, seconds: 1 } : p.caption === 'Lower' ? { ...p, seconds: 2.4 } : p)) };
const once = repSeconds(slow);
const ANGLE: View = { az: 40, el: 8, dist: 4.4, at: [0, 1, 0] };
const FRONT: View = { az: 0, el: 6, dist: 4.4, at: [0, 1.13, 0] };
const SIDE: View = { az: 90, el: 3, dist: 4.4, at: [0, 1.12, 0] };
/** From the middle of the hips to the middle of the ribs, seen from the side. */
const stack = (F: Frames): [Vector3, Vector3] => [at(F.P, 0.19, 0.02, 0), at(F.C, 0.19, 0.1, 0)];

export const lesson: Lesson = {
  name: press.name,
  lift: { ...press, gear: bells },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Clear the space around and above you. Stand with your feet hip width apart, a light dumbbell outside each foot.',
      seconds: 7.2, still: 3, view: ANGLE, pose: () => pickUp(0),
      marks: () => [{ dot: LEFT_ON_FLOOR.clone().add(V(0, 0.05, 0)), label: 'Outside your foot', side: 1, dy: -44 }, { dot: onFloor(-1).add(V(0, 0.05, 0)) }],
    },
    {
      title: 'Pick them up', text: 'Bend your hips and knees, back flat. Wrap your thumbs around the handles. Stand up with your legs.',
      seconds: 6.4, still: 2.4, view: { az: 62, el: 14, dist: 2.1, at: [0.12, 0.36, 0.03] }, then: { view: { ...ANGLE, az: 62, dist: 4, at: [0, 0.86, 0] }, from: 2.8 }, pose: (t) => pickUp(t < 2.4 ? t - 0.4 : Math.max(2, t - 0.9)),
    },
    {
      title: 'Bring them up', text: 'Bring one dumbbell to your shoulder, then the other, elbows close. If you have to swing them, go lighter.',
      seconds: 6, still: 2.4, view: { ...ANGLE, az: 32, dist: 3.4, at: [0, 1.15, 0] }, pose: raising,
      marks: (rig, t) => (t > 0.6 && t < 2 ? [{ arrow: [rig.F.WL.o.clone(), rig.F.WL.o.clone().add(V(0, 0.17, 0))] }] : t > 2.9 && t < 4.3 ? [{ arrow: [rig.F.WR.o.clone(), rig.F.WR.o.clone().add(V(0, 0.17, 0))] }] : []),
    },
    {
      title: 'Get set', text: 'Palms forward, wrists straight and over your elbows, elbows a little in front. Tighten your middle and squeeze your glutes.',
      seconds: 6.6, still: 3.4, view: { ...FRONT, az: 58, dist: 3.1, at: [0, 1.2, 0] }, then: { view: { ...FRONT, az: 22, dist: 3.1, at: [0, 1.2, 0] }, from: 2.9 }, pose: (t) => ({ ...arms(TURN, t, t), brace: smooth((t - 3) / 1.2) }),
      marks: (_rig, t) => (t > 2 ? (['L', 'R'] as const).flatMap((k): Mark[] => { const F = _rig.F; return [{ line: [F[`A${k}`].o.clone(), F[`W${k}`].o.clone()] }, { dot: F[`W${k}`].o.clone(), ...(k === 'L' ? { label: 'Wrist', side: 1 as const, dy: -40 } : {}) }, { dot: F[`A${k}`].o.clone(), ...(k === 'L' ? { label: 'Elbow', side: 1 as const, dy: 44 } : {}) }]; }) : []),
    },
    {
      title: 'Press', text: 'Breathe out. Press both up and slightly in. Keep your knees still.',
      seconds: 5, still: 1.5, view: FRONT, pose: (t) => rep(up(t)),
      marks: (_rig, t) => (t > 0.3 && t < 2.3 ? (['L', 'R'] as const).map((k): Mark => ({ arrow: [rep(up(t)).arm[k].hand.clone(), rep(Math.min(1, up(t) + 0.35)).arm[k].hand.clone().add(V(0, 0.04, 0))] })) : []),
    },
    {
      title: 'Finish overhead', text: 'Arms straight, one weight over each shoulder. They don’t need to touch.',
      seconds: 5, still: 2, view: FRONT, pose: () => rep(1),
      marks: (rig, t) => (t > 0.4 ? (['L', 'R'] as const).flatMap((k): Mark[] => [{ line: [rig.F[`U${k}`].o.clone(), rig.F[`W${k}`].o.clone()], dash: true }, { dot: rig.F[`U${k}`].o.clone(), ...(k === 'L' ? { label: 'Over your shoulder', side: 1 as const, dy: 20 } : {}) }]) : []),
    },
    {
      title: 'Leaning back', text: 'Don’t lean back to finish a rep. Keep your ribs over your hips. If you have to lean, use less weight.',
      seconds: 7, still: 6, view: SIDE, pose: (t) => { const { d, much } = back(t); return leaning(d, much); },
      badge: (t) => (t > 0.3 && t < 3 ? 'Mistake' : t > 4.2 ? 'Correct' : null),
      marks(rig) { const [hips, ribs] = stack(rig.F); return [{ line: [hips, ribs] }, { dot: ribs }, { dot: hips }]; },
    },
    {
      title: 'Lower', text: 'Breathe in. Take about two seconds. Stop at ear height, or higher if that feels better.',
      seconds: 5.4, still: 3.4, view: FRONT, pose: (t) => rep(down(t)),
      marks: (rig, t) => (t > 2.4 ? [{ line: [V(-0.52, READY.arm.L.hand.y, 0.09), V(0.52, READY.arm.L.hand.y, 0.09)], dash: true, label: 'Ear height', up: 42 }] : []),
    },
    {
      title: 'Put them down', text: 'Bring your elbows in. Lower one weight at a time to your sides. Bend your hips and knees to set them down.',
      seconds: 8.8, still: 2.6, view: { ...ANGLE, az: 50 }, pose: putDown,
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Don’t lean back or push with your legs. Lower both to your shoulders, then put them down.',
      seconds: 6.2, still: 1.6, view: ANGLE, pose: (t) => (t < 3.7 ? rep(stuck(t)) : arms(TURN, 1.9 - (t - 3.7), 1.9 - (t - 3.7))),
      badge: (t) => (t > 0.9 && t < 2.1 ? 'Stuck' : null),
    },
    {
      title: 'Losing control', text: 'Only let go if you can’t control the weights. Keep your head and feet clear. Never throw or catch them.',
      seconds: 7, still: 3, view: { ...FRONT, at: [0, 0.98, 0] }, pose: (t) => withBells(move([[0.4, SLIPPING], [2, SINKING]], t, READY)),
      marks: (_rig, t) => (t > 1.7 ? ([1, -1] as const).flatMap((s): Mark[] => [{ arrow: [V(s * DROP.x, 1.33, DROP.z), V(s * DROP.x, 0.14, DROP.z)] }, { dot: V(s * DROP.x, DROP.y, DROP.z), ...(s > 0 ? { label: 'Clear floor', side: 1 as const, dy: 26 } : {}) }]) : []),
    },
    {
      title: 'Your turn', text: 'Start light and move both together. Stop if you feel pain.',
      seconds: once + 1, still: 1.5, view: press.view, pose: (t) => rep(t < once ? momentAt(slow, t).depth : 0),
      caption: (t) => { const p = slow.phases[t < once ? momentAt(slow, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};

