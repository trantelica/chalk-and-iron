// Boss Fight (Arcade): a kettlebell with a grudge, one hit point for every
// planned set. Every set logged lands on him; a record is a critical hit. All
// sets done knocks him out; cut short, he is still standing.
import type { SumExercise, SumSet } from '@/rules/summary';
import { TAU, clamp, ease, html, near, type Scene } from './kit';

/** Seconds a plate is in the air. */
const FLY = 0.26;

interface Hit { s: SumSet; e: SumExercise; t: number; right: boolean; r: number; crit: boolean; dx: number; dy: number }
interface Shard { pic: HTMLCanvasElement; size: number; a0: number; a1: number; r0: number; r1: number; mx: number; my: number; x: number; y: number; vx: number; vy: number; a: number; va: number; lie: number }
type Effect = { t: number; lasts: number } & (
  | { kind: 'burst'; x: number; y: number; r: number; points: number; color: string; turn: number }
  | { kind: 'word'; text: string; x: number; y: number }
  | { kind: 'record'; text: string });

export const scene: Scene = (k) => {
  const { d, still } = k;
  const stars = [d.full && 'Every set', d.efficiency !== null && d.efficiency > 100 && 'Beat the clock', d.records.length > 0 && (d.records.length > 1 ? `${d.records.length} records` : 'New record')].filter(Boolean);
  k.put(k.root, html`
    <canvas class="cv" aria-hidden="true"></canvas>
    <div class="top"><div class="d name"><div class="title">${d.name}</div><span class="left"></span></div><div class="health" aria-hidden="true">${Array.from({ length: d.planned }, () => html`<i></i>`)}</div></div>
    <div class="end"><div class="d verdict">${d.full ? 'Knockout!' : `${d.done} ${d.done === 1 ? 'hit' : 'hits'} landed`}</div><div class="d damage"></div><p class="last"></p>
      <ul class="stars">${stars.map((s) => html`<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6 5.7 21.2l1.5-7.1L1.8 9.2 9 8.4z"/></svg>${s}</li>`)}</ul>
      <p class="print">${k.smallPrint}</p></div>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const g = k.pen(cv);
  const end = k.$('.end');
  const c = (n: string) => k.color(n);
  const ink = c('ink');
  const light = c('white');
  const accent = k.css('accent');
  const second = k.css('secondary-accent');
  const edge = k.css('border');
  const party = [accent, light, second, edge];
  const plateColors = [edge, second, c('lime'), c('tangerine')];

  k.fitLine(k.$('.title'), 16);
  k.fitLine(k.$('.verdict'), 22);
  k.words(() => { k.$('.damage').textContent = `${k.num(d.total)} ${k.counts} of damage`; k.$('.last').textContent = k.lastLine; k.fitLine(k.$('.damage'), 16); });
  const health = ([...k.$('.health').children] as HTMLElement[]).reverse(); // the bar empties from the right
  const left = (n: number) => { k.$('.left').textContent = d.full && n >= d.planned ? 'Defeated' : `${d.planned - n} left`; };
  left(0);

  // ---- the blows: quick for ordinary sets, a beat longer for a record
  const crits = d.sets.filter((s) => s.record).length;
  const gap = Math.min(0.24, 2.1 / Math.max(1, d.done - crits));
  const critGap = Math.min(0.62, 4 / Math.max(1, crits));
  let when = 0.55;
  const hits: Hit[] = d.sets.map((s, i) => {
    const h = { s, e: d.exercises[s.ex], t: when, right: i % 2 === 1, r: s.log.lb ? 15 + 12 * Math.min(1, s.log.lb / 225) : 17, crit: !!s.record, dx: Math.random() - 0.5, dy: Math.random() * 0.5 - 0.25 };
    when += s.record ? critGap : gap;
    return h;
  });
  const LAST = when + 0.25;

  let W = 0; let H = 0;
  let cx = 0; let cy = 0; let R = 0;
  let floor = 0; let floorEnd = 0;
  let squash = 0; let recoil = 0; let shake = 0; let flash = 0; let slow = 0;
  let clock = 0; let landed = 0; let cracks = 0; let side = false; let over = false;
  let calm = false;
  let effects: Effect[] = [];
  let bits: { x: number; y: number; vx: number; vy: number; r: number; color: string; life: number; a: number }[] = [];
  let shards: Shard[] | null = null;
  const seed = Array.from({ length: 60 }, Math.random);

  // ---- drawing
  type Pen = CanvasRenderingContext2D;
  function outline(x: Pen, w: number) { x.lineWidth = w; x.strokeStyle = ink; x.lineJoin = x.lineCap = 'round'; x.stroke(); }
  function oval(x: Pen, px: number, py: number, rx: number, ry: number, turn = 0) { x.beginPath(); x.ellipse(px, py, rx, ry, turn, 0, TAU); }
  /** The boss himself. `beaten` runs from 0 to 1; `mad` puts his fists up. */
  function boss(x: Pen, beaten: number, t: number, mad: boolean) {
    const r = R;
    const line = (w = r * 0.055) => outline(x, w);
    const hide = c('boss');
    x.save();
    for (const s of [-1, 1]) { oval(x, s * r * 0.42, r * 0.98, r * 0.27, r * 0.15); x.fillStyle = c('boss-feet'); x.fill(); line(); }
    // Handle
    x.beginPath();
    x.moveTo(-r * 0.62, -r * 0.5);
    x.bezierCurveTo(-r * 0.8, -r * 1.5, r * 0.8, -r * 1.5, r * 0.62, -r * 0.5);
    line(r * 0.36);
    x.lineWidth = r * 0.25; x.strokeStyle = hide; x.stroke();
    x.beginPath();
    x.moveTo(-r * 0.66, -r * 0.72);
    x.bezierCurveTo(-r * 0.6, -r * 1.25, -r * 0.1, -r * 1.32, r * 0.12, -r * 1.27);
    x.lineWidth = r * 0.06; x.strokeStyle = c('boss-shine'); x.stroke();
    // Body
    oval(x, 0, r * 0.12, r, r * 0.9);
    x.fillStyle = hide; x.fill(); line(r * 0.07);
    x.save();
    x.clip();
    x.fillStyle = c('boss-shade');
    x.beginPath();
    x.ellipse(r * 0.2, r * 0.42, r * 1.1, r * 0.86, 0, 0, TAU);
    x.ellipse(-r * 0.16, -r * 0.02, r * 0.98, r * 0.82, 0, 0, TAU, true);
    x.fill('evenodd');
    x.fillStyle = c('boss-shine');
    oval(x, -r * 0.56, -r * 0.32, r * 0.13, r * 0.24, 0.7);
    x.fill();
    x.restore();
    // Arms, up when cocky, drooping when beaten
    for (const s of [-1, 1]) {
      const ax = s * r * 1.28;
      const ay = r * ((mad ? -0.35 : 0.1 + beaten * 0.35) + 0.05 * Math.sin(t * 5 + s));
      x.beginPath();
      x.moveTo(s * r * 0.88, r * 0.18);
      x.quadraticCurveTo(s * r * 1.22, r * 0.3, ax, ay);
      line(r * 0.24);
      x.lineWidth = r * 0.14; x.strokeStyle = hide; x.stroke();
      oval(x, ax, ay, r * 0.2, r * 0.2);
      x.fillStyle = second; x.fill(); line();
    }
    // Face
    const ey = -r * 0.04;
    const hurt = squash > 0.25 && !calm;
    for (const s of [-1, 1]) {
      const ex = s * r * 0.34;
      if (hurt) {
        x.beginPath();
        x.moveTo(ex - r * 0.15, ey - r * 0.12);
        x.lineTo(ex + r * 0.1 * s, ey);
        x.lineTo(ex - r * 0.15, ey + r * 0.12);
        x.lineWidth = r * 0.075; x.strokeStyle = light; x.stroke();
        continue;
      }
      oval(x, ex, ey, r * 0.2, r * 0.23);
      x.fillStyle = light; x.fill(); line(r * 0.045);
      oval(x, ex - s * r * 0.05 + Math.sin(t * 1.3) * r * 0.04, ey + r * 0.04, r * 0.085, r * 0.085);
      x.fillStyle = ink; x.fill();
      x.beginPath();
      x.moveTo(ex + s * r * 0.27, ey - r * (0.32 - beaten * 0.12));
      x.lineTo(ex - s * r * 0.2, ey - r * (0.1 + beaten * 0.16));
      line(r * 0.13);
    }
    x.beginPath();
    if (hurt) x.ellipse(0, r * 0.48, r * 0.17, r * 0.15, 0, 0, TAU);
    else {
      x.moveTo(-r * 0.32, r * (0.44 + beaten * 0.1));
      x.quadraticCurveTo(0, r * (0.72 - beaten * 0.4), r * 0.32, r * (0.4 + beaten * 0.14));
      x.quadraticCurveTo(0, r * (0.5 - beaten * 0.16), -r * 0.32, r * (0.44 + beaten * 0.1));
    }
    x.fillStyle = ink; x.fill(); line(r * 0.05);
    if (beaten > 0.3) {
      x.save();
      x.rotate(-0.35);
      x.fillStyle = c('boss-patch');
      for (const q of [0, Math.PI / 2]) {
        x.save();
        x.translate(r * 0.42, -r * 0.42);
        x.rotate(q);
        x.beginPath();
        x.roundRect(-r * 0.2, -r * 0.065, r * 0.4, r * 0.13, r * 0.04);
        x.fill(); line(r * 0.03);
        x.restore();
      }
      x.restore();
    }
    // Cracks open as records land
    x.strokeStyle = accent;
    x.lineWidth = r * 0.035;
    for (let i = 0; i < Math.min(5, cracks); i++) {
      const a = [2.5, 0.6, 4.1, 5.5, 1.6][i];
      let px = Math.cos(a) * r * 0.94;
      let py = r * 0.12 + Math.sin(a) * r * 0.84;
      x.beginPath();
      x.moveTo(px, py);
      for (let j = 0; j < 4; j++) { const z = j % 2 ? 1 : -1; px *= 0.8; py = py * 0.8 + z * r * 0.07; x.lineTo(px + z * r * 0.05, py); }
      x.stroke();
    }
    x.restore();
  }
  function plate(x: number, y: number, r: number, a: number, color: string) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    oval(g, 0, 0, r, r); g.fillStyle = color; g.fill(); outline(g, 4);
    oval(g, 0, 0, r * 0.66, r * 0.66); g.lineWidth = 2.5; g.stroke();
    oval(g, 0, 0, r * 0.24, r * 0.24); g.fillStyle = ink; g.fill();
    oval(g, -r * 0.5, -r * 0.62, r * 0.2, r * 0.09, -0.8); g.fillStyle = light; g.fill();
    g.restore();
  }
  function burst(x: number, y: number, r: number, n: number, color: string, turn: number) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * 0.62 : r * (0.86 + 0.28 * seed[i % 60]); g.lineTo(x + Math.cos(turn + (i * Math.PI) / n) * q, y + Math.sin(turn + (i * Math.PI) / n) * q); }
    g.closePath();
    g.fillStyle = color; g.fill(); outline(g, 4);
  }
  function words(s: string, x: number, y: number, px: number, color: string) {
    g.font = `400 ${px}px ${k.display}`;
    const w = g.measureText(s).width;
    if (w > W - 32) g.font = `400 ${(px * (W - 32)) / w}px ${k.display}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = px * 0.3; g.strokeStyle = ink; g.lineJoin = 'round';
    g.strokeText(s, x, y + px * 0.08);
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  // ---- the knockout: his picture broken into wedges that fall and settle
  function smash() {
    const size = Math.ceil(R * 3.4);
    const pic = document.createElement('canvas');
    pic.width = pic.height = size * 2;
    const x = k.pen(pic);
    x.scale(2, 2);
    x.translate(size / 2, size / 2);
    calm = true;
    squash = 0;
    boss(x, 1, 0, false);
    shards = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      for (const [r0, r1] of [[0, 0.62], [0.62, 1.7]]) {
        const a0 = (i / n) * TAU + seed[i] * 0.3;
        const a1 = ((i + 1) / n) * TAU + seed[(i + 1) % n] * 0.3;
        const m = (a0 + a1) / 2;
        const rr = ((r0 + r1) / 2) * R * 0.8;
        shards.push({ pic, size, a0, a1, r0: r0 * R, r1: r1 * R, mx: Math.cos(m) * rr, my: Math.sin(m) * rr, x: 0, y: 0, vx: Math.cos(m) * (90 + 190 * seed[i + 20]), vy: Math.sin(m) * 200 - 300, a: 0, va: (seed[i + 30] - 0.5) * 9, lie: seed[i + 9 * (r0 ? 1 : 2)] });
      }
    }
  }
  function fall(s: Shard, dt: number) {
    s.vy += 1300 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt;
    const ground = floor - cy - s.my - R * (0.12 + 0.42 * s.lie * Math.max(0, 1 - Math.abs(s.x + s.mx) / (W * 0.45)));
    if (s.y > ground) {
      s.y = ground;
      if (Math.abs(s.vy) > 90) { s.vy *= -0.34; s.va *= 0.5; } else { s.vy = 0; s.va = 0; }
      s.vx *= 0.6;
    }
    const wall = W / 2 - R * 0.62;
    if (Math.abs(s.x + s.mx) > wall) { s.x = Math.sign(s.x + s.mx) * wall - s.mx; s.vx *= -0.5; }
  }
  function piece(s: Shard) {
    g.save();
    g.translate(cx + s.x + s.mx, cy + s.y + s.my);
    g.rotate(s.a);
    g.translate(-s.mx, -s.my);
    g.beginPath();
    g.arc(0, 0, s.r1, s.a0, s.a1);
    g.arc(0, 0, s.r0, s.a1, s.a0, true);
    g.closePath();
    g.clip();
    g.drawImage(s.pic, -s.size / 2, -s.size / 2, s.size, s.size);
    g.restore();
  }
  function scatter(x: number, y: number, n: number, power: number, colors: string[]) {
    if (still) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = power * (0.3 + Math.random());
      bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - power * 0.4, r: 3 + Math.random() * 5, color: colors[i % colors.length], life: 1, a });
    }
  }

  // Tap: during the fight it skips to the end; after it, he (or his pieces) takes one more.
  k.on(cv, 'pointerdown', (e) => {
    if (!over) { clock = Math.max(clock, LAST); return; }
    const b = cv.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    scatter(x, y, 12, 260, [accent, light, edge]);
    if (!still) effects.push({ kind: 'burst', x, y, r: 34, t: 0, lasts: 0.2, points: 8, color: accent, turn: 0 });
    if (!shards) { squash = 1; calm = false; recoil = (x < cx ? 1 : -1) * 0.7; return; }
    for (const s of shards) {
      const dx = cx + s.x + s.mx - x;
      const far = Math.hypot(dx, cy + s.y + s.my - y);
      if (far < 130) { s.vy = -520 * (1 - far / 190); s.vx += dx * 3; s.va = (Math.random() - 0.5) * 14; }
    }
  });

  function strike(q: Hit, last: boolean) {
    const x = cx + q.dx * R * 1.1;
    const y = cy + q.dy * R * 1.5;
    landed++;
    left(landed);
    health[landed - 1]?.classList.add('off');
    if (q.crit) cracks++;
    if (clock >= LAST - 0.1 && !last) return; // skipped ahead: count it, without the show
    squash = q.crit ? 1.25 : 0.75;
    recoil = (q.right ? -1 : 1) * (q.crit ? 1.1 : 0.5);
    if (still) return;
    shake = q.crit ? 1 : 0.35;
    if (q.crit) { flash = 1; slow = 0.3; }
    scatter(x, y, q.crit ? 26 : 7, q.crit ? 420 : 240, party);
    effects.push({ kind: 'burst', x, y, r: q.crit ? R * 1.05 : R * 0.42, t: 0, lasts: q.crit ? 0.3 : 0.15, points: q.crit ? 14 : 8, color: q.crit ? accent : light, turn: Math.random() });
    side = !side;
    effects.push(q.crit ? { kind: 'record', t: 0, lasts: 0.92, text: `${q.e.short} ${k.record(q.e, q.s).value}` }
      : { kind: 'word', text: q.s.warm ? 'Warm-up' : q.s.size ? k.num(q.s.size) : k.set(q.s), x: cx + (side ? 1 : 0) * R * 1.3 - R * 0.65, y: y - R * 0.4, t: 0, lasts: 0.42 });
  }

  k.loop((_, dt) => {
    const [w, h, p] = k.fit(cv);
    if (!w || !h) return;
    if (w !== W || h !== H) {
      W = w; H = h;
      R = Math.min(W * 0.25, H * 0.155);
      cx = W / 2;
      floorEnd = Math.min(H * 0.56, H - end.offsetHeight - R * 0.5 - 14);
      floor = over ? floorEnd : H * 0.74;
      cy = floor - R * 1.02;
      shards?.forEach((s) => { s.vy = -10; });
    }
    slow = Math.max(0, slow - dt);
    clock += dt * (slow > 0 ? 0.22 : 1);
    if (still) clock = LAST + 1;
    const t = clock;
    while (landed < hits.length && t >= hits[landed].t + FLY) strike(hits[landed], landed === hits.length - 1);
    if (!over && t >= LAST) {
      over = true;
      if (d.full) {
        smash();
        if (!still) { shake = 1.6; flash = 1; scatter(cx, cy, 70, 620, party); }
      }
      if (still) { floor = floorEnd; cy = floor - R * 1.02; for (let i = 0; i < 240; i++) shards?.forEach((s) => fall(s, 1 / 60)); end.classList.add('on'); }
      else k.later(() => end.classList.add('on'), d.full ? 350 : 100);
    }
    if (over) { floor += (floorEnd - floor) * near(dt, 6); cy = floor - R * 1.02; }
    squash *= Math.exp(-dt * 7);
    recoil *= Math.exp(-dt * 7);
    shake *= Math.exp(-dt * 8);
    flash *= Math.exp(-dt * 9);
    shards?.forEach((s) => fall(s, dt));

    g.setTransform(p, 0, 0, p, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.translate((Math.random() - 0.5) * shake * 16, (Math.random() - 0.5) * shake * 16);
    // The ring: spotlights and a striped floor
    g.save();
    g.translate(cx, cy);
    for (let i = 0; i < 16; i++) {
      g.rotate(Math.PI / 8);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-W * 0.19, -H);
      g.lineTo(W * 0.19, -H);
      g.fillStyle = c(i % 2 ? 'ray-1' : 'ray-2');
      g.fill();
    }
    g.restore();
    oval(g, cx, floor + H * 0.5, W * 1.05, H * 0.5 + R * 0.55); g.fillStyle = k.css('background'); g.fill();
    oval(g, cx, floor + R * 0.06, W * 0.47, R * 0.42); g.fillStyle = ink; g.fill();
    oval(g, cx, floor - R * 0.02, W * 0.47, R * 0.42); g.fillStyle = k.css('line'); g.fill();
    g.lineWidth = 3; g.strokeStyle = edge; g.stroke();

    if (shards) [...shards].sort((a, b) => a.y - b.y).forEach(piece);
    else {
      g.save();
      g.translate(cx + recoil * R * 0.5, floor);
      g.rotate(recoil * 0.16);
      const breath = still ? 0 : Math.sin(t * 3.4) * 0.018;
      g.scale(1 + squash * 0.13 + breath, 1 - squash * 0.15 - breath);
      g.translate(0, cy - floor);
      boss(g, landed / d.planned, t, landed === 0);
      g.restore();
    }
    for (const q of hits) {
      const f = (t - q.t) / FLY;
      if (f <= 0 || f >= 1) continue;
      const x0 = q.right ? W + 30 : -30;
      const y0 = H * 0.8;
      plate(x0 + (cx + q.dx * R * 1.1 - x0) * f, y0 + (cy + q.dy * R * 1.5 - y0) * f - Math.sin(f * Math.PI) * H * 0.13,
        q.r * (1.5 - 0.5 * f) * (q.crit ? 1.35 : 1), f * 9 * (q.right ? -1 : 1), q.crit ? accent : plateColors[q.s.ex % 4]);
    }
    bits = bits.filter((b) => (b.life -= dt * 1.5) > 0);
    for (const b of bits) {
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.a + b.life * 8);
      g.fillStyle = b.color;
      g.fillRect(-b.r / 2, -b.r / 2, b.r, b.r);
      g.restore();
    }
    effects = effects.filter((f) => (f.t += dt) < f.lasts);
    for (const f of effects) {
      const u = f.t / f.lasts;
      if (f.kind === 'word') words(f.text, f.x, f.y - ease.out(u) * R * 0.8, 25, light);
      else if (f.kind === 'burst') burst(f.x, f.y, f.r * ease.back(Math.min(1, u * 2.2)), f.points, f.color, f.turn);
    }
    g.restore();
    const record = effects.findLast((f) => f.kind === 'record');
    if (record?.kind === 'record') {
      const z = ease.back(clamp(record.t * 6));
      g.save();
      g.translate(cx, Math.max(cy - R * 1.95, 118));
      g.scale(z, z);
      g.rotate(-0.05);
      words('New record!', 0, 0, 36, accent);
      words(record.text, 0, 38, 21, light);
      g.restore();
    }
    if (flash > 0.02) { g.globalAlpha = Math.min(0.8, flash * 0.8); g.fillStyle = light; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  });
};
