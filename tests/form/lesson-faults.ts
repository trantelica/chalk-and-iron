// Faults put into a lesson on purpose for its review (docs/FORM_DEMOS.md
// Section 4). Never part of the app.
import type { Vector3 } from 'three';
import { LEN, SIDES, V, at, lerp, pitched, skeleton, type Pose } from '@/form/figure';
import { momentAt, repSeconds } from '@/form/lift';
import { lift as curl } from '@/form/lifts/barbell-curl';
import { lift as pushUp } from '@/form/lifts/bodyweight-push-up';
import { lift as pushdown, pushing } from '@/form/lifts/cable-rope-pushdown';
import { lift as pulldown, pulling } from '@/form/lifts/cable-lat-pulldown';
import { FACE } from '@/form/lifts/plate-loaded-machine-angled-leg-press';
import { rowing } from '@/form/lifts/cable-seated-row';
import { SIT, kneeling } from '@/form/lifts/cable-kneeling-crunch';
import { extending, lift as overhead } from '@/form/lifts/cable-overhead-triceps-extension';
import { holdingRope } from '@/form/rope-station';
import { sagging } from '@/form/lessons/bodyweight-push-up';
import { lesson as pushdownLesson } from '@/form/lessons/cable-rope-pushdown';
import { lesson as kneelingLesson } from '@/form/lessons/cable-kneeling-crunch';
import { lesson as overheadLesson } from '@/form/lessons/cable-overhead-triceps-extension';
import { lift as facePull } from '@/form/lifts/cable-face-pull';
import { lift as chop } from '@/form/lifts/cable-woodchop';
import { lift as abduction } from '@/form/lifts/pin-machine-hip-abduction';
import { lift as adduction } from '@/form/lifts/pin-machine-hip-adduction';
import { lift as preacher } from '@/form/lifts/pin-machine-preacher-curl';
import { lift as hammer } from '@/form/lifts/dumbbell-hammer-curl';
import { lift as incline } from '@/form/lifts/dumbbell-incline-curl';
import { lift as lateral } from '@/form/lifts/dumbbell-lateral-raise';
import { lift as hingeOne } from '@/form/lifts/dumbbell-single-leg-romanian-deadlift';
import { lift as bayesianLift } from '@/form/lifts/cable-bayesian-curl';
import { lift as sealLift } from '@/form/lifts/barbell-seal-row';
import { lift as wrist } from '@/form/lifts/dumbbell-wrist-curl';
import { lift as reverse } from '@/form/lifts/barbell-reverse-curl';
import { otherSide } from '@/form/handle-station';
import { lesson as pallofLesson, practice, rep as pallofRep } from '@/form/lessons/cable-pallof-press';
import { rep as apart } from '@/form/lessons/pin-machine-hip-abduction';
import { rep as together } from '@/form/lessons/pin-machine-hip-adduction';
import { leant } from '@/form/lessons/pin-machine-preacher-curl';
import { turned } from '@/form/lessons/dumbbell-hammer-curl';
import { swung } from '@/form/lessons/dumbbell-incline-curl';
import { thrown } from '@/form/lessons/dumbbell-lateral-raise';
import { rep as wristRep } from '@/form/lessons/dumbbell-wrist-curl';
import { bent } from '@/form/lessons/barbell-reverse-curl';
import { leant as nordic } from '@/form/lessons/bodyweight-nordic-curl';
import { leant as reverseNordic } from '@/form/lessons/bodyweight-reverse-nordic-curl';
import { posed as sissyBy } from '@/form/lessons/bodyweight-sissy-squat';
import { out as bugOut } from '@/form/lessons/bodyweight-dead-bug';
import { rounded } from '@/form/lessons/barbell-good-morning';
import { tipped as tippedOne } from '@/form/lessons/dumbbell-single-leg-romanian-deadlift';
import { posed as pullThrough } from '@/form/lessons/cable-pull-through';
import { held as zottman } from '@/form/lessons/dumbbell-zottman-curl';
import { pulled as sealRow } from '@/form/lessons/barbell-seal-row';
import { HOME, OUT, lying, toward } from '@/form/lifts/bodyweight-dead-bug';
import { bayesian } from '@/form/lifts/cable-bayesian-curl';
import { through } from '@/form/lifts/cable-pull-through';
import { PALMS_DOWN, PALMS_UP } from '@/form/lifts/dumbbell-zottman-curl';
import { smooth, type Lesson } from '@/form/lesson';
import { along, leanedBack, roundedBack } from '@/form/lesson-kit';

const [KNEELING_ROPE, OVERHEAD_ROPE, PUSHDOWN_ROPE] = [kneelingLesson.rests.rope!, overheadLesson.rests.rope!, pushdownLesson.rests.rope!];
/** How deep a step that plays two whole reps is at this moment. */
const deepIn = (l: Parameters<typeof momentAt>[0], t: number) => (t < 2 * repSeconds(l) ? momentAt(l, t % repSeconds(l)).depth : 0);
type Own = (t: number) => Pose;
type Fault = { step: string; pose(own: Own, t: number, l: Lesson): Pose };

/** The bar moves by this much, with the hands if they hold it. */
function barBy(p: Pose, by: Vector3): Pose {
  p.at!.bar.add(by);
  if (!p.at!.free) for (const [k] of SIDES) p.arm[k].hand.add(by);
  return p;
}
/** The whole lifter and the bar move by this much. */
function allBy(p: Pose, by: Vector3): Pose {
  p.hip.add(by);
  p.at!.bar.add(by);
  for (const [k] of SIDES) { p.arm[k].hand.add(by); p.leg[k].ankle.add(by); p.leg[k].knee?.add(by); }
  return p;
}
/** How far through the way up a step is at this moment, 0 to 1, by the height of what rises; 0 on the way down. */
function rising(own: Own, t: number, seconds: number, height: (p: Pose) => number): number {
  const all = Array.from({ length: 61 }, (_, i) => height(own((seconds * i) / 60)));
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const [now, next] = [height(own(t)), height(own(t + 0.02))];
  return next > now ? (now - low) / (high - low) : 0;
}
/** The step slows down and stops this many seconds into its own movement, and never gets there. */
const stalled = (at: number): Fault['pose'] => (own, t) => own(at * (1 - Math.exp(-t / at)));
/** How deep one rep is at this moment of a step that plays it once. */
const deepRep = (l: Parameters<typeof momentAt>[0], t: number) => (t < repSeconds(l) ? momentAt(l, t).depth : 0);
const secondsOf = (l: Lesson, title: string) => l.steps.find((s) => s.title === title)!.seconds;

/** The chest tips further forward, with the bar and the hands. */
function tipped(p: Pose, degrees: number): Pose {
  const P0 = pitched(p.hip, p.pelvis);
  p.pelvis += degrees;
  p.chest += degrees;
  const P1 = pitched(p.hip, p.pelvis);
  const carry = (q: Vector3) => { const v = q.clone().sub(P0.o); return at(P1, v.dot(P0.x), v.dot(P0.y), v.dot(P0.z)); };
  for (const [k] of SIDES) p.arm[k].hand = carry(p.arm[k].hand);
  p.at!.bar = carry(p.at!.bar);
  return p;
}
/** The hips go up around the shoulders, which stay where they are, with the hands and the bar. */
function hipsUp(p: Pose, degrees: number): Pose {
  const shoulder = () => at(pitched(p.hip, p.pelvis), 0, 0.45, 0);
  const was = shoulder();
  p.pelvis += degrees;
  p.chest += degrees;
  p.hip.add(was.sub(shoulder()));
  return p;
}
/** A rep that runs out of effort: it slows from the start and stops after this many seconds' worth. */
const short = (step: string, worth: number): Fault => ({ step, pose: (own, t) => own(worth * (1 - Math.exp(-t / worth))) });
/** The handle of a cable, and the hands on it, move by this much. */
function handleBy(p: Pose, by: Vector3): Pose {
  for (const [k] of SIDES) if (p.arm[k].hand.distanceTo(p.at!.handle) < 0.06) p.arm[k].hand.add(by);
  for (const k of ['handle', 'handle top', 'one']) p.at![k]?.add(by);
  return p;
}
/** The handle stays this far below where it should be when the hands open at `rests`. */
const lowHandle = (step: string, much: number, rests: (l: Lesson) => number): Fault => ({ step, pose: (own, t, l) => {
  const p = own(t);
  const from = rests(l);
  const by = much * smooth((t - from + 1.1) / 1);
  for (const k of ['handle', 'handle top', 'one']) if (p.at![k]) p.at![k].y -= by;
  const near = 1 - smooth((t - from - 0.2) / 0.8);
  for (const [k] of SIDES) if (p.arm[k].hand.distanceTo(p.at!.handle) < 0.35) p.arm[k].hand.y -= by * near;
  return p;
} });
const stillOf = (title: string) => (l: Lesson) => l.steps.find((s) => s.title === title)!.still;

/** Hands off while the bar still hangs in the air: from this second on, the bar stays 5 cm above what should hold it. */
const floating = (step: string, from: number): Fault => ({ step, pose: (own, t) => barBy(own(t), V(0, 0.05 * smooth((t - from) / 0.9), 0)) });

/** Both dumbbells move by this much, out to each side, with the hands if they hold them. */
function pairBy(p: Pose, by: Vector3): Pose {
  for (const [k, s, name] of [['L', 1, 'left'], ['R', -1, 'right']] as const) {
    const move = by.clone().setX(s * by.x);
    p.at![name].add(move);
    p.at![`${name} end`].add(move);
    if (!p.at!.free) p.arm[k].hand.add(move);
  }
  return p;
}

/** The kettlebell moves by this much, with the hands if they hold it. */
function bellBy(p: Pose, by: Vector3): Pose {
  p.at!.grip.add(by);
  p.at!.way.add(by);
  if (!p.at!.free) for (const [k] of SIDES) p.arm[k].hand.add(by);
  return p;
}

/** The one dumbbell in the right hand moves by this much, and the elbow finds its own way. */
function rightBy(p: Pose, by: Vector3): Pose {
  p.arm.R.elbow = undefined;
  p.arm.R.pole = V(-0.35, 0.4, -1);
  p.arm.R.hand.add(by);
  for (const k of ['right', 'right end', 'dumbbell']) p.at![k].add(by);
  return p;
}
/** The shoulder pads move by this much, with the hands. */
function padsBy(p: Pose, by: Vector3): Pose {
  p.at!.yoke.add(by);
  if (!p.at!.free) for (const [k] of SIDES) p.arm[k].hand.add(by);
  return p;
}

const FAULTS: Record<string, Record<string, Fault>> = {
  'Barbell Back Squat': {
    // The hips shoot up and the chest is left behind.
    'hips-first': { step: 'Stand up', pose: (own, t, l) => tipped(own(t), 24 * Math.sin(Math.PI * rising(own, t, secondsOf(l, 'Stand up'), (p) => p.hip.y))) },
    // Put away with a step still to go: the bar never reaches the uprights.
    'short': { step: 'Put it back', pose: (own, t) => allBy(own(t), V(0, 0, -0.12 * smooth((t - 1.4) / 0.9))) },
    'floating': floating('If you get stuck', 2.2),
  },
  'Barbell Bench Press': {
    // The bar comes down toward the neck.
    'toward-the-neck': { step: 'Lower', pose: (own, t) => { const p = own(t); const high = own(0).at!.bar.y; return barBy(p, V(0, 0, -0.12 * smooth((high - p.at!.bar.y) / 0.38))); } },
    // Let go with the bar still in front of the hooks.
    'short': { step: 'Put it back', pose: (own, t) => barBy(own(t), V(0, 0, 0.08 * smooth((t - 0.8) / 1.4))) },
    'floating': floating('If you get stuck', 2.6),
  },
  'Barbell Close-Grip Bench Press': {
    // The bar comes down toward the neck.
    'toward-the-neck': { step: 'Lower', pose: (own, t) => { const p = own(t); const high = own(0).at!.bar.y; return barBy(p, V(0, 0, -0.12 * smooth((high - p.at!.bar.y) / 0.38))); } },
    // The rep ends with the arms still bent.
    'not-straight': { step: 'Press', pose: (own, t) => own(1.35 * (1 - Math.exp(-t / 1.35))) },
    'floating': floating('If you get stuck', 2.6),
  },
  'Dumbbell Skull Crusher': {
    // The weights come down in toward the face.
    'over-the-face': { step: 'Lower', pose: (own, t) => { const p = own(t); const high = own(0).at!.left.y; for (const [k] of SIDES) p.arm[k].elbow = undefined; for (const [k, s] of SIDES) p.arm[k].pole = V(s * 0.4, 1, 0.4); return pairBy(p, V(-0.1, 0.09, 0.03).multiplyScalar(smooth((high - p.at!.left.y) / 0.4))); } },
    // The upper arms swing forward, so it turns into a press.
    'arms-forward': { step: 'Straighten', pose: (own, t) => { const p = own(t); const u = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.4) / 2.4))) ** 2; for (const [k, s] of SIDES) { p.arm[k].elbow = undefined; p.arm[k].pole = V(s * 0.3, 0.2, 1); } return pairBy(p, V(0, -0.1, 0.2).multiplyScalar(u)); } },
    // The rep ends with the arms still bent.
    'not-straight': { step: 'Your turn', pose: (own, t) => { const p = own(t); return p.at!.left.y > own(1.4).at!.left.y && t > 2.9 ? own(2.9 + 0.75 * (1 - Math.exp(-(t - 2.9) / 0.75))) : p; } },
  },
  'Bodyweight Hanging Knee Raise': {
    // The thighs stop well below level.
    'too-low': { step: 'Raise your knees', pose: (own, t) => own(0.8 + 0.85 * (1 - Math.exp(-Math.max(0, t - 0.8) / 0.85))) },
    // The body swings forward and back during the lowering.
    'swinging': { step: 'Lower', pose: (own, t) => { const p = own(t); const X = V(1, 0, 0); const a = -13 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.6) / 3.2))) ** 2; const r = (a * Math.PI) / 180; const about = p.at!.bar; const turn = (v: Vector3) => v.sub(about).applyAxisAngle(X, r).add(about); turn(p.hip); p.pelvis += a; p.chest += a; for (const [k] of SIDES) { const g = p.leg[k]; turn(g.ankle); turn(g.knee!); g.toe.applyAxisAngle(X, r); g.sole!.applyAxisAngle(X, r); } return p; } },
  },
  'Barbell Deadlift': {
    'hips-first': { step: 'Push the floor away', pose: (own, t, l) => hipsUp(own(t), 15 * Math.sin(Math.PI * rising(own, t, secondsOf(l, 'Push the floor away'), (p) => p.at!.bar.y))) },
    // The rep ends before the hips and knees are straight.
    'not-tall': { step: 'Stand tall', pose: (own, t) => own(0.95 * (1 - Math.exp(-t / 0.95))) },
    'floating': floating('If it’s too heavy', 2.3),
  },
  'Barbell Overhead Press': {
    // The knees give the bar a push.
    'knee-push': { step: 'Press', pose: (own, t) => { const p = own(t); const by = V(0, -0.07 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 3.1) / 0.9))) ** 2, 0); p.hip.add(by); return barBy(p, by); } },
    // The bar ends in front of the head instead of over the feet.
    'in-front': { step: 'Finish overhead', pose: (own, t) => barBy(own(t), V(0, -0.035, 0.16).multiplyScalar(smooth(t / 1.7))) },
    'short': { step: 'Put it back', pose: (own, t) => allBy(own(t), V(0, 0, -0.12 * smooth((t - 1.2) / 0.9))) },
  },
  'Barbell Hip Thrust': {
    // The rep ends with the hips still well below the knees and shoulders.
    'not-level': { step: 'Check the top', pose: (own, t, l) => { const up = l.steps.find((s) => s.title === 'Lift your hips')!; const all = Array.from({ length: 121 }, (_, i) => up.pose((up.seconds * i) / 120)); const top = own(t).hip.y; return all.reduce((a, b) => (Math.abs(b.hip.y - (top - 0.09)) < Math.abs(a.hip.y - (top - 0.09)) ? b : a)); } },
    // The feet stay far out, so the shins never stand upright.
    'feet-far': { step: 'Your turn', pose: (own, t) => { const p = own(t); for (const [k] of SIDES) { p.leg[k].ankle.z += 0.13; p.leg[k].knee = undefined; } return p; } },
    'floating': floating('Done or stuck', 5.2),
  },
  'Cable Seated Row': {
    // The handle stops well short of the stomach.
    'too-short': { step: 'Pull', pose: (own, t) => own(1.25 * (1 - Math.exp(-t / 1.25))) },
    // The trunk leans back with every pull.
    'leaning': { step: 'Your turn', pose: (own, t) => { const p = own(t); const far = own(0).at!.handle.z; const d = Math.min(1, Math.max(0, (far - p.at!.handle.z) / 0.42)); const q = rowing(d, -2 - 17 * smooth(d)); return { ...q, at: { ...q.at, bar: q.at!.handle.clone(), sat: V(0, 0, 0) } }; } },
    // Let go with the weights still in the air.
    'floating': { step: 'Put it back', pose: (own, t) => { const p = own(t); const by = V(0, 0, -0.07 * smooth((t - 1.4) / 1)); p.at!.handle.add(by); return barBy(p, by); } },
  },
  'Dumbbell One-Arm Row': {
    // The dumbbell comes up to the chest instead of the waist.
    'to-the-chest': { step: 'Pull', pose: (own, t) => { const p = own(t); return rightBy(p, V(-0.02, -0.02, 0.15).multiplyScalar(smooth((p.at!.right.y - own(0).at!.right.y) / 0.25))); } },
    // The arm never gets straight at the bottom.
    'not-straight': { step: 'Lower', pose: (own, t) => own(1.75 * (1 - Math.exp(-t / 1.75))) },
    // The chest turns away from the floor with each pull.
    'twisting': { step: 'Your turn', pose: (own, t) => { const p = own(t); const was = skeleton(p).UR.o; p.twist = 27 * smooth((p.at!.right.y - own(0).at!.right.y) / 0.3); const by = skeleton(p).UR.o.clone().sub(was); p.arm.R.hand.add(by); p.arm.R.elbow!.add(by); for (const k of ['right', 'right end', 'dumbbell']) p.at![k].add(by); return p; } },
  },
  'Pin Machine Leg Extension': {
    // The rep stops well short of straight.
    'halfway': { step: 'Straighten', pose: (own, t) => own(1.55 * (1 - Math.exp(-t / 1.55))) },
    // The hips come up off the seat with each rep.
    'hips-up': { step: 'Your turn', pose: (own, t) => { const p = own(t); const u = smooth((p.at!.turn.x * 100 - 5) / 60); const { knee } = p.leg.L; p.hip.y += 0.06 * u; p.hip.z = knee!.z - Math.sqrt(LEN.thigh ** 2 - (p.hip.y - knee!.y) ** 2); p.pelvis -= 11 * u; for (const [k, s] of SIDES) { p.arm[k].elbow = undefined; p.arm[k].pole = V(s * 0.5, 0, -1); } return p; } },
  },
  'Pin Machine Seated Leg Curl': {
    // The rep stops well short of square.
    'halfway': { step: 'Curl', pose: (own, t) => own(1.55 * (1 - Math.exp(-t / 1.55))) },
    // The back arches with each rep.
    'arching': { step: 'Your turn', pose: (own, t) => { const p = own(t); const u = smooth((60 - p.at!.turn.x * 100) / 55); p.pelvis += 19 * u; p.chest -= 8 * u; for (const [k, s] of SIDES) { p.arm[k].elbow = undefined; p.arm[k].pole = V(s * 0.5, 0, -1); } return p; } },
  },
  'Cable Standing Fly': {
    // The elbows straighten on the way in, like a press.
    'pressing': { step: 'Bring together', pose: (own, t) => { const p = own(t); const F = skeleton(p); const u = 1 - smooth((t - 0.5) / 1.5); for (const [k, , name] of [['L', 1, 'left'], ['R', -1, 'right']] as const) { const by = F[`U${k}`].o.clone().sub(p.arm[k].hand).multiplyScalar(0.3 * u); for (const v of [p.arm[k].hand, p.at![name], p.at![`${name} end`]]) v.add(by); } return p; } },
    // The hands go far behind the chest.
    'too-far': { step: 'Open', pose: (own, t) => { const p = own(t); const F = skeleton(p); const a = 0.5 * smooth((t - 1.2) / 1.6); for (const [k, s, name] of [['L', 1, 'left'], ['R', -1, 'right']] as const) { const sh = F[`U${k}`].o; for (const v of [p.arm[k].hand, p.at![name], p.at![`${name} end`]]) v.sub(sh).applyAxisAngle(V(0, 1, 0), s * a).add(sh); } return p; } },
  },
  'Pin Machine Seated Calf Raise': {
    // The heels stop halfway up.
    'too-low': { step: 'Raise', pose: (own, t) => own(1.28 * (1 - Math.exp(-t / 1.28))) },
    // The trunk rocks back with every rep.
    'rocking': { step: 'Your turn', pose: (own, t) => { const p = own(t); const low = own(0).at!.pad.y; const u = smooth((p.at!.pad.y - low) / 0.05); p.pelvis -= 17 * u; p.chest -= 17 * u; for (const [k] of SIDES) { const a = p.arm[k]; a.pole = V(k === 'L' ? 0.6 : -0.6, -1, -0.2); a.elbow = undefined; } return p; } },
  },
  'Cable Kneeling Crunch': {
    // The back hardly rounds: the curl stops a third of the way down.
    'too-short': { step: 'Curl down', pose: (own, t) => own(1.15 * (1 - Math.exp(-t / 1.15))) },
    // The hips go back to the heels with every rep.
    'sitting-back': { step: 'Your turn', pose: (own, t) => { const p = own(t); const d = Math.min(1, Math.max(0, (p.pelvis - 20) / 11)); return holdingRope(KNEELING_ROPE, { ...kneeling(p.pelvis, p.chest - 14 * d, p.head - 14 * d, SIT + 28 * smooth(d)), at: { sat: V(0, 0, 0) } }); } },
  },
  'Cable Overhead Triceps Extension': {
    // The arms never get straight.
    'not-straight': { step: 'Extend', pose: (own, t) => own(1.3 * (1 - Math.exp(-t / 1.3))) },
    // The elbows drop forward with every rep.
    'elbows-drop': { step: 'Your turn', pose: (own, t) => { const p = own(t); const d = Math.min(1, Math.max(0, (p.arm.L.hand.z + 0.072) / 0.45)); return holdingRope(OVERHEAD_ROPE, { ...extending(t < 2 * repSeconds(overhead) ? momentAt(overhead, t % repSeconds(overhead)).depth : 0, 0, 30 * smooth(d)), at: { sat: V(0, 0, 0) } }); } },
  },
  'Cable Rope Pushdown': {
    // The arms never get straight.
    'not-straight': { step: 'Push down', pose: (own, t) => own(1.4 * (1 - Math.exp(-t / 1.4))) },
    // The elbows come forward with the rope between reps.
    'elbows-drift': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(pushdown, t); return holdingRope(PUSHDOWN_ROPE, pushing(d, 32 * smooth(t / 0.8) * (1 - smooth(d)))); } },
  },
  'Barbell Curl': {
    // The bar stops halfway down.
    'not-low': { step: 'Lower', pose: (own, t) => own(1.6 * (1 - Math.exp(-t / 1.6))) },
    // The elbows swing forward with every rep.
    'elbows-forward': { step: 'Your turn', pose: (own, t) => { const p = own(t); const F = skeleton(p); const a = -0.6 * smooth(deepIn(curl, t)); for (const [k] of SIDES) { const sh = F[`U${k}`].o; for (const v of [p.arm[k].elbow!, p.arm[k].hand]) v.sub(sh).applyAxisAngle(V(1, 0, 0), a).add(sh); p.arm[k].over?.applyAxisAngle(V(1, 0, 0), a); } p.at!.bar = p.arm.L.hand.clone().setX(0); return p; } },
  },
  'Cable Face Pull': {
    // The hands end level with the chest instead of the face.
    'too-low': { step: 'Your turn', pose: (own, t) => { const p = own(t); const by = V(0, -0.2 * smooth(deepIn(facePull, t)), 0); for (const [k] of SIDES) p.arm[k].hand.add(by); for (const k of ['left', 'left end', 'right', 'right end']) p.at![k].add(by); return p; } },
    // The arms never reach long again.
    'not-back': short('Return', 1.5),
  },
  'Cable Pallof Press': {
    // The arms stop halfway out.
    'short': short('Press out', 1.3),
    // The cable turns the chest and the hands toward the machine with every rep.
    'pulled-across': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(practice, t); return otherSide(pallofLesson.rests.wide!, pallofRep(d, 22 * smooth(d))); } },
    // Let go with the weights still in the air.
    'floating': lowHandle('Switch sides', 0.09, stillOf('Switch sides')),
  },
  'Cable Woodchop': {
    // The chop stops halfway down.
    'short': short('Chop down', 1.3),
    // The elbows fold in the middle of every rep.
    'elbows-bent': { step: 'Your turn', pose: (own, t) => { const p = own(t); const F = skeleton(p); return handleBy(p, at(F.C, 0, 0.16, 0.1).sub(p.at!.handle).setLength(0.2 * Math.sin(Math.PI * deepIn(chop, t)))); } },
    // Let go with the weights still in the air.
    'floating': lowHandle('Switch sides', 0.12, (l) => stillOf('Switch sides')(l) + 0.3),
  },
  'Pin Machine Hip Abduction': {
    // The knees stop well short of wide.
    'short': short('Press out', 1.2),
    // The knees drop back together in less than a second.
    'dropped': { step: 'Return', pose: (own, t) => own(t < 0.4 ? t : 0.4 + (t - 0.4) * 3.2) },
    // The trunk rocks forward off the pad with every rep.
    'rocking': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(abduction, t); return apart(d, lerp(-12, 8, smooth(d))); } },
  },
  'Pin Machine Hip Adduction': {
    // The knees stop well short of together.
    'short': short('Squeeze in', 1.2),
    // The pads fly apart in less than a second.
    'dropped': { step: 'Return', pose: (own, t) => own(t < 0.4 ? t : 0.4 + (t - 0.4) * 3.2) },
    // The trunk rocks forward off the pad with every rep.
    'rocking': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(adduction, t); return together(d, lerp(-12, 8, smooth(d))); } },
  },
  'Pin Machine Preacher Curl': {
    // The handles stop well short of the top.
    'short': short('Curl', 1.35),
    // They stop halfway down.
    'not-low': short('Lower', 1.6),
    // The body leans back and the upper arms leave the pad with every rep.
    'arms-lift': { step: 'Your turn', pose: (own, t) => (t < 2 * repSeconds(preacher) ? leant(deepIn(preacher, t), 0.55 * smooth((deepIn(preacher, t) - 0.35) / 0.65)) : own(t)) },
  },
  'Dumbbell Hammer Curl': {
    // The dumbbells stop well short of the top.
    'short': short('Curl', 1.2),
    // They stop halfway down.
    'not-low': short('Lower', 1.35),
    // The palms turn up with every rep.
    'palms-up': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(hammer, t); return turned(d, 75 * smooth(d)); } },
  },
  'Dumbbell Incline Curl': {
    // The dumbbells stop well short of the top.
    'short': short('Curl', 1.2),
    // They stop halfway down.
    'not-low': short('Lower', 1.45),
    // The elbows swing forward with every rep.
    'elbows-forward': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(incline, t); return swung(d, 0.75 * smooth(d)); } },
  },
  'Dumbbell Lateral Raise': {
    // The arms stop well below the shoulders.
    'too-low': short('Raise', 1.2),
    // They stop halfway down.
    'not-low': short('Lower', 1.5),
    // The body leans back with every rep.
    'leaning': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(lateral, t); return thrown(d, 0.75 * smooth(d)); } },
  },
  'Dumbbell Wrist Curl': {
    // The knuckles stop level with the wrists.
    'short': short('Curl', 1.15),
    // The hands stop well above the bottom.
    'not-low': short('Lower', 1.35),
    // The forearms come up off the thighs with every rep.
    'forearms-up': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(wrist, t); return wristRep(d, 0.1 * smooth(d)); } },
  },
  'Barbell Reverse Curl': {
    // The bar stops halfway down.
    'not-low': short('Lower', 1.35),
    // The wrists bend with every rep.
    'wrists-bent': { step: 'Your turn', pose: (_own, t) => { const d = deepIn(reverse, t); return bent(d, 45 * smooth(d * 1.6)); } },
  },
  'Bodyweight Push-Up': {
    // The rep stops well above level.
    'too-shallow': { step: 'Your turn', pose: (own, t) => (t < 2 * repSeconds(pushUp) ? sagging(0.45 * deepIn(pushUp, t), 0) : own(t)) },
    // The elbows point straight out to the sides.
    'elbows-out': { step: 'Push up', pose: (own, t) => { const p = own(t); for (const [k, s] of SIDES) p.arm[k].pole = V(s, 0.35, 0.1); return p; } },
    // The hips rise out of the line.
    'hips-high': { step: 'Your turn', pose: (own, t) => (t < 2 * repSeconds(pushUp) ? sagging(deepIn(pushUp, t), -0.9 * smooth(t / 1) * (1 - smooth((t - 2 * repSeconds(pushUp) + 0.9) / 0.9))) : own(t)) },
  },
  'Pin Machine Standing Calf Raise': {
    // The heels stop halfway up.
    'halfway': { step: 'Raise', pose: (own, t) => own(1.2 * (1 - Math.exp(-t / 1.2))) },
    // The knees bend as the heels come up.
    'knees-bend': { step: 'Your turn', pose: (own, t) => { const p = own(t); const by = V(0, -0.055 * smooth((p.at!.yoke.y - own(0).at!.yoke.y) / 0.07), 0); p.hip.add(by); return padsBy(p, by); } },
    // Out from under the pads with the weights still up.
    'floating': { step: 'Get out', pose: (own, t) => padsBy(own(t), V(0, 0.07 * smooth((t - 1.2) / 1), 0)) },
  },
  'Cable Lat Pulldown': {
    // The bar stops in front of the face.
    'too-high': { step: 'Pull down', pose: (own, t) => own(1.5 * (1 - Math.exp(-t / 1.5))) },
    // The trunk leans back with every pull.
    'leaning': { step: 'Your turn', pose: (own, t) => { const once = repSeconds(pulldown); const p = own(t); if (t >= once * 2) return p; const q = pulling(momentAt(pulldown, t % once).depth, 17 * smooth(momentAt(pulldown, t % once).depth)); q.at = { ...q.at, top: p.at!.top, sat: p.at!.sat }; return q; } },
    // Let go with the weights still in the air.
    'floating': { step: 'Put it back', pose: (own, t) => barBy(own(t), V(0, -0.09 * smooth((t - 1.2) / 1.2), 0)) },
  },
  'Dumbbell Incline Press': {
    // The forearms tip outward at the bottom.
    'wrists-out': { step: 'Lower', pose: (own, t) => { const p = own(t); const high = own(0).at!.left.y; return pairBy(p, V(0.11 * smooth((high - p.at!.left.y) / 0.3), 0, 0)); } },
    // The rep ends with the arms still bent.
    'not-straight': { step: 'Press', pose: (own, t) => own(1.35 * (1 - Math.exp(-t / 1.35))) },
    // The hips leave the seat on the way up.
    'hips-up': { step: 'Your turn', pose: (own, t, l) => { const p = own(t); const base = () => at(pitched(p.hip, p.pelvis), 0, 0.22, -0.01); const was = base(); p.pelvis -= 22 * Math.sin(Math.PI * rising(own, t, secondsOf(l, 'Your turn'), (q) => q.at!.left.y)) ** 2; p.hip.add(was.sub(base())); return p; } },
  },
  'Dumbbell Bench Press': {
    // The forearms tip outward at the bottom.
    'wrists-out': { step: 'Lower', pose: (own, t) => { const p = own(t); const high = own(0).at!.left.y; return pairBy(p, V(0.11 * smooth((high - p.at!.left.y) / 0.36), 0, 0)); } },
    // The rep ends with the arms still bent.
    'not-straight': { step: 'Press', pose: (own, t) => own(1.35 * (1 - Math.exp(-t / 1.35))) },
    // They come down toward the face.
    'toward-the-face': { step: 'Your turn', pose: (own, t) => { const p = own(t); const high = own(0).at!.left.y; return pairBy(p, V(0, 0, -0.13 * smooth((high - p.at!.left.y) / 0.36))); } },
  },
  'Dumbbell Bulgarian Split Squat': {
    // The heel of the front foot comes up at the bottom.
    'heel-up': { step: 'Lower', pose: (own, t) => { const p = own(t); const g = p.leg.L; const up = 0.055 * smooth((own(0).hip.y - p.hip.y) / 0.36); g.ankle.add(V(0, up, up * 0.35)); g.toe = g.toe.clone().add(V(0, -up * 6, 0)).normalize(); g.sole = undefined; g.knee = undefined; return p; } },
    // The dumbbells swing forward instead of hanging straight down.
    'swinging': { step: 'Stand up', pose: (own, t, l) => pairBy(own(t), V(0, 0.035, 0.17).multiplyScalar(Math.sin(Math.PI * rising(own, t, secondsOf(l, 'Stand up'), (p) => p.hip.y)))) },
    // Let go with the dumbbells still in the air.
    'floating': { step: 'If you get stuck', pose: (own, t) => { const p = own(t); const by = V(0, 0.06 * smooth((t - 4.4) / 0.6), 0); pairBy(p, by); return p; } },
  },
  'Barbell Romanian Deadlift': {
    // The bar drifts out in front instead of staying close to the legs.
    'bar-away': { step: 'Hips back', pose: (own, t) => { const p = own(t); const high = own(0).at!.bar.y; return barBy(p, V(0, 0.02, 0.13).multiplyScalar(smooth((high - p.at!.bar.y) / 0.3))); } },
    // Put away with a step still to go: the bar never reaches the uprights.
    'short': { step: 'Put it back', pose: (own, t) => allBy(own(t), V(0, 0, -0.12 * smooth((t - 1.2) / 0.9))) },
    'floating': floating('If you get stuck', 3.3),
  },
  'Barbell Bent-Over Row': {
    // The bar comes up to the chest instead of the stomach.
    'to-the-chest': { step: 'Pull', pose: (own, t) => { const p = own(t); const low = own(0).at!.bar.y; return barBy(p, V(0, -0.01, 0.13).multiplyScalar(smooth((p.at!.bar.y - low) / 0.3))); } },
    // Put away with a step still to go: the bar never reaches the uprights.
    'short': { step: 'Put it back', pose: (own, t) => allBy(own(t), V(0, 0, -0.12 * smooth((t - 1.2) / 0.9))) },
    'floating': floating('If you get stuck', 3),
  },
  'Kettlebell Swing': {
    // The back rounds as the bell goes between the legs.
    'round-back': { step: 'Swing it back', pose: (own, t) => roundedBack(own(t), 34 * smooth((t - 0.9) / 1.1)) },
    // The rep ends leaning back instead of standing tall.
    'leaning-back': { step: 'Snap your hips', pose: (own, t) => { const p = own(t); const was = p.arm.L.hand.clone(); leanedBack(p, 0.8 * smooth((t - 1.2) / 0.9)); const by = p.arm.L.hand.clone().sub(was); p.at!.grip.add(by); p.at!.way.add(by); return p; } },
    // Let go with the bell still in the air.
    'floating': { step: 'Set it down', pose: (own, t) => bellBy(own(t), V(0, 0.06 * smooth((t - 2.6) / 0.8), 0)) },
  },
  'Bodyweight Dip': {
    // The rep stops well above level.
    'too-shallow': { step: 'Lower', pose: (own, t) => own(2.1 * (1 - Math.exp(-t / 2.1))) },
    // The legs swing under the body during the rep.
    'swinging': { step: 'Your turn', pose: (own, t) => { const p = own(t); const a = -0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.8) / 4.2))) ** 2; for (const [k, s] of SIDES) { const g = p.leg[k]; const hip = at(pitched(p.hip, p.pelvis), s * 0.09, 0, 0); const X = V(1, 0, 0); for (const v of [g.knee, g.ankle]) v?.sub(hip).applyAxisAngle(X, a).add(hip); g.toe = g.toe.clone().applyAxisAngle(X, a); g.sole = g.sole?.clone().applyAxisAngle(X, a); } return p; } },
  },
  'Bodyweight Pull-Up': {
    // The rep ends with the chin still under the bar.
    'not-over': { step: 'Pull up', pose: (own, t) => own(1.85 * (1 - Math.exp(-t / 1.85))) },
    // The arms never get long at the bottom.
    'not-long': { step: 'Lower', pose: (own, t) => own(2.15 * (1 - Math.exp(-t / 2.15))) },
  },
  'Dumbbell Shoulder Press': {
    // The rep ends with the arms still bent.
    'not-straight': { step: 'Press', pose: (own, t) => own(1.5 * (1 - Math.exp(-t / 1.5))) },
    // The forearms tip outward at the bottom.
    'wrists-out': { step: 'Lower', pose: (own, t) => { const p = own(t); const high = own(0).at!.left.y; return pairBy(p, V(0.1 * smooth((high - p.at!.left.y) / 0.45), 0, 0)); } },
    // They end in front of the head instead of over the shoulders.
    'in-front': { step: 'Your turn', pose: (own, t) => { const p = own(t); const low = own(0).at!.left.y; return pairBy(p, V(0, -0.045, 0.17).multiplyScalar(smooth((p.at!.left.y - low) / 0.48))); } },
  },
  'Plate-Loaded Machine Angled Leg Press': {
    // The heels come off the plate at the bottom.
    'heels-up': { step: 'Lower', pose: (own, t) => { const p = own(t); const up = smooth((own(0).at!.plate.y - p.at!.plate.y) / 0.2); for (const [k] of SIDES) { const g = p.leg[k]; const toe = g.toe.clone(); g.toe.addScaledVector(FACE, -0.45 * up).normalize(); g.sole!.addScaledVector(toe, 0.45 * up).normalize(); g.ankle.addScaledVector(FACE, 0.05 * up); } return p; } },
    // The knees fall in toward each other on the way down.
    'knees-in': { step: 'Your turn', pose: (own, t) => { const p = own(t); const u = smooth((own(0).at!.plate.y - p.at!.plate.y) / 0.2); for (const [k, s] of SIDES) p.leg[k].pole!.add(V(-s * 0.55 * u, 0, 0)); return p; } },
  },
  'Bodyweight Nordic Curl': {
    // The hips fold on the way down.
    'hips-fold': { step: 'Lower', pose: (_own, t) => { const [lean, fold] = along([[0.4, 0, 0], [5, 40, 46]], t); return nordic(lean, fold); } },
    // The hands never reach the floor.
    'no-hands': { step: 'Catch yourself', pose: (own, t) => { const p = own(t); for (const [k] of SIDES) p.arm[k].hand.y += 0.1 * smooth((t - 0.9) / 0.9); return p; } },
    'short': { step: 'Push back up', pose: stalled(1.5) },
  },
  'Bodyweight Reverse Nordic Curl': {
    // The back arches instead of the body leaning in one piece.
    'arched': { step: 'Lean back', pose: (_own, t) => { const [u] = along([[0.5, 0], [3.5, 1]], t); return reverseNordic(24 * u, 0, 34 * u); } },
    // The hips drop back toward the heels.
    'hips-fold': { step: 'Lean back', pose: (_own, t) => { const [u] = along([[0.5, 0], [3.5, 1]], t); return reverseNordic(38 * u, 46 * u); } },
    'short': { step: 'Come up', pose: stalled(1.3) },
  },
  'Bodyweight Sissy Squat': {
    // The hips go back and the chest comes forward.
    'hips-back': { step: 'Lower', pose: (_own, t) => sissyBy(along([[0.5, 0, 3, 3, -3], [3.1, 24, 38, 36, 20]], t)) },
    'too-shallow': { step: 'Lower', pose: stalled(1.5) },
    'short': { step: 'Stand up', pose: stalled(1.15) },
  },
  'Bodyweight Dead Bug': {
    // The lower back comes up off the mat as the limbs go out.
    'back-up': { step: 'Reach', pose: (_own, t) => { const [u] = along([[0.4, 0], [2.8, 1]], t); return bugOut(u, u); } },
    // The arm and the leg of the same side go out together.
    'same-side': { step: 'Reach', pose: (_own, t) => { const [u] = along([[0.4, 0], [2.8, 1]], t); const p = lying({ L: toward(HOME, OUT, u), R: HOME }); p.at = { ...p.at, sat: V(0, 0, 0) }; return p; } },
  },
  'Barbell Good Morning': {
    // The back rounds on the way down.
    'round-back': { step: 'Hips back', pose: (own, t) => rounded(own(t), 32 * smooth((t - 0.8) / 2.2)) },
    // Put away with a step still to go: the bar never reaches the uprights.
    'short': { step: 'Put it back', pose: (own, t) => allBy(own(t), V(0, 0, -0.12 * smooth((t - 1.2) / 0.9))) },
    'floating': floating('If you get stuck', 3.3),
  },
  'Dumbbell Single-Leg Romanian Deadlift': {
    // The dumbbells swing out in front of the leg.
    'bells-away': { step: 'Hips back', pose: (own, t) => pairBy(own(t), V(0, 0.07, 0.22).multiplyScalar(along([[0.5, 0], [3.4, 1]], t)[0])) },
    // The free hip turns up and open.
    'hip-open': { step: 'Your turn', pose: (_own, t) => { const d = deepRep(hingeOne, t); return tippedOne(d, 38 * d); } },
    'short': { step: 'Stand up', pose: stalled(1.3) },
  },
  'Cable Pull-Through': {
    // The knees bend and the hips drop instead of going back.
    'squatting': { step: 'Hips back', pose: (_own, t) => { const s = through(0); return pullThrough(along([[0.4, s.shin, s.thigh, s.lean, s.arms], [3, 26, 52, 30, 12]], t)); } },
    // The arms heave the rope up in front.
    'arms-pull': { step: 'Hips forward', pose: (_own, t) => { const [a, b] = [through(1), through(0)]; return pullThrough(along([[0.4, a.shin, a.thigh, a.lean, a.arms], [2.1, b.shin, b.thigh, b.lean, -62]], t)); } },
    'short': { step: 'Hips forward', pose: stalled(1.15) },
  },
  'Cable Bayesian Curl': {
    // The elbow comes forward with the hand.
    'elbow-forward': { step: 'Curl', pose: (_own, t) => { const [d] = along([[0.4, 0], [2, 1]], t); return bayesian(d, 42 * d); } },
    // The arm never gets long.
    'short': { step: 'Lower', pose: stalled(1.5) },
    // The body tips forward to help.
    'leaning': { step: 'Your turn', pose: (_own, t) => { const d = deepRep(bayesianLift, t); return bayesian(d, 0, 20 * d); } },
  },
  'Dumbbell Zottman Curl': {
    // Lowered with the thumbs up: the turn was only half made.
    'half-turn': { step: 'Turn at the top', pose: (_own, t) => { const [palms] = along([[0.9, PALMS_UP], [2.5, 0]], t); return zottman(1, palms); } },
    // The palms turn back up while the dumbbells come down.
    'turns-early': { step: 'Lower, palms down', pose: (_own, t) => { const [up, palms] = along([[0.4, 1, PALMS_DOWN], [3.2, 0, PALMS_UP]], t); return zottman(up, palms); } },
    'short': { step: 'Curl, palms up', pose: stalled(1.3) },
  },
  'Barbell Seal Row': {
    // The chest leaves the pad.
    'chest-up': { step: 'Pull', pose: (_own, t) => { const [d, by] = along([[0.4, 0, 0], [1.2, 0.5, 4], [1.9, 1, 22]], t); return sealRow(d, by); } },
    'too-low': { step: 'Your turn', pose: (_own, t) => sealRow(0.5 * deepRep(sealLift, t)) },
    'floating': floating('Done or stuck', 1.4),
  },
};
export const faultsOf = (l: Lesson): string[] => Object.keys(FAULTS[l.name] ?? {});
/** The steps to film twice: every one a fault can be in, and the one before. */
export const filmed = (l: Lesson): [number, number] => { const i = Object.values(FAULTS[l.name]).map((f) => l.steps.findIndex((s) => s.title === f.step)); return [Math.max(0, Math.min(...i) - 1), Math.max(...i) + 1]; };
export function spoiled(l: Lesson, fault: string): Lesson {
  const f = FAULTS[l.name]?.[fault];
  if (!f || !l.steps.some((s) => s.title === f.step)) throw new Error(`${l.name} has no fault called ${fault}`);
  return { ...l, steps: l.steps.map((s) => (s.title === f.step ? { ...s, pose: (t: number) => f.pose(s.pose, t, l) } : s)) };
}
