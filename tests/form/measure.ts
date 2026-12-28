// Measures a lift the way docs/FORM_DEMOS.md gate 3 asks: limb lengths, joint
// angles, wrists, speed, and gaps between the body, itself and the equipment.
// It measures the same rig the app draws, so a number here is what is on screen.
import { Box3, Matrix4, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import { LEN, SIDES, deg, plantedAt, type Frames, type Pose } from '@/form/figure';
import type { Tube } from '@/form/body';
import type { Lift } from '@/form/lift';
import { momentAt, repSeconds } from '@/form/lift';
import { Rig } from '@/form/rig';
import { makeMaterials } from '@/form/stage';

const EYE = new Vector3(2, 1.2, 2);
const MOMENTS = 40;
const cm = (m: number) => Math.round(m * 1000) / 10;
const angle = (a: Vector3, b: Vector3, c: Vector3) => deg(a.clone().sub(b).angleTo(c.clone().sub(b)));

export function rigFor(lift: Lift): Rig {
  const rig = new Rig(makeMaterials());
  rig.gear = lift.gear(rig.m);
  rig.light(lift);
  return rig;
}
export function placeAt(rig: Rig, lift: Lift, depth: number): Pose {
  const p = lift.pose(depth);
  rig.place(p, EYE);
  rig.body.updateMatrixWorld(true);
  rig.gear!.root.updateMatrixWorld(true);
  return p;
}

/** Every number a target can name, at one moment. Angles in degrees (180 is straight), lengths in cm. */
export function numbersAt(rig: Rig, p: Pose): Record<string, number> {
  const F = rig.F;
  const n: Record<string, number> = {
    lean: p.chest, spineBend: p.chest - p.pelvis, headTilt: p.head - p.chest,
    gripWidth: cm(p.arm.L.hand.distanceTo(p.arm.R.hand)), stance: cm(Math.abs(p.leg.L.ankle.x - p.leg.R.ankle.x)), hipHeight: cm(p.hip.y),
  };
  for (const [k] of SIDES) {
    const [sh, el, hand] = [F[`U${k}`].o, F[`A${k}`].o, p.arm[k].hand];
    const [hip, knee, ankle] = [F[`T${k}`].o, F[`S${k}`].o, p.leg[k].ankle];
    n[`elbow${k}`] = angle(sh, el, hand);
    n[`upperArm${k}`] = deg(el.clone().sub(sh).angleTo(F.C.y.clone().negate()));
    // The same angle as seen from in front of the chest (from above, for someone lying down): 0 is tucked to the side, 90 straight out.
    const arm = el.clone().sub(sh);
    n[`elbowOut${k}`] = deg(Math.atan2(Math.abs(arm.dot(F.C.x)), -arm.dot(F.C.y)));
    n[`elbowHeight${k}`] = cm(el.y);
    n[`forearmFromPlumb${k}`] = deg(Math.acos(Math.min(1, Math.abs(el.y - hand.y) / el.distanceTo(hand))));
    n[`knee${k}`] = angle(hip, knee, ankle);
    n[`hip${k}`] = 180 - deg(F.P.y.clone().negate().angleTo(knee.clone().sub(hip)));
    n[`shin${k}`] = deg(Math.asin(Math.min(1, Math.max(-1, (knee.z - ankle.z) / LEN.shin))));
    n[`hipAboveKnee${k}`] = cm(hip.y - knee.y);
    const toe = p.leg[k].toe;
    n[`kneeOffToes${k}`] = cm(Math.abs((knee.x - ankle.x) * toe.z - (knee.z - ankle.z) * toe.x));
    // Which way the foot bends at the ankle: + is toes pointed away, - is shin over toes. A foot put on backwards shows up here.
    const shin = knee.clone().sub(ankle).normalize();
    n[`ankle${k}`] = deg(Math.atan2(-shin.dot(F[`F${k}`].z), shin.dot(F[`F${k}`].y)));
    const H = rig.hands[k];
    // Sideways is measured by the hand itself; bend is the rest of the angle between forearm and knuckles.
    const up = new Vector3(0, 1, 0).applyQuaternion(H.root.quaternion);
    const out = new Vector3(0, 0, 1).applyQuaternion(H.root.quaternion);
    const y = F[`A${k}`].y;
    n[`wristSideways${k}`] = p.arm[k].flat ? 0 : Math.abs(H.wrist);
    const bent = deg(Math.atan2(-y.dot(out), y.dot(up)));
    n[`wristBend${k}`] = p.arm[k].flat ? 0 : bent;
    n[`palmBend${k}`] = p.arm[k].flat ? bent : 0;
    n[`shoulderToHead${k}`] = cm(sh.distanceTo(rig.skull.position));
  }
  for (const [name, v] of Object.entries(p.at ?? {})) { n[`${name}.x`] = cm(v.x); n[`${name}.y`] = cm(v.y); n[`${name}.z`] = cm(v.z); }
  return n;
}

// ---- gaps

/** Points all over one piece's surface, close enough together that nothing slips between them, as the piece itself sees them. */
function surface(m: Mesh): Vector3[] {
  const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry) as BufferGeometry;
  const at = geo.attributes.position;
  const pts: Vector3[] = [];
  for (let i = 0; i < at.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(at, i + j).applyMatrix4(m.matrixWorld));
    const n = Math.min(80, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / 0.012));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) pts.push(a.clone().multiplyScalar(1 - (u + v) / Math.max(1, n)).addScaledVector(b, u / Math.max(1, n)).addScaledVector(c, v / Math.max(1, n)));
  }
  const seen = new Set<string>();
  const inv = new Matrix4().copy(m.matrixWorld).invert();
  return pts.filter((p) => { const k = `${Math.round(p.x * 250)},${Math.round(p.y * 250)},${Math.round(p.z * 250)}`; return seen.has(k) ? false : seen.add(k); }).map((p) => p.applyMatrix4(inv));
}

/** How far a point is from a tube's skin, in meters. Below zero is inside. */
function fromTube(p: Vector3, t: Tube): number {
  let best = Infinity;
  const r = t.rings;
  const d = new Vector3();
  const seg = new Vector3();
  for (let i = 0; i < r.length - 1; i++) {
    const [a, b] = [r[i], r[i + 1]];
    seg.subVectors(b.c, a.c);
    const u = Math.min(1, Math.max(0, d.subVectors(p, a.c).dot(seg) / seg.lengthSq()));
    d.addScaledVector(seg, -u);
    const x = d.dot(a.side);
    const y = d.dot(a.out);
    const z = d.dot(a.along);
    const w = a.w + (b.w - a.w) * u;
    const h = a.d + (b.d - a.d) * u;
    const q = Math.hypot(x / w, y / h);
    const flat = Math.hypot(x, y);
    const off = q < 1e-6 ? -Math.min(w, h) : flat - flat / q;
    best = Math.min(best, Math.abs(z) > 0.004 ? Math.hypot(z, Math.max(0, off)) : off);
  }
  return best;
}
function fromSkull(p: Vector3, skull: Mesh): number {
  const v = p.clone().sub(skull.position).applyQuaternion(skull.quaternion.clone().invert());
  const q = Math.hypot(v.x / skull.scale.x, v.y / skull.scale.y, v.z / skull.scale.z);
  return q < 1e-6 ? -skull.scale.x : v.length() - v.length() / q;
}

/** `most`: the widest the pair ever gets, in cm, or null if it parts by more than 3 cm at some moment. */
export interface Gap { a: string; b: string; cm: number; depth: number; most: number | null }
/** The smallest gap over the whole rep for each pair that comes within 3 cm; below zero, one is inside the other. */
class Gaps {
  readonly all = new Map<string, Gap>();
  private readonly near = new Map<string, Map<number, number>>();
  note(a: string, b: string, gap: number, depth: number) {
    if (gap >= 0.03) return;
    const k = `${a} + ${b}`;
    if (gap < (this.all.get(k)?.cm ?? Infinity) / 100) this.all.set(k, { a, b, cm: cm(gap), depth, most: null });
    const at = this.near.get(k) ?? new Map<number, number>();
    this.near.set(k, at.set(depth, Math.min(at.get(depth) ?? Infinity, gap)));
  }
  done(moments: number): Gap[] {
    for (const [k, g] of this.all) { const at = this.near.get(k)!; g.most = at.size === moments ? cm(Math.max(...at.values())) : null; }
    return [...this.all.values()].sort((a, b) => a.cm - b.cm);
  }
}

export interface Measured {
  /** At nine evenly spaced depths, 0 to 1. */
  numbers: Record<string, number[]>;
  /** The lowest and highest over the whole rep. */
  range: Record<string, [low: number, high: number]>;
  limbError: number;
  topSpeed: number;
  topAcceleration: number;
  footSlip: number;
  lowest: { body: number; gear: number };
  gaps: Gap[];
}

export function measure(lift: Lift): Measured {
  const rig = rigFor(lift);
  const gaps = new Gaps();
  const numbers: Measured['numbers'] = {};
  const range: Measured['range'] = {};
  let limbError = 0;
  let footSlip = 0;
  const lowest = { body: Infinity, gear: Infinity };
  const first = lift.pose(0);
  placeAt(rig, lift, 0);
  // Piece by piece, because a part's pieces can move on their own: the foot plate of a leg press, or a thigh pad on its arm.
  rig.gear!.root.updateMatrixWorld(true);
  const parts = Object.entries(rig.gear!.parts).flatMap(([name, part]) => {
    const pieces: Mesh[] = [];
    part.traverse((o) => { if ((o as Mesh).isMesh) pieces.push(o as Mesh); });
    return pieces.map((o) => ({ name, o, pts: surface(o), was: '', now: [] as Vector3[], box: new Box3() }));
  });
  const box = new Box3();
  for (let i = 0; i <= MOMENTS; i++) {
    const depth = i / MOMENTS;
    const p = placeAt(rig, lift, depth);
    const n = numbersAt(rig, p);
    for (const [k, v] of Object.entries(n)) {
      range[k] = range[k] ? [Math.min(range[k][0], v), Math.max(range[k][1], v)] : [v, v];
      if (i % (MOMENTS / 8) === 0) (numbers[k] ??= []).push(v);
    }
    const F = rig.F;
    for (const [k] of SIDES) {
      const a = p.arm[k];
      limbError = Math.max(limbError,
        Math.abs(F[`U${k}`].o.distanceTo(F[`A${k}`].o) - LEN.upper), Math.abs(F[`A${k}`].o.distanceTo(a.hand) - (a.flat || a.knuckles ? LEN.wrist : LEN.fore)),
        Math.abs(F[`T${k}`].o.distanceTo(F[`S${k}`].o) - LEN.thigh), Math.abs(F[`S${k}`].o.distanceTo(p.leg[k].ankle) - LEN.shin));
      footSlip = Math.max(footSlip, plantedAt(p.leg[k]).distanceTo(plantedAt(first.leg[k])));
    }
    for (const t of rig.tubes) { t.mesh.geometry.computeBoundingBox(); lowest.body = Math.min(lowest.body, t.mesh.geometry.boundingBox!.min.y); }
    lowest.gear = Math.min(lowest.gear, box.setFromObject(rig.gear!.root).min.y);

    // Equipment against the body.
    for (const part of parts) {
      const { name, o, pts } = part;
      const where = o.matrixWorld.elements.join();
      if (where !== part.was) { part.was = where; part.now = pts.map((q) => q.clone().applyMatrix4(o.matrixWorld)); part.box.setFromPoints(part.now); }
      const near = (b: Box3) => { b.expandByScalar(0.03); return part.box.intersectsBox(b) ? part.now.filter((q) => b.containsPoint(q)) : []; };
      for (const t of rig.tubes) for (const q of near(t.mesh.geometry.boundingBox!.clone())) gaps.note(name, t.part, fromTube(q, t), depth);
      for (const q of near(new Box3().setFromCenterAndSize(rig.skull.position, new Vector3(0.25, 0.25, 0.25)))) gaps.note(name, 'head', fromSkull(q, rig.skull), depth);
    }
    // The arms and legs against the rest of the body: plain parts only, since muscles lie on them.
    const plain = rig.tubes.filter((t) => !t.muscle);
    const skin = (t: Tube) => t.rings.slice(2, -2).flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((j) => r.c.clone().addScaledVector(r.side, Math.cos((j * Math.PI) / 4) * r.w).addScaledVector(r.out, Math.sin((j * Math.PI) / 4) * r.d)));
    for (const t of plain.filter((x) => x.part === 'forearm' || x.part === 'shin' || x.part === 'thigh')) {
      for (const q of skin(t)) {
        for (const other of plain) {
          if (other === t || other.part === 'collarbone' || other.part === 'foot') continue;
          if (t.part === 'forearm' && other.part === 'upper arm' && other.side === t.side) continue;
          if (t.part !== 'forearm' && !(other.side !== t.side && (other.part === 'thigh' || other.part === 'shin'))) continue;
          gaps.note(t.part, other.part === t.part ? `other ${other.part}` : other.part, fromTube(q, other), depth);
        }
        if (t.part === 'forearm') gaps.note('forearm', 'head', fromSkull(q, rig.skull), depth);
      }
    }
  }
  // Speed is judged in real time, 100 moments a second, once round the whole rep.
  const HZ = 100;
  const track: Vector3[][] = [];
  const steps = Math.round(repSeconds(lift) * HZ);
  for (let i = 0; i <= steps; i++) {
    placeAt(rig, lift, momentAt(lift, (i / HZ) % repSeconds(lift)).depth);
    track.push([...joints(rig.F), rig.hands.L.root.position, rig.hands.R.root.position].map((v) => v.clone()));
  }
  let topSpeed = 0;
  let topAcceleration = 0;
  for (let i = 1; i < track.length; i++) track[i].forEach((q, j) => {
    topSpeed = Math.max(topSpeed, q.distanceTo(track[i - 1][j]) * HZ);
    if (i > 1) topAcceleration = Math.max(topAcceleration, q.clone().addScaledVector(track[i - 1][j], -2).add(track[i - 2][j]).length() * HZ * HZ);
  });
  rig.dispose();
  return { numbers, range, limbError: limbError * 1000, topSpeed, topAcceleration, footSlip: footSlip * 100, lowest: { body: cm(lowest.body), gear: cm(lowest.gear) }, gaps: gaps.done(MOMENTS + 1) };
}
const joints = (F: Frames) => Object.values(F).map((f) => f.o);
