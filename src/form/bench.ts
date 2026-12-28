// Lying on a flat bench: the body, the bench, the rack and the press that the
// bench lifts share. Head toward -z, feet toward +z, chest up.
import { LEN, V, at, both, chestOf, lerp, toeDir, type Arm, type Leg, type Pose, type Side } from './figure';
import type { Vector3 } from 'three';
import { barbell, box, cyl, group, nearGlass, put, type Materials } from './gear';

/** The top of the bench, and how far the safety bars stand above the floor: a little under the chest, above the neck. */
const BENCH_TOP = 0.43;
const SAFETY_TOP = 0.665;
const RACK_X = 0.565;

/** Hips and upper back on the bench with a small natural arch, head down, feet flat beside the bench. */
const HIP = V(0, 0.567, 0);
const PELVIS = -80;
const CHEST = -100;
/** The chest's own directions: y runs toward the head, z is up out of the breastbone. */
const lyingChest = () => chestOf(HIP, PELVIS, CHEST);

/** Shoulder blades drawn back and down, and kept there. */
const GIRDLE: [number, number, number] = [-0.004, -0.012, -0.03];
const shoulderAt = (s: number) => at(lyingChest(), s * (0.185 + GIRDLE[0]), 0.245 + GIRDLE[1], -0.012 + GIRDLE[2]);

export interface Press {
  /** Half the distance between the hands, with the arms straight and at the bottom. */
  topHalf: number;
  lowHalf: number;
  /** The hands at the bottom: how high, and how far down the body from the shoulders. */
  lowY: number;
  lowZ: number;
  /** Which way the elbows point at the top and at the bottom, in degrees from straight out to the side toward the feet. */
  tuck: [number, number];
  /** The elbow at the top, in degrees. */
  straight: number;
}

/** The whole body pressing from arms straight (0) to the bottom (1). The elbow opens at an even pace, so nothing snaps at the top. */
export function pressing(o: Press, d: number): Pose {
  const { upper, fore } = LEN;
  const reach = (e: number) => Math.sqrt(upper ** 2 + fore ** 2 - 2 * upper * fore * Math.cos(e));
  const sh = shoulderAt(1);
  const low = Math.hypot(o.lowHalf - sh.x, o.lowY - sh.y, o.lowZ);
  const bent = Math.acos((upper ** 2 + fore ** 2 - low ** 2) / (2 * upper * fore));
  const r = reach(lerp((o.straight * Math.PI) / 180, bent, d));
  const x = lerp(o.topHalf, o.lowHalf, d);
  // Toward the feet early on the way down, so on the way up it goes up first, then back.
  const z = o.lowZ * Math.sin((d * Math.PI) / 2);
  const y = sh.y + Math.sqrt(r ** 2 - (x - sh.x) ** 2 - z ** 2);
  const a = (lerp(...o.tuck, d) * Math.PI) / 180;
  const arm: Record<Side, Arm> = both((s) => {
    const pole = V(s * Math.cos(a), -0.6, Math.sin(a));
    return { hand: V(s * x, y, sh.z + z), pole, girdle: GIRDLE, front: pole.clone().negate(), over: V(0, 0, -1) };
  });
  const leg: Record<Side, Leg> = both((s) => ({ ankle: V(s * 0.255, 0.08, 0.35), pole: V(s * 0.12, 1, 0.2), toe: toeDir(s, 22) }));
  // The breastbone ends 19 cm below the collarbone: the lowest a bar should touch.
  return { hip: HIP.clone(), pelvis: PELVIS, chest: CHEST, head: -95.5, arm, leg, at: { hands: V(0, y, sh.z + z), 'end of breastbone': at(lyingChest(), 0, 0.072, 0.115), collarbone: at(lyingChest(), 0, 0.262, 0.06) } };
}

/** Everything the two barbell presses use: bench, rack and bar. */
export function barbellBench(m: Materials) {
  const bar = barbell(m);
  const bench = flatBench(m);
  const rack = benchRack(m);
  return {
    root: group(bench, rack.root, bar.root),
    parts: { bench, rack: rack.root, bar: bar.root },
    move(p: Pose, _F: unknown, eye: Vector3) { bar.root.position.copy(p.at!.hands); bar.see(eye); rack.see(eye); },
  };
}

export function flatBench(m: Materials) {
  const bench = group(box(0.29, 0.07, 1.16, m.pad, 0, BENCH_TOP - 0.035, -0.42), box(0.06, 0.04, 1, m.frame, 0, BENCH_TOP - 0.09, -0.42));
  for (const z of [-0.86, 0.02]) bench.add(box(0.05, 0.32, 0.05, m.frame, 0, 0.17, z), box(0.42, 0.04, 0.05, m.frame, 0, 0.02, z));
  return bench;
}

/** Two uprights behind the head with hooks for the bar, and a safety bar along each side. */
function benchRack(m: Materials) {
  const [left, right] = ([1, -1] as const).map((s) => group(
    box(0.06, 1.12, 0.06, m.frame, s * RACK_X, 0.56, -0.84), box(0.06, 0.04, 1.1, m.frame, s * RACK_X, 0.02, -0.52),
    box(0.05, 0.03, 0.1, m.steel, s * RACK_X, 1.02, -0.765), box(0.05, 0.06, 0.012, m.steel, s * RACK_X, 1.05, -0.718),
    box(0.045, 0.045, 0.78, m.steel, s * RACK_X, SAFETY_TOP - 0.0225, -0.43), box(0.05, SAFETY_TOP - 0.045, 0.05, m.frame, s * RACK_X, (SAFETY_TOP - 0.045) / 2, -0.03),
  ));
  const across = put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 0.12, -0.84);
  return { root: group(left, right, across), see: nearGlass(left, right, 0.8) };
}
