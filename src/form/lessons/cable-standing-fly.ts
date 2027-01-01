import type { Vector3 } from 'three';
import { SIDES, V, at, both, lerp, rad, skeleton, toeDir, type Arm, type Leg, type Pose } from '../figure';
import { aim, column, handle } from '../cables';
import { box, cyl, group, nearGlass, put } from '../gear';
import { arriving, type Hold } from '../leg-machine';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as fly } from '../lifts/cable-standing-fly';
import { choosing, faced, pinned } from '../weight-pin';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** The columns, the same as in the demo, and where a handle hangs from its pulley with the weights down. */
const COLUMN = V(1.32, 0, -0.32);
const PULLEY = V(1.19, 1.36, COLUMN.z);
const HANG = V(1.17, 1.205, COLUMN.z);
/** How far above its place the pulley starts, and how far its knob comes out. */
const RAISED = 0.26;
const KNOB_OUT = 0.035;
const KNOB = 0.1;

/** Where the handles are: in each hand, or hanging from the pulley. */
function held(p: Pose, left: boolean, right: boolean): Pose {
  p.at = { ...p.at };
  for (const [k, s, name, has] of [['L', 1, 'left', left], ['R', -1, 'right', right]] as const) {
    const a = p.arm[k];
    p.at[name] = has ? a.hand.clone() : HANG.clone().setX(s * HANG.x);
    p.at[`${name} end`] = p.at[name].clone().addScaledVector(has ? a.thumb!.clone().normalize() : V(0, 0, 1), 0.1);
  }
  return p;
}

// ---- standing between the columns, and walking from one to the other
/** Where the feet are when the lifter stands in the middle. The right one stays when the left steps forward. */
const BACK = -0.303;
const SPREAD = { L: 0.11, R: -0.12 };
const flat = (x: number, z: number, lift: number, out: Vector3): Leg => ({ ankle: V(x, 0.08 + lift, z), pole: V(Math.sign(out.x) * 0.1, 0, 1), toe: out });
const [OUT_L, OUT_R] = [toeDir(1, 8), toeDir(-1, 11)];
/** The right foot, its heel up this many degrees over the same spot. */
function rearFoot(up: number): Leg {
  const a = rad(up);
  const toe = OUT_R.clone().multiplyScalar(Math.cos(a)).add(V(0, -Math.sin(a), 0));
  const sole = V(0, Math.cos(a), 0).addScaledVector(OUT_R, Math.sin(a));
  const ball = V(SPREAD.R, 0.025, BACK).addScaledVector(OUT_R, 0.11);
  return { ankle: ball.addScaledVector(sole, 0.055).addScaledVector(toe, -0.11), toe, sole, toes: OUT_R.clone(), pole: V(-0.1, 0, 1) };
}
type Stance = { x: number; y: number; z: number; lean: number; leg: Pose['leg'] };
const stood = (b: Stance, arm: Pose['arm']): Pose => ({ hip: V(b.x, b.y, b.z), pelvis: b.lean, chest: b.lean, head: 2, arm, leg: b.leg });
/** From the middle (0) to one foot ahead (1). */
function stepping(u: number): Stance {
  const z = lerp(BACK, 0.25, smooth(part(u, 0.1, 0.9)));
  const on = smooth(part(u, 0, 0.95));
  return { x: 0, y: lerp(0.887, 0.876, smooth(part(u, 0, 0.4))) - 0.012 * Math.sin(Math.PI * part(u, 0.1, 1)) ** 2, z: lerp(BACK + 0.01, 0, on), lean: lerp(0, 8, on), leg: { L: { ...flat(SPREAD.L, z, 0.045 * Math.sin(Math.PI * part(u, 0.1, 0.9)), OUT_L), pole: V(0.1, 0, 1) }, R: rearFoot(25 * smooth(part(u, 0.45, 1))) } };
}
/** How far across the lifter stands to reach each handle, and when each foot goes where. */
const ACROSS = 0.52;
const STEPS: Record<'L' | 'R', [from: number, to: number, x: number][]> = {
  L: [[0.2, 0.75, ACROSS], [2.55, 3.1, 0], [3.65, 4.2, -ACROSS], [5.05, 5.6, 0]],
  R: [[0.75, 1.3, ACROSS], [2, 2.55, 0], [3.1, 3.65, -ACROSS], [5.6, 6.15, 0]],
};
function walking(t: number): Stance {
  const leg = both((s, k) => {
    let x = 0;
    let up = 0;
    for (const [from, to, end] of STEPS[k]) { const u = part(t, from, to); if (u > 0) { x = lerp(x, end, smooth(u)); up = 0.04 * Math.sin(Math.PI * u); } }
    return flat(SPREAD[k] + x, BACK, up, k === 'L' ? OUT_L : OUT_R);
  });
  const half = (leg.L.ankle.x - leg.R.ankle.x) / 2;
  return { x: (leg.L.ankle.x + leg.R.ankle.x) / 2 + 0.005, y: 0.08 + Math.sqrt(0.807 ** 2 - Math.max(0, half - 0.115) ** 2), z: BACK + 0.01, lean: 0, leg };
}
// ---- the arms, each from its side to its handle and in to the chest. Places on the body go where the body goes.
const SIDE_HOLD = (x: number): Hold => ({ hand: V(x + 0.29, 0.79, BACK + 0.05), pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) });
const CHEST_AT = V(0.17, 0.29, 0.25);
const CHEST = (b: Stance, s = 1): Hold => ({ hand: V(s * b.x + CHEST_AT.x, b.y + CHEST_AT.y, b.z + CHEST_AT.z), pole: V(0.75, -0.9, -0.35), thumb: V(0, 1, 0.12), over: V(1, 0, 0.1) });
const AT_HANDLE: Hold = { hand: HANG.clone(), pole: V(0, -1, -0.35), thumb: V(0, 0, 1), over: V(0.2, 1, 0) };
const NEARLY: Hold = { ...AT_HANDLE, hand: HANG.clone().add(V(-0.07, 0.01, 0.05)) };
const HALFWAY = (b: Stance, s: number): Hold => ({ hand: V(s * b.x + 0.5, 1.2, BACK + 0.24), pole: V(0.4, -1, -0.3), thumb: V(0, 0.6, 0.8), over: V(0.8, 0.6, 0) });
const GIRDLE: Arm['girdle'] = [0, -0.005, 0];
/** When each hand has hold of its handle, and when the lifter stands in the middle with both. */
const TAKEN = { L: 1.5, R: 4.5 };
const BOTH = 6.2;
function taking(t: number): Pose {
  const b = walking(t);
  const arm = both((s, k) => {
    const at = TAKEN[k];
    return arriving([[at - 1.2, SIDE_HOLD(s * b.x), 0.5], [at - 0.35, NEARLY, 1], [at - 0.12, AT_HANDLE, 1], [at, AT_HANDLE, 0], [at + 0.15, AT_HANDLE, 0], [at + 0.7, HALFWAY(b, s), 0], [at + 1.25, CHEST(b, s), 0]], t, s, GIRDLE);
  });
  const p = held(stood(b, arm), t >= TAKEN.L, t >= TAKEN.R);
  p.at!.rack = V(0, 0, 0);
  return p;
}
const atChest = (b: Stance) => held(stood(b, both((s) => arriving([[0, CHEST(b, s), 0], [1, CHEST(b, s), 0]], 0, s, GIRDLE))), true, true);
const AHEAD = stepping(1);
/** A rep, with the elbows bent as in the demo or to this angle: then the elbows stay out and back and the hands come round to the front, as in a press. */
function rep(d: number, elbow = 158): Pose {
  const p = fly.pose(d);
  if (elbow !== 158) {
    const F = skeleton(p);
    const long = (e: number) => Math.sqrt(0.3 ** 2 + 0.32 ** 2 - 2 * 0.3 * 0.32 * Math.cos(rad(e)));
    const w = (158 - elbow) / 74;
    const Y = V(0, 1, 0);
    for (const [k, s] of SIDES) {
      const a = p.arm[k];
      const sh = F[`U${k}`].o;
      const round = rad(-s * 42 * w);
      a.hand.sub(sh).multiplyScalar(long(elbow) / long(158)).applyAxisAngle(Y, round).add(sh);
      a.pole!.setY(lerp(-0.55, -0.1, w)).applyAxisAngle(Y, round);
    }
  }
  return held(p, true, true);
}
/** From the chest (0) to long arms in front with the hands together (1). */
function pressing(u: number): Pose {
  const end = rep(1);
  if (u >= 1) return end;
  const g = end.arm.L.girdle!;
  const to: Hold = { hand: end.arm.L.hand, pole: end.arm.L.pole!, thumb: end.arm.L.thumb!, over: end.arm.L.over! };
  return held(stood(AHEAD, both((s) => arriving([[0, CHEST(AHEAD, s), 0], [1, to, 0]], u, s, [lerp(0, g[0], u), lerp(-0.005, g[1], u), lerp(0, g[2], u)]))), true, true);
}

// ---- first the pin of the right-hand stack, then its pulley
const PIN = V(-COLUMN.x + 0.055, 0.52, COLUMN.z);
function picking(t: number): Pose {
  const p = choosing(t, V(0, PIN.y, 0), 1);
  const off = p.at!.pin.clone();
  shifted(faced(p, -90), V(PIN.x, 0, PIN.z));
  p.at = { pin: off, rack: V(0, 0, 0) };
  return held(p, false, false);
}
/** Knob out, pulley down to shoulder height, knob in, and a tug. */
function setting(t: number): Pose {
  const [out, up, tug] = along([[0.5, 0, 1, 0], [1, 1, 1, 0], [1.4, 1, 1, 0], [2.9, 1, 0, 0], [3.2, 1, 0, 0], [3.6, 0, 0, 0], [4, 0, 0, 0], [4.5, 0, 0, 1], [5, 0, 0, 0]], t);
  const stands = V(-0.72, 0, COLUMN.z + 0.02);
  const own = (x: number, y: number, z: number) => { const w = V(x, y, z).sub(stands); return V(w.z, w.y, -w.x); };
  const y = PULLEY.y + RAISED * up;
  const p: Pose = {
    hip: V(0, 0.908, -0.01), pelvis: 2 * tug, chest: 2 * tug, head: -4 - 8 * up,
    arm: {
      L: { hand: own(-1.245, y, COLUMN.z + KNOB + KNOB_OUT * out), pole: V(0.6, -1, -0.2), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(1, 0, 0), girdle: [0, 0.01, 0.02] },
      R: { hand: own(-1.245, y, COLUMN.z - 0.065), pole: V(-0.6, -1, -0.2), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(-1, 0, 0), girdle: [0, 0.01, 0.02], loose: 0.5 },
    },
    leg: both((s) => ({ ankle: V(s * 0.115, 0.08, -0.01), pole: V(0, 0, 1), toe: toeDir(s, 12) })),
  };
  shifted(faced(p, -90), stands);
  p.at = { raised: V(0, RAISED * up, 0), knob: V(KNOB_OUT * out, 0, 0), rack: V(0, 0, 0) };
  held(p, false, false);
  for (const name of ['left', 'left end', 'right', 'right end']) p.at[name].y += RAISED * up;
  return p;
}

// ---- what each step plays
const forward = (t: number) => atChest(stepping(part(t, 0.4, 2)));
/** In to the chest from wherever the arms are, then a step back. */
const IN = 1.3;
const STEPPED = 2.9;
const leaving = (t: number) => (t < IN ? pressing(1 - smooth(part(t, 0.2, IN))) : t < STEPPED ? atChest(stepping(1 - part(t, IN, STEPPED))) : taking(BOTH - (t - STEPPED)));
/** Bending the elbows on the way out turns it into a press; then a clean rep. */
function bending(t: number): Pose {
  const [d, e] = along([[0.1, 1, 158], [1.5, 0, 84], [1.8, 0, 84], [2.8, 1, 158], [3.3, 1, 158], [5.3, 0, 158], [5.6, 0, 158], [7, 1, 158]], t);
  return rep(d, e);
}
/** From this far through a rep in to the chest: the elbows bend and the hands come to the body. */
function folding(d: number, u: number): Pose {
  const from = rep(d);
  if (u <= 0) return from;
  const a = from.arm.L;
  const g = a.girdle!;
  const start: Hold = { hand: a.hand, pole: a.pole!, thumb: a.thumb!, over: a.over! };
  return held(stood(AHEAD, both((s) => arriving([[0, start, 0], [1, CHEST(AHEAD, s), 0]], u, s, [lerp(g[0], 0, u), lerp(g[1], -0.005, u), lerp(g[2], 0, u)]))), true, true);
}
const CAUGHT = 3.2;
/** Halfway and no further; then in to the chest, and a step back. */
const stuck = (t: number) => (t < 1.9 ? rep(along([[0.1, 0], [1.1, 0.5], [1.9, 0.42]], t)[0]) : t < CAUGHT ? folding(0.42, smooth(part(t, 1.9, CAUGHT))) : atChest(stepping(1 - part(t, CAUGHT + 0.1, CAUGHT + 1.9))));
const once = repSeconds(fly);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...fly.view };
const FRONT: View = { az: 14, el: 10, dist: 5.4, at: [0, 0.98, -0.1] };
const OVERHEAD: View = { az: 4, el: 52, dist: 4, at: [0, 1.1, 0.1] };
type F = ReturnType<typeof skeleton>;
/** An arrow at each hand along its arc: inward, or outward when `by` is below zero. */
const sweep = (f: F, by: number): Mark[] => SIDES.map(([k, s]) => { const a = f[`W${k}`].o; const sh = f[`U${k}`].o; const out = a.clone().sub(sh).setY(0).normalize(); return { arrow: [a.clone(), a.clone().add(V(-out.z * s * by, 0, out.x * s * by))] }; });
const elbowLines = (f: F): Mark[] => SIDES.map(([k]) => ({ line: [f[`U${k}`].o.clone(), f[`A${k}`].o.clone(), f[`W${k}`].o.clone()] }));

export const lesson: Lesson = {
  name: fly.name,
  lift: {
    ...fly,
    gear(m) {
      const cols = SIDES.map(([, s]) => column(m, V(s * COLUMN.x, 0, COLUMN.z), V(-s, 0, 0), PULLEY.y));
      const grips = SIDES.map(() => handle(m));
      const pins = cols.map((c) => pinned(m, c.frame, 1));
      // Each pulley slides on a post down the front of its column, and a sprung knob holds it.
      const slides = cols.map((c, i) => {
        const s = SIDES[i][1];
        const [wheel, block] = [0.13, 0.075].map((z) => c.frame.children.find((o) => Math.abs(o.position.z - z) < 1e-6)!);
        const knob = group(put(cyl(0.007, 0.08, m.steel, 'x'), s * 0.04, 0, 0), put(cyl(0.018, 0.03, m.steel, 'x'), s * KNOB, 0, 0));
        const ride = group(wheel, block, put(knob, 0, PULLEY.y, 0.075));
        c.frame.add(ride, box(0.04, 2.05, 0.03, m.steel, 0, 1.03, 0.065 - 0.03));
        return { ride, knob };
      });
      const see = nearGlass(cols[0].frame, cols[1].frame);
      const wound = 0.032;
      return {
        root: group(...cols.flatMap((c) => [c.frame, c.cable]), ...grips),
        parts: { 'left column': cols[0].frame, 'right column': cols[1].frame, 'left handle': grips[0], 'right handle': grips[1], 'left cable': cols[0].cable, 'right cable': cols[1].cable },
        move(p, _F, eye) {
          see(p.at!.pin || p.at!.knob ? V(0, 0, 1) : eye);
          SIDES.forEach(([, s], i) => {
            const name = i ? 'right' : 'left';
            const c = cols[i];
            const up = p.at!.raised?.y ?? 0;
            slides[i].ride.position.y = up;
            slides[i].knob.position.x = s * (i ? p.at!.knob?.x ?? 0 : 0);
            c.pulley.y = PULLEY.y + up;
            pins[i](i ? p.at!.pin : undefined);
            const tie = aim(grips[i], p.at![name], p.at![`${name} end`].clone().sub(p.at![name]), c.pulley);
            // The wire runs twice over a pulley inside, so the weights rise half as far as the handle goes.
            c.run(tie, (c.pulley.distanceTo(tie) + wound) / 2);
          });
        },
      };
    },
  },
  rests: { hang: HANG },
  steps: [
    {
      title: 'Choose a light weight', text: 'Use the same light weight on both sides. Push each pin all the way in.',
      seconds: 5.4, still: 4.6, view: { az: 128, el: 15, dist: 2.4, at: [-1.2, 0.66, -0.1] }, pose: picking,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(0.03, 0, 0)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the pulleys', text: 'Set both pulleys at shoulder height. Make sure each one locks.',
      seconds: 5.8, still: 4.2, view: { az: 24, el: 8, dist: 3, at: [-0.92, 1.25, -0.3] }, pose: setting,
      marks: (rig, t) => (t > 3.4 ? [{ line: [V(-0.5, rig.F.UL.o.y, COLUMN.z + 0.2), V(-1.2, rig.F.UL.o.y, COLUMN.z + 0.2)], dash: true }, { dot: V(-1.245, PULLEY.y, COLUMN.z + KNOB), label: 'Locked', side: 1, dy: 70 }] : t > 1.2 && t < 2.9 ? [{ arrow: [V(-1.19, 1.78, COLUMN.z + 0.1), V(-1.19, 1.62, COLUMN.z + 0.1)] }] : []),
    },
    {
      title: 'Take the handles', text: 'Bring one handle in to your chest. Keep hold of it, step across and take the other one.',
      seconds: 6.6, still: 4.4, view: FRONT, pose: taking,
    },
    {
      title: 'Step forward', text: 'From the middle, take one step forward. Bend your knees a little, lean slightly forward and tighten your middle.',
      seconds: 6, still: 4, view: { ...ANGLE, az: 50 }, pose: (t) => ({ ...forward(t), brace: smooth((t - 2.4) / 1) }),
      marks: (rig, t) => (t > 2.4 ? [{ dot: at(rig.F.SL, 0, 0, 0.05), label: 'Knees soft', side: 1, dy: 40 }] : []),
    },
    {
      title: 'Get set', text: 'Press the handles out in front, palms facing each other. Keep your elbows slightly bent.',
      seconds: 5.2, still: 3.6, view: { ...ANGLE, dist: 4 , at: [0, 1.1, 0.1] }, pose: (t) => pressing(smooth(part(t, 0.3, 1.9))),
      marks: (rig, t) => (t > 2.2 ? [...elbowLines(rig.F).slice(0, 1), { dot: rig.F.AL.o.clone(), label: 'Slight bend', side: 1, dy: 56 }] : []),
    },
    {
      title: 'Open', text: 'Breathe in. Open your arms in a wide arc for two seconds. Stop when your hands are level with the front of your chest.',
      seconds: 7.8, still: 4.4, view: ANGLE, then: { view: OVERHEAD, from: 2.8 }, pose: (t) => rep(along([[0.4, 1], [2.6, 0]], t)[0]), caption: (t) => (t > 3.2 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.5 && t < 2.4 ? sweep(rig.F, -0.16) : t > 3.8 ? [{ line: [rig.F.WL.o.clone(), rig.F.WR.o.clone()], dash: true }, { dot: rig.F.WL.o.clone(), label: 'No further back', side: -1, dy: 66 }] : []),
    },
    {
      title: 'Bring together', text: 'Breathe out. Sweep your hands together, as if hugging a tree. Keep the same bend in your elbows.',
      seconds: 6.4, still: 1.2, view: OVERHEAD, then: { view: ANGLE, from: 2.6 }, pose: (t) => rep(along([[0.5, 0], [2.1, 1]], t)[0]),
      marks: (rig, t) => [...(t < 2.6 ? elbowLines(rig.F) : []), ...(t > 0.6 && t < 2 ? sweep(rig.F, 0.16) : [])],
    },
    {
      title: 'Bending your elbows', text: 'Don’t bend and straighten your elbows. That turns it into a press. If the bend changes, use less weight.',
      seconds: 7.6, still: 1.6, view: { ...OVERHEAD, el: 62 }, pose: bending,
      badge: (t) => (t > 0.5 && t < 3 ? 'Mistake' : t > 3.3 ? 'Correct' : null),
      marks: (rig, t) => [...elbowLines(rig.F), ...SIDES.map(([k]): Mark => ({ ring: rig.F[`A${k}`].o.clone(), r: 0.06, bad: t < 3 }))],
    },
    {
      title: 'Put them back', text: 'Bring your hands to your chest and step back. Walk one handle to its pulley, then the other. Don’t let them snap back.',
      seconds: STEPPED + BOTH, still: 1.8, view: FRONT, pose: leaving,
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Bend your elbows, bring your hands to your chest and step back. Go lighter next time.',
      seconds: 5.8, still: 1.7, view: { ...ANGLE, dist: 4.5 }, pose: stuck, badge: (t) => (t > 1 && t < 2.2 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your shoulders or chest.',
      seconds: once * 2 + 2, still: 1.2, view: ANGLE, pose: (t) => (t < once * 2 ? rep(momentAt(fly, t % once).depth) : folding(0, smooth(part(t - once * 2, 0.1, 1.4)))),
      caption: (t) => { if (t >= once * 2) return 'Finished? Hands to your chest'; const p = fly.phases[momentAt(fly, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
