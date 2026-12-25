// The Stack (Chalk and Iron): every exercise is a cast plate, as thick as what
// it moved. A record comes out of the forge hot. Drag to spin, tap for the sets.
import {
  ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, Group,
  HemisphereLight, LatheGeometry, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PointLight, Points,
  PointsMaterial, Raycaster, RepeatWrapping, RingGeometry, SRGBColorSpace, Scene as World, ShadowMaterial, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { fold, headline, smallPrint } from '@/rules/summary';
import { TAU, clamp, html, near, type Scene } from './kit';

const RADIUS = 1.55;
/** Seconds a plate takes to fall. */
const FALL = 0.34;
const FACE = 768;

export const scene: Scene = (k) => {
  const { d, still } = k;
  const list = fold(d, 9);
  k.put(k.root, html`
    <canvas class="cv" aria-hidden="true"></canvas>
    <div class="top"><div class="d title">${d.name}</div><div class="d total"></div><p></p></div>
    <div class="d tags">${list.map((e) => html`<button type="button" class="${e.record ? 'hot' : ''}" aria-pressed="false"><i></i><b>${e.short}</b><span></span></button>`)}</div>
    <div class="plate" aria-live="polite"></div>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const total = k.$('.total');
  const tags = [...k.$('.tags').children] as HTMLButtonElement[];
  const hex = (name: string) => k.color(name);
  /** A token's numbers taken as light, not as paint: the iron and the lamps were tuned that way. */
  const lit = (name: string) => new Color().setRGB(...k.channels(hex(name)), LinearSRGBColorSpace);
  const accent = new Color(k.css('accent'));

  let seed = 77;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- cast iron: grain, pits and chalk, painted once
  function iron(w: number, h: number, chalk: number) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = k.pen(c);
    g.fillStyle = hex('iron');
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 26; i++) {
      g.fillStyle = k.fade(rnd() < 0.5 ? hex('night') : hex('white'), rnd() * 0.09);
      const r = rnd() * 3;
      g.fillRect(rnd() * w, rnd() * h, r, r);
    }
    for (let i = 0; i < chalk; i++) {
      const x = rnd() * w; const y = rnd() * h; const n = 60 + rnd() * 200; const a = rnd() * 6;
      for (let j = 0; j < n; j++) {
        const s = (rnd() + rnd() - 1) * 34;
        g.fillStyle = k.fade(hex('iron-chalk'), rnd() * 0.24);
        g.fillRect(x + s * Math.cos(a) + rnd() * 10, y + s * 0.5 * Math.sin(a) + rnd() * 10, 1 + rnd() * 5, 1 + rnd() * 1.6);
      }
    }
    return c;
  }
  function texture(c: HTMLCanvasElement, color: boolean) {
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    if (color) t.colorSpace = SRGBColorSpace;
    return t;
  }
  const cast = iron(FACE, FACE, 22);
  /** A plate's top: a raised ring of lettering, as on the app's own plates. */
  function face(name: string) {
    const paint = document.createElement('canvas');
    const relief = document.createElement('canvas');
    paint.width = paint.height = relief.width = relief.height = FACE;
    const g = k.pen(paint);
    const b = k.pen(relief);
    g.drawImage(cast, 0, 0);
    b.fillStyle = hex('iron-relief');
    b.fillRect(0, 0, FACE, FACE);
    const px = FACE * 0.09;
    const r = FACE * 0.34;
    const ring = (text: string, turn: number) => {
      for (const x of [b, g]) {
        x.save();
        x.translate(FACE / 2, FACE / 2);
        x.font = `400 ${px}px ${k.display}`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillStyle = x === b ? hex('white') : k.fade(hex('iron-letter'), 0.5);
        const widths = [...text].map((ch) => x.measureText(ch).width + px * 0.16);
        let at = -widths.reduce((p, q) => p + q, 0) / 2;
        [...text].forEach((ch, i) => {
          x.save();
          x.rotate(turn + (at + widths[i] / 2) / r);
          x.translate(0, -r);
          x.fillText(ch, 0, 0);
          x.restore();
          at += widths[i];
        });
        x.restore();
      }
    };
    ring('CHALK & IRON', Math.PI);
    ring(name.toUpperCase(), 0);
    return { paint: texture(paint, true), relief: texture(relief, false) };
  }

  // ---- the forge
  const gl = new WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  k.onEnd(() => { world.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); }); gl.dispose(); gl.forceContextLoss(); });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  const world = new World();
  const cam = new PerspectiveCamera(30, 1, 0.1, 60);
  world.add(new HemisphereLight(lit('light-sky'), lit('light-ground'), 0.34 * Math.PI));
  const lamp = new DirectionalLight(lit('light-key'), 1.9 * Math.PI);
  lamp.position.set(3, 7, 2.5);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  Object.assign(lamp.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3 });
  lamp.shadow.radius = 5;
  world.add(lamp);
  const glow = new PointLight(accent, 66, 16, 0);
  glow.position.set(-3.6, 1.6, -0.4);
  world.add(glow);
  const cool = new PointLight(lit('light-cool'), 16, 16, 0);
  cool.position.set(3.6, 2.2, 3.4);
  world.add(cool);
  const turn = new Group();
  world.add(turn);
  const floor = new Mesh(new CircleGeometry(5, 48), new ShadowMaterial({ opacity: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.add(floor);

  // ---- the plates
  const side = texture(iron(1024, 128, 40), true);
  const most = Math.max(...list.map((e) => e.size)) || 1;
  const rough = list.map((e) => 0.24 + 0.42 * Math.sqrt((e.size || most * 0.06) / most));
  const squeeze = Math.min(1, 2.35 / rough.reduce((a, b) => a + b, 0));
  let y = 0;
  const plates = list.map((e, i) => {
    const h = rough[i] * squeeze;
    const b = Math.min(0.055, h * 0.2);
    const R = RADIUS;
    const outline = [[0.27, 0], [R - b, 0], [R - b * 0.3, b * 0.3], [R, b], [R, h - b], [R - b * 0.3, h - b * 0.3], [R - b, h], [R - 0.2, h], [R - 0.25, h - 0.06], [0.78, h - 0.06], [0.72, h], [0.33, h], [0.27, h - 0.04], [0.27, 0]]
      .map(([px, py]) => new Vector2(px, py));
    const body = new MeshStandardMaterial({ map: side, bumpMap: side, bumpScale: 1.2, roughness: 0.62, metalness: 0.5, color: lit('iron-body'), emissive: accent, emissiveIntensity: 0 });
    const shape = new LatheGeometry(outline, 128);
    const p = shape.attributes.position;
    const u = shape.attributes.uv;
    for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) * 3, p.getY(j) * 0.75 + i * 0.37 + Math.hypot(p.getX(j), p.getZ(j)) * 0.5);
    const g = new Group();
    const disc = new Mesh(shape, body);
    disc.castShadow = disc.receiveShadow = true;
    g.add(disc);
    // Only the lips of a record plate stay hot; the iron between them cools.
    const lip = new MeshBasicMaterial({ color: accent, transparent: true, toneMapped: false });
    if (e.record) {
      for (const at of [b * 0.5, h - b * 0.5]) {
        const ring = new Mesh(new TorusGeometry(R - 0.012, 0.021, 8, 128), lip);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = at;
        g.add(ring);
      }
    }
    const { paint, relief } = face(e.short);
    const top = new MeshStandardMaterial({ map: paint, bumpMap: relief, bumpScale: 5, roughness: 0.68, metalness: 0.45, color: lit('iron-face'), emissive: accent, emissiveIntensity: 0 });
    const plate = new Mesh(new RingGeometry(0.72, R - 0.25, 96, 1), top);
    const fp = plate.geometry.attributes.position;
    const fu = plate.geometry.attributes.uv;
    for (let j = 0; j < fu.count; j++) fu.setXY(j, 0.5 + fp.getX(j) / (2 * (R - 0.12)), 0.5 + fp.getY(j) / (2 * (R - 0.12)));
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = h - 0.058;
    plate.receiveShadow = true;
    g.add(plate);
    g.rotation.y = rnd() * 0.9 - 0.45;
    g.visible = false;
    turn.add(g);
    const o = { e, g, body, top, lip, h, y, start: 0.35 + i * Math.min(0.42, 2.6 / list.length), landed: false, out: 0, off: [(rnd() - 0.5) * 0.07, (rnd() - 0.5) * 0.07], tilt: (rnd() - 0.5) * 0.5 };
    y += h + 0.006;
    return o;
  });
  const height = y;

  // ---- chalk that jumps off the stack at each landing, and embers off the hot plates
  const COUNT = 420;
  const pos = new Float32Array(COUNT * 3).fill(-99);
  const col = new Float32Array(COUNT * 3);
  const dots = Array.from({ length: COUNT }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, lasts: 1, hot: false }));
  let next = 0;
  const cloud = new BufferGeometry();
  cloud.setAttribute('position', new BufferAttribute(pos, 3));
  cloud.setAttribute('color', new BufferAttribute(col, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dg = k.pen(dot);
  const soft = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, hex('white'));
  soft.addColorStop(1, k.fade(hex('white'), 0));
  dg.fillStyle = soft;
  dg.fillRect(0, 0, 32, 32);
  const points = new Points(cloud, new PointsMaterial({ size: 0.1, map: new CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }));
  points.frustumCulled = false;
  world.add(points);
  function puff(at: number, n: number, hot: boolean) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = hot ? 0.2 : 0.8 + Math.random() * 2.2;
      next = (next + 1) % COUNT;
      Object.assign(dots[next], { x: Math.cos(a) * RADIUS, y: at, z: Math.sin(a) * RADIUS, vx: Math.cos(a) * s, vy: hot ? 0.5 + Math.random() : Math.random() * 1.3, vz: Math.sin(a) * s, life: 1, hot, lasts: hot ? 0.7 : 1.1 + Math.random() });
    }
  }

  // ---- words
  let picked: number | null = null;
  let shown = 0;
  let moved = 0;
  const widths: number[] = [];
  const say = () => k.put(total, html`${k.num(shown)}<small>${k.counts}</small>`);
  function card() {
    const e = picked === null ? null : list[picked];
    const r = e?.record ? k.record(e) : null;
    const better = e && e.up !== null && e.up > 0;
    k.put(k.$('.plate'), e
      ? html`<div class="d"><span>${e.name}</span><span>${r ? r.plus : better ? 'Up' : ''}</span></div><p>${e.sets.length ? `${e.sets.map(k.set).join(', ')}. ` : 'Listed below, under Details. '}${r ? `${r.label}, ${r.was}` : better ? 'More than last time' : ''}</p>`
      : html`<div class="d"><span class="${d.records.length ? 'hot' : ''}">${headline(d)}</span></div><p>${smallPrint(d).join(', ')}${d.measure === 'weight' && d.bodyReps ? `, ${d.bodyReps} bodyweight reps` : ''}</p>`);
  }
  k.words(() => {
    say();
    k.$('.top p').textContent = k.lastLine;
    list.forEach((e, i) => { widths[i] = 0; tags[i].lastElementChild!.textContent = list.length > 6 ? '' : k.amount(e); });
    card();
  });
  k.fitLine(k.$('.title'), 22);
  total.textContent = '';
  k.put(total, html`${k.num(d.total)}<small>${k.counts}</small>`);
  k.fitLine(total, 40);
  say();
  const pick = (i: number) => {
    picked = picked === i ? null : i;
    tags.forEach((b, j) => b.setAttribute('aria-pressed', String(j === picked)));
    card();
  };
  tags.forEach((b, i) => k.on(b, 'click', () => pick(i)));

  // ---- the hand
  let held: { x: number; moved: number } | null = null;
  let angle = 0;
  let speed = 0;
  let shake = 0;
  const ray = new Raycaster();
  k.on(cv, 'pointerdown', (e) => { held = { x: e.clientX, moved: 0 }; cv.setPointerCapture(e.pointerId); });
  k.on(cv, 'pointermove', (e) => {
    if (!held) return;
    const by = e.clientX - held.x;
    held.moved += Math.abs(by);
    held.x = e.clientX;
    speed = by * 0.5;
    angle += by * 0.009;
  });
  k.on(cv, 'pointerup', (e) => {
    if (held && held.moved < 6) {
      const b = cv.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
      const hit = ray.intersectObjects(plates.map((p) => p.g), true)[0];
      if (hit) pick(plates.findIndex((p) => p.g === hit.object.parent));
    }
    held = null;
  });
  k.on(cv, 'pointercancel', () => { held = null; });

  const spot = new Vector3();
  k.loop((t, dt) => {
    plates.forEach((p, i) => {
      const f = (t - p.start) / FALL;
      p.g.visible = f > 0;
      if (f <= 0) return;
      let at = p.y;
      let tilt = 0;
      if (f < 1) {
        at = p.y + (1 - f * f) * 5.5;
        tilt = p.tilt * (1 - f) * 0.5;
      } else {
        const s = t - p.start - FALL;
        const w = Math.exp(-s * 13);
        at += Math.abs(Math.sin(s * 24)) * w * 0.13;
        tilt = Math.sin(s * 34) * w * 0.035;
        if (!p.landed) {
          p.landed = true;
          moved += p.e.size;
          tags[i].classList.add('on');
          if (!still) { shake = 0.11 + p.h * 0.13; puff(p.y + 0.04, p.e.record ? 60 : 38, false); }
        }
      }
      p.out += ((picked === i ? 1 : 0) - p.out) * near(dt, 11);
      p.g.position.set(p.off[0] + p.out * 0.16, at, p.off[1] + p.out * 0.8);
      p.g.rotation.z = tilt;
      p.g.rotation.x = tilt * 0.6;
      const heat = p.e.record ? 1.35 * Math.exp(-Math.max(0, t - p.start) * 1.05) : 0;
      p.body.emissiveIntensity = heat * 0.55 + (p.e.record ? 0.004 : 0);
      p.top.emissiveIntensity = heat * 0.2;
      p.lip.opacity = 0.78 + 0.22 * Math.sin(t * 2.2 + i);
      if (p.e.record && f > 1 && !still && Math.random() < 5 * dt) puff(p.y + p.h, 1, true);
    });
    if (shown !== moved) {
      shown += (moved - shown) * near(dt, 14);
      if (still || Math.abs(moved - shown) < Math.max(0.5, d.total * 0.0002)) shown = moved;
      say();
    }
    if (!held) { speed *= Math.exp(-dt * 2.4); angle += speed * dt * 0.5 + (still ? 0 : dt * 0.05); }
    turn.rotation.y = angle;
    shake *= Math.exp(-dt * 9);
    dots.forEach((p, i) => {
      if (p.life <= 0) { pos[i * 3 + 1] = -99; return; }
      p.life -= dt / p.lasts;
      if (!p.hot) { p.vx *= 0.955; p.vz *= 0.955; p.vy -= dt * 0.8; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      pos.set([p.x, p.y, p.z], i * 3);
      const a = Math.max(0, p.life) * (p.hot ? 1.6 : 0.34);
      col.set(p.hot ? [accent.r * a, accent.g * a, accent.b * a] : [a, a * 0.98, a * 0.94], i * 3);
    });
    cloud.attributes.position.needsUpdate = cloud.attributes.color.needsUpdate = true;

    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (!w || !h) return;
    const size = gl.getSize(new Vector2());
    if (size.x !== w || size.y !== h) { gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h; }
    // The stack stands to the left and below the number, whatever the phone's shape.
    const far = 10.6 * Math.max(1, 0.56 / (w / h)) * Math.max(1, 665 / h);
    const low = Math.max(0, 665 - h) * 0.12;
    cam.position.set(0, Math.sin(0.36) * far + height * 0.5, Math.cos(0.36) * far);
    cam.lookAt(0, height * 0.5, 0);
    cam.setViewOffset(w, h, w * 0.365 + (Math.random() - 0.5) * shake * 60, -h * 0.035 - low + (Math.random() - 0.5) * shake * 90, w, h);
    gl.render(world, cam);

    // Each name beside its plate, never closer than a line apart.
    const gap = clamp((h * 0.46) / plates.length, 18, 30);
    let last = 1e9;
    plates.forEach((p, i) => {
      spot.set(RADIUS * 0.99, p.y + p.h * 0.5, RADIUS * 0.12).project(cam);
      last = Math.min(((1 - spot.y) / 2) * h, last - gap);
      const x = Math.min(((spot.x + 1) / 2) * w + 10, w - 10 - (widths[i] ||= tags[i].offsetWidth));
      tags[i].style.transform = `translate(${x}px,${last - 22}px)`;
    });
  });
};
