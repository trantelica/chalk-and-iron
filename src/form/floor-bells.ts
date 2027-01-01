// Two dumbbells on the floor, one just outside each foot, and the way down to
// them and up again: what the standing dumbbell lessons share.
import { V, both, lerp, type Pose } from './figure';
import { smooth } from './lesson';
import { BELL_FLOOR, along, hangingArms, reachTo, swung, withBells } from './lesson-kit';

export const LEFT_ON_FLOOR = V(0.28, BELL_FLOOR, 0.05);
export const onFloor = (s: number) => LEFT_ON_FLOOR.clone().setX(s * LEFT_ON_FLOOR.x);

/** For a lifter who stands like this. */
export function fromFloor(ready: Pose) {
  /** Standing (0) down to the dumbbells (1), arms still to come. */
  function bent(u: number): Omit<Pose, 'arm'> {
    const lean = lerp(ready.pelvis, 59, u);
    const leg = both((_s, k) => { const g = ready.leg[k]; return { ankle: g.ankle.clone(), pole: g.pole!.clone(), toe: g.toe.clone() }; });
    return { hip: V(0, lerp(ready.hip.y, 0.4, u), lerp(ready.hip.z, -0.25, u)), pelvis: lean, chest: lean, head: lean * 0.45, leg };
  }
  /** Bend down, take hold, stand up; the hands close at 1.9 seconds. It ends at 3.8 with both hanging at the sides. */
  function pickUp(t: number): Pose {
    const u = along([[0.2, 0], [1.6, 1], [2.2, 1], [3.8, 0]], t)[0];
    const b = bent(u);
    const held = t >= 1.9;
    const hang = hangingArms(b);
    const w = smooth((u - 0.35) / 0.65);
    const arm = both((s, k) => ({ ...hang[k], hand: swung(b, s, hang[k].hand, onFloor(s), w, reachTo(bent(1), LEFT_ON_FLOOR)) }));
    if (held) return withBells({ ...b, arm });
    return { ...b, arm, at: { free: V(0, 0, 0), left: onFloor(1), 'left end': onFloor(1).add(V(0, 0, 0.1)), right: onFloor(-1), 'right end': onFloor(-1).add(V(0, 0, 0.1)) } };
  }
  return { bent, pickUp };
}
