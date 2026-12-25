// The Poster (Chalk and Iron): the workout as a wood-type bill. It slams in one
// cut at a time, then every line fills the width and stands as tall as what it
// moved. Tap a line for its sets.
import { fold, shortName, type SumExercise } from '@/rules/summary';
import { clamp, ease, html, near, type Html, type Scene } from './kit';

const GAP = 5;
const TOP = 10;
const FOOT = 34;
const OPEN = 172;

export const scene: Scene = (k) => {
  const { d, still, root } = k;
  const list = fold(d, 9);
  k.put(root, html`<div class="lines"></div><p class="print">${k.smallPrint}</p><div class="cut" aria-hidden="true"></div>`);
  const lines = k.$('.lines');
  const cut = k.$('.cut');

  // ---- wood type: a word stretched to fill a box exactly
  const ruler = k.pen(document.createElement('canvas'));
  ruler.font = `400 100px ${k.display}`;
  const cap = ruler.measureText('H').actualBoundingBoxAscent;
  /** How far a comma hangs below its line, as a share of the line's height. */
  const comma = ruler.measureText(',').actualBoundingBoxDescent / cap;
  function word(text: string, x: number, y: number, w: number, h: number, faint = false): Html {
    const m = ruler.measureText(text.toUpperCase());
    const left = -m.actualBoundingBoxLeft;
    const sx = w / Math.max(1, m.actualBoundingBoxRight - left);
    return html`<text font-size="100" transform="translate(${x - left * sx} ${y + h}) scale(${sx} ${h / cap})" opacity="${faint ? 0.62 : 1}">${text}</text>`;
  }
  // Long names are shortened first, so no letter is squeezed thinner than wood type goes.
  const say = (name: string) => shortName(name, 22);
  const amount = () => `${k.num(d.total)} ${k.counts}`;

  // ---- the poster
  interface Line { text: string; e: SumExercise | null; weight: number; el: HTMLElement; art: SVGElement; h: number; drop: number }
  let bill: Line[] = [];
  let open: number | null = null;
  const details = (e: SumExercise): Html => {
    const r = e.record ? k.record(e) : null;
    const note = r ? `${r.label}, ${r.was}` : e.stands ? 'Listed below, under Details' : e.up !== null && e.up > 0 ? 'More than last time' : e.first ? 'First time' : e.up === 0 ? 'Level with last time' : k.amountFull(e);
    return html`<em>${e.name}. ${note}</em>${e.sets.map((s) => html`<span>${k.set(s)}${s.warm ? ' warm-up' : ''}</span>`)}`;
  };
  function build() {
    const sum = list.reduce((a, e) => a + e.size, 0) || 1;
    const rows: { text: string; e: SumExercise | null; weight: number }[] = [
      { text: say(d.name), e: null, weight: 0.2 }, { text: amount(), e: null, weight: 0.3 },
      ...list.map((e) => ({ text: say(e.name), e, weight: 0.12 + 0.56 * (e.size / sum) })),
    ];
    k.put(lines, html`${rows.map((l) => (l.e
      ? html`<button type="button" class="line ${l.e.record ? 'hot' : ''}" aria-expanded="false" aria-label="${l.e.name}"><svg aria-hidden="true"></svg><span class="facts">${details(l.e)}</span></button>`
      : html`<div class="line"><svg aria-hidden="true"></svg></div>`))}`);
    bill = rows.map((l, i) => { const el = lines.children[i] as HTMLElement; return { ...l, el, art: el.firstElementChild as SVGElement, h: 0, drop: 0 }; });
    open = null;
  }
  let W = 0;
  let H = 0;
  /** Moves every line toward where it belongs; `dt` 0 puts it there at once. */
  function place(dt: number) {
    const room = H - TOP - FOOT - GAP * (bill.length - 1);
    const weights = bill.map((l, i) => l.weight * (open === null || i === open ? 1 : 0.55));
    const fixed = open === null ? 0 : OPEN;
    const sum = weights.reduce((a, b, i) => a + (i === open ? 0 : b), 0);
    // The number needs room below it for its comma's tail.
    const hang = bill[1].text.includes(',') ? comma : 0;
    const each = (room - fixed) / (sum + weights[1] * hang);
    const pace = dt ? near(dt, 13) : 1;
    let y = TOP;
    bill.forEach((l, i) => {
      l.h += ((i === open ? fixed : weights[i] * each) - l.h) * pace;
      l.drop += ((i === open ? 82 : 0) - l.drop) * pace;
      const pad = l.e?.record ? Math.min(7, l.h * 0.14) : 1;
      l.el.style.transform = `translateY(${y}px)`;
      l.el.style.height = `${l.h}px`;
      k.put(l.art, word(l.text, 14, pad, W - 28, Math.max(8, l.h - pad * 2 - l.drop)));
      y += l.h + GAP + (i === 1 ? l.h * hang : 0);
    });
  }

  // ---- the cuts: the name, the number, then each record beside the one it beat
  interface Cut { lasts: number; back: string; ink: string; draw: (u: number) => Html }
  const M = 16;
  const cuts: Cut[] = [
    {
      lasts: 0.62, back: 'text', ink: 'on-selected', draw: () => {
        const words = say(d.name).split(/\s+/).slice(0, 4);
        const h = (H - 20 * (words.length + 1)) / words.length;
        return html`${words.map((w, i) => word(w, M, 20 + i * (h + 20), W - 2 * M, h))}`;
      },
    },
    {
      lasts: 1.15, back: 'background', ink: 'text', draw: (u) => {
        const h = H * 0.6;
        const what = d.measure === 'weight' ? `${k.unit === 'kg' ? 'kilograms' : 'pounds'} moved` : d.measure === 'reps' ? 'reps done' : 'minutes moving';
        return html`${word(k.num(d.total * ease.expo(Math.min(1, u * 1.25))), M, 22, W - 2 * M, h)}${word(what, M, h * 1.2 + 34, W - 2 * M, H - h * 1.2 - 54)}`;
      },
    },
    ...d.records.slice(0, 4).map((e, i): Cut => {
      return {
        lasts: Math.max(0.72, 1 - i * 0.1), back: i % 2 ? 'background' : 'accent', ink: i % 2 ? 'accent' : 'on-accent', draw: (u) => {
          const r = k.record(e);
          const h1 = H * 0.2;
          const h2 = H * 0.52;
          const y = h1 + h2 + 54;
          const h3 = H - y - 22;
          const strike = clamp((u - 0.28) * 5);
          return html`${word(say(e.name), M, 20, W - 2 * M, h1)}${word(`${r.big} ${r.small}`.trim(), M, h1 + 38, W - 2 * M, h2)}${word(r.was, M, y, W - 2 * M, h3, true)}
            ${e.record!.record!.was === null ? null : html`<line x1="10" x2="${10 + (W - 20) * ease.out(strike)}" y1="${y + h3 * 0.55}" y2="${y + h3 * 0.45}" stroke-width="${Math.max(9, h3 * 0.13)}"/>`}`;
        },
      };
    }),
  ];
  let sum = 0;
  const starts = cuts.map((c) => { const at = sum; sum += c.lasts; return at; });

  let skip = still ? 99 : 0;
  let on = -1;
  let live = false;
  let busy = 1;
  k.on(root, 'pointerdown', () => { if (!live) skip = 99; });
  k.on(lines, 'click', (e) => {
    const b = (e.target as Element).closest('button');
    if (!live || !b) return;
    const i = bill.findIndex((l) => l.el === b);
    open = open === i ? null : i;
    bill.forEach((l, j) => { l.el.classList.toggle('open', j === open); if (l.e) l.el.setAttribute('aria-expanded', String(j === open)); });
    busy = 1;
  });
  k.words(() => { build(); if (W) place(0); busy = 1; });
  k.loop((t, dt) => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (w !== W || h !== H) { W = w; H = h; busy = 1; place(0); }
    const at = Math.max(0, t - 0.12) + skip;
    const i = at < sum ? starts.findLastIndex((s) => s <= at) : -1;
    if (i >= 0) {
      const c = cuts[i];
      const u = (at - starts[i]) / c.lasts;
      if (i !== on) { on = i; cut.style.background = c.back === 'background' ? 'var(--sum-night)' : `var(--${c.back})`; cut.style.color = `var(--${c.ink})`; }
      // Each cut lands oversized and stamps down in a few frames.
      const scale = 1 + 0.22 * Math.max(0, 1 - (u * c.lasts) / 0.085);
      k.put(cut, html`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="transform:scale(${scale})">${c.draw(u)}</svg>`);
      return;
    }
    if (!live) { live = true; cut.remove(); if (!still) bill.forEach((l) => { l.h = 0; }); busy = 1.2; }
    if (busy > 0) { busy -= dt; place(still ? 0 : dt); }
  });
};
