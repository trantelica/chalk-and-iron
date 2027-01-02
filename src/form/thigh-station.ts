// What the hip abduction and hip adduction lessons share: the machine with its
// weight pin and the lever that sets how wide the pads are, and everything the
// lifter does on it besides the rep.
import type { Vector3 } from 'three';
import { V, both, lerp, rad, toeDir, type Arm, type Leg, type Pose, type Side } from './figure';
import { box, cyl, group, put, type Gear, type Materials } from './gear';
import { arriving, type Hold } from './leg-machine';
import { along, flow } from './lesson-kit';
import { legSitting } from './sit';
import { GRIP, HIP, thighParts, thighsAt } from './thighs';
import { choosing, pinned } from './weight-pin';

/** `side` is 1 for pads outside the thighs, -1 for pads between them. `start` is how wide they are with the weights down and `entry` while the lifter gets in, in degrees; `tie` is the machine's own. */
export interface ThighStation { side: 1 | -1; start: number; entry: number; tie: number; hip: Vector3; grip: Vector3 }
export const station = (side: 1 | -1, start: number, entry: number, tie: number): ThighStation => ({ side, start, entry, tie, hip: HIP, grip: GRIP });

/** The lever on the lifter's left: where it turns, how long it is, and how far it leans forward with the pads set (0) and for getting in (1). */
const TURNS = V(0.46, 0.34, HIP.z - 0.06);
const LONG = 0.42;
const [SET, FORWARD] = [-14, 30];
const knob = (u: number) => { const a = rad(lerp(SET, FORWARD, u)); return TURNS.clone().add(V(0, Math.cos(a) * LONG, Math.sin(a) * LONG)); };
/** The pin's place, on the back of the stack. */
export const PIN = V(-0.64, 0.52, HIP.z - 0.555);
/** Where the lever locks: a bolt that drops in beside it. */
export const LOCK = TURNS.clone().add(V(0.055, 0.075, 0));

export function thighGear(m: Materials, r: ThighStation): Gear {
  const { gear, stand, left, right, crank, col, end, rest } = thighParts(m, r.side, r.start, r.tie);
  // With the lever out the pads swing and the weights stay where they are, so the crank turns on its own.
  right.remove(crank);
  const turns = group(crank);
  turns.position.copy(right.position);
  const lever = group(put(cyl(0.011, LONG, m.steel, 'y'), 0, LONG / 2, 0), put(cyl(0.019, 0.13, m.iron, 'y'), 0, LONG, 0), put(cyl(0.035, 0.03, m.iron, 'x'), 0, 0, 0));
  lever.position.copy(TURNS);
  stand.add(box(0.46, 0.03, 0.04, m.frame, 0.23, TURNS.y - 0.02, TURNS.z), box(0.03, 0.09, 0.05, m.frame, TURNS.x + 0.03, TURNS.y, TURNS.z));
  const sleeve = put(box(0.03, 0.05, 0.04, m.frame, 0, 0, 0), LOCK.x, TURNS.y + 0.02, TURNS.z);
  const bolt = group(put(cyl(0.009, 0.1, m.line, 'y'), 0, -0.03, 0), put(cyl(0.017, 0.02, m.line, 'y'), 0, 0.025, 0));
  stand.add(sleeve, bolt);
  const pin = pinned(m, col.frame, -1);
  gear.root.add(turns, lever);
  return {
    root: gear.root, parts: { ...gear.parts, lever },
    move(p, _F, eye) {
      const { x, y } = p.at!.pads;
      const open = x * 100;
      left.rotation.y = rad(open); right.rotation.y = -rad(open);
      const weights = y > 0 ? r.start : open;
      turns.rotation.y = -rad(weights);
      col.run(end(weights), rest);
      lever.rotation.x = rad(lerp(SET, FORWARD, p.at!.lever?.x ?? 0));
      bolt.position.copy(LOCK).y += 0.05 * (p.at!.lever?.y ?? 0);
      pin(p.at!.pin);
      col.see(p.at!.pin ? V(0, 0, 1) : eye);
    },
  };
}

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** The lifter on this machine. */
export function lifterOn(r: ThighStation) {
  const seated = legSitting(HIP, GRIP);
  const held = seated.arm.L;
  const ON: Hold = { hand: held.hand, pole: V(0.5, 0, -1), thumb: held.thumb!, over: V(1, 0, 0) };
  const BESIDE: Hold = { ...ON, hand: held.hand.clone().add(V(0.05, 0.03, 0.01)) };
  const OVER: Hold = { hand: HIP.clone().add(V(0.28, 0.21, 0.13)), pole: V(0.7, 0, -1), thumb: V(-0.5, 0.7, 0.5), over: V(0.8, 0.6, 0) };
  const THIGH: Hold = { hand: HIP.clone().add(V(0.13, 0.105, 0.17)), pole: V(0.7, 0.1, -1), thumb: V(-1, 0.1, 0.35), over: V(0, 1, 0.1) };
  const onLever = (u: number): Hold => ({ hand: knob(u), pole: V(0.6, -0.6, -0.6), thumb: V(0, 1, 0.1), over: V(1, 0, 0) });
  const nearLever = (u: number): Hold => ({ ...onLever(u), hand: knob(u).add(V(0.045, 0.03, -0.01)) });
  const GIRDLE: Arm['girdle'] = [0, -0.012, -0.01];
  const pads = (open: number, out = false, lever = 0, unlocked = 0) => ({ pads: V(open / 100, out ? 1 : 0, 0), lever: V(lever, unlocked, 0), sat: V(0, 0, 0) });
  /** In the rep: thighs and pads this wide, hands on the handles. `lean` rocks the body forward. */
  function rep(open: number, lean = -12): Pose {
    const p: Pose = { ...thighsAt(open), at: pads(open) };
    if (lean === -12) return p;
    p.pelvis = p.chest = lean;
    p.head = -2 - (lean + 12) * 0.3;
    for (const s of ['L', 'R'] as const) { p.arm[s].elbow = undefined; p.arm[s].pole = V(s === 'L' ? 0.5 : -0.5, 0, -1); }
    return p;
  }
  /** The thighs this wide and everything resting, with the arms as given. */
  const sitting = (legs: Pose['leg'], arm: Pose['arm'], open: number, lever: number, lean = -12): Pose => ({ hip: HIP.clone(), pelvis: lean, chest: lean, head: -2, arm, leg: legs, at: { ...pads(open, lever > 0, lever), free: V(0, 0, 0) } });

  // ---- down onto the seat from right in front of it, then each foot onto its rest
  /** Between the rests for pads outside the thighs; a foot on each side of the machine for pads between them. */
  const STANDS = r.side > 0 ? V(0.1, 0.08, 0.2) : V(0.43, 0.08, 0.24);
  const SAT = 2.3;
  /** With the pads between the thighs the lifter first steps back astride the machine, one foot at a time. */
  const ASTRIDE = r.side > 0 ? 0 : 1.5;
  const IN = 5.2 + ASTRIDE;
  const LIFTS: Record<Side, [from: number, to: number]> = { L: [2.5, 3.7], R: [3.7, 4.9] };
  function legIn(s: 1 | -1, k: Side, t: number): Leg {
    const end = thighsAt(r.entry).leg[k];
    const [from, to] = LIFTS[k];
    const hip = V(s * 0.09, HIP.y, HIP.z);
    const pole = end.knee!.clone().sub(hip.lerp(end.ankle, 0.5)).normalize();
    const u = part(t, from, to);
    if (u >= 1) return { ankle: end.ankle.clone(), toe: end.toe.clone(), pole };
    const stood = V(s * STANDS.x, STANDS.y, STANDS.z);
    const way = toeDir(s, r.side > 0 ? 8 : 40);
    // Up, in front of the end of the machine's arm, and down onto the rest.
    const mid = r.side > 0 ? stood.clone().lerp(end.ankle, 0.5).add(V(0, 0.09, 0.03)) : V(s * 0.33, 0.3, 0.45);
    const n = flow([[0, [...stood.toArray(), ...way.toArray(), ...V(way.x, 0.35, way.z).toArray()]], [0.5, [...mid.toArray(), ...way.clone().lerp(end.toe, 0.5).toArray(), ...V(way.x, 0.5, way.z).toArray()]], [1, [...end.ankle.toArray(), ...end.toe.toArray(), ...pole.toArray()]]], u);
    return { ankle: V(n[0], n[1], n[2]), toe: V(n[3], n[4], n[5]).normalize(), pole: V(n[6], n[7], n[8]) };
  }
  function entering(t: number): Pose {
    return t < ASTRIDE ? stepping(t) : sittingDown(t - ASTRIDE);
  }
  /** From in front of the machine, back to it, each foot goes round the outside of its rest. */
  function stepping(t: number): Pose {
    const p = sittingDown(0);
    const [y, z, lean] = flow([[0, [0.9, 0.72, 2]], [0.75, [0.775, 0.47, 8]], [ASTRIDE, [p.hip.y, p.hip.z, p.pelvis]]], t);
    const by = V(0, y, z).sub(p.hip);
    p.hip.add(by);
    p.pelvis = p.chest = lean;
    for (const k of ['L', 'R'] as const) p.arm[k].hand.add(by);
    p.leg = both((s, k): Leg => {
      const [from, to] = k === 'L' ? [0.1, 0.75] : [0.75, 1.4];
      const way = (out: number) => toeDir(s, out);
      const n = flow([[from, [s * 0.115, 0.08, 0.7, ...way(8).toArray()]], [(from + to) / 2, [s * 0.34, 0.16, 0.5, ...way(24).toArray()]], [to, [s * STANDS.x, STANDS.y, STANDS.z, ...way(40).toArray()]]], t);
      const toe = V(n[3], n[4], n[5]).normalize();
      return { ankle: V(n[0], n[1], n[2]), toe, pole: V(toe.x, 0.35, toe.z) };
    });
    return p;
  }
  function sittingDown(t: number): Pose {
    const tall = r.side > 0 ? 0.9 : 0.835;
    const [y, z, lean, neck] = flow([[0.2, [tall, STANDS.z + 0.02, 1, 0]], [1.1, [0.76, -0.02, 32, -12]], [SAT, [HIP.y, HIP.z, 4, -2]], [3.6, [HIP.y, HIP.z, -12, -2]]], t);
    const arm = both((s) => {
      const a = arriving([[0.2, { hand: V(0.29, -0.11, 0.06), pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) }, 0.5], [SAT, { ...THIGH, hand: THIGH.hand.clone().sub(HIP) }, 1]], t, s, GIRDLE);
      a.hand.add(V(0, y, z));
      return a;
    });
    return { hip: V(0, y, z), pelvis: lean, chest: lean, head: neck, arm, leg: both((s, k) => legIn(s, k, t)), at: { ...pads(r.entry, true, 1), free: V(0, 0, 0) } };
  }

  // ---- the lever, with the left hand; the right one holds its handle
  const DONE = 5;
  /** From the thighs to the lever, the pads and the legs with them to their place, and on to the handle. */
  function setting(t: number): Pose {
    const [u] = along([[1.2, 1], [3, 0]], t);
    const open = lerp(r.start, r.entry, u);
    const p = sitting(thighsAt(open).leg, seated.arm, open, u);
    p.at!.lever.y = along([[1, 0], [1.2, 1], [3, 1], [3.2, 0]], t)[0];
    if (t >= DONE) return p;
    p.arm = {
      L: t < 1 ? arriving([[0.1, THIGH, 1], [0.7, nearLever(1), 1], [0.85, onLever(1), 1], [1, onLever(1), 0]], t, 1, GIRDLE)
        : arriving([[1, onLever(u), 0], [3.6, onLever(u), 0], [3.85, nearLever(0), 1], [4.4, { ...BESIDE, hand: BESIDE.hand.clone().add(V(0.03, 0.06, 0)) }, 1], [4.75, ON, 1], [DONE, ON, 0]], t, 1, GIRDLE),
      R: arriving([[0.1, THIGH, 1], [0.5, OVER, 1], [0.9, BESIDE, 1], [1.05, ON, 1], [1.25, ON, 0]], t, -1, GIRDLE),
    };
    return p;
  }
  /** In the middle of a set: the left hand leaves its handle, moves the pads from one width to another with the lever, and comes back. `t` runs from 0 to 4 seconds. */
  function adjusting(t: number, from: number, to: number): Pose {
    const open = along([[1.3, from], [2.5, to]], t)[0];
    const u = (open - r.start) / (r.entry - r.start);
    const ABOVE: Hold = { ...BESIDE, hand: BESIDE.hand.clone().add(V(0.03, 0.06, 0)) };
    const p = sitting(thighsAt(open).leg, { ...seated.arm }, open, u);
    p.at!.pads.y = 1;
    p.at!.lever.y = along([[1.15, 0], [1.3, 1], [2.5, 1], [2.65, 0]], t)[0];
    if (t > 0.05 && t < 4) p.arm.L = arriving([[0, ON, 0], [0.2, ON, 1], [0.5, ABOVE, 1], [0.95, nearLever(u), 1], [1.1, onLever(u), 1], [1.3, onLever(u), 0], [2.6, onLever(u), 0], [2.8, onLever(u), 1], [3, nearLever(u), 1], [3.45, ABOVE, 1], [3.8, ON, 1], [4, ON, 0]], t, 1, GIRDLE);
    return p;
  }
  /** The weights rest; the lever; then up and out. */
  const OUT = 1.2;
  /** Out is a little brisker where there is more of it. */
  const QUICK = r.side > 0 ? 1 : 1.2;
  const LEAVES = OUT + (DONE - 0.1 + IN) / QUICK;
  const leaving = (t: number): Pose => { const u = (t - OUT) * QUICK; return u < 0 ? setting(DONE) : u < DONE - 0.1 ? setting(DONE - u) : entering(Math.max(0, IN - (u - DONE + 0.1))); };
  const crouched = (t: number): Pose => { const p = choosing(t, PIN, 1); p.at = { ...p.at, ...pads(r.entry, true, 1), free: V(0, 0, 0) }; return p; };
  return { rep, entering, setting, adjusting, leaving, crouched, IN, LEAVES };
}
