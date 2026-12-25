// The Ribbon (Liquid Color): the workout as one length of silk. Left to right
// is time, and it swells where the most was moved. Run a finger along it for
// the set underneath.
import { timeText } from '@/rules/cardio';
import { fold, headline, weightNumber, type SumSet } from '@/rules/summary';
import { TAU, clamp, ease, html, near, type Scene } from './kit';

/** Points along the silk. */
const M = 110;
const THREADS = 58;

export const scene: Scene = (k) => {
  const { d, still } = k;
  const S = d.sets;
  const N = S.length;
  const list = fold(d, 6);
  k.put(k.root, html`
    <div class="top"><div class="d title">${d.name}</div><div class="d total"></div><p></p></div>
    <div class="silk" role="slider" tabindex="0" aria-label="Move through your workout" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="0"><canvas class="cv" aria-hidden="true"></canvas><div class="ends" aria-hidden="true"><span>Start</span><span>Finish</span></div></div>
    <div class="list"></div><p class="print">${k.smallPrint}</p>`);
  const cv = k.$<HTMLCanvasElement>('.cv');
  const g = k.pen(cv);
  const silk = k.$('.silk');
  const rows = k.$('.list');
  const total = k.$('.total');
  const words = k.$('.top p');
  const light = k.color('white');
  const lensColor = k.fade(k.color('lens'), 0.8);

  // ---- the shape of the silk
  const most = Math.max(...S.map((s) => s.size)) || 1;
  const weight = S.map((s) => (s.warm ? 0.3 : 0.34 + (0.66 * s.size) / most));
  const X = S.map((s) => 0.06 + 0.88 * s.at);
  // A few sets make broad waves, many make fine ones.
  const wide = clamp(0.34 / N, 0.036, 0.09);
  const swell = Array.from({ length: M }, (_, i) => {
    const x = i / (M - 1);
    const a = X.reduce((m, q, j) => Math.max(m, weight[j] * Math.exp(-(((x - q) / wide) ** 2))), 0);
    return (0.13 + 0.87 * a) * Math.min(1, x * 9, (1 - x) * 9);
  });
  for (let z = 0; z < 2; z++) for (let i = 1; i < M - 1; i++) swell[i] = (swell[i - 1] + 2 * swell[i] + swell[i + 1]) / 4;

  // ---- words: with no finger on it, the totals; with one, the set under it
  let live = still;
  let run = 0;
  let current: number | null = null;
  let to: number | null = null;
  const number = (v: number) => k.put(total, html`${k.num(v)}<small>${k.counts}</small>`);
  function big(s: SumSet) {
    if (s.log.cardio) return html`${timeText(s.log.cardio.seconds)}`;
    return d.exercises[s.ex].measure === 'reps' && (s.log.lb === null || s.log.enteredUnit === 'bw') ? html`${s.log.reps}<small>reps</small>` : html`${weightNumber(s.log, k.unit)}<small>${k.unit}</small> × ${s.log.reps}`;
  }
  function show(i: number | null) {
    current = i;
    const s = i === null ? null : S[i];
    const key = s ? d.exercises[s.ex].key : null;
    [...rows.children].forEach((b, j) => b.classList.toggle('on', list[j].key === key));
    silk.setAttribute('aria-valuenow', String(i === null ? 0 : i + 1));
    if (!s) {
      silk.setAttribute('aria-valuetext', 'Whole workout');
      number(live ? d.total : run);
      const note = d.records.length ? headline(d) : d.full && !d.first ? 'Every set done' : null;
      k.put(words, html`${k.lastLine}${note && html`<br><b>${note}</b>`}`);
    } else {
      const e = d.exercises[s.ex];
      const r = s.record ? k.record(e, s) : null;
      silk.setAttribute('aria-valuetext', `${e.name}, ${k.set(s)}`);
      k.put(total, big(s));
      k.put(words, html`${e.name}, set ${s.n}<br><b>${r ? `${r.label}, ${r.was}` : s.warm ? 'Warm-up' : e.measure === 'time' ? 'Cardio' : e.measure === 'reps' ? (e.assisted ? 'Assisted' : 'Bodyweight') : `${k.num(s.amount)} ${k.unit} moved`}</b>`);
    }
    k.fitLine(total, 30);
  }
  k.words(() => {
    k.put(rows, html`${list.map((e) => {
      const r = e.record ? k.record(e) : null;
      const s = e.record ?? e.sets.reduce<SumSet | null>((a, q) => (a && a.amount > q.amount ? a : q), null);
      return html`<button type="button" class="${r ? 'hot' : ''}" data-set="${s ? S.indexOf(s) : -1}"><span>${e.short}</span><b>${r ? `${r.big} ${r.small}` : k.amount(e)}</b></button>`;
    })}`);
    show(current);
  });
  k.fitLine(k.$('.title'), 20);

  const closest = (x: number) => X.reduce((a, q, i) => (Math.abs(q - x) < Math.abs(X[a] - x) ? i : a), 0);
  function seek(e: PointerEvent) {
    live = true;
    const b = silk.getBoundingClientRect();
    to = clamp((e.clientX - b.left) / b.width, 0.03, 0.97);
    const i = closest(to);
    if (i !== current) show(i);
  }
  let dragging = false;
  k.on(silk, 'pointerdown', (e) => { dragging = true; silk.setPointerCapture(e.pointerId); seek(e); });
  k.on(silk, 'pointermove', (e) => { if (dragging) seek(e); });
  k.on(silk, 'pointerup', () => { dragging = false; to = current === null ? null : X[current]; });
  k.on(silk, 'pointercancel', () => { dragging = false; });
  k.on(silk, 'keydown', (e) => {
    if (e.key === 'Escape') { live = true; to = null; show(null); return; }
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    live = true;
    const i = clamp((current ?? (by > 0 ? -1 : N)) + by, 0, N - 1);
    to = X[i];
    show(i);
  });
  k.on(rows, 'click', (e) => {
    const i = Number((e.target as Element).closest('button')?.dataset.set ?? -1);
    if (i < 0) return;
    live = true;
    if (current === i) { to = null; show(null); } else { to = X[i]; show(i); }
  });

  // ---- drawing
  let W = 0; let H = 0;
  let u = 0; let told = -1; let lens = 0;
  let lensAt: number | null = null;
  let ink: CanvasGradient;
  const sparks: { i: number; x: number; y: number; vx: number; vy: number; life: number }[] = [];
  const middle = (x: number, t: number) => H * 0.47 + Math.sin(x * 5.2 + t * 0.34) * H * 0.07 + Math.sin(x * 2.3 - t * 0.2) * H * 0.045;
  const grow = (x: number) => (live ? 1 : ease.back(clamp((u - x) * 7)));
  /** Two edges twist round each other; every thread `j` (0 to 1) lies between them. */
  function thread(j: number, t: number, i: number) {
    const x = i / (M - 1);
    const a = swell[i] * H * 0.43 * (0.3 + 0.7 * grow(x));
    const e1 = Math.sin(x * 7.4 + t * 0.55);
    const e2 = Math.sin(x * 5.1 - t * 0.42 + 2.1);
    return middle(x, t) + a * (e1 * (1 - j) + e2 * j) * 0.72 + a * (j - 0.5) * 0.95;
  }
  const pointAt = (x: number) => Math.min(M - 1, Math.round(x * (M - 1)));
  const dot = (x: number, y: number, r: number, fill: string | CanvasGradient) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };

  k.loop((t, dt) => {
    if (!live) {
      const q = clamp((t - 0.35) / 3.7);
      u = q * 1.16;
      if (q >= 1) { live = true; show(null); }
      else {
        const i = X.filter((x) => x <= u).length - 1;
        if (i !== told) {
          told = i;
          run = S.slice(0, i + 1).reduce((a, s) => a + s.size, 0);
          number(run);
          const s = S[i];
          const e = d.exercises[s.ex];
          k.put(words, html`${e.name}, ${k.set(s)}<br><b>${s.record ? s.record.label : ''}</b>`);
          if (s.record) for (let j = 0; j < 26; j++) { const a = Math.random() * TAU; const v = 20 + Math.random() * 130; sparks.push({ i, x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 }); }
        }
      }
    }
    const [w, h, p] = k.fit(cv);
    if (!w || !h) return;
    if (w !== W || h !== H) {
      W = w; H = h;
      ink = g.createLinearGradient(0, 0, W, 0);
      [1, 2, 3, 4, 5].forEach((i) => ink.addColorStop((i - 1) / 4, k.color(`silk-${i}`)));
    }
    lens += ((to === null ? 0 : 1) - lens) * near(dt, 10);
    if (to !== null) lensAt = lensAt === null || still ? to : lensAt + (to - lensAt) * near(dt, 16);
    g.setTransform(p, 0, 0, p, 0, 0);
    g.clearRect(0, 0, W, H);
    const tt = still ? 4 : t;
    const end = Math.ceil(clamp(live ? 1 : u) * (M - 1));
    if (end < 2) return;
    const px = (i: number) => (i / (M - 1)) * W;

    // The body of the silk, then the threads that catch the light
    g.beginPath();
    for (let i = 0; i <= end; i++) g.lineTo(px(i), thread(0, tt, i));
    for (let i = end; i >= 0; i--) g.lineTo(px(i), thread(1, tt, i));
    g.closePath();
    g.fillStyle = ink;
    g.globalAlpha = 0.3;
    g.fill();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = ink;
    for (let n = 0; n <= THREADS; n++) {
      const j = n / THREADS;
      const edge = n === 0 || n === THREADS;
      const shine = 0.5 + 0.5 * Math.sin(j * 9 + tt * 0.7);
      g.globalAlpha = edge ? 0.9 : 0.1 + 0.34 * shine * shine;
      g.lineWidth = edge ? 1.6 : 1;
      g.beginPath();
      for (let i = 0; i <= end; i++) g.lineTo(px(i), thread(j, tt, i));
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    // A pearl for every set, and a lit one for a record
    S.forEach((s, i) => {
      if (X[i] > (live ? 1 : u)) return;
      const x = X[i] * W;
      const y = thread(0.5, tt, pointAt(X[i]));
      if (!s.record) { dot(x, y, 2.6, k.fade(light, 0.8)); return; }
      const r = 7 + Math.sin(tt * 2 + i) * 0.8;
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 4.2);
      glow.addColorStop(0, k.fade(light, 0.87));
      glow.addColorStop(0.25, k.fade(light, 0.4));
      glow.addColorStop(1, k.fade(light, 0));
      dot(x, y, r * 4.2, glow);
      dot(x, y, r, light);
    });
    for (let i = sparks.length; i--;) {
      const s = sparks[i];
      if ((s.life -= dt * 1.1) <= 0) { sparks.splice(i, 1); continue; }
      s.vx *= 0.97; s.vy *= 0.97;
      s.x += s.vx * dt; s.y += s.vy * dt;
      g.globalAlpha = s.life;
      dot(X[s.i] * W + s.x, thread(0.5, tt, pointAt(X[s.i])) + s.y, 1.8, light);
    }
    g.globalAlpha = 1;

    // The lens: the silk close up, where the finger is
    if (lens < 0.02 || lensAt === null) return;
    const x = lensAt * W;
    const c = pointAt(lensAt);
    const y = thread(0.5, tt, c);
    const r = 40 * ease.out(clamp(lens));
    g.globalAlpha = lens;
    g.fillStyle = k.fade(light, 0.53);
    g.fillRect(x - 0.75, 0, 1.5, Math.max(0, y - r));
    g.fillRect(x - 0.75, y + r, 1.5, Math.max(0, H - 24 - y - r));
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.clip();
    g.fillStyle = lensColor;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.translate(x, y);
    g.scale(1.7, 1.7);
    g.translate(-x, -y);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = ink;
    g.globalAlpha = lens * 0.75;
    g.lineWidth = 0.9;
    for (let n = 0; n <= THREADS; n += 2) {
      g.beginPath();
      for (let i = Math.max(0, c - 9); i <= Math.min(M - 1, c + 9); i++) g.lineTo(px(i), thread(n / THREADS, tt, i));
      g.stroke();
    }
    g.restore();
    g.strokeStyle = light;
    g.globalAlpha = lens;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    g.globalAlpha = lens * 0.8;
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(x, y, Math.max(0, r - 6), 3.6, 4.5);
    g.stroke();
    g.globalAlpha = 1;
    dot(x, y, S[closest(lensAt)].record ? 8 : 4.5, light);
  });
};
