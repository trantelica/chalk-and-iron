// What every finished-workout summary is given to draw with (spec Section 6).
// A summary ("scene") is a plain function: it fills `root`, starts its frame
// loop, and leaves nothing behind, because everything it starts goes through
// the kit and stops with it. Colors and fonts come only from the theme tokens.
import type { WeightUnit } from '@/rules/units';
import {
  amountNumber, amountText, lastLine, measureName, recordText, setText, smallPrint,
  type SumExercise, type SumSet, type Summary,
} from '@/rules/summary';

export type Scene = (k: Kit) => void | Promise<void>;

/** Markup that has been through `html`, so every name in it is escaped. */
export interface Html { html: string }
const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const piece = (v: unknown): string => (Array.isArray(v) ? v.map(piece).join('') : v === null || v === undefined || v === false ? '' : typeof v === 'object' ? (v as Html).html : escape(String(v)));
/** Builds markup. Whatever is put in is escaped (exercise names are typed by people), unless it was built by `html` too. */
export function html(parts: TemplateStringsArray, ...values: unknown[]): Html {
  return { html: parts.reduce((a, p, i) => a + p + (i < values.length ? piece(values[i]) : ''), '') };
}

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  expo: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  back: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
};
export const TAU = Math.PI * 2;

/** How fast a value closes on its target, whatever the frame rate. */
export const near = (dt: number, speed: number) => Math.min(1, dt * speed);

export class Kit {
  /** Reduce Motion is on: draw the finished picture, with nothing flying about. */
  readonly still: boolean;
  /** The display and body fonts, as a canvas `font` wants them. */
  readonly display: string;
  private stops: (() => void)[] = [];
  private unitFns: (() => void)[] = [];
  private ended = false;

  constructor(readonly root: HTMLElement, readonly d: Summary, private u: WeightUnit) {
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.display = this.css('display-font');
  }

  // ---- words, in the unit being shown
  get unit() { return this.u; }
  setUnit(u: WeightUnit) { if (u === this.u) return; this.u = u; this.unitFns.forEach((f) => f()); }
  /** Runs `fn` now, and again whenever pounds or kilograms is chosen. */
  words(fn: () => void) { this.unitFns.push(fn); fn(); }
  /** The big number, and what it counts. */
  num = (v: number) => amountNumber(v, this.d.measure, this.u);
  get counts() { return measureName(this.d.measure, this.u); }
  /** An exercise's amount, with its unit unless it is counted like the big number. */
  amount = (e: SumExercise) => (e.measure === this.d.measure && e.measure === 'weight' ? this.num(e.amount) : amountText(e.amount, e.measure, this.u));
  amountFull = (e: SumExercise) => amountText(e.amount, e.measure, this.u);
  set = (s: SumSet) => setText(s, this.u);
  record = (e: SumExercise, s = e.record) => recordText(e, s!, this.u);
  get lastLine() { return lastLine(this.d, this.u); }
  get smallPrint(): Html { return html`${smallPrint(this.d).map((x) => html`<span>${x}</span>`)}`; }

  // ---- the page
  $<T extends Element = HTMLElement>(sel: string): T { return this.root.querySelector(sel) as T; }
  put(el: Element, h: Html) { el.innerHTML = h.html; }
  /** Makes one line of text fit its box: smaller, down to `floor` pixels, then onto a second line. */
  fitLine(el: HTMLElement, floor = 18) {
    el.style.fontSize = '';
    el.style.whiteSpace = 'nowrap';
    const have = el.clientWidth;
    const want = el.scrollWidth;
    if (want <= have || !have) return;
    const size = parseFloat(getComputedStyle(el).fontSize);
    const next = Math.floor((size * have) / want * 10) / 10;
    el.style.fontSize = `${Math.max(floor, next)}px`;
    if (next < floor) el.style.whiteSpace = 'normal';
  }

  // ---- colors
  css(name: string) { return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim(); }
  /** One of the summaries' own colors (tokens/summary.json). */
  color(name: string) { return this.css(`sum-${name}`); }
  /** A color as three numbers from 0 to 1, for a shader. */
  channels(hex: string): [number, number, number] {
    let h = hex.replace('#', '');
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  }
  /** The same color, partly see-through. */
  fade(hex: string, alpha: number) {
    const h = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex;
    return h + Math.round(clamp(alpha) * 255).toString(16).padStart(2, '0');
  }

  // ---- things that must stop with the scene
  onEnd(fn: () => void) { if (this.ended) fn(); else this.stops.push(fn); }
  get over() { return this.ended; }
  end() { this.ended = true; this.stops.forEach((f) => f()); this.stops = []; this.unitFns = []; this.root.textContent = ''; }
  on<K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, type: K, fn: (e: HTMLElementEventMap[K]) => void) {
    el.addEventListener(type, fn as EventListener);
    this.onEnd(() => el.removeEventListener(type, fn as EventListener));
  }
  later(fn: () => void, ms: number) { const t = setTimeout(fn, ms); this.onEnd(() => clearTimeout(t)); }

  /** One frame loop: `t` seconds in, `dt` since the last frame. It rests while the page is hidden or scrolled away. */
  loop(fn: (t: number, dt: number) => void) {
    let last = 0;
    let t = this.still ? 60 : 0;
    let run = 0;
    let seen = true;
    const frame = (now: number) => {
      run = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (!this.still) t += dt;
      fn(t, dt);
    };
    const wake = () => { cancelAnimationFrame(run); last = 0; if (!document.hidden && seen) run = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', wake);
    const watch = new IntersectionObserver((es) => { const now = es[es.length - 1].isIntersecting; if (now !== seen) { seen = now; wake(); } });
    watch.observe(this.root);
    this.onEnd(() => { cancelAnimationFrame(run); watch.disconnect(); document.removeEventListener('visibilitychange', wake); });
    wake();
  }

  /** Sizes a canvas to its box, sharp but not wasteful. Returns width, height and pixels per point. */
  fit(cv: HTMLCanvasElement, max = 2): [number, number, number] {
    const d = Math.min(max, devicePixelRatio || 1);
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    const W = Math.round(w * d);
    const H = Math.round(h * d);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    return [w, h, d];
  }

  /** A 2D canvas to draw on. */
  pen(cv: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
    const g = cv.getContext('2d', options);
    if (!g) throw new Error('No canvas');
    return g;
  }

  /** A canvas painted entirely by one fragment shader; throws where the phone cannot, and the plain summary shows instead. */
  shader(cv: HTMLCanvasElement, version: 1 | 2, frag: string) {
    const options: WebGLContextAttributes = { antialias: false, premultipliedAlpha: true };
    const gl = (version === 2 ? cv.getContext('webgl2', options) : cv.getContext('webgl', options)) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('No WebGL');
    this.onEnd(() => gl.getExtension('WEBGL_lose_context')?.loseContext());
    const vert = version === 2
      ? '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
      : 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'Shader');
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) ?? 'Shader');
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const seen = new Map<string, WebGLUniformLocation | null>();
    const at = (n: string) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(pr, n)); return seen.get(n)!; };
    return { gl, at, draw: () => { gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
  }
}
