import { Group, type Vector3 } from 'three';
import { LEN, SIDES, V, at, both, lerp, skeleton, toeDir, type Pose, type Side } from '../figure';
import { box, cyl, group, put } from '../gear';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as pulldown, pulling } from '../lifts/cable-lat-pulldown';
import { FEET } from '../stand';

/** Where the bar hangs with the weights down: within reach standing up, out of reach from the seat. */
const REST = V(0, 1.86, -0.045);
const HALF = 0.31;
/** How far above snug the thigh pad starts. */
const PAD_UP = 0.1;
/** How far the pad's locking knob stands out before it is pushed home. */
const LOCK_OUT = 0.05;
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** The bar where the rep puts it, and the weights as far off the stack as it is below its rest. */
const rep = (d: number, back = 0): Pose => { const p = pulling(d, back); p.at = { ...p.at, top: REST.clone(), sat: V(0, 0, 0) }; return p; };

// ---- standing astride the seat, and sitting with the knees under the pad
/** A foot beside the seat (0), or flat in front with the knee under the pad (1). */
const foot = (s: number, u: number) => ({ ankle: V(s * lerp(0.31, 0.15, smooth((u - 0.45) / 0.55)), 0.08 + 0.035 * Math.sin(Math.PI * u), lerp(0.07, 0.385, smooth(u))), pole: V(s * lerp(0.4, 0.1, smooth(u)), smooth(u), lerp(1, 0.8, u)), toe: toeDir(s, lerp(20, 10, u)) });
const LONG = { ...bodyOf(pulling(0)), feet: [0, 0] as [number, number] };
const HOLDING: Body = { ...LONG, hip: [0.845, 0.03], lean: 0, neck: -14, hand: REST.clone().setX(HALF), elbow: V(0.5, -1, 0.1), girdle: V(0, 0.03, 0) };
const CROUCHED: Body = { ...HOLDING, hip: [0.58, 0.38], lean: 42, neck: 6, hand: V(0.3, 0.42, 0.6), elbow: V(0.6, 0, -1), front: V(0, -0.2, 1), back: V(1, 0, 0), girdle: V(0, 0, 0) };
const DOWN: Body = { ...HOLDING, neck: 0, hand: V(0.35, 0.79, 0.1), elbow: V(0.4, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.1), girdle: V(0, 0, 0) };
const RAISING: Body = { ...DOWN, neck: -6, hand: V(0.38, 1.36, 0.36), elbow: V(0.7, -1, -0.2), front: V(0, 0.3, 1), back: V(0.6, 0.6, -0.6) };
const NEARLY: Body = { ...HOLDING, hand: V(HALF, REST.y - 0.06, 0.02) };
const REACH: Keys = [[0.6, DOWN], [2, RAISING], [3, NEARLY], [3.5, HOLDING]];
const STANCE: Pose = { hip: V(0, 0, 0), pelvis: 0, chest: 0, head: 0, arm: {} as Pose['arm'], leg: FEET };
function moving(keys: Keys, t: number, feet: Record<Side, number>, held: boolean): Pose {
  const p = move(keys, t, STANCE);
  p.leg = both((s, k) => foot(s, feet[k]));
  p.at = { top: REST.clone(), bar: REST.clone(), sat: V(0, 0, 0) };
  if (!held) p.at.free = V(0, 0, 0);
  return p;
}
const reaching = (t: number) => moving(REACH, t, { L: 0, R: 0 }, t >= 3.5);
/** Down onto the back of the seat, then forward with the knees under the pad. The bar stays on its stack until the arms are long, then it comes along. */
const SIT: Keys = [[0, HOLDING], [1.2, { ...HOLDING, hip: [0.7, -0.07], lean: 3, neck: -13 }], [2.2, { ...LONG, hip: [0.56, -0.12], lean: -5 }], [2.5, { ...LONG, hip: [0.553, -0.115], lean: -6 }], [3.7, LONG]];
const SAT = 3.7;
function sitting(t: number): Pose {
  const p = moving(SIT, t, { L: part(t, 1.9, 2.8), R: part(t, 2.7, 3.6) }, true);
  const F = skeleton(p);
  const sh = F.UL.o;
  const z = lerp(REST.z, pulling(0).at!.bar.z, 1);
  const far = sh.y + Math.sqrt(((LEN.upper + LEN.fore) * 0.9992) ** 2 - (HALF - sh.x) ** 2 - (z - sh.z) ** 2);
  // The lower of the two, without a corner where one takes over.
  const y = -0.018 * Math.log(Math.exp(-REST.y / 0.018) + Math.exp(-far / 0.018));
  const bar = V(0, t <= 0 ? REST.y : t >= SAT ? far : y, z);
  for (const [k, s] of SIDES) p.arm[k].hand = bar.clone().setX(s * HALF);
  p.at!.bar = bar;
  return p;
}

// ---- choosing the weight first, crouched beside the stack: pin out, up to a light plate, all the way in
/** The plate the pin is under for the whole lesson, the face of the stack, and how far out the pin comes. */
const PIN = V(0, 0.52, 0.925);
const PIN_OUT = 0.1;
const BESIDE = 0.47;
function choosing(t: number): Pose {
  const [out, low] = along([[0.4, 0, 1], [1, 1, 1], [1.9, 1, 0], [2.2, 1, 0], [3.1, 0, 0]], t);
  const pin = V(0, -0.1 * low, -PIN_OUT * out);
  const away = V(0.07, -0.02, -0.12).multiplyScalar(smooth(part(t, 3.4, 4.3)));
  const p = move([[0, CROUCHED], [1, CROUCHED]], 0, STANCE);
  p.leg = both((s) => ({ ankle: V(s * 0.12, 0.08, 0.5), pole: V(s * 0.2, 0.2, 1), toe: toeDir(s, 12) }));
  shifted(p, V(BESIDE, 0, 0));
  Object.assign(p.arm.R, { hand: PIN.clone().add(pin).add(V(0, 0, -0.075)).add(away), pole: V(-0.2, -0.6, -1), front: V(-0.2, 0, 1), over: V(0, 1, 0), girdle: [0, 0, 0.02] });
  p.at = { bar: REST.clone(), top: REST.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), pin };
  return p;
}

// ---- then the pad, both hands on top of it
function setting(t: number): Pose {
  const up = PAD_UP * (1 - smooth(part(t, 1, 2.8)));
  const p = rep(0);
  p.pelvis = 2; p.chest = 4; p.head = 14;
  p.arm = both((s) => ({ hand: V(s * 0.19, 0.668 + 0.062 + 0.044 + up, 0.27), pole: V(s * 0.8, -0.6, -0.4), front: V(0, 0.4, 1), flat: true }));
  p.at = { bar: REST.clone(), top: REST.clone(), sat: V(0, 0, 0), free: V(0, 0, 0), pad: V(0, up, 0), lock: V(LOCK_OUT * (1 - smooth(part(t, 3, 3.6))), 0, 0) };
  return p;
}

const pull = (t: number) => part(t, 0.5, 2.1);
const rise = (t: number) => 1 - part(t, 0.4, 2.7);
/** The shoulder blades alone, once: a small pull with the arms still long. Then the same start carries on into the whole pull. */
const TOGETHER = 3.1;
function shoulders(t: number): Pose {
  if (t > TOGETHER) return rep(along([[TOGETHER, 0], [4.8, 1], [5.1, 1]], t)[0]);
  const [u] = along([[0.5, 0], [1.3, 1], [1.9, 1], [2.7, 0]], t);
  const p = rep(0);
  for (const [k] of SIDES) { p.arm[k].girdle = [0, lerp(0.05, -0.012, u), 0]; p.arm[k].hand.y -= 0.062 * u; }
  p.at!.bar.y -= 0.062 * u;
  return p;
}
const swinging = (t: number) => { const [d, back] = along([[0.4, 0, 0], [1.6, 1, 30], [2.2, 1, 30], [3.8, 0, 0], [4.2, 0, 0], [5.5, 1, 0], [5.8, 1, 0], [7.6, 0, 0]], t); return { d, back }; };
/** Up again with the bar: it touches down on its stack, then the hands let go. */
const letGo = (t: number) => { const p = moving(REACH, 3.5 - t, { L: 0, R: 0 }, t < 0.02); return p; };
const putBack = (t: number) => (t < SAT ? sitting(SAT - t) : letGo(t - SAT - 0.5));
const LOW = 3.4;
const stuck = (t: number) => (t < LOW ? rep(along([[0.2, 0], [1.2, 0.55], [1.9, 0.5], [LOW - 0.2, 0], [LOW, 0]], t)[0]) : sitting(SAT - (t - LOW)));

const once = repSeconds(pulldown);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...pulldown.view, dist: 5, at: [0, 1.1, 0.2] };
const FRONT: View = { az: 52, el: 8, dist: 5, at: [0, 1.1, 0.15] };
/** One hand on the bar, from the side and a little below. */
const GRIP: View = { az: 50, el: -4, dist: 1.4, at: [HALF - 0.03, REST.y - 0.04, REST.z] };
const SIDE: View = { az: 90, el: 4, dist: 4.9, at: [0, 1.1, 0.25] };
type F = Parameters<NonNullable<Lesson['steps'][number]['marks']>>[0]['F'];
const backs = (f: F, by: number): Mark[] => SIDES.map(([, s]) => { const from = at(f.C, s * 0.1, 0.17, -0.15); return { arrow: [from, from.clone().add(V(0, by, 0))] }; });
const trunk = (f: F): Mark => ({ line: [outer(f.P.o, 0.24), outer(at(f.C, 0, 0.27, 0), 0.24)] });
const elbows = (f: F, by: Vector3): Mark[] => SIDES.map(([k]) => ({ arrow: [f[`A${k}`].o.clone(), f[`A${k}`].o.clone().add(by)] }));

export const lesson: Lesson = {
  name: pulldown.name,
  lift: {
    ...pulldown,
    gear(m) {
      const g = pulldown.gear!(m);
      // The roller, its rod and its arm slide on a taller post.
      const [foam, pin, post, arm] = [...g.parts.pad.children];
      const slides = group(foam, pin, arm);
      const taller = box(0.05, 0.84, 0.05, m.frame, 0, 0.43, 0.47);
      g.parts.pad.remove(post);
      g.parts.pad.add(slides, taller);
      const knob = group(put(cyl(0.007, 0.07, m.steel, 'x'), 0.035, 0, 0), put(cyl(0.018, 0.03, m.steel, 'x'), 0.075, 0, 0));
      knob.position.set(0.02, 0.668, 0.47);
      slides.add(knob);
      // Only the three top plates are light enough to start with: the rest stay down, and the pin rides under the third.
      const stack = g.parts.tower.children.find((o) => o instanceof Group)!;
      for (const heavy of stack.children.slice(3)) g.parts.tower.add(heavy);
      const picker = group(put(cyl(0.008, 0.1, m.steel, 'z'), 0, 0, 0.03), put(cyl(0.019, 0.035, m.steel, 'z'), 0, 0, -0.035));
      stack.add(picker);
      return { ...g, move(p, f, eye) { g.move(p, f, eye); slides.position.y = p.at!.pad?.y ?? 0; knob.position.x = 0.02 + (p.at!.lock?.x ?? 0); picker.position.copy(PIN).add(p.at!.pin ?? V(0, 0, 0)); } };
    },
  },
  rests: { hook: REST, roller: { y: 0.668, z: 0.29 } },
  steps: [
    {
      title: 'Choose a light weight', text: 'Leave the weights resting. Push the pin all the way in, under a light plate.',
      seconds: 5.6, still: 5, view: { az: 247, el: 14, dist: 1.9, at: [0.05, 0.58, 0.82] }, pose: choosing,
      marks: (_rig, t) => (t > 3.1 ? [{ dot: PIN.clone().add(V(-0.02, 0, -0.03)), label: 'All the way in', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Set the pad', text: 'Sit with your feet flat. Lower the pad until it is snug on your thighs, then lock it.',
      seconds: 5.8, still: 5, view: FRONT, then: { view: { ...FRONT, dist: 3.4, at: [0, 0.8, 0.25] }, from: 1.6 }, pose: setting,
      marks: (_rig, t) => (t > 3.4 ? [{ dot: V(0.12, 0.668, 0.47), label: 'Locked', side: -1, dy: -60 }, { dot: V(0.25, 0.64, 0.29), label: 'Snug on thighs', side: 1, dy: 80 }] : []),
    },
    {
      title: 'Take the bar', text: 'Slide your knees out and stand up. Hold the bar a little wider than your shoulders, palms facing away, thumbs around.',
      seconds: 6.8, still: 4.2, view: { ...ANGLE, az: 160, dist: 5.4, at: [0, 1.15, 0.1] }, then: { view: GRIP, from: 4.8 }, pose: reaching,
      marks: (_rig, t) => (t > 5.8 ? [{ dot: V(HALF - 0.03, REST.y - 0.01, REST.z + 0.02), label: 'Thumb around', side: 1, dy: 70 }] : t > 3.4 && t < 4.8 ? [{ dot: V(-HALF - 0.05, REST.y, REST.z) }, { dot: V(HALF + 0.05, REST.y, REST.z), label: 'Wider than shoulders', side: 1, dy: -34 }] : []),
    },
    {
      title: 'Sit down with it', text: 'Hold on and sit at the back of the seat. Slide your knees under the pad, one at a time.',
      seconds: 6.3, still: 5, view: { ...FRONT, az: 40, el: 14, dist: 4.4, at: [0, 1, 0.15] }, pose: (t) => sitting(t - 0.4),
      marks: (rig, t) => (t > 4 ? [{ dot: outer(rig.F.SL.o, 0.2), label: 'Knees under the pad', side: 1, dy: 50 }] : []),
    },
    {
      title: 'Get set', text: 'Feet flat, arms long. Lift your chest, lean back slightly and tighten your middle.',
      seconds: 5, still: 3, view: SIDE, pose: (t) => ({ ...rep(0), brace: smooth((t - 0.6) / 1) }),
      marks: (rig, t) => (t > 0.6 ? [trunk(rig.F), { dot: outer(at(rig.F.C, 0, 0.14, 0), 0.24), label: 'Lean back slightly', side: -1, dy: -64 }, { dot: rig.F.FL.o.clone().add(V(0.03, -0.05, 0.06)), label: 'Feet flat', side: 1, dy: 26 }] : []),
    },
    {
      title: 'Shoulders first', text: 'Start every pull by drawing your shoulder blades down. Then keep going in one smooth pull.',
      seconds: 5.4, still: 1.6, view: { az: 165, el: 6, dist: 3.4, at: [0, 1.3, 0] }, pose: shoulders,
      marks: (rig, t) => (t > 0.3 && t < 1.9 ? backs(rig.F, -0.11) : t > TOGETHER && t < 4.6 ? [...backs(rig.F, -0.11), ...elbows(rig.F, V(0, -0.15, 0))] : []),
    },
    {
      title: 'Pull down', text: 'Breathe out. Pull your elbows down until the bar reaches your upper chest, in front of your neck.',
      seconds: 5.6, still: 4.6, view: FRONT, then: { view: { az: 52, el: 6, dist: 2.9, at: [0, 1.15, 0] }, from: 2.2 }, pose: (t) => rep(pull(t)), caption: (t) => (t > 2.6 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.4 && t < 2 ? elbows(rig.F, V(0, -0.17, 0)) : t > 3.3 ? [{ dot: rep(1).at!.bar.clone(), label: 'Upper chest', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Let it rise', text: 'Breathe in. Take about two seconds, until your arms are long. Stay in control so it never yanks you up.',
      seconds: 6.3, still: 4, view: SIDE, pose: (t) => rep(rise(t)),
      marks: (rig, t) => (t > 3 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.04), label: 'Arms long', side: 1, dy: 0 }] : []),
    },
    {
      title: 'Swinging it down', text: 'Don’t swing back to move the weight. Keep the same slight lean. If you have to swing, use less weight.',
      seconds: 7.8, still: 2, view: SIDE, pose: (t) => { const { d, back } = swinging(t); return rep(d, back); },
      badge: (t) => (t > 0.3 && t < 3.9 ? 'Mistake' : t > 4.1 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F)],
    },
    {
      title: 'Put it back', text: 'Keep hold. Slide your knees out, then stand up with the bar. Let go only when the weights rest on the stack.',
      seconds: 7.4, still: 3.6, view: { ...FRONT, az: 62 }, pose: putBack,
      marks: (_rig, t) => (t > 2.9 && t < 4.6 ? [{ dot: V(0.15, 0.37, 0.98), label: 'Weights down first', side: 1, dy: 40 }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Let the bar rise slowly, then stand up with it. Rest, and use less weight next time.',
      seconds: 7.1, still: 1.8, view: { ...SIDE, az: 74 }, pose: stuck, badge: (t) => (t > 1 && t < 2.3 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your shoulders, elbows or neck.',
      seconds: once * 2 + 0.6, still: 2, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(pulldown, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Keep hold and stand up'; const p = pulldown.phases[momentAt(pulldown, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
