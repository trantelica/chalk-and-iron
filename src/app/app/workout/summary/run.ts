// Level Run (Arcade): the sets are the level. Each platform is one set, as high
// as the weight on the bar for its exercise. Coins for sets, stars for records.
// He runs it once by himself; then the bars below move him to any set.
import { headline, type SumExercise, type SumSet } from '@/rules/summary';
import { TAU, clamp, html, near, type Scene } from './kit';

/** Screen points to one game pixel. */
const PX = 3;
const WIDE = 20;
const STEP = 27;
const REST = 22;

const HEAD = ['...hhhhhh...', '..hhhhhhhh..', 'yyyyyyyyyyy.', 'y..ssskssk..', '...ssskssk..', '...sssssss..', '....sssss...'];
const STAND = [...HEAD, '..ccccccc...', '..sccccdss..', '..scccccd...', '...ppppp....', '...ppppp....', '....ppp.....', '....kkkk....'];
const JUMP = ['s.........s.', 's..hhhhh..s.', 's.hhhhhhh.s.', 'cyyyyyyyyyc.', 'cy.sskssk.c.', 'cc.sskssk.c.', '.ccsssss.cc.', '..ccccccccc.', '...ccccccd..', '...cccccd...', '...ppppppp..', '..ppp..ppp..', '..kk....kk..', '............'];
const COIN = ['.yyy.', 'ywyyy', 'ywyyy', 'ywyyy', 'yyyyy', '.yyy.'];
const STAR = ['....y....', '....y....', '...ywy...', 'yyyywyyyy', '.yywyyyy.', '..yyyyy..', '..yyyyy..', '.yyy.yyy.', '.y.....y.'];

export const scene: Scene = (k) => {
  const { d, still } = k;

  // ---- the level: planned sets that were not reached are there too, dashed
  interface Platform { e: SumExercise; s: SumSet | null; first: boolean; x: number; h: number }
  const all: Platform[] = [];
  let x = 26;
  d.exercises.forEach((e, i) => {
    if (i) x += REST;
    const value = (s: SumSet) => s.log.cardio?.seconds ?? (e.measure === 'weight' ? s.log.lb ?? 0 : s.log.reps);
    const values = e.sets.map(value);
    const low = Math.min(...values);
    const high = Math.max(...values);
    for (let j = 0; j < Math.max(e.planned, e.sets.length); j++) {
      const s = e.sets[j] ?? null;
      all.push({ e, s, first: j === 0 && i > 0, x, h: !s ? 0.34 : high > low ? 0.34 + (0.56 * (value(s) - low)) / (high - low) : 0.56 });
      x += STEP;
    }
  });
  const done = all.filter((p): p is Platform & { s: SumSet } => !!p.s);
  const N = done.length;

  k.put(k.root, html`
    <div class="top"><div><div class="d title">${d.name}</div><p></p></div><div class="d score"></div></div>
    <div class="world"><canvas class="cv" aria-hidden="true"></canvas><div class="d banner-text" aria-hidden="true"></div></div>
    <div class="about"></div>
    <div class="map" role="slider" tabindex="0" aria-label="Move through your sets" aria-valuemin="1" aria-valuemax="${N}">${all.map((p) => html`<i class="${p.first ? 'gap ' : ''}${!p.s ? 'ahead' : p.s.record ? 'hot' : ''}" style="height:${p.h * 100}%"></i>`)}</div>
    <div class="print">${k.smallPrint}</div>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const g = k.pen(cv);
  const map = k.$('.map');
  const banner = k.$('.banner-text');
  const bars = ([...map.children] as HTMLElement[]).filter((_, i) => all[i].s);
  const c = (n: string) => k.color(n);
  const gold = k.css('accent');
  const cyan = k.css('border');
  const pink = k.css('secondary-accent');
  const ink = c('ink');
  const white = c('white');
  const paint: Record<string, string> = { h: c('runner-hair'), y: gold, s: c('runner-skin'), k: ink, c: cyan, p: pink, w: white, d: c('runner-trim') };
  const bands = [1, 2, 3, 4, 5].map((i) => c(`sky-${i}`));
  const starDim = c('star'); const moon = c('moon'); const far = c('hill-far'); const close = c('hill-near');
  const brick = c('brick'); const mortar = c('mortar'); const shade = c('gold-shade');
  k.fitLine(k.$('.title'), 16);

  // ---- words
  let current = -1;
  let score = 0;
  let shown = 0;
  const got = new Set<number>();
  const tally = () => k.put(k.$('.score'), html`${k.num(shown)}<small>${k.counts}${d.measure === 'weight' ? ' moved' : ''}</small>`);
  function read(i: number, again = false) {
    if (i === current && !again) return;
    bars[current]?.classList.remove('on');
    current = i;
    bars[i].classList.add('on');
    const { s, e } = done[i];
    const r = s.record ? k.record(e, s) : null;
    map.setAttribute('aria-valuenow', String(i + 1));
    map.setAttribute('aria-valuetext', `${e.name}, ${k.set(s)}`);
    const note = s.warm ? 'Warm-up' : r ? `${r.label}, ${r.was}` : e.measure === 'weight' ? `${k.num(s.amount)} ${k.unit} moved` : e.measure === 'reps' ? (e.assisted ? 'Assisted' : 'Bodyweight') : 'Cardio';
    k.put(k.$('.about'), html`<b>${e.name}</b><span class="d ${r ? 'hot' : ''} ${s.log.cardio ? 'long' : ''}">${k.set(s)}</span><small>Set ${s.n} of ${Math.max(e.planned, e.sets.length)}. ${note}</small>`);
  }
  k.words(() => { k.$('.top p').textContent = k.lastLine; tally(); if (current >= 0) read(current, true); });

  // ---- the run: quick between sets, a beat to enjoy each record
  const pace = Math.min(0.3, 3.6 / N);
  const pause = Math.min(0.5, 3 / Math.max(1, done.filter((p) => p.s.record).length));
  const when: number[] = [];
  let at = 0.5;
  for (const p of done) { when.push(at); at += pace + (p.s.record ? pause : 0); }
  when.push(at);
  let live = false;
  let ended = false;
  let pos = 0;
  let goal = N - 1;
  let bannerFor = 0;
  const bits: { x: number; base: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];
  const shout = (a: string, b: string) => k.put(banner, html`${a}<small>${b}</small>`);
  function take(i: number, quiet: boolean) {
    if (got.has(i)) return;
    got.add(i);
    const { s, e, h, x: px } = done[i];
    score += s.size;
    if (quiet || still) return;
    for (let j = 0; j < (s.record ? 26 : 6); j++) {
      const a = Math.random() * TAU;
      const v = (s.record ? 90 : 40) * Math.random();
      bits.push({ x: px + WIDE / 2, base: h, y: -22, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 1, color: [gold, white, pink][j % 3] });
    }
    if (s.record) { shout('New record!', `${e.short} ${k.record(e, s).value}`); bannerFor = 0.9; }
  }
  const seek = (e: PointerEvent) => {
    live = true;
    const mids = bars.map((b) => { const r = b.getBoundingClientRect(); return (r.left + r.right) / 2; });
    goal = mids.reduce((a, q, i) => (Math.abs(q - e.clientX) < Math.abs(mids[a] - e.clientX) ? i : a), 0);
  };
  let dragging = false;
  k.on(map, 'pointerdown', (e) => { map.setPointerCapture(e.pointerId); dragging = true; seek(e); });
  k.on(map, 'pointermove', (e) => { if (dragging) seek(e); });
  k.on(map, 'pointerup', () => { dragging = false; });
  k.on(map, 'pointercancel', () => { dragging = false; });
  k.on(map, 'keydown', (e) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    live = true;
    goal = clamp(Math.round(goal) + by, 0, N - 1);
  });
  // Tap the world: during the run it skips to the flag; after it, a step either way.
  k.on(k.$('.world'), 'click', (e) => {
    if (!live) { live = true; pos = goal = N - 1; return; }
    const r = cv.getBoundingClientRect();
    goal = clamp(Math.round(goal) + (e.clientX - r.left > r.width * 0.45 ? 1 : -1), 0, N - 1);
  });

  // ---- drawing, in game pixels
  let W = 0; let H = 0; let vw = 0; let vh = 0;
  const box = (X: number, Y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(Math.round(X), Math.round(Y), w, h); };
  function sprite(rows: string[], X: number, Y: number, flip = false, only?: string) {
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') box(X + (flip ? r.length - 1 - i : i), Y + j, 1, 1, only ?? paint[ch]); }));
  }
  function hills(move: number, base: number, tall: number, f: number, color: string) {
    g.fillStyle = color;
    for (let i = 0; i < vw; i += 2) {
      const q = i + move;
      g.fillRect(i, Math.round((base - tall * (0.5 + 0.5 * Math.sin(q * f)) - tall * 0.4 * Math.sin(q * f * 2.7 + 1)) / 2) * 2, 2, vh);
    }
  }
  const topOf = (p: Platform) => vh - 9 - p.h * vh * 0.5;

  k.loop((t, dt) => {
    let forward = true;
    if (!live) {
      const i = t >= when[N] ? N : when.findIndex((w) => t < w) - 1;
      if (i >= N) { live = true; pos = N - 1; }
      else if (i < 0) pos = clamp(t / 0.5) - 1;
      else { take(i, false); const go = when[i + 1] - pace; pos = i + (t > go && i < N - 1 ? clamp((t - go) / pace) : 0); }
    }
    if (live) {
      if (!ended) {
        ended = true;
        done.forEach((_, i) => take(i, true));
        shown = score;
        tally();
        bannerFor = Infinity;
        shout(d.records.length ? headline(d) : d.full ? 'Level clear!' : 'Checkpoint!', d.full ? (d.records.length ? 'Level clear' : 'You reached the flag') : d.first ? '' : 'Pick it up from here next time');
      }
      const away = goal - pos;
      const step = clamp(Math.abs(away) * 9, 3.5, 22) * dt;
      forward = away >= 0;
      pos = Math.abs(away) <= step ? goal : pos + Math.sign(away) * step;
    }
    const i0 = Math.floor(pos);
    const part = pos - i0;
    const hop = Math.sin(part * Math.PI);
    bannerFor -= dt;
    if (bannerFor <= 0 && !ended) banner.textContent = '';
    if (shown !== score) { shown += (score - shown) * near(dt, 14); if (Math.abs(score - shown) < Math.max(0.5, score * 0.0002)) shown = score; tally(); }
    read(clamp(Math.round(pos), 0, N - 1));

    const cw = cv.clientWidth;
    const ch = cv.clientHeight;
    if (!cw || !ch) return;
    if (cw !== W || ch !== H) { W = cw; H = ch; vw = cv.width = Math.ceil(W / PX); vh = cv.height = Math.ceil(H / PX); }
    const xOf = (i: number) => (i < 0 ? done[0].x - 40 : done[Math.min(i, N - 1)].x);
    const hx = xOf(i0) + (xOf(i0 + 1) - xOf(i0)) * part + WIDE / 2;
    const y0 = topOf(done[Math.max(0, i0)]);
    const y1 = topOf(done[clamp(i0 + 1, 0, N - 1)]);
    const hy = y0 + (y1 - y0) * part - hop * 15;
    const cam = Math.floor(clamp(hx - vw * 0.42, 0, Math.max(0, all[all.length - 1].x + STEP + 30 - vw)));
    // Dusk in flat bands, a moon, two rows of hills
    bands.forEach((b, i) => box(0, i * vh * 0.15, vw, vh, b));
    for (let i = 0; i < 26; i++) box((((i * 53 - cam * 0.08) % vw) + vw) % vw, (i * 29) % (vh * 0.42), 1, 1, i % 3 ? starDim : white);
    g.fillStyle = moon;
    g.beginPath();
    g.arc(vw * 0.78 - cam * 0.02, vh * 0.26, 11, 0, TAU);
    g.fill();
    hills(cam * 0.2, vh * 0.72, vh * 0.2, 0.035, far);
    hills(cam * 0.45, vh * 0.86, vh * 0.17, 0.055, close);
    let n = -1;
    all.forEach((p, i) => {
      if (p.s) n++;
      const X = p.x - cam;
      const Y = Math.round(topOf(p));
      if (X > vw + 40 || X < -60) return;
      if (!p.s) {
        g.strokeStyle = starDim;
        g.lineWidth = 1;
        g.setLineDash([2, 2]);
        g.strokeRect(X + 0.5, Y + 0.5, WIDE, vh);
        g.setLineDash([]);
        return;
      }
      const hot = !!p.s.record;
      box(X - 1, Y - 1, WIDE + 2, vh, ink);
      box(X, Y, WIDE, vh, brick);
      for (let q = Y + 7, row = 0; q < vh; q += 6, row++) { box(X, q, WIDE, 1, mortar); box(X + (row % 2 ? 5 : 13), q, 1, 6, mortar); }
      box(X, Y, WIDE, 4, hot ? gold : cyan);
      box(X, Y + 4, WIDE, 1, hot ? shade : paint.d);
      for (let q = 1; q < WIDE; q += 5) box(X + q, Y + 4, 2, 2, hot ? gold : cyan);
      if (!got.has(n)) sprite(hot ? STAR : COIN, X + (hot ? 6 : 8), Y - 21 + Math.sin(t * 5 + i) * 1.5);
      else if (hot) sprite(STAR, X + 6, Y - 31 + Math.sin(t * 3 + i) * 1.2);
    });
    // The flag, run up when he gets there
    const last = done[N - 1];
    const fx = last.x - cam + WIDE + (d.full ? 5 : -2);
    const fy = Math.round(topOf(last));
    box(fx, fy - 40, 2, d.full ? 70 : 40, white);
    for (let i = 0; i < 18; i++) box(fx + 2 + i, fy - (12 + (ended ? 27 : 0)) + Math.round(Math.sin(t * 6 - i * 0.5) * 1.2), 1, Math.floor(12 - i * 0.35), Math.floor(i / 3) % 2 ? pink : gold);
    // Him, with a dark edge so he reads against anything
    const cheering = ended && part === 0 && pos === N - 1 && !still && Math.sin(t * 7) > 0.1;
    const pose = (part > 0 && hop > 0.12) || cheering ? JUMP : STAND;
    const X = Math.round(hx - 6) - cam;
    const Y = Math.round(hy - 14) - (cheering ? 2 : 0);
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, -1]]) sprite(pose, X + ox, Y + oy, !forward, ink);
    sprite(pose, X, Y, !forward);
    for (let i = bits.length; i--;) {
      const p = bits[i];
      if ((p.life -= dt * 1.7) <= 0) { bits.splice(i, 1); continue; }
      p.vy += 170 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      box(p.x - cam, vh - 9 - p.base * vh * 0.5 + p.y, 2, 2, p.color);
    }
  });
};
