// The body: tubes that follow the bones, one for each muscle or plain part.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Mesh, type Material, type Vector3 } from 'three';
import { at, type Frame, type FrameName, type Frames, type Side } from './figure';

export const MUSCLES = [
  'glutes', 'quads', 'adductors', 'hamstrings', 'calves', 'shins', 'abs', 'obliques', 'lower back', 'lats', 'mid back',
  'rear shoulder', 'traps', 'chest', 'front shoulder', 'side shoulder', 'biceps', 'triceps', 'forearms',
] as const;
export type Muscle = (typeof MUSCLES)[number];

/** [frame, x, y, z]. B is the toes. Frames T S U A F W G exist per side, so those tubes are made twice; torso points marked '*' mirror their x. */
type Point = [string, number, number, number];
/** [muscle, points, width, depth, belly position, ends: 0 tapered, 1 blunt, 2 round] */
type TubeDef = [Muscle | '', [Point, Point, Point], number, number, number, 0 | 1 | 2];

export const BODY: TubeDef[] = [
  // plain form under the muscles
  ['', [['P', 0, -0.05, 0], ['P', 0, 0.05, 0], ['P', 0, 0.16, 0]], 0.148, 0.1, 0.5, 1],
  ['', [['P', 0, 0.05, 0], ['P', 0, 0.16, 0.002], ['C', 0, 0.06, 0]], 0.122, 0.088, 0.5, 1],
  ['', [['C', 0, -0.09, 0.004], ['C', 0, 0.09, 0.004], ['C', 0, 0.3, -0.016]], 0.15, 0.108, 0.46, 1],
  ['', [['C*', 0, 0.262, 0], ['G*', 0.09, 0.27, 0], ['G*', 0.185, 0.25, -0.008]], 0.046, 0.046, 0.5, 1],
  ['', [['C', 0, 0.2, -0.02], ['H', 0, 0.01, 0], ['H', 0, 0.1, 0.012]], 0.058, 0.06, 0.5, 2],
  ['', [['T', 0, -0.03, 0], ['T', 0, 0.2, 0], ['T', 0, 0.44, 0]], 0.066, 0.07, 0.42, 1],
  ['', [['S', 0, -0.03, 0], ['S', 0, 0.18, -0.004], ['S', 0, 0.43, 0]], 0.044, 0.047, 0.4, 1],
  ['', [['U', 0, -0.03, 0], ['U', 0, 0.14, 0], ['U', 0, 0.31, 0]], 0.045, 0.046, 0.4, 1],
  ['', [['A', 0, -0.02, 0], ['A', 0, 0.1, 0], ['A', 0, 0.256, 0]], 0.036, 0.032, 0.35, 1],
  ['', [['F', 0, -0.045, -0.055], ['F', 0, -0.04, 0.06], ['B', 0, -0.055, 0.185]], 0.046, 0.036, 0.45, 2],
  ['', [['F', 0, 0.04, -0.012], ['F', 0, -0.01, 0.02], ['F', 0, -0.045, 0.09]], 0.036, 0.04, 0.4, 1],
  // legs
  ['glutes', [['P*', 0.035, 0.085, -0.07], ['P*', 0.085, 0.005, -0.085], ['T', 0.045, 0.13, -0.035]], 0.083, 0.058, 0.5, 1],
  ['glutes', [['P*', 0.1, 0.11, -0.02], ['P*', 0.135, 0.05, -0.02], ['T', 0.05, 0.06, 0]], 0.05, 0.034, 0.5, 0],
  ['quads', [['P*', 0.085, 0.05, 0.055], ['T', 0.008, 0.2, 0.062], ['T', 0, 0.405, 0.04]], 0.043, 0.032, 0.45, 0],
  ['quads', [['T', 0.05, 0.04, 0.012], ['T', 0.06, 0.2, 0.022], ['T', 0.03, 0.4, 0.034]], 0.042, 0.046, 0.5, 0],
  ['quads', [['T', -0.03, 0.13, 0.035], ['T', -0.044, 0.29, 0.03], ['T', -0.024, 0.42, 0.03]], 0.036, 0.034, 0.66, 0],
  ['adductors', [['P*', 0.025, -0.045, 0.015], ['T', -0.052, 0.12, 0.004], ['T', -0.03, 0.33, -0.004]], 0.042, 0.046, 0.35, 0],
  ['hamstrings', [['P*', 0.075, -0.05, -0.05], ['T', 0.022, 0.22, -0.052], ['S', 0.034, 0.04, -0.02]], 0.036, 0.034, 0.5, 0],
  ['hamstrings', [['P*', 0.06, -0.05, -0.05], ['T', -0.024, 0.22, -0.052], ['S', -0.032, 0.05, -0.018]], 0.034, 0.034, 0.5, 0],
  ['calves', [['T', 0.02, 0.4, -0.03], ['S', 0.024, 0.12, -0.04], ['S', 0.006, 0.3, -0.028]], 0.032, 0.032, 0.5, 0],
  ['calves', [['T', -0.02, 0.4, -0.03], ['S', -0.024, 0.13, -0.04], ['S', -0.006, 0.31, -0.028]], 0.034, 0.034, 0.5, 0],
  ['calves', [['S', 0, 0.16, -0.02], ['S', 0, 0.28, -0.026], ['S', 0, 0.425, -0.036]], 0.032, 0.022, 0.35, 0],
  ['shins', [['S', 0.014, 0.02, 0.03], ['S', 0.016, 0.16, 0.032], ['S', -0.004, 0.4, 0.026]], 0.022, 0.02, 0.4, 0],
  // trunk
  ['abs', [['P*', 0.026, -0.02, 0.085], ['P*', 0.034, 0.1, 0.088], ['C*', 0.036, 0, 0.1]], 0.034, 0.022, 0.5, 1],
  ['abs', [['P*', 0.03, 0.13, 0.086], ['C*', 0.036, -0.02, 0.1], ['C*', 0.04, 0.065, 0.105]], 0.035, 0.021, 0.5, 1],
  ['obliques', [['P*', 0.1, 0.05, 0.045], ['P*', 0.118, 0.13, 0.03], ['C*', 0.122, 0.03, 0.03]], 0.062, 0.03, 0.5, 0],
  ['lower back', [['P*', 0.034, 0.02, -0.088], ['P*', 0.038, 0.15, -0.088], ['C*', 0.036, 0.06, -0.105]], 0.032, 0.028, 0.5, 1],
  // back
  ['lats', [['P*', 0.035, 0.13, -0.088], ['C*', 0.125, 0.03, -0.066], ['U', 0.004, 0.1, -0.012]], 0.056, 0.022, 0.55, 0],
  ['lats', [['P*', 0.028, 0.18, -0.092], ['C*', 0.125, 0.075, -0.074], ['U', 0.004, 0.088, -0.014]], 0.056, 0.022, 0.55, 0],
  ['lats', [['C*', 0.022, 0.01, -0.1], ['C*', 0.12, 0.11, -0.082], ['U', 0, 0.076, -0.016]], 0.052, 0.022, 0.55, 0],
  ['lats', [['C*', 0.02, 0.06, -0.104], ['C*', 0.11, 0.142, -0.09], ['U', 0, 0.064, -0.018]], 0.044, 0.022, 0.55, 0],
  ['mid back', [['C*', 0.01, 0.11, -0.108], ['C*', 0.06, 0.145, -0.114], ['G*', 0.125, 0.19, -0.088]], 0.044, 0.02, 0.5, 0],
  ['mid back', [['C*', 0.01, 0.17, -0.1], ['C*', 0.06, 0.19, -0.108], ['G*', 0.135, 0.215, -0.082]], 0.044, 0.021, 0.5, 0],
  ['mid back', [['C*', 0.01, 0.225, -0.088], ['C*', 0.06, 0.232, -0.098], ['G*', 0.145, 0.24, -0.07]], 0.04, 0.021, 0.5, 0],
  ['rear shoulder', [['G*', 0.07, 0.15, -0.096], ['G*', 0.115, 0.175, -0.092], ['U', 0.012, 0.03, -0.03]], 0.03, 0.02, 0.5, 0],
  ['traps', [['H*', 0.022, 0.06, -0.032], ['C*', 0.062, 0.3, -0.05], ['G*', 0.15, 0.268, -0.03]], 0.044, 0.03, 0.5, 0],
  // chest, shoulders, arms
  ['chest', [['C*', 0.018, 0.19, 0.092], ['C*', 0.085, 0.2, 0.1], ['U', -0.008, 0.07, 0.024]], 0.056, 0.034, 0.45, 0],
  ['chest', [['C*', 0.018, 0.14, 0.102], ['C*', 0.085, 0.155, 0.108], ['U', -0.008, 0.082, 0.022]], 0.058, 0.036, 0.45, 0],
  ['chest', [['C*', 0.022, 0.095, 0.104], ['C*', 0.085, 0.115, 0.106], ['U', -0.008, 0.094, 0.018]], 0.046, 0.032, 0.45, 0],
  ['front shoulder', [['G*', 0.125, 0.26, 0.035], ['U', 0.008, 0.03, 0.045], ['U', 0.012, 0.14, 0.012]], 0.036, 0.03, 0.5, 0],
  ['side shoulder', [['G*', 0.165, 0.275, -0.005], ['U', 0.042, 0.03, 0], ['U', 0.02, 0.15, 0.002]], 0.046, 0.034, 0.45, 0],
  ['rear shoulder', [['G*', 0.13, 0.262, -0.045], ['U', 0.016, 0.03, -0.042], ['U', 0.018, 0.14, -0.008]], 0.036, 0.03, 0.5, 0],
  ['biceps', [['U', 0.012, 0.04, 0.016], ['U', 0, 0.17, 0.036], ['A', 0, 0.035, 0.012]], 0.036, 0.032, 0.56, 0],
  ['triceps', [['U', 0.01, 0.03, -0.02], ['U', 0.012, 0.15, -0.034], ['U', 0, 0.29, -0.022]], 0.042, 0.032, 0.45, 0],
  ['forearms', [['U', 0.022, 0.23, 0.008], ['A', 0.02, 0.06, 0.012], ['A', 0.008, 0.2, 0.008]], 0.027, 0.023, 0.45, 0],
  ['forearms', [['U', -0.02, 0.27, 0], ['A', -0.018, 0.07, 0], ['A', -0.006, 0.2, 0]], 0.026, 0.024, 0.4, 0],
];

const RINGS = 14;
const AROUND = 12;

/** One slice through a tube: where it is, which way it faces and how wide it is. The checks measure gaps against these. */
export interface Ring { c: Vector3; along: Vector3; side: Vector3; out: Vector3; w: number; d: number }

export class Tube {
  readonly muscle: Muscle | '';
  readonly side: Side;
  readonly mesh: Mesh;
  readonly rings: Ring[] = [];
  /** The middle of the tube, where a label's line points. */
  mid!: Vector3;
  private readonly geo = new BufferGeometry();
  private rest = 0;

  constructor(private readonly def: TubeDef, private readonly s: 1 | -1, mat: Material) {
    this.muscle = def[0];
    this.side = s > 0 ? 'L' : 'R';
    const n = (RINGS + 1) * AROUND;
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
    const ix: number[] = [];
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < AROUND; j++) {
      const a = i * AROUND + j;
      const b = i * AROUND + ((j + 1) % AROUND);
      ix.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
    this.geo.setIndex(ix);
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** The muscle at the outside of the hip, as against the big one behind it. */
  get outer(): boolean { return this.muscle === 'glutes' && this.def[1][0][1] === 0.1; }
  /** Which frames it hangs from, and which part of the body that makes it. */
  get part(): string {
    return this.muscle || { P: 'hips', C: 'chest', H: 'neck', G: 'collarbone', U: 'upper arm', A: 'forearm', T: 'thigh', S: 'shin', F: 'foot', W: 'wrist' }[this.def[1][1][0][0]]!;
  }
  private frame(F: Frames, f: string): Frame {
    if (f === 'B') { const foot = F[`F${this.side}`]; return foot.toes ?? foot; }
    return F[f[0] as FrameName] ?? F[`${f[0]}${this.side}` as FrameName];
  }
  private point(F: Frames, [f, x, y, z]: Point): Vector3 {
    return at(this.frame(F, f), x * (f.endsWith('*') ? this.s : 1), y, z);
  }
  update(F: Frames): void {
    const [, pts, width, depth, belly, ends] = this.def;
    const [a, m, b] = pts.map((p) => this.point(F, p));
    const len = a.distanceTo(m) + m.distanceTo(b);
    if (!this.rest) this.rest = len;
    // A muscle swells as it shortens.
    const bulge = this.muscle ? Math.min(1.22, Math.max(0.86, Math.sqrt(this.rest / len))) : 1;
    const curve = new CatmullRomCurve3([a, m, b], false, 'centripetal');
    // The line the muscle lies around, to know which way is outward.
    const ax = pts[1][0][0] === 'G' ? F.C : this.frame(F, pts[1][0]);
    const pos = this.geo.attributes.position.array as Float32Array;
    let q = 0;
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS;
      const c = curve.getPoint(u);
      const along = curve.getTangent(u);
      let out = c.clone().sub(ax.o);
      out.addScaledVector(ax.y, -out.dot(ax.y));
      if (out.length() < 0.012 || !this.muscle) out = ax.z.clone();
      out.addScaledVector(along, -out.dot(along)).normalize();
      const side = along.clone().cross(out);
      const e = Math.sin(Math.PI * Math.pow(u, Math.log(0.5) / Math.log(belly)));
      const r = ends === 2 ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 5)), 0.5)
        : ends ? Math.pow(e, 0.32) : 0.1 + 0.9 * Math.pow(e, 0.72);
      const size = r * bulge * (i === 0 || i === RINGS ? 0.02 : 1);
      const ring = (this.rings[i] = { c, along, side, out, w: width * size, d: depth * size });
      for (let j = 0; j < AROUND; j++) {
        const h = (j / AROUND) * 2 * Math.PI;
        const cw = Math.cos(h) * ring.w;
        const sd = Math.sin(h) * ring.d;
        pos[q++] = c.x + side.x * cw + out.x * sd;
        pos[q++] = c.y + side.y * cw + out.y * sd;
        pos[q++] = c.z + side.z * cw + out.z * sd;
      }
    }
    this.mid = m;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  dispose(): void { this.geo.dispose(); }
}

/** Every tube of the body, both sides. */
export function makeTubes(matFor: (muscle: Muscle | '') => Material): Tube[] {
  return BODY.flatMap((def) => {
    const twin = def[1].some(([f]) => f.endsWith('*') || !'PCH'.includes(f[0]));
    return (twin ? [1, -1] as const : [1] as const).map((s) => new Tube(def, s, matFor(def[0])));
  });
}
