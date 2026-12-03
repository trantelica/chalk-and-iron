// Draws the two pre-rendered backgrounds for the Chalk and Iron skin
// (spec Section 6): Steel plate (a tile that repeats) and Chalkboard (one tall
// picture). They are pictures, drawn once and kept in public/backgrounds/, so
// the app runs no live effect and costs no battery. Run `node scripts/make-backgrounds.mjs`
// only to redraw them. Not part of the build or the tests.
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

const board = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='1720'><rect width='100%' height='100%' fill='#222b2a'/>
<filter id='a'><feTurbulence type='fractalNoise' baseFrequency='.002 .008' numOctaves='3' seed='7'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 .9 0 0 0 -.3'/></filter>
<filter id='b'><feTurbulence type='fractalNoise' baseFrequency='.006' numOctaves='2' seed='21'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 .9 0 0 -.38'/></filter>
<rect width='100%' height='100%' filter='url(#a)' opacity='.4'/><rect width='100%' height='100%' filter='url(#b)' opacity='.35'/></svg>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const [name, svg, w, h] of [['steel-plate.webp', steel, 96, 96], ['chalkboard.webp', board, 800, 1720]]) {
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
console.log('Backgrounds written to public/backgrounds/');
