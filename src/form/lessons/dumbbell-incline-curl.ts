import { SIDES, V, at, lerp, pitched, type Frames, type Pose } from '../figure';
import { beforeBench } from '../floor-bells';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bodyOf, moving as move, outer, withBells, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { BODY, RISE, lift as curl } from '../lifts/dumbbell-incline-curl';
import { armBy, curling } from '../stand';
import { lyingGirdle, shoulderAt } from '../bench';
import { BACK_FOOT, ON_THIGHS, SEATED, SITTING_DOWN, STANDING, SWINGING, onBack, tiltBench } from '../tilt-bench';

/** Where the left dumbbell waits: outside the foot of someone standing one step clear of the seat. */
const ON_FLOOR = V(0.372, BELL_FLOOR, 0.82);
const { settingUp, pinAt: LOCK, gear } = tiltBench(RISE, { hip: [0.89, -1.17], lean: 20, neck: 6 }, { hip: [0.885, -1.155], lean: 26, neck: 2 }, ON_FLOOR);
/** The rep itself, arms hanging (0) to curled (1). */
const rep = (d: number): Pose => withBells({ ...curl.pose(d), at: { sat: V(0, 0, 0) } });
const START = curl.pose(0);
const { getting, GOT } = beforeBench(STANDING, START, { spot: ON_FLOOR, hang: 0.34, low: 0.38, clear: 0.31 });
function moving(keys: Keys, t: number, sat = true): Pose {
  const p = move(keys, t, START);
  if (sat) p.at = { sat: V(0, 0, 0) };
  return withBells(p);
}

// ---- standing in front of the seat, sitting, leaning back with the dumbbells on the thighs, then letting them hang
const SIT: Keys = [[0.2, STANDING], [1.2, SITTING_DOWN], [2.2, SEATED], [2.4, SEATED], [3.2, SWINGING], [4, ON_THIGHS]];
const LEANT: Body = { ...ON_THIGHS, hip: [BODY.hip.y, BODY.hip.z], lean: BODY.pelvis, bend: BODY.chest - BODY.pelvis, neck: BODY.head, hand: V(0.225, 0.772, 0.2), elbow: V(0.6, -1, -0.3) };
const HUNG: Body = { ...bodyOf(START), thumb: START.arm.L.thumb!.clone() };
/** Past the outside of the thigh. */
const PASSING: Body = { ...LEANT, hand: V(0.42, 0.62, 0.02), elbow: V(0.7, -0.4, -0.7), thumb: V(0, 0.75, 0.66), girdle: V(...lyingGirdle).multiplyScalar(0.5) };
/** Hanging with the palms still facing in. */
const FACING_IN: Body = { ...HUNG, hand: HUNG.hand.clone().add(V(0.01, 0.01, 0)), thumb: V(0, 0.15, 1), back: V(1, 0, 0) };
const LETTING: Keys = [[0.3, LEANT], [1.3, PASSING], [2.3, FACING_IN], [2.5, FACING_IN], [3.6, HUNG]];
const LET = 3.6;
const LEANING: Keys = [[0.4, ON_THIGHS], [2.6, LEANT]];
const letting = (t: number) => (t >= LET ? rep(0) : moving(LETTING, t));

// ---- what each step plays
const up = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const down = (t: number) => rep(along([[0.1, 1], [2.7, 0]], t)[0]);
/** The elbows swinging forward and up to finish; then a clean rep. */
function swinging(t: number): Pose {
  const [d, much] = along([[0.3, 0, 0], [2, 1, 1], [2.7, 1, 1], [4.4, 0, 0], [4.7, 0, 0], [6.3, 1, 0], [6.7, 1, 0], [9, 0, 0]], t);
  return swung(d, much);
}
/** A moment of the rep with the elbows swung forward by this much, 0 to 1. */
export function swung(d: number, much: number): Pose {
  if (!much) return rep(d);
  const p = curl.pose(d);
  for (const [k, s] of SIDES) {
    const o = { forward: lerp(lerp(-3, 3, d), 52, much), out: 15, elbow: lerp(168, 46, d), handOut: lerp(14, 20, d) + 6 * Math.sin(Math.PI * d) };
    const a = armBy(shoulderAt(s, BODY), s, o);
    const fore = a.hand.clone().sub(a.elbow).normalize();
    p.arm[k] = { ...p.arm[k], ...a, thumb: V(s, 0, 0).addScaledVector(fore, -s * fore.x).normalize(), over: curling(o).negate() };
  }
  p.at = { sat: V(0, 0, 0) };
  return withBells(p);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.3, 0.5], [2, 0.44], [4, 0]], t)[0]);
/** Back up to the thighs, forward to sit, up to standing, one step clear of the seat, and down to the floor. */
const UP_AGAIN = 2.6;
const STOOD_UP = UP_AGAIN + 1.4 + 3.1;
const finishing = (t: number): Pose => {
  if (t < UP_AGAIN) return letting(LET - 0.2 - (t / UP_AGAIN) * 3.1);
  if (t < UP_AGAIN + 1.4) return moving(LEANING, 2.6 - ((t - UP_AGAIN) / 1.4) * 2.2);
  if (t >= STOOD_UP) return getting(Math.max(1.5, GOT - (t - STOOD_UP) * 1.1));
  const back = 4 - ((t - UP_AGAIN - 1.4) / 3.1) * 3.8;
  return moving(SIT, back, back > 2.2);
};

const once = repSeconds(curl);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 6, dist: 3.4, at: [0, 0.74, -0.12] };
const ROOM: View = { az: 74, el: 10, dist: 4.5, at: [0, 0.82, 0.05] };
const GRIP: View = { az: -38, el: 18, dist: 1.5, at: [0.2, 0.72, 0.42] };
/** Along the back pad, from its foot. */
const pad = (u: number) => BACK_FOOT.clone().setX(0.145).addScaledVector(pitched(V(0, 0, 0), RISE - 90).y, u).add(V(0, 0.016, 0));
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, 0.36), outer(F.AL.o, 0.36)] });
/** The way the hand goes as the elbow bends. */
const tangent = (F: Frames) => { const r = F.WL.o.clone().sub(F.AL.o); return V(0, r.z, -r.y).normalize(); };

export const lesson: Lesson = {
  name: curl.name,
  lift: { ...curl, gear },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set the bench', text: 'Raise the back to about 55 degrees and lock it. Push down to test it. Clear the floor.',
      seconds: 6.7, still: 3.8, view: { ...SIDE, az: 68, el: 10, dist: 4.9, at: [0, 0.82, -0.3] }, pose: settingUp,
      marks: (_rig, t) => [...(t > 2.2 ? [{ line: [pad(0), pad(0).add(V(0, 0, -0.62))], dash: true }, { line: [pad(0), pad(0.72)], label: 'About 55 degrees', up: 40 }] : []), ...(t > 3.2 ? [{ dot: LOCK.clone().setX(0.13), label: 'Locked', side: 1 as const, dy: 60 }] : t > 2.3 ? [{ dot: LOCK.clone().setX(0.16), label: 'Pin goes in', side: 1 as const, dy: 60 }] : []), ...(t > 4 && t < 5.7 ? [{ arrow: [onBack(RISE, 0.72, 0.3).setX(0.1), onBack(RISE, 0.72, 0.09).setX(0.1)] } as Mark] : [])],
    },
    {
      title: 'Pick them up', text: 'Bend your hips and knees, back flat. Wrap your thumbs around the handles. Stand up with your legs.',
      seconds: 5.8, still: 1.9, view: { az: 58, el: 13, dist: 2.9, at: [0.1, 0.46, 0.55] }, then: { view: { ...ROOM, az: 62 }, from: 2.1 }, pose: getting,
    },
    {
      title: 'Sit down', text: 'Sit down slowly. Rest one light dumbbell on each thigh, near your knees.',
      seconds: 5, still: 4.6, view: { ...ANGLE, dist: 4.2, at: [0, 0.78, 0.1] }, then: { view: GRIP, from: 3.3 }, pose: (t) => moving(SIT, t, t > 2.2),
      marks: (_rig, t) => (t > 4.1 ? [{ dot: V(0.222, 0.768, 0.44), label: 'Near your knee', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Lean back', text: 'Lean back with the dumbbells still on your thighs. Rest your head, upper back and hips on the bench, feet flat.',
      seconds: 6.7, still: 4.4, view: SIDE, pose: (t) => moving(LEANING, t),
      marks: (rig, t) => (t > 2.8 ? [{ dot: rig.F.H.o.clone().add(V(0.08, 0, -0.1)), label: 'Head', side: 1, dy: -50 }, { dot: pad(0.42), label: 'Upper back', side: 1, dy: 60 }, { dot: V(0.145, 0.46, 0.06), label: 'Hips', side: 1, dy: 50 }, { dot: rig.F.FL.o.clone().add(V(0.03, -0.03, 0.05)), label: 'Feet flat', side: 1, dy: 26 }] : []),
    },
    {
      title: 'Let them hang', text: 'Lower one to each side of the bench, arms almost straight. Turn your palms forward. Tighten your middle.',
      seconds: 6.4, still: 4.6, view: { ...ANGLE, az: 30, el: 12, dist: 3.9, at: [0.04, 0.72, -0.08] }, pose: (t) => ({ ...letting(t), brace: smooth((t - 3.8) / 1.2) }),
      marks: (rig, t) => (t > 3.8 ? [{ line: [rig.F.UL.o.clone(), rig.F.UL.o.clone().add(V(0, -0.72, 0))], dash: true }, { dot: rig.F.WL.o.clone(), label: 'Palms forward', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out. Bend both elbows, palms up, wrists straight. Stop before your elbows swing forward.',
      seconds: 5.8, still: 3.8, view: SIDE, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 0.6 && t < 2 ? [{ arrow: [outer(rig.F.WL.o, 0.4), outer(rig.F.WL.o, 0.4).add(tangent(rig.F).multiplyScalar(0.19))] } as Mark] : t > 3 ? [{ dot: at(rig.F.UL, 0.02, 0.16, 0.05), label: 'Biceps', side: -1, dy: -110 } as Mark] : [])],
    },
    {
      title: 'Lower', text: 'Breathe in. Take about two seconds to lower them, arms almost straight. End the set if your shoulders hurt.',
      seconds: 6, still: 4, view: SIDE, pose: down,
      marks: (rig, t) => [upper(rig.F), ...(t > 3.1 ? [{ dot: outer(rig.F.AL.o, 0.36), label: 'Almost straight', side: 1, dy: 60 } as Mark] : [])],
    },
    {
      title: 'Swinging your elbows', text: 'Don’t swing your elbows forward to finish. Let your upper arms hang. If you can’t, use less weight.',
      seconds: 9.2, still: 2.3, view: SIDE, pose: swinging,
      badge: (t) => (t < 4 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig) => [upper(rig.F), { line: [outer(rig.F.UL.o, 0.36), outer(rig.F.UL.o, 0.36).add(V(0, -0.34, 0))], dash: true }],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Lower both until they hang. Bring them to your thighs, or set them on the floor beside you.',
      seconds: 6.4, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.4 ? 'Stuck' : null),
    },
    {
      title: 'Finish safely', text: 'Bring both up onto your thighs first. Sit up and stand. Bend your hips and knees to set them down, then let go.',
      seconds: STOOD_UP + 3.3, still: 2.8, view: { ...ANGLE, az: 62 }, then: { view: { ...ROOM, az: 66, at: [0, 0.78, 0.2] }, from: 3.4 }, pose: finishing,
      marks: (rig, t) => (t > 2.1 && t < 3.4 ? [{ dot: at(rig.F.TL, 0, 0.22, 0.08), label: 'On your thighs', side: -1, dy: -110 }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain, especially at the front of your shoulders.',
      seconds: once * 2 + 1.6, still: 1.8, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(curl, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? To your thighs, sit up, stand, set them down'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
