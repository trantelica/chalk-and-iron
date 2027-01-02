// A rack for the lessons whose bar lies across the upper back: getting under
// the bar, the walk to and from the hooks, and a rep that ends on the safety bars.
import type { Vector3 } from 'three';
import { SIDES, STAND, V, at, both, pitched, type Pose } from './figure';
import { barbell, box, cyl, group, nearGlass, put, type Gear, type Materials } from './gear';
import { shifted, smooth } from './lesson';
import { bodyOf, moving as move, type Body, type Keys } from './lesson-kit';

const WALK = 0.34; // how far the lifter steps back
export const RACK_X = 0.565;
/** A pose that names the rack is a pose with the rack in the picture. */
export const racked = (p: Pose): Pose => { p.at!.rack = V(0, 0, 0); return p; };

/** The rack for a lifter who stands like `top`. `dip` is standing under the bar while it is on the hooks (0) up to standing tall with it (1), and `safety` the top of the safety bars. */
export function backRack(top: () => Pose, dip: (lifted: number) => Pose, safety: number) {
  const hook = V(0, dip(0).at!.bar.y, top().at!.bar.z + WALK);

  /** Standing behind the racked bar, arms down: the bar's height against the shoulders. */
  function beside(): Pose {
    const free: Pose = {
      ...STAND, hip: STAND.hip.clone(),
      arm: both((_s, k) => ({ ...STAND.arm[k], hand: STAND.arm[k].hand.clone() })), leg: both((_s, k) => ({ ...STAND.leg[k], ankle: STAND.leg[k].ankle.clone() })),
    };
    const p = shifted(free, V(0, 0, hook.z - 0.36));
    p.at = { bar: hook.clone() };
    return racked(p);
  }
  /** Under the bar: `lifted` 0 on the hooks to 1 standing tall, then `back` 0 at the rack to 1 after two steps. */
  function walking(lifted: number, back: number): Pose {
    const p = dip(lifted);
    const by = V(0, -0.034 * Math.sin(Math.PI * back), WALK * (1 - back));
    // Which way each knee bends off the line from hip to ankle: kept while stepping, so no knee jumps as the walk begins or ends.
    const P = pitched(p.hip, p.pelvis);
    for (const [k, s] of SIDES) p.leg[k].pole = p.leg[k].knee!.clone().sub(at(P, s * 0.09, 0, 0).lerp(p.leg[k].ankle, 0.5));
    p.hip.add(by);
    p.at!.bar.add(by);
    for (const [k] of SIDES) {
      p.arm[k].hand.add(by);
      // One foot, then the other.
      const u = smooth((back - (k === 'L' ? 0.02 : 0.52)) / 0.46);
      const g = p.leg[k];
      g.knee = undefined;
      g.ankle = g.ankle.clone().add(V(0, 0.035 * Math.sin(Math.PI * u), WALK * (1 - u)));
    }
    return racked(p);
  }
  /** The bar rests on the rack while the body moves. */
  function moving(keys: Keys, t: number, bar: Vector3, held: boolean): Pose {
    const p = move(keys, t, top());
    p.at = { bar: bar.clone() };
    if (!held) p.at.free = V(0, 0, 0);
    return racked(p);
  }
  const UNDER = bodyOf(walking(0, 0));
  const [NEAR, FAR] = [UNDER.feet[0], UNDER.feet[0] - 0.36];
  /** Standing at this place with empty hands. */
  const standing = (z: number): Body => { const b = bodyOf(top()); return { ...b, hip: [b.hip[0], b.hip[1] + z], hand: V(0.32, 0.8, z + 0.03), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(0.2, 0, 1), girdle: V(0, 0, 0), feet: [z, z] }; };
  const BEHIND = standing(FAR);
  const GRIP: Body = { ...BEHIND, hand: V(0.37, hook.y, hook.z), front: V(0, 1, 0.4), girdle: V(0, 0, 0.02), elbow: V(0.5, -1, 0), back: V(0, 1, -0.1) };
  const DUCK: Body = { ...GRIP, hip: [0.69, FAR - 0.2], lean: 48, neck: 40, elbow: V(0.4, -1, -0.1), back: V(0, 1, -0.4), knee: V(0.12, 0.05, 0.3) };
  const PASSING: Body = { ...DUCK, hip: [0.72, FAR + 0.1], elbow: V(0.2, -1, -0.3), back: V(0, 0.7, -0.8), feet: [NEAR, FAR] };
  const LOW: Body = { ...UNDER, hip: [UNDER.hip[0] - 0.12, UNDER.hip[1] - 0.03], lean: UNDER.lean + 8, feet: [NEAR, NEAR] };
  const ENTER: Keys = [[0.3, BEHIND], [1.3, GRIP], [2.4, DUCK], [3.3, PASSING], [4.2, LOW], [4.9, UNDER]];
  const DONE = 3.4;
  return {
    hook, beside, walking, moving, standing,
    /** From behind the racked bar to standing under it, in 4.9 seconds. */
    getUnder: (t: number) => moving(ENTER, t, hook, t >= 1.3),
    /** On the hooks, up, two steps back, wait. */
    takeOut: (t: number) => walking(smooth((t - 1.2) / 1), smooth((t - 2.8) / 2.2)),
    /** Forward to the uprights and down onto the hooks, a pause to check them, then back out the way they came in. */
    putBack: (t: number) => (t < DONE ? walking(1 - smooth((t - 2.3) / 0.8), 1 - smooth(t / 2.25)) : moving(ENTER, 4.9 - (t - DONE), hook, t < DONE + 3.6)),
    /** An empty bar, as the lessons say to start with, and the rack, which shows only when the pose asks for it. */
    gear(m: Materials): Gear {
      const bar = barbell(m, []);
      const [left, right] = ([1, -1] as const).map((s) => group(
        box(0.06, 1.56, 0.06, m.frame, s * RACK_X, 0.78, hook.z + 0.045), box(0.06, 0.04, 1.33, m.frame, s * RACK_X, 0.02, hook.z - 0.26), box(0.05, safety, 0.05, m.frame, s * RACK_X, safety / 2, hook.z - 0.9),
        box(0.05, 0.03, 0.09, m.steel, s * RACK_X, hook.y - 0.0295, hook.z), box(0.05, 0.055, 0.012, m.steel, s * RACK_X, hook.y - 0.005, hook.z - 0.04),
        box(0.045, 0.045, 0.98, m.steel, s * RACK_X, safety - 0.0225, hook.z - 0.42),
      ));
      const rack = group(left, right, put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 0.025, hook.z + 0.38));
      const see = nearGlass(left, right, 0.35);
      return {
        root: group(bar.root, rack), parts: { bar: bar.root, rack },
        move(p, _F, eye) { bar.root.position.copy(p.at!.bar); rack.visible = !!p.at!.rack; see(eye); },
      };
    },
  };
}
