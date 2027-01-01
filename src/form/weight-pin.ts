// Choosing the weight on a machine with a stack: the lifter crouches beside it,
// pulls the pin out, moves it up to a light plate and pushes it all the way in.
import { Group, type Object3D, type Vector3 } from 'three';
import { SIDES, V, both, rad, toeDir, type Pose } from './figure';
import { cyl, group, put, type Materials } from './gear';
import { shifted, smooth } from './lesson';
import { along, moving, type Body } from './lesson-kit';

/** How far the pin comes out. */
const OUT = 0.1;
const BESIDE = 0.47;
export const CROUCHED: Body = { hip: [0.58, -0.545], lean: 42, bend: 0, neck: 6, hand: V(0.3, 0.42, -0.325), elbow: V(0.6, 0, -1), front: V(0, -0.2, 1), back: V(1, 0, 0), girdle: V(0, 0, 0), knee: V(0, 0, 1), feet: [0, 0] };
export const NOBODY = { leg: both((s) => ({ ankle: V(s, 0, 0), toe: V(0, 0, 1) })) } as unknown as Pose;

/** The same pose, turned to the lifter's left by this many degrees about the line straight up through the origin. */
export function faced(p: Pose, degrees: number): Pose {
  const spin = (v?: Vector3) => v?.applyAxisAngle(V(0, 1, 0), rad(degrees));
  spin(p.hip);
  Object.values(p.at ?? {}).forEach(spin);
  for (const [k] of SIDES) {
    const [a, g] = [p.arm[k], p.leg[k]];
    [a.hand, a.elbow, a.pole, a.front, a.over, a.thumb, a.knuckles, g.ankle, g.knee, g.pole, g.toe, g.sole, g.toes].forEach(spin);
  }
  p.turn = [degrees, degrees, degrees];
  return p;
}

/** The pose at this second, with how far the pin is from its place under the light plate (`at.pin`). `pin` is that place, on the face of the stack; `way` is 1 when the lifter faces +z to reach it. */
export function choosing(t: number, pin: Vector3, way: 1 | -1 = 1): Pose {
  const part = (from: number, to: number) => smooth((t - from) / (to - from));
  const [out, low] = along([[0.4, 0, 1], [1, 1, 1], [1.9, 1, 0], [2.2, 1, 0], [3.1, 0, 0]], t);
  const off = V(0, -0.1 * low, -OUT * out);
  const p = moving([[0, CROUCHED], [1, CROUCHED]], 0, NOBODY);
  p.leg = both((s) => ({ ankle: V(0.03 + s * 0.1, 0.08, -0.425), pole: V(s * 0.2, 0.2, 1), toe: toeDir(s, 12) }));
  shifted(p, V(BESIDE, 0, 0));
  const gone = part(3.4, 4.3);
  p.arm.R = { hand: V(0, pin.y, -0.075).add(off).add(V(0.07, -0.02, -0.12).multiplyScalar(gone)), pole: V(-0.2, -0.6, -1), front: V(-0.2, 0, 1), thumb: V(1, 0, 0), over: V(0, 1, 0), girdle: [0, 0, 0.02], loose: gone * 0.5 };
  shifted(way < 0 ? faced(p, 180) : p, V(pin.x, 0, pin.z));
  p.at = { pin: off };
  return p;
}

/** Only the three top plates are light enough to start with: the rest stay down on `frame`, and a pin rides under the third. `out` is 1 when it goes in from the front of the column, -1 from behind. */
export function pinned(m: Materials, frame: Object3D, out: 1 | -1): (off?: Vector3) => void {
  const stack = frame.children.find((o) => o instanceof Group)!;
  for (const heavy of stack.children.slice(3)) frame.add(heavy);
  const pin = group(put(cyl(0.008, 0.1, m.steel, 'z'), 0, 0, -0.03 * out), put(cyl(0.019, 0.035, m.steel, 'z'), 0, 0, 0.035 * out));
  stack.add(pin);
  const home = V(0, 0.52, 0.055 * out);
  // Seen from the lifter's side the pin always comes straight out toward them.
  return (off) => { pin.position.copy(home); if (off) { pin.position.y += off.y; pin.position.z += out * Math.abs(off.z); } };
}
