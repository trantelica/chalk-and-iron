// Prize Machine (Arcade): every set logged is a ball in the globe, and every
// accomplishment is a prize it pays out. The crank turns by itself; tap it to
// hurry the next one, or the globe to stir the balls.
import { wins, type Win } from '@/rules/summary';
import { TAU, clamp, ease, html, near, type Scene } from './kit';

const MOST = 8;

export const scene: Scene = (k) => {
  const { d, still } = k;
  let prizes = wins(d, k.unit).slice(0, MOST);
  const count = prizes.length;
  k.put(k.root, html`
    <canvas class="cv" aria-hidden="true"></canvas>
    <div class="top"><div><div class="d title">${d.name}</div><p></p></div><div class="d score"></div></div>
    <button type="button" class="turn" aria-label="Turn the crank for the next prize"></button>
    <ul class="shelf" ${count < 4 ? html`style="grid-template-columns:repeat(${count},minmax(0,1fr))"` : null}>${prizes.map(() => html`<li></li>`)}</ul>
    <div class="print">${k.smallPrint}</div><div class="ticket" aria-live="polite"></div>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const g = k.pen(cv);
  const turn = k.$('.turn');
  const shelf = k.$('.shelf');
  const ticket = k.$('.ticket');
  const c = (n: string) => k.color(n);
  const ink = c('ink');
  const light = c('white');
  const accent = k.css('accent');
  const second = k.css('secondary-accent');
  const edge = k.css('border');
  const colors = [edge, second, c('lime'), c('tangerine'), c('violet'), light];

  let paid = 0;
  const kept = new Set<number>();
  function put(i: number) {
    kept.add(i);
    const w = prizes[i];
    const li = shelf.children[i];
    li.className = `on ${w.kind}`;
    k.put(li, html`<b class="d">${w.big}</b><span>${w.short}</span>`);
    const b = li.firstElementChild as HTMLElement;
    k.fitLine(b, 11);
  }
  k.fitLine(k.$('.title'), 16);
  k.words(() => {
    prizes = wins(d, k.unit).slice(0, MOST);
    k.$('.top p').textContent = k.lastLine;
    k.put(k.$('.score'), html`${k.num(d.total)}<small>${k.counts}${d.measure === 'weight' ? ' moved' : ''}</small>`);
    // A gain too small to show in the other unit leaves the list shorter; its prize stays as it was.
    kept.forEach((i) => { if (prizes[i]) put(i); });
  });

  // ---- the balls
  interface Ball { x: number; y: number; vx: number; vy: number; r: number; a: number; color: string; star: boolean }
  let balls: Ball[] = [];
  let W = 0; let H = 0; let cx = 0; let cy = 0; let R = 0; let base = 0;
  function size(w: number, h: number) {
    W = w; H = h;
    const below = shelf.offsetHeight + 44;
    const top = Math.max(74, k.$('.top').offsetHeight + 24);
    R = Math.min(W * 0.36, (H - below - top) * 0.33);
    cx = W / 2;
    cy = top + R + 4;
    base = Math.min(H - below - 12, cy + R * 1.93);
    turn.style.left = `${cx}px`;
    turn.style.top = `${(cy + R * 0.84 + base) / 2}px`;
    const r = Math.min(R * 0.2, Math.sqrt((R * R * 0.5) / Math.max(6, d.done)));
    balls = d.sets.map((s) => ({
      x: cx + (Math.random() - 0.5) * R, y: cy + (Math.random() - 0.5) * R, vx: 0, vy: 0, a: Math.random() * 6,
      r: r * (s.record ? 1.16 : 0.92 + 0.12 * Math.random()), color: s.record ? accent : colors[s.ex % 6], star: !!s.record,
    }));
    for (let i = 0; i < 240; i++) tumble(1 / 60);
  }
  function tumble(dt: number) {
    for (const b of balls) { b.vy += 900 * dt; b.vx *= 0.995; b.x += b.vx * dt; b.y += b.vy * dt; b.a += (b.vx * dt) / b.r; }
    for (let z = 0; z < 3; z++) {
      balls.forEach((a, i) => {
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          const dx = b.x - a.x; const dy = b.y - a.y;
          const q = Math.hypot(dx, dy) || 0.01;
          const m = a.r + b.r - q;
          if (m <= 0) continue;
          const nx = dx / q; const ny = dy / q;
          a.x -= (nx * m) / 2; a.y -= (ny * m) / 2; b.x += (nx * m) / 2; b.y += (ny * m) / 2;
          const v = ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny) * 0.72;
          if (v < 0) { a.vx += v * nx; a.vy += v * ny; b.vx -= v * nx; b.vy -= v * ny; }
        }
        const dx = a.x - cx; const dy = a.y - cy;
        const q = Math.hypot(dx, dy);
        const wall = R - 7 - a.r;
        if (q > wall) {
          const nx = dx / q; const ny = dy / q;
          a.x = cx + nx * wall; a.y = cy + ny * wall;
          const v = a.vx * nx + a.vy * ny;
          if (v > 0) { a.vx -= 1.45 * v * nx; a.vy -= 1.45 * v * ny; }
        }
        const ground = cy + R * 0.72 - a.r;
        if (a.y > ground) { a.y = ground; if (a.vy > 0) a.vy *= -0.35; a.vx *= 0.97; }
      });
    }
  }

  // ---- paying out
  interface Payout { i: number; t: number; w: Win; burst: boolean }
  let act: Payout | null = null;
  let crank = 0; let crankTo = 0; let idle = 0; let kick = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number; a: number }[] = [];
  function finish() {
    if (!act) return;
    put(act.i);
    act = null;
    ticket.style.visibility = 'hidden';
    turn.setAttribute('aria-label', paid < count ? 'Turn the crank for the next prize' : 'Shake the machine');
  }
  function pay() {
    const stir = still ? 0 : 1;
    if (paid >= count) {
      kick = stir;
      balls.forEach((b) => { b.vx += (Math.random() - 0.5) * 700; b.vy -= 300 + Math.random() * 400; });
      return;
    }
    finish();
    const w = prizes[paid] ?? prizes[prizes.length - 1];
    act = { i: paid++, t: 0, w, burst: false };
    idle = 0;
    crankTo += TAU;
    balls.forEach((b) => { b.vx += (Math.random() - 0.5) * 560; b.vy -= 120 + Math.random() * 320; });
    ticket.className = `ticket ${w.kind}`;
    k.put(ticket, html`<b class="d">${w.value}</b><strong>${w.title}</strong><span>${w.note}${w.was ? `, ${w.was}` : ''}</span>`);
    k.fitLine(ticket.firstElementChild as HTMLElement, 16);
  }
  function burst(x: number, y: number, n: number) {
    if (still) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = 130 + Math.random() * 380;
      bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, life: 1, color: [accent, second, edge, light][i % 4], r: 5 + Math.random() * 6, a });
    }
  }
  k.on(turn, 'click', pay);
  k.on(cv, 'pointerdown', (e) => {
    if (act) { if (act.t < 0.9) act.t = 0.9; else finish(); return; }
    const b = cv.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    if (Math.hypot(x - cx, y - cy) > R) return;
    for (const q of balls) {
      const dx = q.x - x; const dy = q.y - y;
      const far = Math.hypot(dx, dy) || 1;
      if (far < R) { q.vx += (dx / far) * 500; q.vy += (dy / far) * 500 - 200; }
    }
  });

  // ---- drawing
  const line = (w = 4) => { g.lineWidth = w; g.strokeStyle = ink; g.lineJoin = 'round'; g.stroke(); };
  const disc = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const glint = (x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x, y, rx, ry, -0.7, 0, TAU); g.fillStyle = light; g.fill(); };
  function ball(b: Ball) {
    disc(b.x, b.y, b.r); g.fillStyle = b.color; g.fill();
    // Shade: what is left of the ball outside a lighter circle up and to the left
    g.save();
    g.clip();
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, TAU);
    g.arc(b.x - b.r * 0.22, b.y - b.r * 0.24, b.r, 0, TAU, true);
    g.fillStyle = k.fade(ink, 0.22);
    g.fill();
    g.restore();
    disc(b.x, b.y, b.r); line(3);
    if (b.star) {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const q = b.r * 0.62 * (i % 2 ? 0.46 : 1); g.lineTo(b.x + Math.sin(b.a + (i * Math.PI) / 5) * q, b.y - Math.cos(b.a + (i * Math.PI) / 5) * q); }
      g.closePath(); g.fillStyle = ink; g.fill();
    }
    glint(b.x - b.r * 0.4, b.y - b.r * 0.46, b.r * 0.22, b.r * 0.12);
  }
  function capsule(x: number, y: number, r: number, open: number, turned: number, top: string) {
    for (const s of [1, -1]) {
      g.save();
      g.translate(x, y);
      g.rotate(turned);
      g.translate(0, s * open * r * 2.4);
      g.rotate(s * open * 0.9);
      g.globalAlpha = 1 - clamp(open * 1.3 - 0.4);
      g.beginPath();
      g.arc(0, 0, r, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : TAU);
      g.closePath(); g.fillStyle = s > 0 ? light : top; g.fill(); line(5);
      if (s < 0) glint(-r * 0.45, -r * 0.5, r * 0.2, r * 0.1);
      g.restore();
    }
  }
  const slab = (x: number, y: number, w: number, h: number, r: number | number[], color: string) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = color; g.fill(); };

  k.loop((t, dt) => {
    const [w, h, p] = k.fit(cv);
    if (!w || !h) return;
    if (w !== W || h !== H) size(w, h);
    if (still && kept.size < count) { paid = count; prizes.forEach((_, i) => put(i)); turn.setAttribute('aria-label', 'Shake the machine'); }
    tumble(dt);
    crank += (crankTo - crank) * near(dt, 7);
    kick *= Math.exp(-dt * 6);
    if (act) {
      act.t += dt;
      if (act.t > 2.05) finish();
      // A record holds the stage longer than the rest.
      else if (act.t > 1.3 && act.t < 1.8 && act.w.kind !== 'record') act.t = 1.8;
    } else if (paid < count) { idle += dt; if (idle > (paid ? 0.22 : 0.8)) pay(); }

    g.setTransform(p, 0, 0, p, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.translate((act && act.t < 0.3 ? Math.sin(t * 90) * 2.5 : 0) + Math.sin(t * 80) * kick * 5, 0);
    // Cabinet
    const top = cy + R * 0.66;
    const bw = R * 0.98;
    g.beginPath(); g.ellipse(cx, base + 4, bw * 1.18, 11, 0, 0, TAU); g.fillStyle = ink; g.fill();
    g.beginPath();
    g.moveTo(cx - bw * 0.78, top);
    g.lineTo(cx + bw * 0.78, top);
    g.lineTo(cx + bw, base - 12);
    g.quadraticCurveTo(cx + bw, base, cx + bw - 14, base);
    g.lineTo(cx - bw + 14, base);
    g.quadraticCurveTo(cx - bw, base, cx - bw, base - 12);
    g.closePath();
    const cabinet = second;
    g.fillStyle = cabinet; g.fill();
    g.save();
    g.clip();
    g.fillStyle = c('cabinet-shade'); g.fillRect(cx + bw * 0.52, top, bw, base);
    g.fillStyle = c('cabinet-shine'); g.fillRect(cx - bw * 0.74, top, 7, base);
    g.restore();
    line(5);
    // Globe
    disc(cx, cy, R); g.fillStyle = c('globe'); g.fill();
    g.save();
    g.clip();
    disc(cx + R * 0.16, cy + R * 0.16, R); g.fillStyle = c('globe-shade'); g.fill();
    balls.forEach(ball);
    g.restore();
    disc(cx, cy, R); line(11); g.lineWidth = 5; g.strokeStyle = edge; g.stroke();
    g.lineWidth = R * 0.075; g.lineCap = 'round'; g.strokeStyle = k.fade(light, 0.6);
    g.beginPath(); g.arc(cx, cy, R * 0.83, 3.5, 4.4); g.stroke();
    g.beginPath(); g.arc(cx, cy, R * 0.83, 4.6, 4.72); g.stroke();
    slab(cx - bw * 0.84, top - 5, bw * 1.68, 19, 9, accent); line(5);
    slab(cx - R * 0.34, cy - R - 15, R * 0.68, 21, 9, second); line(5);
    // Crank and chute
    const ky = (cy + R * 0.84 + base) / 2;
    const kr = Math.max(14, Math.min(34, (base - top - 34) * 0.4));
    const pulse = paid < count && !act ? Math.sin(t * 9) * 2 : 0;
    g.save();
    g.translate(cx, ky);
    disc(0, 0, kr + 5); g.fillStyle = light; g.fill(); line(5);
    g.rotate(crank);
    slab(-kr + 3 - pulse, -9, kr * 2 - 6 + pulse * 2, 18, 9, accent); line(4);
    disc(0, 0, 6); g.fillStyle = ink; g.fill();
    g.restore();
    const hx = cx + bw * 0.64;
    const hy = base - 21;
    slab(hx - 21, hy - 17, 42, 34, [17, 17, 5, 5], ink);
    g.restore();

    if (act) {
      const q = act.t;
      const X = cx;
      const Y = cy + R * 0.1;
      const go = clamp((q - 0.22) / 0.4);
      const z = ease.inOut(go);
      const open = clamp((q - 0.78) / 0.34);
      if (open > 0) {
        g.save();
        g.globalAlpha = clamp(open * 2) * (1 - clamp((q - 1.8) / 0.25));
        g.translate(X, Y);
        g.rotate(t * 0.5);
        for (let i = 0; i < 14; i++) {
          g.rotate(Math.PI / 7);
          g.beginPath();
          g.moveTo(0, 0); g.lineTo(-17, -R * 1.75); g.lineTo(17, -R * 1.75);
          g.fillStyle = i % 2 ? accent : second;
          g.fill();
        }
        g.restore();
        if (!act.burst) { act.burst = true; burst(X, Y, act.w.kind === 'record' ? 46 : 22); ticket.style.visibility = 'visible'; ticket.style.top = `${Y - ticket.offsetHeight / 2}px`; }
      }
      if (q > 0.16 && open < 1) {
        capsule(hx + (X - hx) * z, hy + (Y - hy) * z - Math.sin(go * Math.PI) * 34, (13 + 45 * z) * (1 + 0.06 * Math.sin(q * 60) * clamp((q - 0.6) * 5)), open, (1 - z) * 7, act.w.kind === 'record' ? accent : colors[act.i % 5]);
      }
      if (open > 0) {
        const away = clamp((q - 1.85) / 0.2) ** 2;
        const s = shelf.children[act.i].getBoundingClientRect();
        const f = cv.getBoundingClientRect();
        const grow = ease.back(clamp(open * 1.05));
        ticket.style.transform = `translate(${((s.left + s.right) / 2 - f.left - X) * away}px,${((s.top + s.bottom) / 2 - f.top - Y) * away}px) scale(${grow * (1 - away * 0.72)}) rotate(${(1 - grow) * 12 - 2}deg)`;
      }
    }
    bits = bits.filter((b) => (b.life -= dt * 1.1) > 0);
    for (const b of bits) {
      b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.a + b.life * 9);
      g.fillStyle = b.color;
      g.fillRect(-b.r / 2, -b.r / 4, b.r, b.r / 2);
      g.restore();
    }
  });
};
