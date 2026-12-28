// Draws a lift: the rig, the lamps, the floor and the camera.
import {
  CircleGeometry, Color, DataTexture, DirectionalLight, Group, HemisphereLight, LinearFilter, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Scene, Vector2, WebGLRenderer,
  type Vector3,
} from 'three';
import type { Muscle } from './body';
import { STAND, V, at, rad } from './figure';
import { mesh, type Materials } from './gear';
import type { Lift, View } from './lift';
import { Rig } from './rig';

export const COLOR_NAMES = ['body', 'rest', 'main', 'help', 'steel', 'iron', 'pad', 'frame', 'line', 'floor', 'light-sky', 'light-ground', 'light-key', 'light-rim', 'light-fill'] as const;
export type FormColors = Record<(typeof COLOR_NAMES)[number], string>;

/** The demo's colors as the theme has them now (tokens/form.json). */
export function formColors(el: Element = document.documentElement): FormColors {
  const css = getComputedStyle(el);
  return Object.fromEntries(COLOR_NAMES.map((n) => [n, css.getPropertyValue(`--form-${n}`).trim()])) as FormColors;
}

export function makeMaterials(c?: FormColors): Materials {
  const mat = (color: keyof FormColors, roughness: number, metalness = 0, glow = 0) => {
    const m = new MeshStandardMaterial({ roughness, metalness });
    if (c) { m.color = new Color(c[color]); if (glow) { m.emissive = new Color(c[color]); m.emissiveIntensity = glow; } }
    return m;
  };
  return {
    body: mat('body', 0.62, 0.04), rest: mat('rest', 0.6, 0.04), main: mat('main', 0.45, 0, 0.22), help: mat('help', 0.5, 0, 0.06),
    steel: mat('steel', 0.32, 0.75), iron: mat('iron', 0.55, 0.45), pad: mat('pad', 0.8), frame: mat('frame', 0.5, 0.4), line: mat('line', 0.6),
  };
}

/** Full strength in the middle, nothing at the edge, so the floor has no rim. */
function fadeOut(): DataTexture {
  const n = 128;
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot((i % n) + 0.5 - n / 2, Math.floor(i / n) + 0.5 - n / 2) / (n / 2);
    px.fill(255 * Math.min(1, Math.max(0, (0.984 - r) / 0.594)), i * 4, i * 4 + 4);
  }
  const t = new DataTexture(px, n, n);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** A label's line meets the muscle here on the map, where the tube's middle would mislead: [frame, x, y, z] on the right side. */
const LABEL_SPOT: Partial<Record<Muscle, ['C' | 'UR', number, number, number]>> = {
  lats: ['C', -0.105, 0.015, -0.09], 'mid back': ['C', -0.045, 0.185, -0.12], 'rear shoulder': ['UR', 0, 0.03, -0.05],
};
export interface Spot { muscle: Muscle; back: boolean; x: number; y: number }

export class Stage {
  readonly gl: WebGLRenderer;
  readonly cam = new PerspectiveCamera(30, 1, 0.1, 30);
  readonly rig: Rig;
  view: View = { az: 0, el: 6, dist: 4, at: [0, 0.9, 0] };
  lift?: Lift;
  private readonly world = new Scene();
  private readonly lamps = new Group();
  private readonly floor;

  constructor(canvas: HTMLCanvasElement, c: FormColors) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.world.add(new HemisphereLight(c['light-sky'], c['light-ground'], 0.8 * Math.PI));
    const key = new DirectionalLight(c['light-key'], 2.1 * Math.PI);
    key.position.set(-1.5, 3.2, 2.4);
    key.target.position.set(0, 0.7, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.2, near: 0.5, far: 8 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.012;
    const rim = new DirectionalLight(c['light-rim'], 1.5 * Math.PI);
    rim.position.set(2.2, 1.8, -2.6);
    const fill = new DirectionalLight(c['light-fill'], 0.5 * Math.PI);
    fill.position.set(2.5, 1, 2);
    this.lamps.add(key, key.target, rim, fill);
    this.world.add(this.lamps);
    this.floor = mesh(new CircleGeometry(1.7, 72).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: c.floor, roughness: 0.95, transparent: true, alphaMap: fadeOut() }));
    this.floor.castShadow = false;
    this.floor.renderOrder = -1;
    this.rig = new Rig(makeMaterials(c));
    this.world.add(this.floor, this.rig.body);
  }
  load(lift: Lift): void {
    if (this.rig.gear) this.world.remove(this.rig.gear.root);
    this.lift = lift;
    this.rig.gear = lift.gear(this.rig.m);
    this.world.add(this.rig.gear.root);
    this.rig.light(lift);
    this.view = { ...lift.view };
  }
  size(w: number, h: number, dpr: number): void {
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
    this.cam.aspect = w / h;
  }
  private aim(zoom: number): Vector3 {
    const { az, el, dist, at: c } = this.view;
    const D = dist * zoom;
    this.cam.position.set(c[0] + D * Math.sin(rad(az)) * Math.cos(rad(el)), c[1] + D * Math.sin(rad(el)), c[2] + D * Math.cos(rad(az)) * Math.cos(rad(el)));
    this.cam.lookAt(...c);
    this.cam.updateProjectionMatrix();
    this.lamps.rotation.y = rad(az); // the light follows the viewer, so no side is ever dark
    return this.cam.position;
  }
  draw(depth: number, zoom = 1): void {
    if (!this.lift) return;
    this.rig.place(this.lift.pose(depth), this.aim(zoom));
    this.gl.render(this.world, this.cam);
  }
  /**
   * Front and back of the standing figure, side by side on a canvas of its own,
   * with where each lit muscle is. The stage is then ready to go on with its
   * lift, so a phone needs only one.
   */
  map(lift: Lift, onto: HTMLCanvasElement, w: number, h: number, dpr: number): Spot[] {
    const half = w / 2;
    const spots: Spot[] = [];
    const was = { view: this.view, aspect: this.cam.aspect, dpr: this.gl.getPixelRatio(), size: this.gl.getSize(new Vector2()) };
    onto.width = w * dpr;
    onto.height = h * dpr;
    const pen = onto.getContext('2d')!;
    this.rig.light(lift, true);
    this.floor.visible = false;
    if (this.rig.gear) this.rig.gear.root.visible = false;
    this.size(half, h, dpr);
    this.rig.place(STAND);
    for (const back of [false, true]) {
      const left = back ? half : 0;
      this.view = { az: back ? 180 : 0, el: 2, dist: 3.62, at: [0, 0.885, 0] };
      this.aim(1);
      this.gl.render(this.world, this.cam);
      pen.drawImage(this.gl.domElement, left * dpr, 0, half * dpr, h * dpr);
      for (const muscle of [...lift.main, ...lift.help]) {
        const own = LABEL_SPOT[muscle];
        const mids = this.rig.tubes.filter((t) => t.muscle === muscle && t.side === 'R').map((t) => t.mid);
        const p = (own ? at(this.rig.F[own[0]], own[1], own[2], own[3]) : mids[Math.floor(mids.length / 2)].clone()).project(this.cam);
        spots.push({ muscle, back, x: left + ((p.x + 1) / 2) * half, y: ((1 - p.y) / 2) * h });
      }
    }
    this.floor.visible = true;
    if (this.rig.gear) this.rig.gear.root.visible = true;
    if (this.lift) this.rig.light(this.lift);
    this.view = was.view;
    this.gl.setPixelRatio(was.dpr);
    this.gl.setSize(was.size.x, was.size.y, false);
    this.cam.aspect = was.aspect;
    return spots;
  }
  /** Frees the graphics memory. A phone allows only a few of these at once. */
  end(): void {
    this.rig.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
