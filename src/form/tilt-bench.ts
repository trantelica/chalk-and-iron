// The bench whose back goes up and locks with a pin, as the lessons show it
// being set, and the way onto its seat with two dumbbells.
import type { Vector3 } from 'three';
import { inclineBench } from './bench';
import { SIDES, V, at, both, lerp, pitched, rad, toeDir, type Pose } from './figure';
import { cyl, group, put, type Gear, type Materials } from './gear';
import { BELL_FLOOR, along, bells, moving, type Body } from './lesson-kit';

/** How far forward the ankles are, standing in front of the seat and sitting on it. */
export const FOOT = 0.46;
export const STANDING: Body = { hip: [0.888, FOOT - 0.015], lean: 2, bend: 0, neck: 0, hand: V(0.3, 0.745, FOOT), elbow: V(0.3, 0, -1), front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1), girdle: V(0, 0, 0), knee: V(0.3, 0.2, 1), feet: [FOOT, FOOT] };
export const SITTING_DOWN: Body = { ...STANDING, hip: [0.7, 0.23], lean: 34, neck: 12, hand: V(0.33, 0.565, 0.43) };
export const SEATED: Body = { ...STANDING, hip: [0.553, 0.1], lean: 4, neck: 4, hand: V(0.36, 0.47, 0.16), knee: V(0.12, 1, 0.2) };
/** A dumbbell upright on each thigh, near the knees. */
export const ON_THIGHS: Body = { ...SEATED, lean: 0, neck: 4, hand: V(0.235, 0.742, 0.42), elbow: V(0.35, -1, -0.5), thumb: V(0, 1, 0) };
/** Around the outside of the thigh, on the way up onto it. */
export const SWINGING: Body = { ...SEATED, lean: 6, hand: V(0.4, 0.6, 0.34), elbow: V(0.6, -0.4, -0.8), thumb: V(0, 0.5, 0.86) };

const FROM_FLAT = 8;
/** The foot of the back. */
export const BACK_FOOT = V(0, 0.424, -0.082);
/** A place on the raised back: this far along it from its foot, this far out from its face. */
export const onBack = (rise: number, u: number, out = 0) => at(pitched(BACK_FOOT, rise - 90), 0, u, out);
/** Where the left dumbbell waits. */
const LAID = V(0.42, BELL_FLOOR, 0.3);
/** The strut behind the back, from the frame up to it: as in the bench itself. */
const STRUT_FOOT = V(0, 0.22, -0.62);
const strutFor = (rise: number) => onBack(rise, 0.6, -0.09).sub(STRUT_FOOT);
/** Standing behind the bench. */
const BEHIND = -1.2;
const WIDE_APART = { leg: both((s) => ({ ankle: V(s * 0.23, 0.08, 0), toe: toeDir(s, 22) })) } as unknown as Pose;
const BENT: Body = { ...STANDING, hip: [0.8, BEHIND - 0.12], lean: 50, neck: -14, elbow: V(0.6, 0.2, -1), front: V(0, -0.5, 1), back: V(1, 0, 0), thumb: undefined, feet: [BEHIND, BEHIND] };

/** For a back raised this many degrees. `lifted` is the lifter standing behind it once it is up, and `leant` leaning on it. */
export function tiltBench(
  rise: number,
  lifted: Partial<Body> = { hip: [0.86, BEHIND - 0.07], lean: 30, neck: 4 },
  leant: Partial<Body> = { hip: [0.85, BEHIND - 0.02], lean: 38, neck: 0 },
  laid: Vector3 = LAID,
) {
  const LIFTED: Body = { ...BENT, ...lifted };
  const LEANT: Body = { ...LIFTED, ...leant };
  /** From behind: the back comes up, its pin goes in, and both hands press down on it. */
  function settingUp(t: number): Pose {
    const [u, out, leaning] = along([[0.4, 0, 1, 0], [2.6, 1, 1, 0], [3.3, 1, 0, 0], [4, 1, 0, 0], [4.7, 1, 0, 1], [5.2, 1, 0, 1], [6, 1, 0, 0]], t);
    const now = lerp(FROM_FLAT, rise, u);
    const grip = onBack(now, 0.8, 0.03);
    const p = moving([[0, BENT], [1, LIFTED], [2, LEANT]], u + leaning, WIDE_APART);
    for (const [k, s] of SIDES) p.arm[k].hand = grip.clone().setX(s * 0.13);
    p.at = { free: V(0, 0, 0), tilt: V(0, now / 100, 0), pin: V(out * 0.05, 0, 0), left: laid.clone(), right: laid.clone().setX(-laid.x), 'left end': laid.clone().add(V(0, 0, 0.1)), 'right end': laid.clone().setX(-laid.x).add(V(0, 0, 0.1)) };
    return p;
  }
  /** The back's locking pin, beside its hinge. */
  const pinAt = V(0.075, 0.35, -0.1);
  function gear(m: Materials): Gear {
    const bench = inclineBench(m, rise);
    const pair = bells(m);
    const [back, , , , strut] = bench.children;
    const long = strutFor(rise).length();
    const pin = group(put(cyl(0.008, 0.07, m.steel, 'x'), 0, 0, 0), put(cyl(0.02, 0.03, m.steel, 'x'), 0.045, 0, 0));
    bench.add(pin);
    return {
      root: group(bench, pair.root), parts: { bench, ...pair.parts },
      move(p, f, eye) {
        pair.move(p, f, eye);
        const now = (p.at!.tilt?.y ?? rise / 100) * 100;
        back.rotation.x = rad(now - 90);
        const run = strutFor(now);
        strut.position.copy(STRUT_FOOT).addScaledVector(run, 0.5);
        strut.scale.y = run.length() / long;
        strut.quaternion.setFromUnitVectors(V(0, 1, 0), run.normalize());
        pin.position.copy(pinAt).add(p.at!.pin ?? V(0, 0, 0));
      },
    };
  }
  return { settingUp, pinAt, gear };
}
