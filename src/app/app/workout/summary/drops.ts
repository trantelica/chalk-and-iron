// The Drops (Liquid Color): one great drop, the whole workout, that divides
// into the exercises that made it, each as big as what it moved. Drag a drop to
// pull it from the others; tap it to open it.
import { fold, type SumExercise } from '@/rules/summary';
import { TAU, clamp, html, near, type Scene } from './kit';

/** Seconds until the great drop divides. */
const SPLIT = 1.75;
const TOP = 104;

const FRAG = `#version 300 es
  precision highp float;out vec4 o;uniform vec2 R;uniform float T;uniform vec4 b[6];uniform vec3 c[6],g[4],deep;uniform int N;uniform float K;
  // Drops that melt together where they touch.
  float f(vec2 p){float d=1e5;for(int i=0;i<N;i++){if(b[i].z<1.)continue;float e=length(p-b[i].xy)-b[i].z;float h=clamp(.5+.5*(d-e)/K,0.,1.);d=mix(d,e,h)-K*h*(1.-h);}return d;}
  // The app's own background, seen through the glass.
  vec3 bg(vec2 u){vec3 q=g[0];q=mix(q,g[1],1.-smoothstep(0.,.5,length(u-vec2(.3,.98))));q=mix(q,g[2],1.-smoothstep(0.,.55,length(u-vec2(.9,.55))));return mix(q,g[3],1.-smoothstep(0.,.5,length(u-vec2(.15,.12))));}
  void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float d=f(p),px=R.x/390.;
    // A soft shadow, and the colored light a drop throws below itself.
    float sd=f(p-vec2(0.,16.)*px);vec3 tc=vec3(0);float w=0.,rc=0.,rr=0.;
    for(int i=0;i<N;i++){if(b[i].z<1.)continue;float q=length(p-b[i].xy)/b[i].z,k=exp(-q*q*2.2);tc+=c[i]*k;w+=k;rc+=b[i].w*k;rr+=b[i].z*k;}
    tc/=max(w,1e-4);rc/=max(w,1e-4);rr/=max(w,1e-4);
    float shd=(1.-smoothstep(-14.*px,26.*px,sd))*.42;vec4 r=vec4(deep*.6*shd,shd);r.rgb+=tc*.22*(1.-smoothstep(0.,40.*px,sd));
    if(d<1.5){vec2 e=vec2(1.5,0);vec2 s=vec2(f(p+e)-f(p-e),f(p+e.yx)-f(p-e.yx))/3.;float D=clamp(-d/(max(rr,1.)*.98),0.,1.),z=sqrt(1.-(1.-D)*(1.-D));vec3 n=normalize(vec3(s*(1.-D),z+.02));
      float fr=pow(max(1.-n.z,0.),2.6);vec2 u=p/R;vec3 rf=bg(u-n.xy*.30*(1.-.35*n.z));vec3 k=mix(rf,tc,.60)*(.50+.34*n.z);
      // Light gathers on the far side of a drop, as in real glass.
      float gt=max(dot(normalize(n.xy+1e-4),normalize(vec2(.45,.9))),0.)*(1.-n.z);k+=(tc+.35)*pow(gt,1.6)*1.15;
      vec3 ir=.5+.5*cos(6.283*(n.z*1.5+vec3(0.,.33,.67))+T*.35);k+=ir*fr*.34;k+=vec3(1.)*fr*.30;
      vec3 l=normalize(vec3(-.5,-.75,.62));float sp=max(dot(reflect(-l,n),vec3(0,0,1)),0.);k+=vec3(1.)*(pow(sp,70.)*1.1+pow(sp,9.)*.16);
      vec2 wn=n.xy-vec2(-.42,-.62);k+=vec3(1.)*.30*(1.-smoothstep(.10,.24,length(wn*vec2(1.,1.9))));
      // A record carries its own light.
      k+=rc*(vec3(1.,.86,.66)*.62*pow(max(1.-abs(n.z-.36)*2.9,0.),2.)+vec3(1.,.93,.82)*.10);
      float a=1.-smoothstep(-1.2,.6,d);r=mix(r,vec4(k,1.),a);}
    o=r;}`;

interface Drop { e: SumExercise; i: number; el: HTMLElement; x: number; y: number; vx: number; vy: number; r: number; rest: number; w: number }

export const scene: Scene = (k) => {
  const { d, still, root } = k;
  const list = fold(d, 6);
  const count = list.length;
  k.put(root, html`
    <canvas class="cv" aria-hidden="true"></canvas>
    <div class="top"><div class="d title">${d.name}</div><div class="d total"></div><p></p></div>
    <div class="names"></div><p class="print">${k.smallPrint}</p>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const names = k.$('.names');
  const { gl, at, draw } = k.shader(cv, 2, FRAG);
  const color = (n: string) => k.channels(k.color(n));
  gl.uniform1i(at('N'), count);
  gl.uniform3fv(at('c'), [1, 2, 3, 4, 5, 6].flatMap((i) => color(`drop-${i}`)));
  gl.uniform3fv(at('g'), ['grape', 'drop-5', 'drop-3', 'drop-1'].flatMap(color));
  gl.uniform3fv(at('deep'), color('deep'));

  let W = 0; let H = 0; let bottom = 0; let cx = 0; let cy = 0;
  let clock = 0; let apart = false; let shown = 0;
  let picked: number | null = null;
  let held: { o: Drop; x: number; y: number; moved: number } | null = null;
  let dragged = false;
  const drops: Drop[] = list.map((e, i) => ({ e, i, el: null as unknown as HTMLElement, x: 0, y: 0, vx: 0, vy: 0, r: 0, rest: 0, w: 0 }));

  const number = () => k.put(k.$('.total'), html`${k.num(shown)}<small>${k.counts}</small>`);
  const label = (o: Drop) => {
    o.w = Math.round(o.r * 2);
    o.el.style.setProperty('--w', `${o.w}px`);
    o.el.style.setProperty('--n', `${clamp(o.r * 0.27, 12.5, 15)}px`);
    o.el.style.setProperty('--f', `${clamp(o.r * 0.34, 19, 40)}px`);
  };
  k.words(() => {
    number();
    k.$('.top p').textContent = k.lastLine;
    k.put(names, html`${drops.map(({ e, i }) => {
      const r = e.record ? k.record(e) : null;
      const sets = e.sets.filter((s) => !s.warm).map(k.set).join(', ');
      return html`<button type="button" class="${apart ? 'on' : ''}" aria-pressed="${picked === i}"><span>${e.short}</span><b class="d">${r ? `${r.big} ${r.small}` : k.amountFull(e)}</b><small>${r ? html`${r.label}<br>${r.was}` : e.stands ? 'Listed below, under Details' : e.up !== null && e.up > 0 ? 'More than last time' : e.first ? 'First time' : 'In total'}${sets ? html`<br>${sets}` : null}</small></button>`;
    })}`);
    drops.forEach((o, i) => { o.el = names.children[i] as HTMLElement; label(o); });
  });
  k.fitLine(k.$('.title'), 18);

  function size() {
    bottom = H - 38;
    cx = W / 2;
    cy = (TOP + bottom) / 2;
    const m = list.map((e) => Math.sqrt(Math.max(e.size, d.total * 0.055) || 1));
    const scale = Math.sqrt((W * (bottom - TOP) * 0.6) / Math.PI / m.reduce((a, r) => a + r * r, 0));
    drops.forEach((o, i) => { o.rest = clamp(m[i] * scale, 45, W * 0.27); });
    if (!apart) drops.forEach((o, i) => { o.x = cx + Math.cos(i * 2.4) * 16; o.y = -160 - i * 95; });
  }

  const where = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  k.on(root, 'pointerdown', (e) => {
    if (!apart) { clock = Math.max(clock, SPLIT); return; }
    const [x, y] = where(e);
    const o = drops.find((q) => Math.hypot(q.x - x, q.y - y) < q.r);
    dragged = false;
    if (o) held = { o, x, y, moved: 0 };
  });
  k.on(window, 'pointermove', (e) => {
    if (!held) return;
    const [x, y] = where(e);
    held.moved += Math.hypot(x - held.x, y - held.y);
    held.x = x;
    held.y = y;
  });
  k.on(window, 'pointerup', () => { dragged = !!held && held.moved > 8; held = null; });
  k.on(window, 'pointercancel', () => { held = null; });
  k.on(names, 'click', (e) => {
    const i = drops.findIndex((o) => o.el === (e.target as Element).closest('button'));
    if (i < 0 || dragged) { dragged = false; return; }
    picked = picked === i ? null : i;
    drops.forEach((o, j) => o.el.setAttribute('aria-pressed', String(j === picked)));
  });

  function move(dt: number) {
    clock += dt;
    const t = clock;
    if (!apart && t >= SPLIT) {
      apart = true;
      drops.forEach((o, i) => {
        const a = (i / count) * TAU - 1.9;
        if (count > 1) { o.vx += Math.cos(a) * 330; o.vy += Math.sin(a) * 330; }
        if (still) o.el.classList.add('on'); else k.later(() => o.el.classList.add('on'), 420 + i * 70);
      });
    }
    const open = Math.min(W * 0.37, (bottom - TOP) * 0.36);
    for (let z = 0; z < 3; z++) {
      const s = dt / 3;
      for (const o of drops) {
        const r = !apart ? clamp((t - 0.05 - o.i * 0.12) * 4) * o.rest * 1.02 : picked === null ? o.rest : picked === o.i ? open : Math.min(o.rest, 48);
        o.r += (r - o.r) * near(s, 7);
        const mine = held?.o === o ? held : null;
        const pull = mine ? 170 : picked === o.i ? 40 : apart ? 46 : 5.5;
        const drag = apart ? 3.4 : 5.2;
        o.vx += (((mine?.x ?? cx) - o.x) * pull * (apart ? 0.8 : 1) - o.vx * drag) * s;
        o.vy += (((mine?.y ?? cy) - o.y) * pull * (apart ? 0.72 : 1) - o.vy * drag) * s;
        if (apart && !still) { o.vx += Math.cos(t * 0.5 + o.i * 2) * 11 * s; o.vy += Math.sin(t * 0.62 + o.i * 1.7) * 13 * s; }
      }
      if (apart) {
        for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
          const a = drops[i]; const b = drops[j];
          const dx = b.x - a.x; const dy = b.y - a.y;
          const q = Math.hypot(dx, dy) || 1;
          const m = a.r + b.r + 5 - q;
          if (m <= 0) continue;
          const f = (m * 380 * s) / (a.r * a.r + b.r * b.r);
          a.vx -= (dx / q) * f * b.r * b.r; a.vy -= (dy / q) * f * b.r * b.r;
          b.vx += (dx / q) * f * a.r * a.r; b.vy += (dy / q) * f * a.r * a.r;
        }
      }
      for (const o of drops) {
        o.x += o.vx * s;
        o.y += o.vy * s;
        if (!apart) continue;
        const l = o.r + 7;
        o.vx += (Math.max(0, l - o.x) - Math.max(0, o.x - W + l)) * 260 * s;
        o.vy += (Math.max(0, TOP + l - o.y) - Math.max(0, o.y - bottom + l)) * 260 * s;
      }
    }
  }

  k.loop((t, dt) => {
    const [w, h, p] = k.fit(cv, 1.6);
    if (!w || !h) return;
    if (w !== W || h !== H) {
      const first = !W;
      W = w; H = h;
      size();
      // With Reduce Motion on, the drops are already where they settle.
      if (still) for (let i = 0; i < (first ? 700 : 300); i++) move(1 / 60);
    }
    move(dt);
    const want = d.total * clamp(clock / 1.5);
    if (shown !== want) { shown = want; number(); }
    for (const o of drops) {
      if (Math.abs(Math.round(o.r * 2) - o.w) > 1) label(o);
      o.el.style.transform = `translate(${o.x}px,${o.y}px)`;
      o.el.style.zIndex = picked === o.i ? '2' : '1';
    }
    gl.uniform2f(at('R'), cv.width, cv.height);
    gl.uniform1f(at('T'), still ? 2 : t);
    gl.uniform1f(at('K'), (apart ? 17 + 60 * Math.exp(-(clock - SPLIT) * 2.6) : 77) * p);
    gl.uniform4fv(at('b'), Array.from({ length: 6 }, (_, i) => { const o = drops[i]; return o ? [o.x * p, o.y * p, o.r * p, o.e.record ? 1 : 0] : [0, 0, 0, 0]; }).flat());
    draw();
  });
};
