// Equipment and hands: the shapes a lift's drawing is put together from.
import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, SphereGeometry, TubeGeometry, Vector2, Vector3,
  type BufferGeometry, type Material, type MeshStandardMaterial, type Object3D,
} from 'three';
import { V, deg, type Frames, type Pose } from './figure';

export interface Materials {
  body: MeshStandardMaterial; rest: MeshStandardMaterial; main: MeshStandardMaterial; help: MeshStandardMaterial;
  steel: MeshStandardMaterial; iron: MeshStandardMaterial; pad: MeshStandardMaterial; frame: MeshStandardMaterial; line: MeshStandardMaterial;
}

/** A lift's equipment, once built. */
export interface Gear {
  root: Group;
  /** The parts the checks measure, by name: whatever the hands hold, and whatever the body rests on or passes. */
  parts: Record<string, Object3D>;
  /** Puts the equipment where the pose says. `eye` is where the viewer stands. */
  move(p: Pose, F: Frames, eye: Vector3): void;
}

export function mesh(geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const box = (w: number, h: number, d: number, mat: Material, x: number, y: number, z: number) => mesh(new BoxGeometry(w, h, d), mat, x, y, z);
export function cyl(r: number, l: number, mat: Material, axis: 'x' | 'y' | 'z' = 'y', around = 40): Mesh {
  const g = new CylinderGeometry(r, r, l, around);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return mesh(g, mat);
}
export const put = <T extends Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };
export const group = (...parts: Object3D[]) => (parts.length ? new Group().add(...parts) : new Group());

/** A plate with a raised rim, standing on edge along x. */
export function disc(r: number, w: number, mat: Material): Mesh {
  const h = w / 2;
  const edge = [
    [0.026, -h * 0.6], [r * 0.34, -h * 0.7], [r * 0.38, -h * 0.4], [r * 0.78, -h * 0.4], [r * 0.82, -h], [r - 0.006, -h], [r, -h * 0.6],
    [r, h * 0.6], [r - 0.006, h], [r * 0.82, h], [r * 0.78, h * 0.4], [r * 0.38, h * 0.4], [r * 0.34, h * 0.7], [0.026, h * 0.6],
  ];
  const g = new LatheGeometry(edge.map(([x, y]) => new Vector2(x, y)), 56);
  g.rotateZ(Math.PI / 2);
  g.computeVertexNormals();
  return mesh(g, mat);
}

/** A bent bar or handle through these points. */
export const rod = (pts: Vector3[], r: number, mat: Material, steps = 60, around = 14) => mesh(new TubeGeometry(new CatmullRomCurve3(pts), steps, r, around), mat);

/**
 * Equipment that stands on both sides of the lifter: from the side, the near
 * half turns to glass, so it never hides them. Call the answer with where the
 * viewer stands. `fade` is how much of it goes.
 */
export function nearGlass(left: Object3D, right: Object3D, fade = 0.86): (eye: Vector3) => void {
  const own = [left, right].map(glass);
  return (eye) => {
    const side = eye.x / Math.hypot(eye.x, eye.z);
    ([1, -1] as const).forEach((s, i) => own[i](1 - fade * Math.min(1, Math.max(0, (side * s - 0.78) / 0.16))));
  };
}

/** Lets a piece of equipment turn to glass: call the answer with how solid it is, 0 to 1. */
export function glass(piece: Object3D): (solid: number) => void {
  const mats: MeshStandardMaterial[] = [];
  piece.traverse((o) => {
    const part = o as Mesh;
    if (!part.isMesh) return;
    const mat = (part.material as MeshStandardMaterial).clone();
    mat.transparent = true;
    part.material = mat;
    mats.push(mat);
  });
  return (solid) => { for (const mat of mats) { mat.opacity = solid; mat.depthWrite = solid > 0.9; } };
}

/** A loaded barbell along x. Call `see` with where the viewer stands, so the near plates turn to glass. */
export function barbell(m: Materials, plates: [radius: number, width: number, x: number][] = [[0.225, 0.05, 0.71], [0.19, 0.04, 0.757]]) {
  const shaft = cyl(0.0145, 1.32, m.steel, 'x', 16);
  const [left, right] = ([1, -1] as const).map((s) => group(put(cyl(0.025, 0.3, m.steel, 'x'), s * 0.81, 0, 0), put(cyl(0.036, 0.03, m.steel, 'x'), s * 0.665, 0, 0),
    ...plates.map(([r, w, x]) => put(disc(r, w, m.iron), s * x, 0, 0))));
  return { root: group(shaft, left, right), shaft, see: nearGlass(left, right) };
}

/** A hex dumbbell along z, held in the middle. `size` scales its heads: less for a very light one. */
export function dumbbell(m: Materials, size = 1) {
  const db = group(cyl(0.0155, 0.14, m.steel, 'z', 16));
  for (const s of [1, -1]) db.add(put(cyl(0.066 * size, 0.07 * size, m.iron, 'z', 6), 0, 0, s * (0.062 + 0.035 * size)), put(cyl(0.054 * size, 0.085 * size, m.iron, 'z', 6), 0, 0, s * (0.062 + 0.035 * size)));
  return db;
}

/** The hands: a grip and a flat palm, one of which shows. x runs along the bar (toward the thumb on a left hand, away from it on a right one), y from wrist to knuckles, z out of the back of the hand. */
export class Hand {
  readonly root = new Group();
  /** How far a gripping hand tilts sideways from the forearm, in degrees; + is toward the little finger. */
  wrist = 0;
  private readonly grip = new Group();
  private readonly flat = new Group();
  /** The recipe asked for a thumb, knuckles and back of the hand that only the other arm's hand has. */
  wrong = false;
  readonly thumb = new Group();
  private readonly fingers = new Group();
  /** The same fingers and thumb a quarter, half, three quarters and all the way open. Made only for a hand that opens. */
  private opened?: Group[];
  private readonly spread = new Group();

  /** `side` is 1 for the left hand and -1 for the right. It is fixed here: a hand can never be drawn as the other one. */
  constructor(private readonly mat: Material, private readonly side: 1 | -1) {
    const tube = (pts: number[][], r: number) => rod(pts.map(([x, y, z]) => V(x, y, z)), r, mat, 20, 10);
    const blob = (x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => { const m = mesh(new SphereGeometry(1, 20, 16), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
    this.grip.add(blob(0, -0.026, 0.021, 0.043, 0.046, 0.017), blob(0, -0.056, 0.008, 0.029, 0.026, 0.022));
    [1, 1.05, 1, 0.9].forEach((k, i) => {
      const x = 0.031 - i * 0.0205;
      this.fingers.add(tube([[x, 0, 0.028], [x, 0.022 * k, 0.021], [x, 0.03 * k, 0], [x, 0.02 * k, -0.022], [x, -0.002, -0.027]], 0.0098), blob(x, -0.002, -0.027, 0.0098), blob(x, 0.012, 0.026, 0.0108));
    });
    this.thumb.add(tube([[0.026, -0.05, 0.008], [0.05, -0.034, -0.006], [0.05, -0.012, -0.026], [0.03, 0.002, -0.038]], 0.0115), blob(0.03, 0.002, -0.038, 0.0115));
    this.grip.add(this.fingers, this.thumb);
    this.flat.add(blob(0, 0.035, -0.006, 0.042, 0.052, 0.015), blob(0, 0.006, 0.012, 0.035, 0.034, 0.034), blob(0, 0.004, 0.036, 0.031, 0.031, 0.03));
    [0.135, 0.147, 0.14, 0.12].forEach((L, i) => {
      const x = 0.034 - i * 0.022;
      this.flat.add(tube([[x * 0.9, 0.06, -0.006], [x * 1.1, 0.1, -0.008], [x * 1.25, L, -0.012]], 0.0095), blob(x * 1.25, L, -0.012, 0.0095));
    });
    this.spread.add(tube([[0.022, 0.012, -0.006], [0.052, 0.035, -0.008], [0.068, 0.066, -0.012]], 0.0112), blob(0.068, 0.066, -0.012, 0.0112));
    this.flat.add(this.spread);
    this.thumb.scale.x = this.spread.scale.x = side;
    this.root.add(this.grip, this.flat);
  }
  /** Opens the fingers and thumb of a gripping hand this far, 0 to 1. */
  loosen(much: number): void {
    const n = Math.round(4 * Math.min(1, Math.max(0, much)));
    this.fingers.visible = this.thumb.visible = !n;
    if (n && !this.opened) {
      const tube = (shut: number[][], wide: number[][], u: number, r: number) => {
        const pts = shut.map((p, i) => V(p[0], p[1], p[2]).lerp(V(wide[i][0], wide[i][1], wide[i][2]), u));
        const tip = mesh(new SphereGeometry(r, 12, 10), this.mat);
        tip.position.copy(pts.at(-1)!);
        return [rod(pts, r, this.mat, 16, 10), tip];
      };
      this.opened = [0.25, 0.5, 0.75, 1].map((u) => {
        const hand = group();
        [1, 1.05, 1, 0.9].forEach((k, i) => {
          const x = 0.031 - i * 0.0205;
          hand.add(...tube([[x, 0, 0.028], [x, 0.022 * k, 0.021], [x, 0.03 * k, 0], [x, 0.02 * k, -0.022], [x, -0.002, -0.027]], [[x, 0, 0.028], [x, 0.025 * k, 0.027], [x * 1.05, 0.048 * k, 0.02], [x * 1.1, 0.068 * k, 0.008], [x * 1.15, 0.082 * k, -0.007]], u, 0.0098));
        });
        const thumb = group(...tube([[0.026, -0.05, 0.008], [0.05, -0.034, -0.006], [0.05, -0.012, -0.026], [0.03, 0.002, -0.038]], [[0.026, -0.05, 0.008], [0.053, -0.036, -0.004], [0.068, -0.014, -0.018], [0.076, 0.01, -0.03]], u, 0.0115));
        thumb.scale.x = this.side;
        return hand.add(thumb);
      });
      this.grip.add(...this.opened);
    }
    this.opened?.forEach((g, i) => { g.visible = i === n - 1; });
  }
  set(o: Vector3, thumbWay: Vector3, knuckles: Vector3, back: Vector3, open: boolean): void {
    this.grip.visible = !open;
    this.flat.visible = open;
    const x = thumbWay.clone().normalize();
    const y = knuckles.clone().addScaledVector(x, -knuckles.dot(x)).normalize();
    const z = x.clone().cross(y);
    // A left hand has its back on this side and a right hand on the other.
    this.wrong = z.dot(back) * this.side <= 0;
    // A bar can cross the palm a little diagonally, so the wrist takes only about half of the forearm's slant.
    const slant = Math.asin(Math.max(-1, Math.min(1, knuckles.dot(x))));
    const give = open ? 0 : Math.max(-0.21, Math.min(0.21, slant * 0.5));
    x.applyAxisAngle(z, -give);
    y.applyAxisAngle(z, -give);
    this.wrist = deg(slant - give);
    if (this.side < 0) { x.negate(); z.negate(); }
    this.root.position.copy(o);
    this.root.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  }
}
