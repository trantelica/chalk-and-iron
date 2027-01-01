// Cable machines: a column with its weight stack, a pulley, and the wire that
// runs from it to whatever the hands hold.
import { Matrix4, type Object3D, type Vector3 } from 'three';
import { V } from './figure';
import { box, cyl, glass, group, put, rod, type Materials } from './gear';

/** A thin line drawn between two points that move. */
export function wire(m: Materials, r = 0.0055) {
  const line = cyl(r, 1, m.line, 'y', 8);
  return {
    line,
    stretch(a: Vector3, b: Vector3) {
      const run = b.clone().sub(a);
      line.position.copy(a).addScaledVector(run, 0.5);
      line.scale.y = run.length();
      line.quaternion.setFromUnitVectors(V(0, 1, 0), run.normalize());
    },
  };
}

/**
 * One column standing at `foot`, its pulley at height `y` on the side that faces
 * `way`. `run` draws the wire to a point and lifts the stack by how much wire
 * has been pulled out since `rest`, the wire's shortest length.
 */
export function column(m: Materials, foot: Vector3, way: Vector3, y: number, height = 2.1) {
  const w = way.clone().normalize();
  const pulley = foot.clone().addScaledVector(w, 0.13).setY(y);
  const frame = group(box(0.44, 0.05, 0.5, m.frame, 0, 0.025, 0), box(0.44, 0.06, 0.09, m.frame, 0, height, 0));
  for (const s of [1, -1]) frame.add(box(0.05, height, 0.07, m.frame, s * 0.19, height / 2, 0), put(cyl(0.009, height - 0.06, m.steel), s * 0.1, height / 2, 0));
  const plate = (i: number) => box(0.28, 0.046, 0.11, m.iron, 0, 0.62 - i * 0.05, 0);
  const lifted = group(...[0, 1, 2, 3].map(plate));
  frame.add(lifted, ...[4, 5, 6, 7, 8, 9, 10].map(plate), put(cyl(0.045, 0.024, m.steel, 'x'), 0, y, 0.13), box(0.05, 0.09, 0.07, m.frame, 0, y, 0.075));
  frame.position.copy(foot);
  frame.rotation.y = Math.atan2(w.x, w.z);
  const cable = wire(m);
  let solid: ReturnType<typeof glass> | undefined;
  return {
    frame: frame as Object3D, cable: cable.line, pulley,
    run(to: Vector3, rest: number) {
      cable.stretch(pulley, to);
      lifted.position.y = Math.max(0, Math.min(height - 0.75, pulley.distanceTo(to) - rest));
    },
    /** For a view past the machine: it turns to glass when it stands between the lifter and the viewer. */
    see(eye: Vector3) {
      solid ??= glass(frame);
      const between = -(eye.x * w.x + eye.z * w.z) / Math.hypot(eye.x, eye.z);
      solid(1 - 0.86 * Math.min(1, Math.max(0, (between - 0.72) / 0.14)));
    },
  };
}

/** Lets a column's pulley slide on a post down its front, held by a sprung knob on the side `s`. Call it with how far up the pulley is from its place, and how far the knob is out. */
export function sliding(m: Materials, frame: Object3D, y: number, s: number, knobAt = 0.13): (up: number, out: number) => void {
  const [wheel, block] = [0.13, 0.075].map((z) => frame.children.find((o) => Math.abs(o.position.z - z) < 1e-6)!);
  const knob = group(put(cyl(0.007, 0.08, m.steel, 'x'), s * 0.04, 0, 0), put(cyl(0.018, 0.03, m.steel, 'x'), s * knobAt, 0, 0));
  const ride = group(wheel, block, put(knob, 0, y, 0.075));
  frame.add(ride, box(0.04, 2.05, 0.03, m.steel, 0, 1.03, 0.065 - 0.03));
  return (up, out) => { ride.position.y = up; knob.position.x = s * out; };
}

/** A snap clip between a handle and the wire: a loop, and a gate that swings shut. Its length runs along z. */
export function snapClip(m: Materials) {
  const loop = rod([[0.012, 0.017], [0.022, 0.017], [0.034, 0.008], [0.034, -0.008], [0.022, -0.017], [-0.022, -0.017], [-0.034, -0.008], [-0.034, 0.008], [-0.022, 0.017]].map(([z, y]) => V(0, y, z)), 0.0042, m.steel, 60, 10);
  const gate = group(put(cyl(0.0042, 0.036, m.iron, 'z', 10), 0, 0, 0.018));
  gate.position.set(0, 0.017, -0.022);
  return { root: group(loop, gate), gate };
}

/** A D-shaped handle with its grip along x, and the wire's ring at +z. */
export function handle(m: Materials) {
  const strap = (s: number) => { const b = box(0.012, 0.004, 0.13, m.line, s * 0.034, 0, 0.055); b.rotation.y = -s * 0.5; return b; };
  return group(cyl(0.0155, 0.13, m.steel, 'x', 16), strap(1), strap(-1), put(cyl(0.012, 0.02, m.steel, 'z', 12), 0, 0, 0.115));
}
/** The same, wide enough for two hands side by side. */
export function wideHandle(m: Materials) {
  const strap = (s: number) => { const b = box(0.012, 0.004, 0.16, m.line, s * 0.052, 0, 0.058); b.rotation.y = -s * 0.73; return b; };
  return group(cyl(0.0155, 0.21, m.steel, 'x', 16), strap(1), strap(-1), put(cyl(0.012, 0.02, m.steel, 'z', 12), 0, 0, 0.115));
}

/** Puts a handle in a hand, its grip along `grip`, its strap toward the pulley. Answers where the wire ties on. */
export function aim(h: Object3D, hand: Vector3, grip: Vector3, pulley: Vector3): Vector3 {
  const x = grip.clone().normalize();
  const z = pulley.clone().sub(hand);
  z.addScaledVector(x, -z.dot(x)).normalize();
  h.position.copy(hand);
  h.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, z.clone().cross(x), z));
  return hand.clone().addScaledVector(z, 0.125);
}

/** A rope with a knot at each end, held in two hands. `lay` runs it from the wire's ring through each hand, `way` being the thumb side. An `open` ring is a real loop, for where the clip is seen going through it. */
export function rope(m: Materials, open = false) {
  const strands = [0, 1].map(() => wire(m, 0.0125));
  const ends = [0, 1].map(() => group(cyl(0.0135, 0.11, m.line, 'y', 14), put(cyl(0.021, 0.035, m.iron, 'y', 18), 0, 0.068, 0)));
  const loop = V(0, open ? -0.0165 : 0, 0);
  const below = V(0, open ? -0.042 : 0, 0);
  const ring = open ? rod(Array.from({ length: 25 }, (_, i) => V(Math.cos((i * Math.PI) / 12) * 0.021, Math.sin((i * Math.PI) / 12) * 0.021, 0)), 0.005, m.steel, 48, 10) : cyl(0.016, 0.03, m.steel, 'x', 14);
  if (open) ring.rotation.y = -0.6;
  return {
    root: group(...strands.map((s) => s.line), ...ends, ring),
    lay(from: Vector3, hands: { hand: Vector3; way: Vector3 }[]) {
      ring.position.copy(from).add(loop);
      hands.forEach(({ hand, way }, i) => {
        strands[i].stretch(from.clone().add(below), hand.clone().addScaledVector(way, -0.05));
        ends[i].position.copy(hand);
        ends[i].quaternion.setFromUnitVectors(V(0, 1, 0), way.clone().normalize());
      });
    },
  };
}
