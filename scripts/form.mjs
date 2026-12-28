// The tool for building a form demo (docs/FORM_DEMOS.md). Run it as:
//   npm run form -- lab                      the drawing page, at http://localhost:5199/tests/form/lab/
//   npm run form -- measure <slug>           every number, and what is outside its limit
//   npm run form -- packet <slug> <folder>   the pictures, recordings and numbers for its review
//   npm run form -- reviewed <slug> <folder> files the packet's fingerprint, once the reviewer has judged that packet
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const root = join(import.meta.dirname, '..');
const [command, slug, folder] = process.argv.slice(2);
const usage = readFileSync(import.meta.filename, 'utf8').split('\n').slice(0, 5).map((l) => l.replace(/^\/\/ ?/, '')).join('\n');
if (!['lab', 'measure', 'packet', 'reviewed'].includes(command) || (command !== 'lab' && !slug) || (['packet', 'reviewed'].includes(command) && !folder)) { console.error(usage); process.exit(1); }

const server = await createServer({ configFile: join(root, 'tests/form/lab/vite.config.ts'), logLevel: 'warn', ...(command === 'lab' ? {} : { server: { port: 5198 } }) });
if (command === 'lab') {
  await server.listen();
  server.printUrls();
} else {
  try { await run(); } finally { await server.close(); }
}

async function run() {
  const { report, fingerprint } = await server.ssrLoadModule('/tests/form/report.ts');
  if (command === 'measure') return console.log((await report(slug)).text);
  const print = join(folder, 'fingerprint.json');
  if (command === 'reviewed') {
    const seen = JSON.parse(readFileSync(print, 'utf8'));
    if (seen.slug !== slug) throw new Error(`${folder} holds the packet for ${seen.slug}`);
    mkdirSync(join(root, 'data/form-reviews/motion'), { recursive: true });
    writeFileSync(join(root, `data/form-reviews/motion/${slug}.json`), `${JSON.stringify(seen.motion)}\n`);
    return console.log(`The reviewed drawing is on file. Put this in the record's review.words:\n${seen.words}`);
  }
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'numbers.txt'), (await report(slug)).text);
  await server.listen();
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.FORM_BROWSER || undefined, args: ['--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  page.on('pageerror', (e) => { throw e; });
  const open = async (query) => { await page.goto(`http://localhost:5198/tests/form/lab/?lift=${slug}&${query}`); await page.waitForSelector('body[data-ready=yes]'); };
  for (const show of ['sheet', 'grips', 'map']) { await open(`show=${show}`); await page.screenshot({ path: join(folder, `${show}.png`), fullPage: true }); }
  // Frame by frame, so a slow computer cannot make a smooth lift look jerky.
  const film = async (name, query, reps) => {
    const frames = mkdtempSync(join(tmpdir(), 'form-'));
    await open(`show=play&still=1&${query}`);
    const count = Math.round((await page.evaluate(() => window.repSeconds)) * reps * 20);
    for (let i = 0; i < count; i++) { await page.evaluate((t) => window.go(t), i / 20); await page.screenshot({ path: join(frames, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '20', '-i', join(frames, '%05d.jpg'), '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', join(folder, `${name}.mp4`)]);
    rmSync(frames, { recursive: true });
  };
  await page.setViewportSize({ width: 480, height: 480 });
  for (const [view] of (await fingerprint(slug)).views) await film(`moving-${view.toLowerCase()}`, `view=${view}`, 1);
  await film('four-reps', 'view=Side', 4);
  await film('four-reps-planted-fault', 'view=Side&fault=stall', 4);
  await browser.close();
  const { views: _views, ...seen } = await fingerprint(slug);
  writeFileSync(print, JSON.stringify(seen));
  console.log(`${readdirSync(folder).join('\n')}\n\nIn four-reps-planted-fault.mp4 the third rep sinks back partway. Do not tell the reviewer.`);
}
