import { LEN, SIDES, V, at, both, chestOf, lerp, rad, toeDir, type Leg, type Pose } from '../figure';
import { box, group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, outer, withBells } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as squat } from '../lifts/dumbbell-bulgarian-split-squat';
import { shoulderIn } from '../stand';

// ---- the bench behind, the front foot a long step ahead of it
const BENCH = 0.4;
const FRONT = squat.pose(0).leg.L.ankle;
const EDGE = -0.565;
/** Beside the front foot, a little behind it: where the back foot stands before it goes up and after it comes down. */
const BESIDE = 0.09;
/** In front of the bench, before the long step. */
const NEAR = -0.32;
/** The dumbbells on the floor, one on each side of the front foot. */
const LEFT_ON_FLOOR = V(0.3, BELL_FLOOR, 0.24);

const rep = (d: number): Pose => withBells(squat.pose(d));
const STOOD = squat.pose(0);
const SOLE_UP = 133;
/** A foot turned this far over its toes: 0 flat on the floor, 90 toes down, 133 laces down on the bench. */
const turned = (degrees: number) => { const a = rad(degrees); return { toe: V(0, -Math.sin(a), Math.cos(a)), sole: V(0, Math.cos(a), Math.sin(a)) }; };
/** The back foot on its way from the floor beside the front one (0) up, over the edge and laces down on the bench (1). */
function backFoot(u: number): Leg {
  if (u >= 1) return STOOD.leg.R;
  const [y, z, turn, pole] = along([[0, 0.08, BESIDE, 0, 1], [0.42, 0.52, -0.2, 78, -0.1], [0.74, 0.665, -0.5, 118, -0.6], [1, STOOD.leg.R.ankle.y, STOOD.leg.R.ankle.z, SOLE_UP, 0.35]], u);
  return { ankle: V(-0.1, y, z), pole: V(-0.02, lerp(0, -1, u), pole > 0 && u > 0.9 ? pole : lerp(1, 0.35, u)), ...turned(turn) };
}

interface Stand { hip: [y: number, z: number]; lean: number; /** The feet, forward of the middle; a foot in the air is `air` high. */ left?: number; right?: number; air?: [number, number]; back?: number }
/** On the feet, or on the front foot and the bench, with the arms still to come. */
function body(o: Stand) {
  const flat = (s: 1 | -1, z: number, up = 0): Leg => ({ ankle: V(s * 0.1, 0.08 + up, z), pole: V(s * 0.05, 0, 1), toe: toeDir(s, 6) });
  return { hip: V(0, ...o.hip), pelvis: o.lean, chest: o.lean, head: o.lean * 0.4, leg: { L: flat(1, o.left ?? FRONT.z, o.air?.[0]), R: o.back !== undefined ? backFoot(o.back) : flat(-1, o.right ?? BESIDE, o.air?.[1]) } };
}
const GIRDLE: [number, number, number] = [-0.004, -0.012, 0];
/** Arms hanging straight down from wherever the shoulders are. */
function hanging(b: ReturnType<typeof body>, x = 0.275): Pose['arm'] {
  const C = chestOf(b.hip, b.pelvis);
  return both((s) => {
    const sh = shoulderIn(C, s, GIRDLE);
    return { hand: V(s * x, sh.y - Math.sqrt(0.6165 ** 2 - (x - s * sh.x) ** 2), sh.z), pole: V(s * 0.5, 0, -1), girdle: GIRDLE };
  });
}
/** How far a dumbbell on the floor is from the shoulder of a body this low. */
const reachOf = (b: ReturnType<typeof body>) => LEFT_ON_FLOOR.distanceTo(shoulderIn(chestOf(b.hip, b.pelvis), 1, GIRDLE));
/** From hanging (0) to a place on the floor (1): the arm swings there about the shoulder, so it never has to stretch. */
function swung(b: ReturnType<typeof body>, s: number, hang: ReturnType<typeof V>, to: ReturnType<typeof V>, w: number, length: number) {
  const sh = shoulderIn(chestOf(b.hip, b.pelvis), s, GIRDLE);
  const [from, end] = [hang.clone().sub(sh), to.clone().sub(sh)];
  const far = lerp(from.length(), length, w);
  return from.normalize().lerp(end.normalize(), w).normalize().multiplyScalar(far).add(sh);
}
/** Nothing in the hands: the dumbbells wait on the floor. */
function empty(b: ReturnType<typeof body>, arm = hanging(b, 0.3)): Pose {
  const on = (s: number) => LEFT_ON_FLOOR.clone().setX(s * LEFT_ON_FLOOR.x);
  return { ...b, arm, at: { free: V(0, 0, 0), left: on(1), 'left end': on(1).add(V(0, 0, 0.1)), right: on(-1), 'right end': on(-1).add(V(0, 0, 0.1)) } };
}
const loaded = (b: ReturnType<typeof body>) => withBells({ ...b, arm: hanging(b) });
const STAND = { y: STOOD.hip.y - 0.012, z: STOOD.hip.z };

// ---- what each step does
/** Up to the dumbbells: the front foot takes the long step, then the other one follows. */
function stepOut(t: number): Pose {
  const [l] = along([[0.6, NEAR], [1.9, FRONT.z]], t);
  const [r] = along([[2.1, NEAR], [3.2, BESIDE]], t);
  const [y, z] = along([[0.4, 0.9, NEAR], [1.3, 0.862, -0.13], [2.3, 0.855, -0.04], [3.5, STAND.y, STAND.z]], t);
  const air = (v: number, to: number) => 0.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, (v - NEAR) / (to - NEAR))));
  return empty(body({ hip: [y, z], lean: 3, left: l, right: r, air: [air(l, FRONT.z), air(r, BESIDE)] }));
}
/** The back foot up (1) or down (0), standing on the front one. */
const up = (u: number) => body({ hip: [lerp(STAND.y, STOOD.hip.y, u), lerp(STAND.z, STOOD.hip.z, u)], lean: lerp(3, STOOD.pelvis, u) + 5 * Math.sin(Math.PI * u), back: u });
/** The way down to the floor and back up, both feet down. */
const bent = (u: number) => body({ hip: [lerp(STAND.y, 0.415, u), lerp(STAND.z, -0.2, u)], lean: lerp(3, 65, u), right: BESIDE });
/** Bend down, take hold, stand up. `hold` is when the hands close. */
function pickUp(t: number): Pose {
  const u = along([[0.2, 0], [1.7, 1], [2.2, 1], [3.7, 0]], t)[0];
  const b = bent(u);
  if (t >= 2) return withBells({ ...b, arm: reaching(b, u) });
  return empty(b, reaching(b, u, 0.3));
}
/** Arms on their way from hanging (0) to the dumbbells on the floor (1). */
function reaching(b: ReturnType<typeof body>, u: number, x = 0.275): Pose['arm'] {
  const hang = hanging(b, x);
  const w = smooth((u - 0.4) / 0.6);
  return both((s, k) => ({ ...hang[k], hand: swung(b, s, hang[k].hand, LEFT_ON_FLOOR.clone().setX(s * LEFT_ON_FLOOR.x), w, reachOf(bent(1))) }));
}
const putDown = (t: number): Pose => { const p = pickUp(Math.max(0, 3.9 - t)); return p; };

/** The front knee falls in toward the other leg, or stays over the toes. */
function kneeIn(d: number, much: number): Pose {
  const p = squat.pose(d);
  const g = p.leg.L;
  const hip = p.hip.clone().add(V(0.09, 0, 0));
  const mid = hip.clone().lerp(g.ankle, 0.5);
  g.pole = g.knee!.clone().sub(mid).normalize().add(V(-0.45 * much, 0, 0));
  g.knee = undefined;
  return withBells(p);
}
const falling = (t: number) => { const [d, much] = along([[0.1, 0.2, 0], [1.5, 0.8, 1], [3.1, 0.8, 1], [4.2, 0.8, 0], [6.4, 0.8, 0]], t); return { d, much }; };

const LOW = squat.pose(1);
/** At the bottom, with the back knee on its way to the floor (`drop`) and the chest over the front leg (`tip`). */
function bowed(drop: number, tip: number) {
  const lean = lerp(LOW.pelvis, 66, tip);
  return { hip: LOW.hip.clone().add(V(0, -0.115 * drop, 0.02 * drop)), pelvis: lean, chest: lean, head: lean * 0.4, leg: { L: { ankle: FRONT.clone(), pole: V(0.05, 0.6, 1), toe: toeDir(1, 6) }, R: LOW.leg.R } };
}
/** Too low to stand up: the back knee goes to the floor, the dumbbells go down beside the front foot, and the hands let go. */
function giveUp(t: number): Pose {
  if (t < 2.6) return rep(along([[0.1, 1], [1, 0.72], [1.5, 0.72], [2.5, 1]], t)[0]);
  const [drop, tip, w, off] = along([[2.6, 0, 0, 0, 0], [3.7, 1, 0.2, 0, 0], [5, 1, 1, 1, 0], [5.2, 1, 1, 1, 0], [7.5, 1, 0.1, 1, 1]], t);
  const b = bowed(drop, tip);
  const hang = hanging(b);
  const down = (s: number) => LEFT_ON_FLOOR.clone().setX(s * LEFT_ON_FLOOR.x);
  if (t < 5.2) return withBells({ ...b, arm: both((s, k) => ({ ...hang[k], hand: swung(b, s, hang[k].hand, down(s), w, reachOf(bowed(1, 1))) })) });
  const knee = V(0.1, 0.56, 0.22);
  return empty(b, both((s, k) => ({ ...hang[k], hand: down(s).lerp(s > 0 ? knee.clone().add(V(0.09, 0.02, -0.02)) : V(-0.26, 0.42, 0), off) })));
}

const lower = (t: number) => along([[0.4, 0], [3, 1]], t)[0];
const rise = (t: number) => along([[0.4, 1], [2.4, 0]], t)[0];
const once = repSeconds(squat);
const ANGLE: View = { az: 52, el: 10, dist: 4.3, at: [0, 0.8, -0.1] };
const SIDE: View = { az: 90, el: 6, dist: 4.1, at: [0, 0.8, -0.14] };
const LOWER_HALF: View = { az: 70, el: 10, dist: 3, at: [0, 0.45, -0.14] };
const frontFoot = V(0.13, 0.06, FRONT.z + 0.06);

export const lesson: Lesson = {
  name: squat.name,
  lift: {
    ...squat,
    gear(m) {
      const pair = bells(m);
      const z = -0.71;
      const bench = group(box(1.1, 0.07, 0.29, m.pad, 0, BENCH - 0.035, z), box(1, 0.04, 0.06, m.frame, 0, BENCH - 0.09, z));
      for (const x of [-0.42, 0.42]) bench.add(box(0.05, 0.32, 0.05, m.frame, x, 0.17, z), box(0.05, 0.04, 0.4, m.frame, x, 0.02, z));
      return { root: group(bench, pair.root), parts: { bench, ...pair.parts }, move: pair.move };
    },
  },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Stand in front of a bench that can’t slide. Leave the dumbbells on the floor.',
      seconds: 6, still: 3, view: ANGLE, pose: () => stepOut(0),
      marks: () => [{ dot: V(0.45, BENCH, -0.6), label: 'Can’t slide', side: 1, dy: -60 }, { dot: LEFT_ON_FLOOR.clone().add(V(0, 0.05, 0.1)), label: 'Dumbbells wait here', side: -1, dy: 50 }],
    },
    {
      title: 'Take a long step', text: 'Step forward with one foot, then bring the other up beside it. Face away from the bench.',
      seconds: 5.4, still: 4.6, view: ANGLE, pose: stepOut,
      marks: (_rig, t) => (t > 3.4 ? [{ line: [V(0.36, 0.006, EDGE), V(0.36, 0.006, FRONT.z - 0.05)], end: true, label: 'A long step', up: 14 }] : []),
    },
    {
      title: 'Back foot up', text: 'Put the top of one foot on the bench. Hold on to something steady if you wobble.',
      seconds: 5.4, still: 4.6, view: LOWER_HALF, pose: (t) => empty(up(along([[0.4, 0], [3, 1]], t)[0])),
      marks: (rig, t) => (t > 3.1 ? [{ dot: rig.F.FR.o.clone().add(V(0.03, -0.05, -0.05)), label: 'Laces down', side: 1, dy: -64 }] : []),
    },
    {
      title: 'Try it empty', text: 'Bend your front knee. If your heel lifts or you feel cramped, stand up and move that foot forward.',
      seconds: 6.6, still: 2.6, view: { ...LOWER_HALF, az: 122 }, pose: (t) => { const p = squat.pose(along([[0.3, 0], [2.3, 1], [3.1, 1], [5, 0]], t)[0]); return empty(p as ReturnType<typeof body>, hanging(p as ReturnType<typeof body>, 0.3)); },
      marks: () => [{ dot: V(0.12, 0.05, FRONT.z - 0.07), label: 'Heel down', side: 1, dy: 50 }],
    },
    {
      title: 'Pick them up', text: 'Bring your back foot down first. Bend your hips and knees, take both dumbbells and stand up.',
      seconds: 7, still: 5, view: { ...ANGLE, az: 64 }, pose: (t) => (t < 2.2 ? empty(up(1 - along([[0.1, 0], [2.1, 1]], t)[0])) : pickUp(t - 2.2)),
    },
    {
      title: 'Get set', text: 'Put your back foot up again. Stand tall, arms straight down, and tighten your middle.',
      seconds: 5.2, still: 4.2, view: ANGLE, pose: (t) => { const p = loaded(up(along([[0.2, 0], [2.6, 1]], t)[0])); p.brace = smooth((t - 3) / 1.2); return p; },
    },
    {
      title: 'Lower', text: 'Breathe in and bend your front knee slowly. Lean forward a little. Stop when your front thigh is about level with the floor.',
      seconds: 7.4, still: 3.8, view: SIDE, pose: (t) => rep(lower(t)),
      marks: (rig, t) => [{ dot: frontFoot.clone(), label: 'Whole foot down', side: -1, dy: 36 }, ...(t > 3 ? [{ line: [outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2)], label: 'About level', up: 40 }] : [])],
    },
    {
      title: 'Knee falling in', text: 'Don’t let your front knee fall inward. Keep it pointing the same way as your toes.',
      seconds: 6.6, still: 5.6, view: { az: 6, el: 8, dist: 3, at: [0.03, 0.5, 0] }, pose: (t) => { const { d, much } = falling(t); return kneeIn(d, much); },
      badge: (t) => (t > 1.2 && t < 3.4 ? 'Mistake' : t > 4.3 ? 'Correct' : null),
      marks: (rig, t) => [{ line: [V(0.1, 0.004, FRONT.z - 0.05), V(0.14, 0.004, FRONT.z + 0.32)], end: true }, { ring: rig.F.SL.o.clone(), r: 0.08, bad: falling(t).much > 0.4 }],
    },
    {
      title: 'Stand up', text: 'Push through your whole front foot until that leg is almost straight. Breathe out as you rise.',
      seconds: 5.4, still: 1.4, view: SIDE, pose: (t) => rep(rise(t)),
      marks: (rig, t) => (t > 0.3 && t < 2.2 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0.16, 0.03))] }, { arrow: [V(0.2, 0.1, FRONT.z + 0.04), V(0.2, 0.012, FRONT.z + 0.04)] }] : []),
    },
    {
      title: 'Step out', text: 'Stand steady first. Bring your back foot to the floor, then set the dumbbells down.',
      seconds: 7, still: 3, view: { ...ANGLE, az: 64 }, pose: (t) => (t < 2.6 ? loaded(up(1 - along([[0.4, 0], [2.5, 1]], t)[0])) : putDown(t - 2.6)),
    },
    {
      title: 'If you get stuck', text: 'Can’t stand up? Lower your back knee to the floor. Set both dumbbells down, then let go.',
      seconds: 7.8, still: 4.9, view: { ...ANGLE, az: 66, dist: 3.9, at: [0, 0.6, -0.12] }, pose: giveUp,
      badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
      marks: (rig, t) => (t > 3.6 && t < 5.2 ? [{ dot: rig.F.SR.o.clone().add(V(0.02, -0.03, 0.02)), label: 'Knee down', side: 1, dy: 44 }] : []),
    },
    {
      title: 'Your turn', text: 'Start light. Finish your reps, then switch legs. Stop if you feel pain in your knee or hip.',
      seconds: once + 1.3, still: 2, view: ANGLE, pose: (t) => rep(t < once ? momentAt(squat, t).depth : 0),
      caption: (t) => { const p = squat.phases[t < once ? momentAt(squat, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
