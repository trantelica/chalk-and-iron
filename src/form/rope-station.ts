// A cable column with a rope clipped to it, and what every lifter does there
// before the rep: closing the clip, tugging, and taking one end in each hand.
// Poses here have the lifter at the origin facing +z, the pulley ahead of them.
import { Quaternion, type Mesh, type Object3D, type Vector3 } from 'three';
import { SIDES, V, both, toeDir, type Pose } from './figure';
import { column, rope, sliding, snapClip } from './cables';
import { cyl, group, put, type Gear, type Materials } from './gear';
import { arriving, type Hold } from './leg-machine';
import { smooth } from './lesson';
import { along, flow } from './lesson-kit';
import { pinned } from './weight-pin';

export interface RopeStation {
  /** The pulley at its working height. */
  pulley: Vector3;
  /** From the pulley down to the rope's ring with the weights resting, and from the ring to the middle of each fist. */
  wound: number; length: number;
  /** Whether the knots are on the thumb side of the fists (1) or the little-finger side (-1). */
  knots: 1 | -1;
  /** The peg on the side of the column where the rope waits until it is clipped on. */
  peg: Vector3;
  /** Whether the rope's ring is drawn as an open loop. */
  open?: boolean;
}
/** How far apart the two ends hang, to each side. */
const APART = 0.035;
/** How far ahead of the lifter's hips the pulley is while they work on the clip. */
export const AHEAD = 0.37;
const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** Where an end hangs when nobody holds it: under the clip, or under the rope's ring while that is somewhere else. */
export const hangsAt = (r: RopeStation, s: number, ring = r.pulley.clone().add(V(0, -r.wound, 0))) => ring.clone().add(V(s * APART, -Math.sqrt(r.length ** 2 - APART ** 2), 0));
/** The ring, for two ends here. */
export function ringOf(r: RopeStation, left: Vector3, right: Vector3, up = 0): Vector3 {
  const mid = left.clone().lerp(right, 0.5);
  const half = left.distanceTo(right) / 2;
  return mid.addScaledVector(r.pulley.clone().add(V(0, up, 0)).sub(mid).normalize(), Math.sqrt(Math.max(0.01, r.length ** 2 - half ** 2)));
}
/** The same pose with an end in each fist, its knot the way the thumb says. */
export function holdingRope(r: RopeStation, p: Pose): Pose {
  p.at = { ...p.at };
  for (const [k, , name] of [['L', 1, 'left'], ['R', -1, 'right']] as const) {
    p.at[name] = p.arm[k].hand.clone();
    p.at[`${name} end`] = p.arm[k].hand.clone().addScaledVector(p.arm[k].thumb!.clone().normalize(), 0.1 * r.knots);
  }
  return p;
}
/** The same pose with the rope hanging from its clip, or from wherever its ring is (`at.eye`). `faces` is 1 when the lifter faces +z. */
export function hangingRope(r: RopeStation, p: Pose, faces: 1 | -1, off = V(0, 0, 0)): Pose {
  p.at = { ...p.at, free: V(0, 0, 0) };
  for (const [name, s] of [['left', 1], ['right', -1]] as const) { p.at[name] = hangsAt(r, s * faces, p.at.eye).add(off); p.at[`${name} end`] = p.at[name].clone().add(V(0, -0.1, 0)); }
  return p;
}

/** A column whose cable ends in a snap clip, the peg beside it, and its weight pin. `tied` is what the clip holds, and `follow` puts everything where the ring of that is. */
export function clipStation(m: Materials, r: Pick<RopeStation, 'pulley' | 'wound' | 'peg'>, foot: Vector3, height: number, slides: boolean, tied: Object3D) {
  const way = r.pulley.clone().sub(foot).setY(0);
  const col = column(m, foot, way, r.pulley.y, height);
  // A little larger than life, with a bright gate, so that it reads on a phone. It opens toward the lifter.
  const { root: clip, gate } = snapClip(m);
  clip.scale.setScalar(1.3);
  (gate.children[0] as Mesh).material = m.line;
  const turn = new Quaternion().setFromAxisAngle(V(0, 0, 1), way.z > 0 ? Math.PI : way.x ? (-Math.sign(way.x) * Math.PI) / 2 : 0);
  // Out of the column's side, whichever way the column faces.
  const aside = V(way.z, 0, -way.x).normalize();
  const side = r.peg.clone().sub(foot).dot(aside);
  col.frame.add(put(cyl(0.008, 0.1, m.steel, 'x'), side - Math.sign(side) * 0.01, r.peg.y, 0));
  const pin = pinned(m, col.frame, 1);
  const slide = slides ? sliding(m, col.frame, r.pulley.y, 1) : undefined;
  return {
    col, root: group(col.frame, col.cable, tied, clip), parts: { column: col.frame, cable: col.cable, rope: tied, clip: clip as Object3D },
    /** The pulley first, since what hangs from it goes with it. */
    raise(p: Pose) { const up = p.at!.raised?.y ?? 0; col.pulley.y = r.pulley.y + up; slide?.(up, p.at!.knob?.x ?? 0); return up; },
    follow(p: Pose, ring: Vector3, eye: Vector3) {
      const pull = col.pulley.clone().sub(ring).normalize();
      clip.position.copy(ring).addScaledVector(pull, 0.03);
      clip.quaternion.setFromUnitVectors(V(0, 0, 1), pull).multiply(turn);
      gate.rotation.x = 0.75 * (1 - smooth(p.at!.clip?.x ?? 1));
      pin(p.at!.pin);
      const tie = ring.clone().addScaledVector(pull, 0.06);
      // The wire runs twice over a pulley inside, so the weights rise half as far as what the hands hold.
      col.run(tie, col.pulley.distanceTo(tie) - Math.max(0, col.pulley.distanceTo(ring) - r.wound) / 2);
      col.see(p.at!.pin ? way : eye);
    },
  };
}
/** The column, its pulley, the clip and the rope. */
export function ropeStation(m: Materials, r: RopeStation, foot: Vector3, height: number, slides = false): Gear & { column: ReturnType<typeof column> } {
  const line = rope(m, r.open);
  const s = clipStation(m, r, foot, height, slides, line.root);
  return {
    column: s.col, root: s.root, parts: s.parts,
    move(p, _F, eye) {
      const up = s.raise(p);
      const ends = (['left', 'right'] as const).map((n) => ({ hand: p.at![n], way: p.at![`${n} end`].clone().sub(p.at![n]).normalize() }));
      const ring = p.at!.eye ? r.pulley.clone().add(V(0, up - r.wound, 0)) : ringOf(r, p.at!.left, p.at!.right, up);
      line.lay(p.at!.eye ?? ring, ends);
      s.follow(p, ring, eye);
    },
  };
}

// ---- standing in front of it
export const STOOD = V(0, 0.908, 0);
const AT_SIDE: Hold = { hand: V(0.29, 0.79, 0.06), pole: V(0.4, 0, -1), thumb: V(0, 0, 1), over: V(1, 0, 0) };
const upright = (arm: Pose['arm'], head = 0): Pose => ({ hip: STOOD.clone(), pelvis: 0, chest: 0, head, arm, leg: both((s) => ({ ankle: V(s * 0.115, 0.08, -0.01), pole: V(0, 0, 1), toe: toeDir(s, 8) })), at: {} });
const inFront = (v: Vector3) => v.setZ(AHEAD);
/** The right hand, which holds it `grip.hand` from its ring, brings the ring up, in through the gate and down onto the clip; the gate snaps shut; then a tug, and the hand lets go. */
export const CLIPPED = 1.75;
export function clipping(r: Pick<RopeStation, 'pulley' | 'wound'>, t: number, lean = 0, grip: Omit<Hold, 'pole'> = { hand: V(0.01, -0.1, 0), thumb: V(0, 1, -0.4).normalize(), over: V(1, 0, 0) }, tugs = 0.03): { pose: Pose; clip: number } {
  const seat = inFront(V(0, r.pulley.y - r.wound, 0));
  const [back, up] = flow([[0.1, [-0.12, Math.max(-0.42, 1 - seat.y)]], [1.1, [-0.055, 0.014]], [1.5, [0, 0.014]], [CLIPPED, [0, 0]]], t);
  const [tug] = along([[2.7, 0], [3.1, 1], [3.5, 0]], t);
  const eye = seat.clone().add(V(0, up, back));
  const ON_ROPE: Hold = { ...grip, hand: eye.clone().add(grip.hand).add(V(0, -tugs * tug, 0)), pole: V(1, -0.5, -0.2) };
  const pose = upright({
    L: arriving([[0, AT_SIDE, 0.5], [1, AT_SIDE, 0.5]], 0, 1, [0, 0, 0]),
    R: arriving([[3.6, ON_ROPE, 0], [3.85, { ...ON_ROPE, hand: ON_ROPE.hand.clone().add(V(0.07, -0.02, -0.04)) }, 1], [4.7, AT_SIDE, 0.5]], t, -1, [0, r.pulley.y > 1.8 ? 0.035 * smooth(part(t, 0.1, 1.1)) * (1 - smooth(part(t, 3.8, 4.7))) : 0, 0]),
  }, lean);
  pose.at = t < CLIPPED ? { eye } : { tug: V(0, -tugs * tug, 0) };
  return { pose, clip: 1 - part(t, 1.05, 1.3) * (1 - part(t, 1.55, CLIPPED)) };
}
/** From the sides (0) to an end in each fist (1). */
export function takingEnds(r: RopeStation, grip: Pick<Hold, 'pole' | 'thumb'>, u: number): { pose: Pose; has: boolean } {
  const end: Hold = { ...grip, hand: inFront(V(APART, r.pulley.y - r.wound - Math.sqrt(r.length ** 2 - APART ** 2), 0)), over: V(1, 0, 0) };
  const pose = upright(both((s) => arriving([[0, AT_SIDE, 0.5], [0.7, { ...end, hand: end.hand.clone().add(V(0.07, 0, -0.03)) }, 1], [0.86, end, 1], [1, end, 0]], u, s, [0, 0, 0.01 * smooth(u)])));
  return { pose, has: u >= 1 };
}
/** Both hands on the rope, going from one place to the next as seen from the hips. */
export const fromHips = (way: [second: number, hold: Hold][], t: number, hip: Vector3, girdle: [number, number, number]): Pose['arm'] => both((s) => { const a = arriving(way.map(([w, h]) => [w, h, 0]), t, s, girdle); a.hand.add(hip); return a; });
/** Turns a free end toward the fist that closes on it, so that it doesn't jump. */
export function easedEnds(r: RopeStation, p: Pose, u: number): Pose {
  if (u <= 0) return p;
  for (const [k, name] of [['L', 'left'], ['R', 'right']] as const) {
    const to = p.arm[k].thumb!.clone().normalize().multiplyScalar(r.knots);
    p.at![`${name} end`] = p.at![name].clone().addScaledVector(V(0, -1, 0).lerp(to, smooth(u)).normalize(), 0.1);
  }
  return p;
}

// ---- setting the height of a pulley that slides
/** How far above its place the pulley starts, how far its knob comes out, and where the knob is from the pulley, on the lifter's right. */
const [RAISED, KNOB_OUT] = [0.2, 0.035];
export const KNOB = V(-0.13, 0, 0.055);
/** Knob out, pulley down, knob in, and a pull to check. The second it is locked and the hand is out of the way. */
export const LOCKED = 4.1;
export function settingPulley(r: Pick<RopeStation, 'pulley'>, t: number): Pose {
  const [out, up, tug] = along([[0.5, 0, 1, 0], [1, 1, 1, 0], [1.3, 1, 1, 0], [2.7, 1, 0, 0], [2.9, 1, 0, 0], [3.3, 0, 0, 0], [4, 0, 0, 0], [4.4, 0, 0, 1], [5, 0, 0, 0]], t);
  const gone = smooth(part(t, 3.4, LOCKED));
  const block = r.pulley.clone().setZ(AHEAD + KNOB.z).add(V(0, RAISED * up, 0));
  const p = upright({
    L: { hand: block.clone().add(V(0.055, 0, 0)), pole: V(0.6, -1, -0.2), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(1, 0, 0), girdle: [0, 0.02, 0.02], loose: 0.5 },
    R: { hand: block.clone().add(V(KNOB.x - KNOB_OUT * out - 0.12 * gone, -0.06 * gone, -0.05 * gone)), pole: V(-0.6, -1, -0.2), front: V(0, 0, 1), thumb: V(0, 1, 0), over: V(-1, 0, 0), girdle: [0, 0.02, 0.02], loose: gone },
  }, -6 * up);
  p.hip.z = 0.06; p.pelvis = p.chest = -4 * tug;
  for (const [k] of SIDES) p.leg[k].ankle.z += 0.06;
  p.at = { raised: V(0, RAISED * up, 0), knob: V(KNOB_OUT * out, 0, 0) };
  return p;
}
