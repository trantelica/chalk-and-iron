// The Pour (Liquid Color): the screen is the glass. Each exercise pours in as
// deep as what it moved, and the records float up as pearls. Drag to slosh it;
// tap a pearl to read it.
import { fold } from '@/rules/summary';
import { clamp, ease, html, type Scene } from './kit';

/** Points along the surface. */
const N = 64;
/** Seconds the pour takes. */
const POUR = 3.1;
const PEARLS = 5;

const FRAG = `#version 300 es
  precision highp float;out vec4 o;uniform vec2 R;uniform float T,lv,b[7],s[${N}],st,sx;uniform vec3 c[6],sc;uniform int N;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float W(float x){float q=clamp(x/R.x,0.,1.)*${(N - 1).toFixed(1)};int i=int(q);return mix(s[i],s[min(i+1,${N - 1})],smoothstep(0.,1.,fract(q)));}
  void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float d=p.y-lv-W(p.x);vec4 r=vec4(0);
    // The stream, thinning as it falls.
    float sw=(7.5+1.3*sin(p.y*.021-T*14.)+.7*sin(p.y*.06-T*22.))*st*(1.3-.45*p.y/R.y),dx=abs(p.x-sx-2.*sin(p.y*.02-T*5.));
    float sa=(1.-smoothstep(sw-1.2,sw+.4,dx))*step(d,4.)*step(.02,st);
    if(sa>0.){vec3 k=sc*(1.1-.35*dx/sw)+vec3(.7)*(1.-smoothstep(0.,.35,abs(dx/sw-.35)))*.6;r=vec4(k*sa,sa);}
    float a=smoothstep(-.8,.8,d);
    if(a>0.){vec2 w=p*.008;float n1=ns(w*vec2(1.,1.6)+vec2(T*.12,-T*.05)),n2=ns(w*2.3+n1*2.+T*.09);
      // The layers, each edge rocking less the deeper it lies.
      float up=R.y-p.y;vec3 k=c[0];
      for(int i=1;i<N;i++){float dp=(R.y-lv-b[i])/(R.y-lv+1.);float e=b[i]-W(p.x)*(.55*(1.-dp)+.08)+(n1-.5)*15.+3.*sin(p.x*.022+T*.8+float(i)*2.);k=mix(k,c[i],smoothstep(-9.,9.,up-e)*step(1.,b[i]));}
      float ca=pow(1.-abs(2.*ns(p*.021+vec2(n1*2.5+T*.16,n2*2.-T*.12))-1.),7.);
      k*=.86+.30*n2;k+=vec3(.55,.6,.8)*ca*.17*exp(-d*.006);k+=k*.32*exp(-d*.022);
      k+=vec3(.10)*(1.-smoothstep(0.,.07,p.x/R.x))+vec3(.06)*smoothstep(.95,1.,p.x/R.x);
      // Fizz.
      for(int j=0;j<2;j++){float g=j==0?46.:74.;vec2 q=vec2(p.x+5.*sin(p.y*.02+T),p.y+T*(j==0?34.:22.));vec2 id=floor(q/g),f=fract(q/g)-.5;float z=h(id+float(j)*9.);vec2 oo=vec2(h(id+3.),h(id+7.))*.6-.3;
        if(z>.62){float rr=.025+.05*z,l=length(f-oo);k+=vec3(1.)*((1.-smoothstep(rr*.72,rr,l))*.10+(1.-smoothstep(0.,.018,abs(l-rr)))*.35)*smoothstep(4.,40.,d);}}
      k+=vec3(1.)*(.75*exp(-abs(d-1.)*.75)+.16*exp(-d*.11));r=mix(r,vec4(k,1.),a);}
    o=r;}`;

export const scene: Scene = (k) => {
  const { d, still } = k;
  const list = fold(d, 6);
  const count = list.length;
  k.put(k.root, html`
    <canvas class="cv" aria-hidden="true"></canvas>
    <div class="top"><div class="d title">${d.name}</div><div class="d total"></div><p aria-live="polite"></p></div>
    <div class="mark"><span>Last time</span></div><ul class="layers"></ul><div class="pearls"></div><p class="print">${k.smallPrint}</p>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const total = k.$('.total');
  const mark = k.$('.mark');
  const layers = k.$('.layers');
  const pearls = k.$('.pearls');
  const { gl, at, draw } = k.shader(cv, 2, FRAG);
  const colors = [1, 2, 3, 4, 5, 6].map((i) => k.channels(k.color(`pour-${i}`)));
  const colorOf = (i: number) => colors[count === 1 ? 1 : Math.round((i * 5) / (count - 1))];
  gl.uniform3fv(at('c'), colors.flatMap((_, i) => colorOf(Math.min(i, count - 1))));
  gl.uniform1i(at('N'), count);

  // The surface is a string of springs: splashes travel, and the walls send them back.
  const y = new Float32Array(N);
  const v = new Float32Array(N);
  let W = 0; let H = 0; let full = 0;
  /** Where each layer starts, up from the bottom. */
  let edges: number[] = [];
  let poured = 0; let tilt = 0; let seen = -1;
  let picked: number | null = null;
  const floats = d.records.slice(0, PEARLS).map((e) => ({ e, el: null as unknown as HTMLElement, x: 0, y: 0, home: 0, vx: 0, vy: 0, s: 0, turn: 0, inside: false }));

  const showsLast = d.full && d.lastTotal !== null && d.lastTotal > 0 && d.lastTotal <= d.total * 1.12;
  const number = () => k.put(total, html`${k.num(d.total * poured)}<small>${k.counts}</small>`);
  function line() {
    const p = k.$('.top p');
    if (picked === null) { p.textContent = k.lastLine; return; }
    const { e } = floats[picked];
    const r = k.record(e);
    k.put(p, html`<b>${e.name}</b>, ${r.label.toLowerCase()}, ${r.was}`);
  }
  k.words(() => {
    k.put(layers, html`${list.map((e, i) => html`<li class="${i <= seen ? 'on' : ''}"><span>${e.name}</span><span>${k.amountFull(e)}</span></li>`)}`);
    k.put(pearls, html`${floats.map((f, i) => { const r = k.record(f.e); return html`<button type="button" aria-pressed="${picked === i}" aria-label="${f.e.name}: ${r.value}, ${r.label}, ${r.was}"><b>${r.big}</b>${r.small}</button>`; })}`);
    floats.forEach((f, i) => { f.el = pearls.children[i] as HTMLElement; });
    // Sized for the final number, so it never shrinks while it counts.
    const now = poured;
    poured = 1; number(); k.fitLine(total, 34); poured = now;
    number();
    line();
    if (W) place();
  });
  k.fitLine(k.$('.title'), 20);

  function push(x: number, by: number) {
    const i = clamp(Math.round((x / W) * (N - 1)), 1, N - 2);
    for (let q = -4; q <= 4; q++) if (i + q >= 0 && i + q < N) v[i + q] += by * Math.exp((-q * q) / 6) * 8;
  }
  function place() {
    full = H * (floats.length ? 0.53 : 0.6);
    const foot = 34;
    const cap = floats.length ? 16 : 0;
    const least = Math.min(38, ((full - foot - cap) * 0.85) / count);
    const big = list.map((e) => Math.max(e.size, d.total * 0.02) || 1);
    const sum = big.reduce((a, b) => a + b, 0);
    const room = full - foot - cap - least * count;
    let up = 0;
    edges = [0];
    list.forEach((_, i) => { up += least + (room * big[i]) / sum + (i ? 0 : foot) + (i === count - 1 ? cap : 0); edges.push(up); });
    ([...layers.children] as HTMLElement[]).forEach((l, i) => { l.style.bottom = `${(edges[i] + (i ? 0 : foot) + edges[i + 1] - (i === count - 1 ? cap * 1.4 : 0)) / 2 - 11}px`; });
    if (showsLast) {
      const y = (full * d.lastTotal!) / d.total;
      mark.style.bottom = `${y}px`;
      // Where its label would cover an exercise's name, the line above says it alone.
      mark.hidden = ([...layers.children] as HTMLElement[]).some((l) => {
        const [name, amount] = [...l.children] as HTMLElement[];
        return Math.abs(parseFloat(l.style.bottom) + 11 - y) < 23 && (18 + name.offsetWidth > W / 2 - 46 || 18 + amount.offsetWidth > W / 2 - 46);
      });
    }
    const size = Math.min(86, (W - 24) / Math.max(1, floats.length) - 4);
    floats.forEach((f, i) => {
      f.s = size;
      f.el.style.setProperty('--s', `${size}px`);
      f.home = (W * (i + 0.5)) / floats.length;
      if (!f.x) { f.x = f.home; f.y = H + 60; }
    });
  }
  k.on(pearls, 'click', (e) => {
    const i = floats.findIndex((f) => f.el === (e.target as Element).closest('button'));
    if (i < 0) return;
    picked = picked === i ? null : i;
    floats.forEach((f, j) => f.el.setAttribute('aria-pressed', String(j === picked)));
    if (!still) { floats[i].vy = -260; push(floats[i].x, 26); }
    line();
  });
  let held: number | null = null;
  k.on(cv, 'pointerdown', (e) => { held = e.clientX; cv.setPointerCapture(e.pointerId); if (!still) push(e.offsetX, 24); });
  k.on(cv, 'pointermove', (e) => {
    if (held === null || still) return;
    const by = e.clientX - held;
    held = e.clientX;
    tilt += by * 5;
    push(e.offsetX, Math.min(40, Math.abs(by)) * 0.9);
  });
  k.on(cv, 'pointerup', () => { held = null; });
  k.on(cv, 'pointercancel', () => { held = null; });

  k.loop((t, dt) => {
    const [w, h, p] = k.fit(cv, 1.6);
    if (!w || !h) return;
    if (w !== W || h !== H) { W = w; H = h; place(); }
    const q = clamp((t - 0.3) / POUR);
    const f = ease.inOut(q) * 0.35 + q * 0.65;
    if (poured !== f) { poured = f; number(); }
    const level = f * full;
    const pouring = q > 0 && q < 1;
    const sx = W * 0.72;
    for (let z = 0; z < 3; z++) {
      const s = dt / 3;
      for (let i = 0; i < N; i++) v[i] += ((y[Math.max(0, i - 1)] + y[Math.min(N - 1, i + 1)] - 2 * y[i]) * 2600 - y[i] * 22 - v[i] * 1.5 + tilt * (i / (N - 1) - 0.5)) * s;
      for (let i = 0; i < N; i++) y[i] += v[i] * s;
    }
    const mean = y.reduce((a, b) => a + b, 0) / N;
    for (let i = 0; i < N; i++) y[i] = clamp(y[i] - mean, -70, 70);
    tilt *= Math.exp(-dt * 5);
    if (!still) {
      if (pouring) { push(sx, 5 + 7 * Math.random()); if (Math.random() < 0.1) push(sx, -14); }
      else v[2 + Math.floor(Math.random() * (N - 4))] += (Math.random() - 0.5) * 16;
    }
    const top = H - level;
    // Which layer is going in now, and the names of those already covered.
    let now = edges.findIndex((a, i) => i > 0 && level < a) - 1;
    if (now < 0) now = count;
    for (let i = seen + 1; i < count && (i < now || level > edges[i] + 30); i++) { layers.children[i].classList.add('on'); seen = i; }
    if (q >= 1 && showsLast) mark.classList.add('on');

    floats.forEach((b, i) => {
      if (t < 0.3 + POUR * 0.72 + i * 0.16) return;
      if (still && !b.inside) { b.inside = true; b.y = top - b.s * 0.27; }
      const c = Math.round(clamp((b.x / W) * (N - 1), 0, N - 1));
      b.vy = Math.max(b.vy + ((top + y[c] - b.s * 0.27 - b.y) * 34 - b.vy * 4.2) * dt, -520);
      b.y += b.vy * dt;
      const slope = y[Math.min(N - 1, c + 2)] - y[Math.max(0, c - 2)];
      b.vx += (slope * 9 + (b.home - b.x) * 7 - b.vx * 2.4) * dt;
      b.x += b.vx * dt;
      b.turn = slope * 0.5;
      if (!b.inside && b.y < top + b.s * 0.3) { b.inside = true; push(b.x, -30); }
    });
    for (let i = 1; i < floats.length; i++) {
      const a = floats[i - 1];
      const b = floats[i];
      const over = a.s - (b.x - a.x);
      if (over > 0) { a.x -= over / 2; b.x += over / 2; }
    }
    floats.forEach((b) => {
      const l = b.s / 2 + 4;
      b.x = clamp(b.x, l, W - l);
      b.el.style.transform = `translate(${b.x}px,${b.y}px) rotate(${b.turn}deg)`;
    });

    gl.uniform2f(at('R'), cv.width, cv.height);
    gl.uniform1f(at('T'), still ? 3 : t);
    gl.uniform1f(at('lv'), top * p);
    gl.uniform1fv(at('b'), Array.from({ length: 7 }, (_, i) => edges[Math.min(i, count)] * p));
    gl.uniform1fv(at('s'), y.map((a) => a * p));
    gl.uniform1f(at('st'), pouring ? p * Math.min(1, q * 20, (1 - q) * 12) : 0);
    gl.uniform1f(at('sx'), sx * p);
    gl.uniform3fv(at('sc'), colorOf(Math.min(now, count - 1)));
    draw();
  });
};
