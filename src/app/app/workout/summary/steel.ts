// The Steel (Chalk and Iron): the results are stamped into the steel plate,
// under a coat of chalk. Wipe it; the chalk stays in the letters. If nobody
// does, it clears itself a row at a time.
import plate from '../../../../../public/backgrounds/steel-plate.webp';
import { headline, shortName, smallPrint, wins } from '@/rules/summary';
import { TAU, ease, html, near, type Scene } from './kit';

export const pictures = [plate.src];

const FRAG = `precision highp float;varying vec2 v;uniform sampler2D st,tx,ck;uniform vec2 res,lp;uniform float ar,hit;uniform vec3 acc,ink,dusty,glint;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}
  void main(){vec2 u=vec2(v.x,1.-v.y),px=1./res;vec2 su=(u-.5)*vec2(1.,1./ar*.5625)*.98+.5;
    vec4 t=texture2D(tx,u);
    // Height: the plate's own relief, less the struck letters.
    #define L(o) dot(texture2D(st,su+(o)*.0022).rgb,vec3(.33))
    #define T(o) texture2D(tx,u+(o)*px*1.6).b
    vec2 g=vec2(L(vec2(1,0))-L(vec2(-1,0)),L(vec2(0,1))-L(vec2(0,-1)))*1.7;
    vec2 e=vec2(T(vec2(1,0))-T(vec2(-1,0)),T(vec2(0,1))-T(vec2(0,-1)));
    vec3 N=normalize(vec3(-g+e*2.1,1.));vec2 q=vec2(u.x,u.y/ar);vec3 Ld=normalize(vec3(lp-q,.38));
    float at=1./(1.+2.6*dot(lp-q,lp-q));float df=max(dot(N,Ld),0.),sp=pow(max(dot(N,normalize(Ld+vec3(0,0,1))),0.),38.);
    vec3 base=texture2D(st,su).rgb;base=mix(base,vec3(dot(base,vec3(.33)))*.62,t.a*.55);
    vec3 c=base*(.55+2.9*df*at)+glint*sp*.5*at;c+=acc*.10*smoothstep(.55,1.15,u.x+u.y*.25);
    // Struck letters keep their fill: chalk, or the accent for a record.
    vec3 fill=mix(ink,acc,step(.5,t.g));float m=t.r;c=mix(c*(1.-.45*smoothstep(0.,.6,t.b)*(1.-m)),fill*(.80+.34*df*at),m);
    c+=acc*t.g*m*hit*1.3;
    // The coat of chalk.
    float cov=texture2D(ck,u).r;float f=fb(q*vec2(9.,11.)),fine=n(q*260.);float k=smoothstep(.12,.62,cov*1.25-(1.-f)*.42+(fine-.5)*.2);
    vec3 dust=dusty*(.60+.50*f+.10*(fine-.5))*(.62+.55*at)*(1.-.30*T(vec2(0.))*(1.-t.g));dust-=(L(vec2(1,1))-L(vec2(-1,-1)))*.55;
    c=mix(c,dust,k*.97);gl_FragColor=vec4(c,1.);}`;

export const scene: Scene = async (k) => {
  const { d, still } = k;
  k.put(k.root, html`<canvas class="cv plate-cv" aria-hidden="true"></canvas><canvas class="cv bits" aria-hidden="true"></canvas><p class="hint">Wipe the chalk off</p>`);
  const cv = k.$<HTMLCanvasElement>('.plate-cv');
  const over = k.$<HTMLCanvasElement>('.bits');
  const hint = k.$('.hint');
  hint.setAttribute('aria-label', `${headline(d)}. Every result is listed below.`);
  const { gl, at, draw } = k.shader(cv, 1, FRAG);

  // ---- three pictures for the shader: the steel, the struck type, the chalk still on it
  [0, 1, 2].forEach((i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(at(['st', 'tx', 'ck'][i]), i);
  });
  const send = (i: number, src: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  };
  const steel = new Image();
  steel.src = plate.src;
  await steel.decode();
  if (k.over) return;
  send(0, steel);
  gl.uniform3fv(at('acc'), k.channels(k.css('accent')));
  gl.uniform3fv(at('ink'), k.channels(k.css('text')));
  gl.uniform3fv(at('dusty'), k.channels(k.color('steel-dust')));
  gl.uniform3fv(at('glint'), k.channels(k.color('steel-glint')));

  const type = document.createElement('canvas');
  const blurred = document.createElement('canvas');
  const chalk = document.createElement('canvas');
  const cg = k.pen(chalk);
  const og = k.pen(over);
  const night = k.color('night');
  const white = k.color('white');
  let W = 0;
  let H = 0;
  let dpr = 1;
  interface Row { y: number; h: number; hot: boolean }
  let rows: Row[] = [];

  // ---- the type: the name, the number, the comparison, then what was earned
  function stamp() {
    interface Item { text: string; h: number; hot?: boolean; right?: string; unit?: string; full?: boolean }
    const pad = 18;
    const wide = W - pad * 2;
    const up = (s: string) => s.toUpperCase();
    const items: Item[] = [
      { text: up(shortName(d.name, 24)), h: 0.095 }, { text: k.num(d.total), h: 0.27, unit: up(k.counts) }, { text: up(k.lastLine), h: 0.036, full: true },
      ...wins(d, k.unit).slice(0, 5).map((w) => ({ text: up(shortName(w.title, 24)), right: up(w.value.replace(` ${k.unit}`, '').replace(' of ', '/')), hot: w.kind === 'record', h: 0.064 })),
      { text: up(smallPrint(d).join('   ')), h: 0.036, full: true },
    ];
    const free = H - 24 - 58;
    const sum = items.reduce((a, r) => a + r.h, 0);
    const gap = Math.min(34, (free * 0.28) / items.length);
    const scale = Math.min((free - gap * items.length) / sum, H * 1.3);
    for (const c of [type, blurred]) { c.width = W * dpr; c.height = H * dpr; }
    const g = k.pen(type, { willReadFrequently: true });
    const b = k.pen(blurred, { willReadFrequently: true });
    const font = `400 100px ${k.display}`;
    g.font = font;
    const cap = g.measureText('H').actualBoundingBoxAscent;
    /** Sets a line: stretched to `w`, or at its own width when `w` is 0. Two solid inks stand for plain and record. */
    const put = (s: string, x: number, y: number, w: number, h: number, right: boolean, hot: boolean) => {
      g.save();
      g.font = font;
      const m = g.measureText(s);
      const sy = h / cap;
      const sx = w ? w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) : sy;
      const long = m.width * sx;
      g.setTransform(dpr * sx, 0, 0, dpr * sy, (right ? x - long : x + (w ? m.actualBoundingBoxLeft * sx : 0)) * dpr, (y + h) * dpr);
      g.fillStyle = hot ? white : night;
      g.fillText(s, 0, 0);
      g.restore();
      return long;
    };
    let y = 18;
    rows = [];
    for (const r of items) {
      const h = r.h * scale;
      const hot = !!r.hot;
      if (r.unit) {
        const uw = 46;
        put(r.text, pad, y, wide - uw - 10, h, false, hot);
        put(r.unit, pad + wide - uw, y, uw, h * 0.3, false, hot);
      } else if (r.full) put(r.text, pad, y, wide, h, false, hot);
      else {
        const used = r.right ? put(r.right, pad + wide, y, 0, h, true, hot) + 16 : 0;
        g.font = font;
        const natural = (g.measureText(r.text).width * h) / cap;
        put(r.text, pad, y, natural > wide - used ? wide - used : 0, h, false, hot);
      }
      rows.push({ y: y - gap / 2, h: h + gap, hot });
      y += h + gap + (r.unit ? h * 0.1 : 0);
    }
    // Whatever is left below is wiped too.
    if (H - y > 12) rows.push({ y: y - gap / 2, h: H - y + gap, hot: false });
    // Red holds the letters, green the records, blue the depth of the strike (softened edges).
    const w = type.width;
    const src = g.getImageData(0, 0, w, type.height).data;
    const r = Math.round(1.6 * dpr);
    b.filter = `blur(${r}px)`;
    b.drawImage(type, 0, 0);
    let deep = b.getImageData(0, 0, w, type.height).data;
    // iPhone Safari has no canvas blur, so the edge is softened by hand there.
    if (b.filter === undefined || b.filter === 'none' || !deep.some((v, i) => i % 4 === 3 && v > 0 && v < 255 && src[i] === 0)) deep = soften(src, w, type.height, r);
    const out = new Uint8Array(src.length);
    for (let i = 0; i < out.length; i += 4) {
      const a = src[i + 3];
      out[i] = a;
      out[i + 1] = src[i] > 128 ? a : 0;
      out[i + 2] = deep[i + 3];
      out[i + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, type.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
  }

  // ---- the hand: four fingers and a palm, so the clean patch has a ragged edge
  let dirty = true;
  function clear(x: number, y: number, r: number, much: number) {
    const s = chalk.width / W;
    const g = cg.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s);
    g.addColorStop(0, k.fade(night, much));
    g.addColorStop(0.6, k.fade(night, much * 0.75));
    g.addColorStop(1, k.fade(night, 0));
    cg.fillStyle = g;
    cg.fillRect((x - r) * s, (y - r) * s, r * 2 * s, r * 2 * s);
    dirty = true;
  }
  function swipe(x0: number, y0: number, x1: number, y1: number, r: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * 0.22)));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      clear(x, y, r, 0.5);
      for (const o of [-0.95, -0.5, 0.5, 0.95]) clear(x + Math.sin(y * 0.1 + o * 9) * 3, y + o * r, r * 0.36, 0.3);
    }
  }
  let bits: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
  function dust(x: number, y: number, n: number, power: number) {
    if (still) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = Math.random() * power;
      bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - power * 0.3, r: 0.6 + Math.random() * 1.9, life: 1 });
    }
    if (bits.length > 500) bits.splice(0, bits.length - 500);
  }
  const light = [0.75, 0.3];
  let aim = [0.75, 0.3];
  let last: number[] | null = null;
  const where = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  k.on(cv, 'pointerdown', (e) => { last = where(e); swipe(last[0], last[1], last[0], last[1], 38); aim = [last[0] / W, last[1] / W]; });
  k.on(cv, 'pointermove', (e) => {
    const p = where(e);
    aim = [p[0] / W, p[1] / W];
    if (!last) return;
    swipe(last[0], last[1], p[0], p[1], 38);
    dust(p[0], p[1], 5, 90);
    last = p;
    hint.style.opacity = '0';
  });
  k.on(window, 'pointerup', () => { last = null; });
  k.on(cv, 'pointercancel', () => { last = null; });

  let struck = false;
  let shake = 0;
  let hit = 0;
  /** Which row is being wiped by itself, and how far along; under 0 before it starts. */
  let auto = -1;
  function size() {
    const [w, h, p] = k.fit(cv);
    if ((w === W && h === H) || !w || !h) return;
    W = w; H = h; dpr = p;
    over.width = w * p;
    over.height = h * p;
    const clean = still || struck;
    chalk.width = 256;
    chalk.height = Math.round((256 * h) / w);
    cg.fillStyle = clean ? night : white;
    cg.fillRect(0, 0, chalk.width, chalk.height);
    // A plate resized half-way through stays clean rather than dusting over again.
    if (clean) auto = 1e3;
    stamp();
    dirty = true;
  }
  // Before the first frame has measured the plate there is nothing to stamp, and reading an empty picture throws. size() stamps then, in the unit chosen by that time.
  k.words(() => { if (W) stamp(); });
  if (still) hint.style.opacity = '0';
  k.loop((t, dt) => {
    size();
    if (!W) return;
    if (!still) {
      if (t > 0.55 && !struck) {
        struck = true;
        shake = 1;
        hit = 1.6;
        const { y, h } = rows[1];
        for (let i = 0; i < 46; i++) clear(14 + ((W - 28) * i) / 45, y + h * (0.2 + 0.6 * Math.random()), h * 0.3 + Math.random() * 16, 0.85);
        dust(W / 2, y + h / 2, 240, 420);
      }
      if (t > 1.9 && auto < 0) auto = 0;
      if (auto >= 0 && auto < rows.length) {
        const i = Math.floor(auto);
        const from = auto - i;
        const to = Math.min(1, from + dt * 4.4);
        const { y, h, hot } = rows[i];
        if (i !== 1) {
          const x0 = i % 2 ? W + 20 : -20;
          const x1 = W - x0;
          const a = ease.inOut(from);
          const b = ease.inOut(to);
          const x = x0 + (x1 - x0) * b;
          swipe(x0 + (x1 - x0) * a, y + h / 2 - 5 + 10 * a, x, y + h / 2 - 5 + 10 * b, h * 0.62);
          if (!last) aim = [x / W, (y + h / 2) / W];
          dust(x, y + h * 0.6, 3, 80);
        }
        if (to >= 1 || i === 1) { auto = i + 1; if (hot) hit = Math.max(hit, 1); } else auto = i + to;
      } else if (!last && auto >= rows.length) {
        aim = [0.5 + 0.42 * Math.sin(t * 0.5), 0.55 + 0.4 * Math.cos(t * 0.37)];
        hint.style.opacity = '0';
      }
    }
    hit *= Math.exp(-dt * 1.1);
    shake *= Math.exp(-dt * 8);
    for (const i of [0, 1]) light[i] += (aim[i] - light[i]) * near(dt, 7);
    if (dirty) { send(2, chalk); dirty = false; }
    gl.uniform2f(at('res'), cv.width, cv.height);
    gl.uniform1f(at('ar'), W / H);
    gl.uniform2f(at('lp'), light[0], light[1]);
    gl.uniform1f(at('hit'), hit);
    draw();
    cv.style.transform = shake > 0.01 ? `translate(${(Math.random() - 0.5) * shake * 16}px,${(Math.random() - 0.5) * shake * 16}px)` : '';
    og.setTransform(dpr, 0, 0, dpr, 0, 0);
    og.clearRect(0, 0, W, H);
    og.fillStyle = k.css('text');
    bits = bits.filter((p) => (p.life -= dt * 0.9) > 0 && p.y < H + 5);
    for (const p of bits) {
      p.vy += 620 * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      og.globalAlpha = p.life * 0.7;
      og.fillRect(p.x, p.y, p.r, p.r);
    }
    og.globalAlpha = 1;
  });
};

/** A box blur of the see-through part of a picture, along then down. */
function soften(src: Uint8ClampedArray, w: number, h: number, r: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(src);
  for (const [step, n, m] of [[1, w, h], [w, h, w]]) {
    const from = new Uint8ClampedArray(out);
    for (let j = 0; j < m; j++) {
      const o = step === 1 ? j * w : j;
      let q = 0;
      for (let i = -r; i < n; i++) {
        if (i + r < n) q += from[(o + (i + r) * step) * 4 + 3];
        if (i - r - 1 >= 0) q -= from[(o + (i - r - 1) * step) * 4 + 3];
        if (i >= 0) out[(o + i * step) * 4 + 3] = q / (2 * r + 1);
      }
    }
  }
  return out;
}
