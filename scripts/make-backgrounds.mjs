// Draws the Steel plate background for the Chalk and Iron skin (spec Section 6):
// a tile that repeats, drawn once and kept in public/backgrounds/, so the app
// runs no live effect and costs no battery. The Chalkboard
// (public/backgrounds/chalkboard.webp) is a photo Nate chose on 10 Dec 2026 and
// is not drawn here. Run `node scripts/make-backgrounds.mjs` only to redraw the
// steel. Not part of the build or the tests.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const out = join(import.meta.dirname, '..', 'public', 'backgrounds');

const steel = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><rect width='96' height='96' fill='#1d2126'/>
<g fill='#fff' fill-opacity='.07' stroke='#000' stroke-opacity='.4' stroke-width='2' transform='scale(2)'>
<rect x='2' y='9.5' width='20' height='5' rx='2.5' transform='rotate(45 12 12)'/>
<rect x='26' y='33.5' width='20' height='5' rx='2.5' transform='rotate(45 36 36)'/>
<rect x='26' y='9.5' width='20' height='5' rx='2.5' transform='rotate(-45 36 12)'/>
<rect x='2' y='33.5' width='20' height='5' rx='2.5' transform='rotate(-45 12 36)'/></g></svg>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const [name, svg, w, h] of [['steel-plate.webp', steel, 96, 96]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<body style="margin:0"><img id="i" src="data:image/svg+xml;utf8,${encodeURIComponent(svg)}" width="${w}" height="${h}"></body>`);
  await page.waitForFunction(() => document.getElementById('i').complete);
  const data = await page.evaluate(async ([w, h]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(document.getElementById('i'), 0, 0);
    return c.toDataURL('image/webp', 0.8);
  }, [w, h]);
  writeFileSync(join(out, name), Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
console.log('Steel plate written to public/backgrounds/');
