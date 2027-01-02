// Standing with a bar in the hands and bending at the hips: what the deadlifts
// and the bent-over row share. The feet stay put; the body leans until the bar,
// hanging from straight arms, is over the middle of the foot.
import { LEN, V, at, both, chestOf, lerp, rad, toeDir, type Leg, type Pose, type Side } from './figure';
import type { Vector3 } from 'three';

/** The ankles stand here, and the middle of the foot is this far in front of them. */
export const MID_FOOT = 0.055;

export interface Stance { half: number; turnOut: number; /** How far inside the ankles the knees stay, in meters, for a wide stance whose shins pass upright partway. */ inside?: number }

/**
 * The hips for a given forward lean of the shins and thighs, in degrees from
 * upright: shins lean toward the toes, thighs lean back.
 */
export function hipsOver(o: Stance, shin: number, thigh: number): { hip: Vector3; leg: Record<Side, Leg> } {
  const hip = V(0, 0, 0);
  const leg = both((s): Leg => {
    const ankle = V(s * o.half, 0.08, 0);
    const toe = toeDir(s, o.turnOut);
    const dir = toe.clone().multiplyScalar(Math.sin(rad(shin)));
    // With the legs straight they run from hip to ankle; as they bend, the knees go the way of the toes.
    const inward = Math.max(0, 1 - Math.abs(shin) / 14) * (o.half - 0.09) * 0.5;
    const across = o.inside === undefined ? (dir.x * LEN.shin - s * inward) / LEN.shin : (-s * o.inside) / LEN.shin;
    const knee = ankle.clone().add(V(across, Math.sqrt(1 - across * across - dir.z * dir.z), dir.z).multiplyScalar(LEN.shin));
    const dx = knee.x - s * 0.09;
    const L = Math.sqrt(LEN.thigh ** 2 - dx * dx);
    hip.set(0, knee.y + L * Math.cos(rad(thigh)), knee.z - L * Math.sin(rad(thigh)));
    return { ankle, knee, toe };
  });
  return { hip, leg };
}

/** The shoulder joint on a torso leaning this far. */
export const shoulderOver = (hip: Vector3, lean: number, girdle: [number, number, number] = [0, 0, 0], s = 1) =>
  at(chestOf(hip, lean), s * (0.185 + girdle[0]), 0.245 + girdle[1], -0.012 + girdle[2]);

/** The lean that puts the shoulders this far in front of the ankles. */
export function leanFor(hip: Vector3, ahead: number, girdle: [number, number, number] = [0, 0, 0]): number {
  let [lo, hi] = [0, 100];
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (shoulderOver(hip, mid, girdle).z < ahead) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** How far below the shoulders a bar hangs from straight arms whose hands are this far apart. */
export function hang(shoulder: Vector3, half: number, z: number, elbow = 0.9995): number {
  const r = (LEN.upper + LEN.fore) * elbow;
  return shoulder.y - Math.sqrt(r * r - (half - shoulder.x) ** 2 - (z - shoulder.z) ** 2);
}

/** The nearest to the legs a bar at this height may be, seen from the side: `gap` clear of the shin, the knee and the thigh. */
export function inFrontOf(hip: Vector3, leg: Leg, y: number, gap: number): number {
  let front = -1;
  // The thigh is thicker away from the knee.
  for (const [a, b, thin, thick] of [[leg.ankle, leg.knee!, 0.052, 0.056], [leg.knee!, hip, 0.058, 0.094]] as const) {
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const off = y - lerp(a.y, b.y, u);
      const R = lerp(thin, thick, Math.min(1, u * 2.2)) + gap;
      if (Math.abs(off) < R) front = Math.max(front, lerp(a.z, b.z, u) + Math.sqrt(R * R - off * off));
    }
  }
  return front;
}

/** The larger of two numbers, rounded where they cross so that nothing jerks. */
export const softMax = (a: number, b: number, round = 0.02) => (a + b + Math.hypot(a - b, round)) / 2;

export interface Hold extends Stance {
  /** Shins and thighs from upright, in degrees. */
  shin: number;
  thigh: number;
  /** How far the shoulders are in front of the bar. */
  ahead: number;
  /** Half the distance between the hands. */
  grip: number;
  /** The nearest to the ankles the bar may be; the legs push it further out. */
  barZ: number;
  headUp: number;
}

/** The whole body with a bar hanging from straight arms, close to the legs. */
export function holding(o: Hold): Pose {
  const { hip, leg } = hipsOver(o, o.shin, o.thigh);
  const girdle: [number, number, number] = [0, -0.012, 0.004];
  let z = o.barZ;
  let y = 0;
  let lean = 0;
  // The bar's height and its distance from the legs depend on each other, so settle them together.
  for (let i = 0; i < 12; i++) {
    lean = leanFor(hip, z + o.ahead, girdle);
    y = hang(shoulderOver(hip, lean, girdle), o.grip, z);
    z = softMax(o.barZ, inFrontOf(hip, leg.L, y, 0.0145));
  }
  const bar = V(0, y, z);
  return {
    hip, pelvis: lean, chest: lean, head: lean * (1 - o.headUp), leg, at: { bar, shoulders: V(0, shoulderOver(hip, lean, girdle).y, shoulderOver(hip, lean, girdle).z) },
    arm: both((s) => ({ hand: V(s * o.grip, y, z), pole: V(s * 0.6, 0, -1), girdle, front: V(0, 0, 1), over: V(0, 0, 1) })),
  };
}
