import type { Vector3 } from 'three';
import { LEN, V, at, both, deg, lerp, rad, type Pose } from '../figure';
import { hipsOver, leanFor, shoulderOver } from '../hinge';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, backLine, bodyOf, feetLines, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as swing, STANCE, swinging } from '../lifts/kettlebell-swing';

// ---- the bell on the floor, a step ahead, and the body bent over it
/** How high the handle is when the bell stands on the floor, and how far the edge it tips on is from its middle. */
const STANDS = 0.258;
const EDGE = 0.055;
const HALF = 0.032;
/** How far in front of the ankles the toes end. */
const TOES = 0.166;
const GIRDLE: [number, number, number] = [-0.03, -0.01, 0.02];
const REACH = Math.sqrt(((LEN.upper + LEN.fore) * 0.998) ** 2 - (0.155 - HALF) ** 2);
/** From bent low over the bell (0) to the back of the swing (1). */
function bent(v: number) {
  const { hip, leg } = hipsOver(STANCE, lerp(18, -1, v), lerp(68, 34, v));
  const lean = leanFor(hip, lerp(0.19, 0.175, v), GIRDLE);
  return { hip, leg, lean, shoulder: shoulderOver(hip, lean, GIRDLE).setX(0) };
}
const down = (angle: number) => V(0, -Math.cos(rad(angle)), Math.sin(rad(angle)));
/** Both hands round the handle, the arms long; the bell hangs from it at `tip` degrees. */
function gripping(v: number, grip: Vector3, tip: number): Pose {
  const { hip, leg, lean, shoulder } = bent(v);
  const to = grip.clone().sub(shoulder);
  const a = Math.atan2(to.z, -to.y);
  const back = V(0, Math.sin(a), Math.cos(a));
  return {
    hip, pelvis: lean, chest: lean, head: lean * 0.6, leg, at: { grip, way: grip.clone().add(down(tip)) },
    arm: both((s) => ({ hand: grip.clone().add(V(s * HALF, 0, 0)), pole: V(-s, 0, 0).addScaledVector(back, -1), girdle: GIRDLE, front: back, over: back })),
  };
}
const find = (above: (x: number) => boolean, a = 0, b = 1) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (above(m)) b = m; else a = m; } return (a + b) / 2; };
const LOW = bent(0).shoulder;
const BELL = V(0, STANDS, LOW.z + Math.sqrt(REACH ** 2 - (LOW.y - STANDS) ** 2));
/** The handle when the bell is tipped this far toward the lifter, on its near edge. */
const tippedTo = (tip: number) => { const [c, s] = [Math.cos(rad(tip)), Math.sin(rad(tip))]; return V(0, STANDS * c + EDGE * s, BELL.z - EDGE + EDGE * c - STANDS * s); };
/** A place this far above the edge the bell tips on, turned toward the lifter: where the pointer runs, just outside the bell. */
const turning = (up: number, angle: number) => V(0.1, up * Math.cos(rad(angle)), BELL.z - EDGE - up * Math.sin(rad(angle)));
/** The body comes up as the handle comes nearer, so that the arms stay long. */
const bodyFor = (grip: Vector3) => find((v) => bent(v).shoulder.distanceTo(grip) > REACH);
const armAngle = (tip: number) => { const g = tippedTo(tip); const to = g.clone().sub(bent(bodyFor(g)).shoulder); return deg(Math.atan2(to.z, -to.y)); };
/** Tipped until the bell is in line with the arms. */
const TIP = find((x) => x > armAngle(x), 0, 60);
const tipped = (u: number) => { const g = tippedTo(TIP * u); return gripping(bodyFor(g), g, TIP * u); };
const V0 = bodyFor(tippedTo(TIP));
/** From tipped (0), off the floor and back between the thighs (1). */
function hiked(u: number): Pose {
  const v = lerp(V0, 1, 1 - (1 - u) ** 2.2);
  const a = lerp(TIP, -42, u);
  return gripping(v, bent(v).shoulder.addScaledVector(down(a), REACH), a);
}

// ---- up to it and away from it, with empty hands
const TOP = swinging(1);
const ON = bodyOf(tipped(0));
const STANDING: Body = { ...bodyOf(TOP), lean: 0, neck: 0, hand: V(0.33, 0.79, 0.02), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0) };
const HINGE: Body = { ...STANDING, hip: [0.85, -0.19], lean: 40, neck: 24, hand: V(0.2, 0.66, 0.24), elbow: V(0.6, 0, -1), front: V(0, 0, 1), back: V(0.4, 0, 1) };
const NEARLY: Body = { ...ON, hip: [ON.hip[0] + 0.02, ON.hip[1]], hand: ON.hand.clone().add(V(0.045, 0.06, -0.03)) };
/** One practice hinge with empty hands first. */
const REACHING: Keys = [[0.1, STANDING], [1.1, HINGE], [1.4, HINGE], [2.4, STANDING], [2.6, STANDING], [3.7, HINGE], [4.9, NEARLY], [5.4, ON]];
const LEAVING: Keys = [[0.4, ON], [0.9, NEARLY], [2.1, HINGE], [3.2, STANDING]];
const QUICK: Keys = [[0.2, ON], [0.5, NEARLY], [1.2, HINGE], [1.9, STANDING]];
/** Up, then two steps back from a bell that is out of reach or out of control. */
const behind = (z: number, down: number, feet: [number, number]): Body => ({ ...STANDING, hip: [STANDING.hip[0] - down, STANDING.hip[1] + z], hand: STANDING.hand.clone().add(V(0, -down, z)), feet });
const CLEAR: Keys = [[0.4, ON], [0.9, NEARLY], [1.9, HINGE], [2.8, STANDING], [3.6, behind(-0.15, 0.03, [-0.3, 0])], [4.4, behind(-0.3, 0, [-0.3, -0.3])]];
function moving(keys: Keys, t: number, held = false): Pose {
  const p = move(keys, t, TOP);
  p.at = { grip: BELL.clone(), way: BELL.clone().add(down(0)) };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}

// ---- the swing at the lift's own pace
/** Depth against time: up in `up` seconds, down in `fall`. The lift slows it at both ends. */
const UP = 1.125;
const FALL = 1.25;
const line = (t: number, from: number, seconds: number) => Math.min(1, Math.max(0, (t - from) / seconds));
/** From the back of the swing onto the floor, the bell stood up, and the hands off it. */
const SETTLE = 1.5;
const STOOD = SETTLE + 0.7;
const setDown = (t: number, leave = LEAVING) => (t < SETTLE ? hiked(1 - smooth(t / SETTLE)) : t < STOOD ? tipped(1 - smooth((t - SETTLE) / 0.7)) : moving(leave, t - STOOD, t < STOOD + leave[0][0]));

// ---- the bell raised by bent arms, the body only standing there
function pulledUp(t: number): Pose {
  const [fold, a, bend] = along([[0.3, 0, 8, 0], [1.9, 0, 78, 1], [2.6, 0, 78, 1], [4, 0, 8, 0], [4.1, 0, 8, 0], [5.25, 1, -42, 0]], t);
  const { hip, leg } = hipsOver(STANCE, lerp(0.5, -1, fold), lerp(0, 34, fold));
  const lean = leanFor(hip, lerp(-0.035, 0.175, fold), GIRDLE);
  const back = V(0, Math.sin(rad(a)), Math.cos(rad(a)));
  const grip = shoulderOver(hip, lean, GIRDLE).setX(0).addScaledVector(down(a), REACH * (1 - 0.32 * bend));
  return {
    hip, pelvis: lean, chest: lean, head: lean * 0.6, leg, at: { grip, way: grip.clone().add(down(lerp(a, 20, bend))) },
    arm: both((s) => ({ hand: grip.clone().add(V(s * HALF, 0, 0)), pole: V(-s, 0, 0).addScaledVector(back, -1).lerp(V(s, -0.7, 0), smooth(bend * 4)), girdle: GIRDLE, front: back, over: back })),
  };
}

const rep = repSeconds(swing);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
/** The four parts of a swing, one short word each. */
const PARTS = ['Drive', 'Float', 'Float', 'Fall', 'Hips back', 'Hips back'];
const SIDE: View = { az: 90, el: 4, dist: 3.9, at: [0, 0.86, 0.12] };
const ANGLE: View = { ...swing.view, dist: 4.1, at: [0, 0.86, 0.12] };
const LOWER: View = { ...SIDE, dist: 3.2, at: [0, 0.6, 0.14] };
const grip = (p: Pose) => p.at!.grip.clone();

export const lesson: Lesson = {
  name: swing.name,
  lift: swing,
  rests: { handle: STANDS },
  steps: [
    {
      title: 'Clear your space', text: 'Clear the floor around you. Keep people and pets away. Start with a light bell.',
      seconds: 5.5, still: 3, view: { ...ANGLE, az: 62, el: 10, dist: 4.4, at: [0, 0.8, 0.2] }, pose: () => moving([[0, STANDING], [1, STANDING]], 0),
      marks: () => [...[1, -1].map((s): Mark => ({ line: [V(s * 0.45, 0.004, 0), V(s * 0.95, 0.004, 0)], end: true })), { line: [V(0, 0.004, 0.62), V(0, 0.004, 1.15)], end: true }, { line: [V(0, 0.004, -0.2), V(0, 0.004, -0.75)], end: true }, { dot: V(0.05, 0.12, BELL.z), label: 'Light bell', side: -1, dy: -56 }],
    },
    {
      title: 'Stand behind it', text: 'Feet a little wider than your shoulders, toes out. Put the bell a hand’s length from your toes.',
      seconds: 5.7, still: 4, view: { ...ANGLE, az: 40 }, then: { view: { az: 62, el: 34, dist: 2.2, at: [0, 0.12, 0.2] }, from: 0.6 }, pose: () => moving([[0, STANDING], [1, STANDING]], 0),
      marks: (_rig, t) => (t > 1.6 ? [...feetLines(TOP), { line: [V(0, 0.004, TOES), V(0, 0.004, BELL.z - 0.09)], dash: true }, { dot: V(0, 0.004, TOES) }, { dot: V(0, 0.004, BELL.z - 0.09), label: 'A hand’s length', side: 1, dy: 64 }] : []),
    },
    {
      title: 'Reach for it', text: 'Practice first: push your hips back with soft knees, then stand. Now bend lower and grip with both hands, thumbs around.',
      seconds: 7.6, still: 6.6, view: SIDE, then: { view: { az: 42, el: 16, dist: 2.3, at: [0, 0.42, 0.24] }, from: 4.4 }, pose: (t) => moving(REACHING, t, t >= 5.4),
      marks: (rig, t) => ((t > 0.1 && t < 1.2) || (t > 2.5 && t < 3.6) ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.18))] }] : t > 5.7 ? [{ dot: BELL.clone().setX(0.05), label: 'Both hands', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Tip it toward you', text: 'Back flat, arms long. Tip the bell toward you, still on the floor. Breathe in and tighten your middle.',
      seconds: 6, still: 4, view: LOWER, pose: (t) => ({ ...tipped(along([[0.6, 0], [1.8, 1]], t)[0]), brace: smooth((t - 3) / 1.2) }),
      marks: (rig, t) => [backLine(rig.F), ...(t > 0.2 && t < 1.8 ? [{ line: [0, 0.25, 0.5, 0.75, 1].map((u) => turning(0.34, lerp(-4, TIP + 22, u))), end: true }] as Mark[] : t > 2 ? [{ dot: at(rig.F.C, 0, 0.12, -0.145).setX(0.02), label: 'Flat back', side: 1, dy: -48 }, { dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.03), label: 'Arms long', side: -1, dy: 0 }] as Mark[] : [])],
    },
    {
      title: 'Swing it back', text: 'Pull the bell back, high between your thighs. Keep your hips back and your knees soft.',
      seconds: 5, still: 3, view: LOWER, caption: (t) => (t > 2.1 ? PAUSED : ''), pose: (t) => hiked(along([[0.8, 0], [2, 1]], t)[0]),
      marks: (rig, t) => (t > 0.5 && t < 1.8 ? [{ arrow: [grip(tipped(1)).setX(0.1), grip(tipped(1)).add(V(0.1, 0.12, -0.3))] }] : t > 2.1 ? [backLine(rig.F), { dot: grip(swinging(0)).setX(0.05), label: 'Keep it high', side: -1, dy: 60 }] : []),
    },
    {
      title: 'Snap your hips', text: 'Drive your hips forward and breathe out. Stand tall, don’t lean back. The bell floats to chest height.',
      seconds: 5.6, still: 1.4, view: SIDE, caption: (t) => (t > 2.1 ? PAUSED : ''), pose: (t) => swinging(line(t, 0.8, UP)),
      marks: (rig, t) => (t > 0.6 && t < 1.7 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, 0.2))] }] : t > 2.1 ? [{ line: [outer(rig.F.UL.o, 0.2), outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2), outer(rig.F.FL.o, 0.2)] }, { line: [grip(TOP).setZ(0.1), grip(TOP)], dash: true }, { dot: grip(TOP), label: 'Floats here briefly', side: 1, dy: -50 }, { dot: outer(rig.F.TL.o, 0.2), label: 'Stand tall', side: 1, dy: 20 }] : []),
    },
    {
      title: 'Let it fall', text: 'Wait until your arms are close to your body. Then push your hips back and breathe in.',
      seconds: 5.2, still: 1.2, view: SIDE, caption: (t) => (t > 2 ? PAUSED : ''), pose: (t) => swinging(1 - line(t, 0.6, FALL)),
      marks: (rig, t) => (t > 1.1 && t < 1.9 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.18))] }] : t > 2 ? [backLine(rig.F)] : []),
    },
    {
      title: 'Squatting it', text: 'This is not a squat. Your hips go back, not down, and your shins stay nearly upright.',
      seconds: 7, still: 6.5, view: { ...SIDE, at: [0, 0.8, 0.06] }, pose: (t) => (t < 4 ? swinging(t < 2.6 ? 1 - line(t, 0.3, FALL) : line(t, 2.6, UP), t < 3.75 ? 1 : 0) : swinging(1 - line(t, 4.6, FALL))),
      badge: (t) => (t > 0.2 && t < 3.75 ? 'Mistake' : t > 4 ? 'Correct' : null),
      marks: (rig) => [{ line: [rig.F.TL.o, rig.F.SL.o, rig.F.FL.o].map((o) => outer(o, o.x + 0.06)) }, { dot: outer(rig.F.SL.o, rig.F.SL.o.x + 0.06) }],
    },
    {
      title: 'Lifting with your arms', text: 'Don’t pull the bell up with your arms. Keep them long, and drive it up with your hips.',
      seconds: 7.6, still: 6.8, view: SIDE, pose: (t) => (t < 5.3 ? pulledUp(t) : swinging(line(t, 5.3, UP))),
      badge: (t) => (t > 0.2 && t < 3.85 ? 'Mistake' : t > 4 ? 'Correct' : null),
      marks: (rig) => [{ line: [rig.F.UL.o, rig.F.AL.o, rig.hands.L.root.position].map((o) => outer(o, o.x + 0.05)) }],
    },
    {
      title: 'Set it down', text: 'Let it swing back once more. Then guide it to the floor in front of you, back flat. Let go once it stands.',
      seconds: 7.4, still: 3.6, view: { ...SIDE, dist: 3.6, at: [0, 0.8, 0.14] }, pose: (t) => (t < 1.8 ? swinging(1 - line(t, 0.2, FALL)) : setDown(t - 1.8)),
      marks: (rig, t) => (t > 1.4 && t < 4.4 ? [backLine(rig.F)] : []),
    },
    {
      title: 'If you tire', text: 'Grip tiring, or back rounding? Set it down while you still have control. If it slips free, step clear and never grab it.',
      seconds: 7.6, still: 2.6, view: { ...ANGLE, dist: 4, at: [0, 0.8, 0.02] }, pose: (t) => setDown(t - 0.6, CLEAR),
      marks: (_rig, t) => (t > 1.9 && t < 3.6 ? [{ dot: BELL.clone().setX(0.05), label: 'Down, not up again', side: 1, dy: -50 }] : t > 5 ? [{ line: [V(0.42, 0.004, 0.1), V(0.42, 0.004, -0.5)], end: true, label: 'Step clear', up: 16 }] : []),
    },
    {
      title: 'Your turn', text: 'This is slowed down, so yours will be quicker. Start with a few reps. Stop if you feel pain.',
      seconds: rep * 2 + STOOD + 2, still: 1.2, view: ANGLE, pose: (t) => (t < rep * 2 ? swinging(momentAt(swing, t).depth) : setDown(t - rep * 2, QUICK)),
      caption: (t) => (t >= rep * 2 ? 'Finished? Set it down' : PARTS[momentAt(swing, t).phase]),
    },
  ],
};
