import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, skeleton, type Pose, type Side } from '../figure';
import { column } from '../cables';
import { box, cyl, group, put, rod } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as row, rowing } from '../lifts/cable-seated-row';
import { choosing, pinned } from '../weight-pin';

/** Where the handle sits on its rest with the weights down, and how far forward the lifter sits to reach it. */
const REST = V(0, 0.825, 0.715);
const NEAR = 0.15;
const HALF = 0.055;
/** The pulley of this machine stands right behind the foot plates. */
const FOOT_OF_COLUMN = V(0, 0, 1.01);
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

// ---- the feet: flat on the floor (0), or on the plates (1)
const ON = rowing(0).leg;
function foot(s: 1 | -1, k: Side, u: number): Pose['leg'][Side] {
  const [y, z, x] = flow([[0, [0.08, 0.49, 0.17]], [0.5, [0.3, 0.6, 0.15]], [1, [ON.L.ankle.y, ON.L.ankle.z, ON.L.ankle.x]]], u);
  const tip = rad(lerp(0, 72.5, smooth(u / 0.9)));
  const toe = V(s * 0.1, Math.sin(tip), Math.cos(tip)).normalize();
  return { ankle: V(s * x, y, z), toe: u >= 1 ? ON[k].toe.clone() : toe, sole: u >= 1 ? ON[k].sole!.clone() : V(0, Math.cos(tip), -Math.sin(tip)), pole: V(s * lerp(0.12, 0.25, u), 1, lerp(0.4, 0, u)) };
}
/** The whole lifter: how far through the pull, the lean, the place on the seat, and each foot. */
function sat(d: number, lean = -2, slide = 0, l = 1, r = 1): Pose {
  const p = rowing(d, lean, slide);
  p.leg = both((s, k) => foot(s, k, k === 'L' ? l : r));
  // Slid forward, the knees come up and open, clear of the arms.
  for (const [k, s] of SIDES) p.leg[k].pole!.x += s * 0.3 * part(slide, 0, NEAR) * (k === 'L' ? l : r);
  p.at = { ...p.at, bar: p.at!.handle.clone(), sat: V(0, 0, 0) };
  return p;
}
/** Moves the handle here, and the hands with it. */
function handleTo(p: Pose, to: { y: number; z: number }): Pose {
  for (const [k, s] of SIDES) p.arm[k].hand = V(s * HALF, to.y, to.z);
  p.at!.bar = V(0, to.y, to.z);
  p.at!.handle = p.at!.bar.clone();
  return p;
}
/** Sitting this far forward with hold of the handle: it stays on its rest until the arms are long, then it comes along. */
function sliding(slide: number, l = 1, r = 1): Pose {
  const p = sat(0, -2, slide, l, r);
  const far = p.at!.handle.z;
  if (slide <= 0) return p;
  // The nearer of the two, without a corner where one takes over.
  return handleTo(p, { y: REST.y, z: slide >= NEAR ? REST.z : -0.004 * Math.log(Math.exp(-REST.z / 0.004) + Math.exp(-far / 0.004)) });
}

// ---- hands on the handle, or resting on the thighs
const HELD = bodyOf(sliding(NEAR));
const ON_THIGHS = { hand: V(0, 0, 0), elbow: V(0.6, -0.4, -1), thumb: V(-1, 0.1, 0.35), back: V(0, 1, 0.1) };
const OVER = { hand: V(0.17, 0.92, 0.57), elbow: V(0.62, -0.8, -0.7), thumb: V(-0.5, 0.8, 0.3), back: V(0.8, 0.6, 0) };
const BESIDE = { hand: V(0.105, REST.y, REST.z - 0.01), elbow: V(0.62, -1, -0.5), thumb: V(0, 1, 0.1), back: V(1, 0, 0) };
const HOLDING = { hand: V(HALF, REST.y, REST.z), elbow: V(0.62, -1, -0.5), thumb: V(0, 1, 0.1), back: V(1, 0, 0) };
/** 0 holds the handle, 1 has the hands on the thighs. */
function lettingGo(u: number, l: number, r: number): Pose {
  const p = sliding(NEAR, l, r);
  if (u <= 0) return p;
  const F = skeleton(p);
  const reach = lerp(HELD.girdle.z, 0, u);
  p.arm = both((s, k) => {
    // The hand opens first, then rests on top of its own thigh, wherever that is, and goes with it.
    const thigh = at(F[`T${k}`], 0, 0.27, 0.088);
    thigh.x *= s;
    const n = flow(([[0, HOLDING], [0.2, BESIDE], [0.55, OVER], [1, { ...ON_THIGHS, hand: thigh }]] as const).map(([w, h]) => [w, [h.hand, h.elbow, h.thumb, h.back].flatMap((v) => v.toArray())]), u);
    const v = (i: number, side: number) => V(n[i] * side, n[i + 1], n[i + 2]);
    return { hand: v(0, s), pole: v(3, s), thumb: v(6, s).normalize(), over: v(9, s).normalize(), front: V(0, 1, 0), girdle: [0.008 * (1 - u), -0.005 * (1 - u), reach], loose: part(u, 0, 0.16) };
  });
  p.at!.free = V(0, 0, 0);
  return p;
}

// ---- first the pin, crouched behind the stack, where the foot plates aren't in the way
const PIN = V(0, 0.52, FOOT_OF_COLUMN.z + 0.055);
const picking = (t: number) => { const p = choosing(t, PIN, -1); p.at = { ...p.at, bar: REST.clone(), handle: REST.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), clip: V(0, 0, 0) }; return p; };

// ---- then down onto the front of the seat: the right hand closes the clip, both take the handle, and a tug
const CLIP = REST.clone().add(V(0, 0, 0.135));
const RESTING = lettingGo(1, 0, 0).arm.L;
const HANGING = [V(0.29, 0.79, 0.5), V(0.4, 0, -1), V(0, 0, 1), V(1, 0, 0)];
const ON_THIGH = [RESTING.hand, RESTING.pole!, RESTING.thumb!, RESTING.over!];
const hold = (h: typeof HOLDING) => [h.hand, h.elbow, h.thumb, h.back];
const AT_CLIP = [CLIP.clone().add(V(0.04, 0.008, -0.012)), V(0.7, -0.8, -0.3), V(-0.25, 1, 0.1), V(1, 0.25, 0)];
type Way = [second: number, spot: Vector3[], loose: number][];
const LEFT: Way = [[0.3, HANGING, 0.5], [2, ON_THIGH, 1], [3.6, ON_THIGH, 1], [4.2, hold(OVER), 1], [4.8, hold(BESIDE), 1], [5.1, hold(HOLDING), 0]];
const RIGHT: Way = [[0.3, HANGING, 0.5], [2, ON_THIGH, 1], [2.5, hold(OVER), 1], [3.1, AT_CLIP, 0.5], [3.8, AT_CLIP, 0.25], [4.4, [V(0.13, 0.86, 0.71), V(0.62, -0.9, -0.5), V(0, 1, 0.1), V(1, 0, 0)], 1], [4.8, hold(BESIDE), 1], [5.1, hold(HOLDING), 0]];
const TAKEN = 5.1;
function sitting(t: number): Pose {
  if (t >= TAKEN) return handleTo(sliding(NEAR, 0, 0), { y: REST.y, z: REST.z - 0.03 * along([[TAKEN + 0.3, 0], [TAKEN + 0.9, 1], [TAKEN + 1.5, 0]], t)[0] });
  const [y, z, lean, head] = flow([[0.3, [0.908, 0.47, 0, 0]], [1.1, [0.74, 0.27, 30, -10]], [2, [HELD.hip[0], NEAR, 4, 0]], [3.1, [HELD.hip[0], NEAR, 19, 10]], [3.9, [HELD.hip[0], NEAR, 19, 10]], [TAKEN, [HELD.hip[0], NEAR, -2, 0]]], t);
  const g = smooth(part(t, 3.8, TAKEN));
  const arm = (way: Way, s: 1 | -1) => {
    const n = flow(way.map(([when, spot, loose]) => [when, [...spot.flatMap((v) => v.toArray()), loose]]), t);
    const v = (i: number) => V(n[i] * s, n[i + 1], n[i + 2]);
    return { hand: v(0), pole: v(3), thumb: v(6).normalize(), over: v(9).normalize(), front: V(0, 1, 0), girdle: [0.008 * g, -0.005 * g, HELD.girdle.z * g] as [number, number, number], loose: n[12] };
  };
  return {
    hip: V(0, y, z), pelvis: lean, chest: lean, head, arm: { L: arm(LEFT, 1), R: arm(RIGHT, -1) }, leg: both((s, k) => foot(s, k, 0)),
    at: { bar: REST.clone(), handle: REST.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), clip: V(part(t, 3.2, 3.6), 0, 0) },
  };
}
/** Both hands open round the handle and close on it again, thumbs last. */
const gripping = (t: number) => { const p = sliding(NEAR, 0, 0); const [u] = along([[0.2, 0], [0.7, 1], [1, 1], [1.7, 0]], t); for (const [k] of SIDES) p.arm[k].loose = u; return p; };

// ---- what each step plays
/** One foot onto its plate, then the other, then back along the seat. */
const back = (t: number) => sliding(NEAR * (1 - smooth(part(t, 3.6, 6.3))), part(t, 0.3, 1.7), part(t, 1.9, 3.3));
/** The shoulder blades alone, once: a small pull with the arms still long. Then the same start carries on into the whole pull. */
const TOGETHER = 3.1;
function shoulders(t: number): Pose {
  if (t > TOGETHER) return sat(along([[TOGETHER, 0], [4.7, 1], [5, 1]], t)[0]);
  const [u] = along([[0.5, 0], [1.3, 1], [1.9, 1], [2.7, 0]], t);
  const p = sat(0);
  for (const [k] of SIDES) p.arm[k].girdle = [0.008, lerp(-0.005, -0.012, u), lerp(0.045, -0.025, u)];
  return handleTo(p, { y: p.at!.handle.y, z: p.at!.handle.z - 0.069 * u });
}
const pull = (t: number) => along([[0.5, 0], [2.1, 1]], t)[0];
const reach = (t: number) => along([[0.4, 1], [2.7, 0]], t)[0];
const rocking = (t: number) => { const [d, lean] = along([[0, 0, -2], [0.9, 0, 12], [2.1, 1, -26], [2.7, 1, -26], [3.7, 0, -2], [4.1, 0, -2], [5.4, 1, -2], [5.7, 1, -2], [7.4, 0, -2]], t); return { d, lean }; };
const DOWN = 2.5;
const putBack = (t: number) => (t < DOWN + 0.4 ? sliding(NEAR * smooth(part(t, 0.4, DOWN))) : lettingGo(part(t, DOWN + 0.4, DOWN + 1.9), 1 - part(t, DOWN + 1.7, DOWN + 3.2), 1 - part(t, DOWN + 3.3, DOWN + 4.8)));
const LOW = 3.3;
const stuck = (t: number) => (t < LOW ? sat(along([[0.2, 0], [1.2, 0.55], [2, 0.5], [LOW - 0.2, 0], [LOW, 0]], t)[0]) : sliding(NEAR * smooth(part(t, LOW, LOW + 2.1))));

const once = repSeconds(row);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { az: 118, el: 12, dist: 4.1, at: [0, 0.76, 0.42] };
const SIDE: View = { az: 90, el: 5, dist: 4, at: [0, 0.8, 0.4] };
const FRONTISH: View = { az: 62, el: 16, dist: 3.4, at: [0, 0.74, 0.42] };
const BEHIND: View = { az: 158, el: 14, dist: 3, at: [0, 0.95, 0.15] };
type F = Parameters<NonNullable<Lesson['steps'][number]['marks']>>[0]['F'];
/** Behind the machine, on the other side of the stack from the lifter. */
const STACK: View = { az: 67, el: 14, dist: 2.3, at: [-0.05, 0.62, PIN.z + 0.12] };
const trunk = (f: F): Mark => ({ line: [outer(f.P.o, 0.24), outer(at(f.C, 0, 0.27, 0), 0.24)] });
const blades = (f: F, by: number): Mark[] => SIDES.map(([, s]) => { const from = at(f.C, s * 0.15, 0.17, -0.13); return { arrow: [from, from.clone().add(V(-s * 0.08, 0, by))] }; });
const elbows = (f: F, by: number): Mark[] => SIDES.map(([k]) => ({ arrow: [f[`A${k}`].o.clone(), f[`A${k}`].o.clone().add(V(0, 0, by))] }));

export const lesson: Lesson = {
  name: row.name,
  lift: {
    ...row,
    gear(m) {
      const g = row.gear(m);
      const { seat, 'foot plates': plates, handle } = g.parts;
      const col = column(m, FOOT_OF_COLUMN, V(0, 0, -1), 0.86);
      // Two prongs hold the handle by its lower crosspiece when nobody else does.
      const rest = group(box(0.045, 0.7, 0.04, m.frame, 0, 0.39, REST.z + 0.035), box(0.12, 0.012, 0.075, m.frame, 0, REST.y - 0.0785, REST.z + 0.02));
      const pin = pinned(m, col.frame, -1);
      // The clip between the handle and the cable: a loop with a gate that swings shut.
      const loop = rod([[0.012, 0.017], [0.022, 0.017], [0.034, 0.008], [0.034, -0.008], [0.022, -0.017], [-0.022, -0.017], [-0.034, -0.008], [-0.034, 0.008], [-0.022, 0.017]].map(([z, y]) => V(0, y, z)), 0.0042, m.steel, 60, 10);
      const gate = group(put(cyl(0.0042, 0.036, m.iron, 'z', 10), 0, 0, 0.018));
      gate.position.set(0, 0.017, -0.022);
      const clip = group(loop, gate);
      const tie = (h: Pose) => h.at!.handle.clone().add(V(0, 0, 0.13));
      const wound = col.pulley.distanceTo(REST.clone().add(V(0, 0, 0.13)));
      return {
        root: group(seat, plates, rest, col.frame, col.cable, handle, clip),
        parts: { seat, 'foot plates': plates, 'handle rest': rest, column: col.frame, cable: col.cable, handle },
        move(p, _f, eye) { handle.position.copy(p.at!.handle); clip.position.copy(tie(p)); gate.rotation.x = 0.75 * (1 - smooth(p.at!.clip?.x ?? 1)); pin(p.at!.pin); col.run(tie(p), wound); col.see(eye); },
      };
    },
  },
  rests: { hook: REST, half: 0.05, stand: true },
  steps: [
    {
      title: 'Choose a light weight', text: 'Start light. Push the pin all the way in, under a light plate.',
      seconds: 5.2, still: 4.6, view: STACK, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.02, 0, 0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Take the handle', text: 'Sit near the front of the seat. Clip on the close handle, take it in both hands and tug to check.',
      seconds: 7.5, still: 5.2, view: { ...FRONTISH, dist: 4.2, at: [0, 0.86, 0.42] }, then: { view: { az: 60, el: 18, dist: 2.1, at: [0, 0.86, 0.6] }, from: 1.7 }, pose: sitting,
      marks: (_rig, t) => (t > 3.5 && t < 5.4 ? [{ dot: CLIP.clone().add(V(0.01, 0.02, 0)), label: 'Clip closed', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Check your grip', text: 'Palms face each other, thumbs wrapped around. Keep your wrists in line with your forearms.',
      seconds: 5.2, still: 4, view: { az: 160, el: 58, dist: 1.25, at: [0, 0.84, 0.66] }, then: { view: { az: 96, el: 16, dist: 1.7, at: [0, 0.86, 0.55] }, from: 2.7 }, pose: gripping,
      marks: (rig, t) => (t > 1.4 && t < 2.8 ? [{ dot: rig.F.WL.o.clone().add(V(-0.035, 0.035, 0)), label: 'Thumbs around', side: 1, dy: -56 }] : t > 3.5 ? [{ line: [rig.F.AL.o.clone(), rig.F.WL.o.clone()] }, { dot: rig.F.WL.o.clone(), label: 'Straight wrist', side: 1, dy: 56 }] : []),
    },
    {
      title: 'Slide back', text: 'Put your feet flat on the plates. Push back slowly until your arms are long. Keep your back tall and your knees a little bent.',
      seconds: 8.4, still: 7.4, view: FRONTISH, then: { view: SIDE, from: 3 }, pose: back,
      marks: (rig, t) => (t > 3.4 && t < 6 ? [{ arrow: [outer(rig.F.P.o, 0.24), outer(rig.F.P.o, 0.24).add(V(0, 0, -0.2))] }] : t > 6.4 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.04), label: 'Arms long', side: 1, dy: -50 }, { dot: outer(rig.F.SL.o, rig.F.SL.o.x + 0.06), label: 'Knees bent', side: 1, dy: 46 }] : []),
    },
    {
      title: 'Get set', text: 'Sit tall. Let your shoulder blades reach forward, but don’t round your back. Tighten your middle.',
      seconds: 5.2, still: 3, view: SIDE, pose: (t) => ({ ...sat(0), brace: smooth((t - 0.6) / 1) }),
      marks: (rig, t) => (t > 0.6 ? [trunk(rig.F), { dot: outer(at(rig.F.C, 0, 0.12, 0), 0.24), label: 'Back tall', side: -1, dy: -40 }] : []),
    },
    {
      title: 'Back and elbows', text: 'Let your shoulder blades move together as you pull. Drive your elbows back in one smooth movement.',
      seconds: 5.4, still: 1.6, view: BEHIND, pose: shoulders, caption: (t) => (t < TOGETHER - 0.2 ? 'Watch the shoulder blades' : 'Now the whole pull'),
      marks: (rig, t) => (t > 0.3 && t < 1.9 ? blades(rig.F, -0.09) : t > TOGETHER && t < 4.5 ? [...blades(rig.F, -0.09), ...elbows(rig.F, -0.15)] : []),
    },
    {
      title: 'Pull', text: 'Breathe out. Pull the handle to your upper stomach, elbows close to your sides. Don’t lean back.',
      seconds: 5.2, still: 4.4, view: SIDE, then: { view: { az: 74, el: 14, dist: 2.7, at: [0, 0.86, 0.12] }, from: 2.1 }, pose: (t) => sat(pull(t)), caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.4 && t < 2 ? elbows(rig.F, -0.17) : t > 3 ? [{ dot: sat(1).at!.handle.clone(), label: 'Upper stomach', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Return', text: 'Breathe in. Take two seconds to straighten your arms. Let your shoulder blades reach forward, back tall.',
      seconds: 5.2, still: 3.4, view: SIDE, pose: (t) => sat(reach(t)),
      marks: (rig, t) => (t > 2.8 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.04), label: 'Arms nearly straight', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Rocking', text: 'Don’t rock back and forth to move the weight. Keep your back tall and still. If you have to rock, use less weight.',
      seconds: 7.6, still: 2.4, view: SIDE, pose: (t) => { const { d, lean } = rocking(t); return sat(d, lean); },
      badge: (t) => (t > 0.1 && t < 3.6 ? 'Mistake' : t > 3.9 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F)],
    },
    {
      title: 'Put it back', text: 'Bend your knees and slide forward with the handle. Let go only when the weights rest. Then take your feet down.',
      seconds: 7.8, still: 2.6, view: { ...FRONTISH, az: 70, dist: 3.9 }, pose: putBack,
      marks: (_rig, t) => (t > 2 && t < 4.2 ? [{ dot: V(0.15, 0.37, FOOT_OF_COLUMN.z), label: 'Weights down first', side: 1, dy: 40 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Don’t force it: straighten your arms slowly and slide forward until the weights rest. Go lighter next time.',
      seconds: 6.3, still: 1.7, view: { ...SIDE, az: 74 }, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your back, shoulders or elbows.',
      seconds: once * 2 + 2, still: 2, view: ANGLE, pose: (t) => sat(t < once * 2 ? momentAt(row, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Keep hold and slide forward'; const p = row.phases[momentAt(row, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
