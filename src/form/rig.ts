// The posed lifter with the equipment, but no screen: the stage draws it and
// the checks measure it, so what is measured is what is shown.
import { Group, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three';
import { makeTubes, type Muscle, type Tube } from './body';
import { SIDES, STAND, V, at, gripOf, skeleton, type Frame, type Frames, type Pose, type Side } from './figure';
import { Hand, mesh, type Gear, type Materials } from './gear';
import type { Lift } from './lift';

const turnOf = (f: Frame) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(f.x, f.y, f.z));
/** On a one-sided lift these light only on the working side; the rest hold the body on both. */
const ONE_SIDED: Muscle[] = ['lats', 'mid back', 'rear shoulder', 'biceps', 'forearms'];
const LEG: Muscle[] = ['quads', 'glutes', 'adductors', 'hamstrings', 'calves', 'shins'];

export class Rig {
  readonly body = new Group();
  readonly tubes: Tube[];
  readonly skull: Mesh;
  readonly hands: Record<Side, Hand>;
  F: Frames = skeleton(STAND);
  gear?: Gear;

  constructor(readonly m: Materials) {
    this.tubes = makeTubes((muscle) => (muscle ? m.rest : m.body));
    for (const t of this.tubes) { t.update(this.F); this.body.add(t.mesh); }
    this.skull = mesh(new SphereGeometry(1, 32, 24), m.body);
    this.skull.scale.set(0.077, 0.118, 0.094);
    // Narrower toward the jaw, and set a little forward there.
    const a = this.skull.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const t = Math.max(0, -a.getY(i));
      a.setX(i, a.getX(i) * (1 - 0.3 * t * t));
      a.setZ(i, a.getZ(i) * (1 - 0.26 * t) + 0.24 * t);
    }
    this.skull.geometry.computeVertexNormals();
    this.hands = { L: new Hand(m.body, 1), R: new Hand(m.body, -1) };
    this.body.add(this.skull, this.hands.L.root, this.hands.R.root);
  }
  /** Colors the working muscles. The muscle map lights both sides even for a one-sided lift. */
  light(l: Pick<Lift, 'main' | 'help' | 'oneSide' | 'oneLeg' | 'sideHip'>, bothSides = false): void {
    for (const t of this.tubes) {
      const rests = (side: Side | undefined, own: Muscle[]) => side && t.side !== side && own.includes(t.muscle as Muscle);
      const on = bothSides || !(rests(l.oneSide, ONE_SIDED) || rests(l.oneLeg, LEG));
      t.mesh.material = !t.muscle ? this.m.body : on && l.main.includes(t.muscle) && !(l.sideHip && t.muscle === 'glutes' && !t.outer) ? this.m.main : on && (l.help.includes(t.muscle) || l.main.includes(t.muscle)) ? this.m.help : this.m.rest;
    }
  }
  place(p: Pose, eye?: Vector3): void {
    const F = (this.F = skeleton(p));
    for (const t of this.tubes) t.update(F);
    if (p.brace) this.fill(p.brace);
    this.skull.position.copy(at(F.H, 0, 0.148, 0.01));
    this.skull.quaternion.copy(turnOf(F.H));
    for (const [k, s] of SIDES) {
      const a = p.arm[k];
      const w = F[`W${k}`];
      const hand = this.hands[k];
      hand.loosen(a.loose ?? 0);
      if (a.flat && a.open) { const { fingers, back } = a.open; hand.set(w.o.clone().addScaledVector(back, -0.034).addScaledVector(fingers, -0.012), fingers.clone().cross(back).multiplyScalar(s), fingers, back, true); }
      else if (a.flat) hand.set(w.o.clone().add(V(0, -0.034, -0.012)), V(-s, 0, 0), V(0, 0, 1), V(0, 1, 0), true);
      else if (a.thumb) hand.set(gripOf(a), a.thumb, a.knuckles ?? w.y, a.over ?? V(s, 0, 0), false);
      else if (a.over) { // a bar across the body: overhand, the thumbs point at each other; underhand, away from each other
        const knuckles = a.knuckles ?? w.y;
        hand.set(w.o, V(Math.sign(knuckles.clone().cross(a.over).x * s) || -s, 0, 0), knuckles, a.over, false);
      }
      else hand.set(gripOf(a), V(0, 0, 1), a.knuckles ?? w.y, V(s, 0, 0), false); // neutral: thumb forward, palm toward the body
    }
    if (eye) this.gear?.move(p, F, eye);
  }
  /** The middle filling with air: the trunk widens all the way around, not only in front. */
  private fill(much: number): void {
    const { P } = this.F;
    const v = new Vector3();
    for (const t of this.tubes) {
      if (!['hips', 'abs', 'obliques', 'lower back'].includes(t.part)) continue;
      const a = t.mesh.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        v.set(a.getX(i), a.getY(i), a.getZ(i)).sub(P.o);
        const wider = Math.exp(-(((v.dot(P.y) - 0.15) / 0.085) ** 2)) * 0.075 * much;
        const [side, deep] = [v.dot(P.x), v.dot(P.z)];
        v.addScaledVector(P.x, side * wider).addScaledVector(P.z, deep * wider).add(P.o);
        a.setXYZ(i, v.x, v.y, v.z);
      }
      a.needsUpdate = true;
    }
  }
  dispose(): void {
    for (const root of [this.body, this.gear?.root]) root?.traverse((o) => { (o as Mesh).geometry?.dispose(); });
  }
}
