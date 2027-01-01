// A cable column with one wide handle clipped to it, for a lifter who works
// side-on, and what they do there before the rep: the pin, the pulley's height,
// the clip. The column stands on the lifter's left and faces them.
import type { Vector3 } from 'three';
import { V, both, lerp, toeDir, type Pose, type Side } from './figure';
import { aim, wideHandle } from './cables';
import type { Gear, Materials } from './gear';
import { shifted, smooth } from './lesson';
import { AHEAD, clipStation, clipping, settingPulley } from './rope-station';
import { choosing, faced } from './weight-pin';

export interface HandleStation { pulley: Vector3; /** From the pulley down to the handle's ring, with the weights resting. */ wound: number; /** Where the ring waits on the column's side until it is clipped on. */ peg: Vector3; /** The foot of the column. */ column: Vector3 }
/** From the middle of the grip to the handle's ring. */
export const RING = 0.125;
/** The middle of the grip when it hangs from its clip, or from a ring that is somewhere else. */
export const handleAt = (r: HandleStation, ring = r.pulley.clone().add(V(0, -r.wound, 0))) => ring.clone().add(V(0, -RING, 0));
/** Hanging free, its grip running front to back. */
export function hangingHandle(r: HandleStation, p: Pose, off = V(0, 0, 0)): Pose {
  const handle = handleAt(r, p.at?.eye).add(off);
  p.at = { ...p.at, free: V(0, 0, 0), handle, 'handle top': handle.clone().add(V(0, 0, 0.1)) };
  return p;
}
export function handleStation(m: Materials, r: HandleStation, height: number, slides = false): Gear {
  const h = wideHandle(m);
  const station = clipStation(m, r, r.column, height, slides, h);
  const { rope: held, ...parts } = station.parts;
  return {
    root: station.root, parts: { ...parts, handle: held },
    move(p, _F, eye) {
      const up = station.raise(p);
      const { handle, eye: waits } = p.at!;
      const ring = aim(h, handle, p.at!['handle top'].clone().sub(handle), waits ?? station.col.pulley);
      station.follow(p, waits ? r.pulley.clone().add(V(0, up - r.wound, 0)) : ring, eye);
    },
  };
}

// ---- facing the column, working on it
/** The pin's place, on the face of the stack. */
export const pinAt = (r: HandleStation) => V(r.column.x - 0.055, 0.52, r.column.z);
const there = (r: HandleStation, p: Pose): Pose => shifted(faced(p, 90), V(r.pulley.x - AHEAD, 0, r.pulley.z));
/** Crouched beside the stack, moving the pin. */
export function picking(r: HandleStation, t: number, raised?: Vector3): Pose {
  const p = choosing(t, V(0, 0.52, 0), 1);
  const pin = p.at!.pin.clone();
  p.at = {};
  const at = pinAt(r);
  shifted(faced(p, 90), V(at.x, 0, at.z));
  p.at = { pin, eye: r.peg.clone(), ...(raised ? { raised: raised.clone() } : {}) };
  return hangingHandle(r, p);
}
/** Knob out, pulley down, knob in, a pull to check. */
export function setting(r: HandleStation, t: number): Pose {
  const own = settingPulley({ pulley: V(0, r.pulley.y, 0) }, t);
  const { raised, knob } = own.at!;
  own.at = {};
  const p = there(r, own);
  p.at = { raised, knob, eye: r.peg.clone() };
  return hangingHandle(r, p);
}
/** The handle goes onto the clip, then a tug. */
export function clipOn(r: HandleStation, t: number, lean = 0): Pose {
  const { pose, clip } = clipping(r, t, lean, { hand: V(0, -RING, 0), thumb: V(-1, 0, 0), over: V(0, 1, -0.5).normalize() });
  const { eye, tug = V(0, 0, 0) } = pose.at!;
  pose.at = eye ? { eye } : {};
  const p = there(r, pose);
  hangingHandle(r, p, tug);
  p.at = { ...p.at, clip: V(clip, 0, 0), tug };
  return p;
}

// ---- walking away from it side-on
/** Each foot's moves: from this second to that one, to this place, with the toes this many degrees out. */
export type FootMoves = Record<Side, [from: number, to: number, x: number, z: number, out: number][]>;
/** Hips over the feet, as low as the wider stance needs. The knees point where the toes do. */
export function walked(from: Record<Side, [x: number, z: number, out: number]>, moves: FootMoves, t: number): Pick<Pose, 'hip' | 'leg' | 'at'> {
  const leg = both((s, k) => {
    let [x, z, out] = from[k];
    let up = 0;
    for (const [a, b, tx, tz, to] of moves[k]) { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); if (u > 0) { const w = smooth(u); [x, z, out] = [lerp(x, tx, w), lerp(z, tz, w), lerp(out, to, w)]; up = 0.04 * Math.sin(Math.PI * u); } }
    const toe = toeDir(1, out);
    return { ankle: V(x, 0.08 + up, z), toe, pole: toe.clone() };
  });
  const [l, r] = [leg.L.ankle, leg.R.ankle];
  const half = Math.hypot(l.x - r.x, l.z - r.z) / 2;
  return { hip: V((l.x + r.x) / 2, 0.08 + Math.sqrt(0.798 ** 2 - Math.max(0, half - 0.1) ** 2), (l.z + r.z) / 2 + 0.018), leg, at: { rack: V(0, 0, 0) } };
}
