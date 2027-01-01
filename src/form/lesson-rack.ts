// A rack for the lessons whose bar starts at mid-thigh: the hooks, the safety
// bars, and the walk to and from them.
import type { Vector3 } from 'three';
import { SIDES, V, at, lerp, pitched, type Pose } from './figure';
import { barbell, box, cyl, group, nearGlass, put, type Gear, type Materials } from './gear';
import { holding, type Hold } from './hinge';
import { smooth } from './lesson';
import { bodyOf, moving as move, type Body, type Keys } from './lesson-kit';
import type { View } from './lift';

const WALK = 0.32; // how far the lifter steps back
const OUT = 0.19; // how far in front of the ankles the bar waits while they stand at the rack
export const RACK_X = 0.565;

export const racked = (p: Pose): Pose => { p.at!.rack = V(0, 0, 0); return p; };
export const noRack = (p: Pose): Pose => { delete p.at!.rack; return p; };
/** The knees as directions, so that nothing jumps when a foot moves. */
function loose(p: Pose): Pose {
  const P = pitched(p.hip, p.pelvis);
  for (const [k, s] of SIDES) { const g = p.leg[k]; g.pole = g.knee!.clone().sub(at(P, s * 0.09, 0, 0).lerp(g.ankle, 0.5)); g.knee = undefined; }
  return p;
}

/** The rack for a lifter who stands and grips like this. `top` is standing tall with the bar, `safety` the top of the safety bars if it has any, and `under` is for a grip with the palms up. */
export function thighRack(stance: Pick<Hold, 'half' | 'turnOut' | 'grip' | 'headUp'>, top: Pose, safety?: number, under = false) {
  /** At the rack: knees bent to reach the bar (0) or standing tall with it (1), then `back` 0 there to 1 with it against the thighs. */
  const hold: typeof holding = (o) => { const p = holding(o); if (under) for (const [k, s] of SIDES) { p.arm[k].over = V(0, 0, -1); p.arm[k].thumb = V(s, 0, 0); } return p; };
  const atRack = (lifted: number, back = 0) => hold({ ...stance, barZ: lerp(OUT, 0.06, back), shin: lerp(16, 5.5, lifted), thigh: lerp(27, 9, lifted), ahead: lerp(lerp(-0.06, -0.12, lifted), -0.125, back) });
  const hook = atRack(0).at!.bar.clone().add(V(0, 0, WALK));
  /** The bar out of the hooks: `lifted` 0 on them to 1 standing tall, then `back` 0 at the rack to 1 after two steps. */
  function walking(lifted: number, back: number): Pose {
    const p = loose(atRack(lifted, smooth((back - 0.72) / 0.28)));
    const by = V(0, -0.02 * Math.sin(Math.PI * back), WALK * (1 - back));
    p.hip.add(by);
    p.at!.bar.add(by);
    for (const [k] of SIDES) {
      p.arm[k].hand.add(by);
      // One foot, then the other.
      const u = smooth((back - (k === 'L' ? 0.02 : 0.52)) / 0.46);
      p.leg[k].ankle.add(V(0, 0.035 * Math.sin(Math.PI * u), WALK * (1 - u)));
    }
    return racked(p);
  }
  // ---- up to the bar and away from it, with empty hands
  function moving(keys: Keys, t: number, bar: Vector3, held: boolean): Pose {
    const p = move(keys, t, top);
    p.at = { bar: bar.clone() };
    if (!held) p.at.free = V(0, 0, 0);
    return racked(p);
  }
  /** Which way the thumbs point, for a grip that turns over on the way to the bar. */
  const thumb = (v: Vector3) => (under ? { thumb: v } : {});
  const HOLDING: Body = { ...bodyOf(walking(0, 0)), ...thumb(V(1, 0, 0)) };
  const NEAR = HOLDING.feet[0];
  const FAR = NEAR - 0.34;
  const standing = (z: number): Body => { const b = bodyOf(top); return { ...b, hip: [b.hip[0], b.hip[1] + z], lean: 1, neck: 0, hand: V(0.32, 0.79, z + 0.03), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0), feet: [z, z], ...thumb(V(0, 0, 1)) }; };
  const behind = standing(FAR);
  const CLOSE = standing(NEAR);
  const REACHING: Body = { ...HOLDING, hip: [HOLDING.hip[0] + 0.02, HOLDING.hip[1]], lean: HOLDING.lean + 2, hand: HOLDING.hand.clone().add(V(0.03, 0.03, -0.05)), back: V(0.4, 0, under ? -1 : 1), ...thumb(V(1, 0, 0.4)) };
  const ENTER: Keys = [[0.2, behind], [1.1, { ...standing((FAR + NEAR) / 2), hip: [CLOSE.hip[0] - 0.02, CLOSE.hip[1] + (FAR - NEAR) / 2], feet: [NEAR, FAR] }], [2, CLOSE], [2.9, REACHING], [3.5, HOLDING]];
  const DONE = 3.3;
  /** A palms-up grip opens under the bar before it leaves it, and closes once it is there. */
  const opens = (p: Pose, much: number) => { if (under) for (const [k] of SIDES) p.arm[k].loose = much; return p; };
  const OPENS = under ? 0.6 : 0;
  return {
    hook, walking, moving, standing,
    /** Standing a step behind the bar. */
    waiting: () => moving([[0, behind], [1, behind]], 0, hook, false),
    /** Up to the bar; the hands are round it from 3.5 seconds. */
    takeHold: (t: number) => opens(moving(ENTER, t, hook, t >= 3.5), (0.5 + 0.5 * smooth((t - 2) / 0.6)) * (1 - smooth((t - 3.5) / 0.4))),
    takeOut: (t: number) => walking(smooth((t - 1) / 1), smooth((t - 2.4) / 2.2)),
    putBack: (t: number) => (t < DONE ? walking(1 - smooth((t - 2.3) / 0.8), 1 - smooth(t / 2.2)) : opens(moving(ENTER, 3.5 - Math.max(0, t - DONE - OPENS), hook, t < DONE + 0.1), smooth((t - DONE - 0.1) / 0.5) * (1 - 0.5 * smooth((t - DONE - OPENS - 0.9) / 0.6)))),
    /** An empty bar, as the lessons say to start with, and the rack, which shows only when the pose asks for it. */
    gear(m: Materials): Gear {
      const bar = barbell(m, []);
      const [left, right] = ([1, -1] as const).map((s) => group(
        box(0.06, 1.3, 0.06, m.frame, s * RACK_X, 0.65, hook.z + 0.045), box(0.06, 0.04, 1, m.frame, s * RACK_X, 0.02, hook.z - 0.42),
        box(0.05, 0.03, 0.09, m.steel, s * RACK_X, hook.y - 0.0295, hook.z), box(0.05, 0.055, 0.012, m.steel, s * RACK_X, hook.y - 0.005, hook.z - 0.04),
        ...(safety === undefined ? [] : [box(0.045, 0.045, 0.86, m.steel, s * RACK_X, safety - 0.0225, hook.z - 0.42), box(0.05, safety - 0.045, 0.05, m.frame, s * RACK_X, (safety - 0.045) / 2, hook.z - 0.82)]),
      ));
      const rack = group(left, right, put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 1.27, hook.z + 0.045));
      const see = nearGlass(left, right, 0.35);
      return {
        root: group(bar.root, rack), parts: { bar: bar.root, rack },
        move(p, _F, eye) { bar.root.position.copy(p.at!.bar); rack.visible = !!p.at!.rack; see(eye); },
      };
    },
  };
}
export const RACKED: View = { az: 116, el: 7, dist: 4.1, at: [0, 0.82, 0.1] };
