// Two dumbbells on the floor, one just outside each foot, and the way down to
// them and up again: what the standing dumbbell lessons share.
import type { Vector3 } from 'three';
import { V, both, lerp, type Pose } from './figure';
import { shifted, smooth } from './lesson';
import { BELL_FLOOR, along, bodyOf, hangingArms, moving, reachTo, swung, withBells, type Body, type Keys } from './lesson-kit';

export const LEFT_ON_FLOOR = V(0.28, BELL_FLOOR, 0.05);
export const onFloor = (s: number) => LEFT_ON_FLOOR.clone().setX(s * LEFT_ON_FLOOR.x);

/** For a lifter who stands like this. `spot` is where the left one lies, `hang` how far out the hands hang on the way up and `low` how high the hips stay. */
export function fromFloor(ready: Pose, { spot = LEFT_ON_FLOOR, hang: wide = 0.275, low = 0.4 }: { spot?: Vector3; hang?: number; low?: number } = {}) {
  const onFloor = (s: number) => spot.clone().setX(s * spot.x);
  /** Standing (0) down to the dumbbells (1), arms still to come. */
  function bent(u: number): Omit<Pose, 'arm'> {
    const lean = lerp(ready.pelvis, 59, u);
    const leg = both((_s, k) => { const g = ready.leg[k]; return { ankle: g.ankle.clone(), pole: g.pole!.clone(), toe: g.toe.clone() }; });
    return { hip: V(0, lerp(ready.hip.y, low, u), lerp(ready.hip.z, -0.25, u)), pelvis: lean, chest: lean, head: lean * 0.45, leg };
  }
  /** Bend down, take hold, stand up; the hands close at 1.9 seconds. It ends at 3.8 with both hanging at the sides. */
  function pickUp(t: number): Pose {
    const u = along([[0.2, 0], [1.6, 1], [2.2, 1], [3.8, 0]], t)[0];
    const b = bent(u);
    const held = t >= 1.9;
    const hang = hangingArms(b, wide);
    const w = smooth((u - 0.35) / 0.65);
    const arm = both((s, k) => ({ ...hang[k], hand: swung(b, s, hang[k].hand, onFloor(s), w, reachTo(bent(1), spot)) }));
    if (held) return withBells({ ...b, arm });
    return { ...b, arm, at: { free: V(0, 0, 0), left: onFloor(1), 'left end': onFloor(1).add(V(0, 0, 0.1)), right: onFloor(-1), 'right end': onFloor(-1).add(V(0, 0, 0.1)) } };
  }
  return { bent, pickUp };
}

/** In front of a bench: one step clear of it to pick them up, then back to where the lifter stands to sit down. `standing` is that place. */
export function beforeBench(standing: Body, stance: Pose, { spot, hang, low, clear = 0.25 }: { spot: Vector3; hang: number; low?: number; clear?: number }) {
  const z = standing.feet[0];
  const own: Body = { ...standing, hip: [standing.hip[0], standing.hip[1] - z], hand: standing.hand.clone().sub(V(0, 0, z)), feet: [0, 0] };
  const out = V(0, 0, z + clear);
  const { pickUp } = fromFloor(moving([[0, own], [1, own]], 0, stance), { spot: spot.clone().sub(out), hang, low });
  const UP = 3.8;
  const up: Body = { ...bodyOf(shifted(pickUp(UP), out)), elbow: standing.elbow, front: standing.front, back: standing.back, thumb: standing.thumb };
  const [a] = up.feet;
  const STEPS: Keys = [[0, up], [0.55, { ...standing, hip: [standing.hip[0] - 0.012, standing.hip[1] + clear / 2], hand: standing.hand.clone().add(V(0, 0, clear / 2)), feet: [a, z] }], [1.1, { ...standing, feet: [z, z] }]];
  /** Down to them, up with them (3.8 seconds), and back to the bench. */
  function getting(t: number): Pose {
    if (t < UP) return shifted(pickUp(t), out);
    const p = withBells(moving(STEPS, t - UP, stance));
    if (t < UP + 1.1) p.at!.rack = V(0, 0, 0);
    return p;
  }
  return { getting, GOT: UP + 1.1, lying: (s: number) => spot.clone().setX(s * spot.x) };
}
