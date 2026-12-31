import type { Vector3 } from 'three';
import { SIDES, V, at, both, chestOf, lerp, rad, toeDir, type Frames, type Leg, type Pose } from '../figure';
import { overBall } from '../calves';
import { box, cyl, group, put } from '../gear';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { BALL_Z, STEP, lift as raise } from '../lifts/pin-machine-standing-calf-raise';
import { choosing, faced, pinned } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const BOTTOM = raise.pose(0);
/** The pads with the weights down: a little below where they sit at the lowest point of a rep. */
const REST = BOTTOM.at!.yoke.clone().add(V(0, -0.018, 0));
/** Where the left grip is, seen from the pads. */
const GRIP = BOTTOM.arm.L.hand.clone().sub(BOTTOM.at!.yoke);
const THUMB = BOTTOM.arm.L.thumb!;
/** How far apart the feet are, the way the ankle leans at each end of the rep, and the hips over the ankle with the knees nearly straight. */
const HALF = 0.1;
const [DEEP, HIGH] = [-13, 38];
const over = (s: number, lift: number) => overBall(s, HALF, STEP, BALL_Z, lift);
const TALL = Math.hypot(BOTTOM.hip.y - BOTTOM.leg.L.ankle.y, BOTTOM.hip.z - BOTTOM.leg.L.ankle.z);

// ---- the feet: on the floor behind the block (0), then the ball of each on its edge (1)
const GROUND = -0.29;
function stepping(s: number, u: number): Leg {
  const end = over(s, 0);
  if (u >= 1) return end;
  const [y, z, tip] = flow([[0, [0.08, GROUND, 0]], [0.5, [0.27, GROUND + 0.03, 6]], [0.78, [end.ankle.y + 0.05, end.ankle.z - 0.03, 3]], [1, [end.ankle.y, end.ankle.z, 0]]], u);
  const a = rad(tip);
  return { ankle: V(s * HALF, y, z), toe: V(0, -Math.sin(a), Math.cos(a)), sole: V(0, Math.cos(a), Math.sin(a)) };
}
// ---- the hands: hanging (0), then on the grips (1)
const HANG = [V(0.29, 0.79, GROUND + 0.06), V(0.4, 0, -1), V(0, 0, 1)];
const SWING = [V(0.27, 1.15, GROUND + 0.4), V(0.5, -1, -0.4), V(0, 0.75, 0.5)];
/** The whole lifter. `yoke` is where the pads are, and `hold` how far the hands have come to the grips. */
function body(hip: [y: number, z: number], lean: number, head: number, leg: Pose['leg'], yoke: Vector3, hold = 1): Pose {
  const grip = yoke.clone().add(GRIP);
  const n = flow([[0, HANG], [0.55, SWING], [1, [grip, V(0.35, -1, 0), THUMB]]].map(([u, vs]) => [u as number, (vs as Vector3[]).flatMap((v) => v.toArray())]), hold);
  const v = (i: number, s: number) => V(n[i] * s, n[i + 1], n[i + 2]);
  return {
    hip: V(0, ...hip), pelvis: lean, chest: lean, head,
    arm: both((s) => ({ hand: hold < 1 ? v(0, s) : grip.clone().setX(s * grip.x), pole: v(3, s), girdle: [0, 0.004, 0.01], thumb: v(6, s).normalize(), over: V(s, 0, 0) })),
    leg: both((s, k) => ({ ...leg[k], pole: V(s * 0.05, 0, 1) })),
    at: { yoke, sat: V(0, 0, 0), ...(hold < 1 ? { free: V(0, 0, 0) } : {}) },
  };
}
/** On the block with the heels this high and the hips this far lower than standing tall. The pads go up and down with the shoulders, and stop where the weights rest. */
function carrying(heel: number, sink = 0): Pose {
  const z = lerp(BOTTOM.hip.z, raise.pose(1).hip.z, part(heel, DEEP, HIGH));
  const foot = both((s) => over(s, heel));
  const y = foot.L.ankle.y + Math.sqrt(TALL ** 2 - (z - foot.L.ankle.z) ** 2) - sink;
  const top = at(chestOf(V(0, y, z), 1), 0, 0.322, 0);
  return body([y, z], 1, 0, foot, top.y > REST.y ? top : V(0, REST.y, top.z));
}
/** Heels level, and how far the hips sink until the weights rest; then a little lower, clear of the pads. */
const LEVEL = carrying(0);
const RESTS = LEVEL.at!.yoke.y - REST.y;
const CROUCH = RESTS + 0.035;
const CROUCHED = carrying(0, CROUCH);

// ---- first the pin, crouched behind the stack, clear of the cable
const PIN = V(0, 0.52, 0.775);
const picking = (t: number): Pose => { const p = choosing(t, PIN, -1); p.at = { ...p.at, yoke: LOOSE.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), pads: V(0, PADS_UP, 0) }; return p; };
// ---- then the pads, standing at the side: pull the lock out, bring them down, let it snap in, lean on them
/** How far above their place the pads start, and how far the lock comes out. */
const PADS_UP = 0.08;
const LOCK_OUT = 0.04;
/** The lock seen from the middle of the pads, and where the right hand takes the near arm. */
const LOCK = V(0.18, 0.092, 0.6);
const ARM = V(0.15, 0.092, 0.24);
const STANDS = V(0.56, 0, 0.42);
const LOOSE = V(REST.x, REST.y, CROUCHED.at!.yoke.z);
function setting(t: number): Pose {
  const [out, up, lean] = along([[0.5, 0, 1, 0], [1, 1, 1, 0], [1.3, 1, 1, 0], [2.8, 1, 0, 0], [3.1, 1, 0, 0], [3.5, 0, 0, 0], [4, 0, 0, 0], [4.6, 0, 0, 7], [5.4, 0, 0, 7], [6, 0, 0, 0]], t);
  /** From the machine to where the lifter stands, who faces it from the side. */
  const own = (v: Vector3) => { const w = v.add(LOOSE).sub(STANDS); return V(w.z, w.y + PADS_UP * up, -w.x); };
  const p: Pose = {
    hip: V(0, 0.911, -0.02 - 0.001 * lean), pelvis: lean, chest: lean, head: -4,
    arm: {
      L: { hand: own(LOCK.clone().add(V(0.07 + LOCK_OUT * out, 0, 0))), pole: V(0.6, -1, -0.2), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(1, 0, 0), girdle: [0, 0.03, 0.02] },
      R: { hand: own(ARM.clone()), pole: V(-0.7, -1, -0.2), front: V(0, 0, 1), thumb: V(1, 0, 0), over: V(0, 1, -0.3), girdle: [0, 0.03, 0.02] },
    },
    leg: both((s) => ({ ankle: V(s * 0.115, 0.08, -0.01), pole: V(0, 0, 1), toe: toeDir(s, 12) })),
  };
  shifted(faced(p, -90), STANDS);
  p.at = { yoke: LOOSE.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), pads: V(0, PADS_UP * up, 0), lock: V(LOCK_OUT * out, 0, 0) };
  return p;
}

// ---- in: hands to the grips, one foot up, then the other, shoulders under the pads all the way
const IN: [number, number[]][] = [[0.2, [0.911, GROUND + 0.018, -1, 0]], [1.6, [0.875, GROUND + 0.06, 8, -2]], [2.8, [0.885, -0.19, 9, -2]], [3.6, [0.925, -0.13, 6, -2]], [4.7, [CROUCHED.hip.y, CROUCHED.hip.z, 1, 0]]];
const ENTERED = 4.7;
function entering(t: number): Pose {
  if (t >= ENTERED) return carrying(0, CROUCH);
  const [y, z, lean, head] = flow(IN, t);
  return body([y, z], lean, head, { L: stepping(1, part(t, 1.6, 2.9)), R: stepping(-1, part(t, 3, 4.5)) }, CROUCHED.at!.yoke.clone(), part(t, 0.3, 1.6));
}
const standing = (t: number) => { const [sink] = along([[1.4, CROUCH], [3.6, 0]], t); return carrying(0, sink); };
const lowering = (t: number) => carrying(along([[0.4, 0], [2.9, DEEP]], t)[0]);
const raising = (t: number) => carrying(along([[0.5, DEEP], [2.1, HIGH]], t)[0]);
const down = (t: number) => carrying(along([[0.4, HIGH], [3, DEEP]], t)[0]);
/** Bending the knees and pushing with them, once; then a clean rep. */
const KNEES = 0.085;
const cheating = (t: number) => { const [heel, sink] = along([[0.2, DEEP, 0], [1.1, DEEP, KNEES], [1.5, DEEP, KNEES], [2.3, 16, 0], [2.6, 16, 0], [3.5, DEEP, 0], [3.8, DEEP, 0], [5.2, HIGH, 0], [5.6, HIGH, 0], [7.9, DEEP, 0]], t); return carrying(heel, sink); };
/** Heels level, knees bent until the weights rest, then off the block one foot at a time. */
const SET = 2.6;
const leaving = (t: number) => { if (t < SET) { const [heel, sink] = along([[0.2, DEEP, 0], [0.9, 0, 0], [SET - 0.2, 0, CROUCH]], t); return carrying(heel, sink); } return entering(ENTERED - (t - SET)); };
const stuck = (t: number) => { const [heel, sink] = along([[0.2, DEEP, 0], [1.2, 12, 0], [2.1, 10, 0], [3.2, DEEP, 0], [3.6, DEEP, 0], [4.2, 0, 0], [5.6, 0, CROUCH]], t); return carrying(heel, sink); };

const once = repSeconds(raise);
/** One rep, then the weights down. */
const turn = (t: number) => { if (t < once) return carrying(lerp(DEEP, HIGH, momentAt(raise, t).depth)); const [heel, sink] = along([[0.2, DEEP, 0], [0.8, 0, 0], [2.3, 0, CROUCH]], t - once); return carrying(heel, sink); };
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...raise.view };
const SIDE: View = { az: 90, el: 5, dist: 4.4, at: [0, 1.02, 0.12] };
const CLOSE: View = { az: 112, el: 10, dist: 1.6, at: [0, 0.34, -0.03] };
/** From the ankle up through the knee, hip and shoulder, seen from the side. */
const tall = (F: Frames): Mark => ({ line: [outer(F.FL.o, 0.26), outer(F.SL.o, 0.26), outer(F.P.o, 0.26), outer(F.UL.o, 0.26)] });
const heels = (F: Frames, by: number): Mark[] => SIDES.map(([k, s]) => { const from = at(F[`F${k}`], s * 0.03, -0.02, -0.06); return { arrow: [from, from.clone().add(V(0, by, 0))] }; });
/** This block reaches a little further back, so the whole ball of the foot is on it. */
const BACK = 0.015;
const EDGE: Mark = { line: [V(-0.31, STEP, 0.035 - BACK), V(0.31, STEP, 0.035 - BACK)], dash: true };

export const lesson: Lesson = {
  name: raise.name,
  lift: {
    ...raise,
    gear(m) {
      const g = raise.gear!(m);
      const { step, 'shoulder pads': yoke, handles, column } = g.parts;
      step.position.z = -BACK;
      const pin = pinned(m, column, -1);
      // The arms of the pads slide on two posts that stand on the carriage, and a sprung lock holds them.
      const [slide, tie] = [...yoke.children];
      const carriage = group(slide, tie);
      const lock = group(put(cyl(0.007, 0.07, m.steel, 'x'), 0.035, 0, 0), put(cyl(0.018, 0.03, m.steel, 'x'), 0.075, 0, 0));
      yoke.add(lock, box(0.3, 0.03, 0.03, m.steel, 0, 0.092, 0.5));
      for (const s of [1, -1]) { carriage.add(box(0.028, 0.32, 0.028, m.frame, s * 0.15, 0.15, 0.6)); yoke.add(box(0.06, 0.075, 0.06, m.steel, s * 0.15, 0.092, 0.6)); }
      return {
        root: group(g.root, carriage), parts: { ...g.parts, carriage },
        move(p, f, eye) {
          g.move(p, f, eye);
          carriage.position.copy(yoke.position);
          for (const o of [yoke, handles]) o.position.y += p.at!.pads?.y ?? 0;
          lock.position.copy(LOCK).x += p.at!.lock?.x ?? 0;
          pin(p.at!.pin);
        },
      };
    },
  },
  rests: { pads: { y: REST.y, grip: GRIP, block: { top: STEP, back: BALL_Z + 0.003 - BACK, half: 0.31 } } },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. Push the pin all the way in, under a light plate.',
      seconds: 5.2, still: 4.6, view: { az: 67, el: 14, dist: 2.3, at: [-0.05, 0.62, PIN.z + 0.12] }, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, 0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the pads', text: 'Set the pads so that you bend your knees to get under them. Lock them, then push down to check.',
      seconds: 6.4, still: 4, view: { az: 163, el: 17, dist: 2.7, at: [0.12, 1.45, 0.3] }, pose: setting,
      marks: (_rig, t) => (t > 3.5 ? [{ dot: LOOSE.clone().add(LOCK), label: 'Locked', side: 1, dy: -70 }] : t > 1.2 && t < 2.9 ? [{ arrow: [LOOSE.clone().add(V(0.15, 0.3, 0.05)), LOOSE.clone().add(V(0.15, 0.16, 0.05))] }] : []),
    },
    {
      title: 'Get under', text: 'Hold the handles. Step onto the block one foot at a time, knees bent, until your shoulders are under the pads.',
      seconds: 7, still: 4.9, view: ANGLE, pose: (t) => entering(t - 0.4),
    },
    {
      title: 'Place your feet', text: 'Balls of your feet on the block, heels free. Feet hip width apart, toes forward.',
      seconds: 5.2, still: 3, view: { ...CLOSE, el: 16 }, pose: () => carrying(0, CROUCH),
      marks: (rig, t) => (t > 0.6 ? [EDGE, { dot: at(rig.F.FL, 0.045, -0.05, 0.1), label: 'Ball on the block', side: -1, dy: -56 }, { dot: at(rig.F.FL, 0.03, -0.04, -0.06), label: 'Heel free', side: 1, dy: 40 }] : []),
    },
    {
      title: 'Stand up', text: 'Pads on your shoulders, clear of your neck. Stand tall to lift the weight. Keep your knees almost straight and still.',
      seconds: 6.6, still: 4.4, view: SIDE, pose: standing,
      marks: (rig, t) => (t > 1.2 && t < 3.6 ? [{ arrow: [outer(rig.F.P.o, 0.26), outer(rig.F.P.o, 0.26).add(V(0, 0.17, 0))] }] : t > 3.8 ? [tall(rig.F)] : []),
    },
    {
      title: 'Lower your heels', text: 'Breathe in. Take two to three seconds, until you feel a mild stretch in your calves. Don’t force it lower.',
      seconds: 6.6, still: 4, view: CLOSE, pose: lowering,
      marks: (rig, t) => [EDGE, ...(t > 0.2 && t < 2.8 ? heels(rig.F, -0.09) : t > 3.2 ? [{ dot: at(rig.F.SL, 0.05, 0.2, -0.07), label: 'Mild stretch', side: -1 as const, dy: -30 }] : [])],
    },
    {
      title: 'Raise', text: 'Breathe out. Push through the balls of your feet and lift your heels high. Pause, ankles straight, and stay tall.',
      seconds: 7, still: 4.5, view: CLOSE, then: { view: { az: 180, el: 5, dist: 1.8, at: [0, 0.4, -0.05] }, from: 2.4 }, pose: raising, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => (t < 2.4 ? [EDGE, ...(t > 0.3 && t < 2 ? heels(rig.F, 0.11) : [])] : t > 3.4 ? SIDES.map(([k]): Mark => ({ line: [at(rig.F[`S${k}`], 0, 0.12, -0.06), at(rig.F[`F${k}`], 0, 0, -0.06), at(rig.F[`F${k}`], 0, -0.05, 0.1)] })) : []),
    },
    {
      title: 'Lower again', text: 'Breathe in and lower slowly. Don’t drop or bounce at the bottom.',
      seconds: 5, still: 2, view: SIDE, pose: down,
      marks: (rig, t) => (t > 0.3 && t < 2.8 ? heels(rig.F, -0.13) : []),
    },
    {
      title: 'Using your knees', text: 'Don’t bend your knees and push with your legs. Keep them almost straight and still. If you can’t, use less weight.',
      seconds: 8.1, still: 1.3, view: SIDE, pose: cheating,
      badge: (t) => (t > 0.3 && t < 3.2 ? 'Mistake' : t > 3.6 ? 'Correct' : null),
      marks: (rig, t) => [{ line: [outer(rig.F.P.o, 0.26), outer(rig.F.SL.o, 0.26), outer(rig.F.FL.o, 0.26)] }, { ring: outer(rig.F.SL.o, 0.26), r: 0.07, bad: t < 3.2 }],
    },
    {
      title: 'Get out', text: 'Bend your knees until the weights rest. Step down backward, one foot at a time. Let go last.',
      seconds: 7.8, still: 2.4, view: ANGLE, pose: leaving,
      marks: (_rig, t) => (t > 1.8 && t < 3.6 ? [{ dot: V(-0.15, 0.37, 0.72), label: 'Weights down first', side: 1, dy: 44 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Lower your heels, then bend your knees until the weights rest. Use less weight next time.',
      seconds: 6.4, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.4 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Slow, even reps, no bouncing. Stop if you feel pain in your heel or the back of your ankle.',
      seconds: once + 2.7, still: 1.5, view: ANGLE, pose: turn,
      caption: (t) => { if (t >= once) return 'Finished? Bend your knees'; const p = raise.phases[momentAt(raise, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
