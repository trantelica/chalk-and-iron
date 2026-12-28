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
  const browser = await chromium.launch({ executablePath: process.env.FORM_BROWSER || undefined, args: ['--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [])] });
  const blank = async (viewport) => { const p = await browser.newPage({ viewport }); p.on('pageerror', (e) => { throw e; }); return p; };
  const page = await blank({ width: 1500, height: 900 });
  const open = async (page, query) => { await page.goto(`http://localhost:5198/tests/form/lab/?lift=${slug}&${query}`); await page.waitForSelector('body[data-ready=yes]'); };
  for (const show of ['sheet', 'grips', 'map', 'marks']) { await open(page, `show=${show}`); await page.screenshot({ path: join(folder, `${show}.png`), fullPage: true }); }
  // Frame by frame, so a slow computer cannot make a smooth lift look jerky.
  const film = async (name, query, reps) => {
    const page = await blank({ width: 480, height: 480 });
    const frames = mkdtempSync(join(tmpdir(), 'form-'));
    await open(page, `show=play&still=1&${query}`);
    const count = Math.round((await page.evaluate(() => window.repSeconds)) * reps * 20);
    for (let i = 0; i < count; i++) { await page.evaluate((t) => window.go(t), i / 20); await page.screenshot({ path: join(frames, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '20', '-i', join(frames, '%05d.jpg'), '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', join(folder, `${name}.mp4`)]);
    rmSync(frames, { recursive: true });
    await page.close();
  };
  const { views, moving } = await fingerprint(slug);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // Chance picks whether there is a planted fault, what it is and where, so that a reviewer cannot learn where to look.
  const fault = Math.random() < 0.3 ? null : { kind: pick(['stall', 'short', 'rush']), rep: pick([0, 1, 2, 3]), phase: pick(moving) };
  const [good, bad] = Math.random() < 0.5 ? ['recording-A', 'recording-B'] : ['recording-B', 'recording-A'];
  // Two lanes at a time: quicker, without crowding the computer.
  await Promise.all([
    (async () => { await film(good, 'view=Side', 4); await film(bad, fault ? `view=Side&fault=${fault.kind}&rep=${fault.rep}&phase=${fault.phase}` : 'view=Side', 4); })(),
    (async () => { for (const [view] of views) await film(`moving-${view.toLowerCase()}`, `view=${view}`, 1); await filmScreen(browser); })(),
  ]);
  await browser.close();
  const { views: _views, moving: _moving, ...seen } = await fingerprint(slug);
  writeFileSync(print, JSON.stringify(seen));
  const does = { stall: 'sinks back partway', short: 'stops short of the far end', rush: 'takes half the time, then waits' };
  const truth = fault ? `The planted fault is in ${bad}.mp4: rep ${fault.rep + 1} ${does[fault.kind]}${fault.kind === 'short' ? '' : ` (phase ${fault.phase + 1} of the rep)`}.` : 'This pair has no planted fault: the two recordings are the same.';
  writeFileSync(join(folder, 'do-not-send.txt'), `${truth}\n`);
  console.log(`${readdirSync(folder).join('\n')}\n\n${truth} Do not tell the reviewer that faults are planted, and do not send do-not-send.txt or fingerprint.json.`);
}

/** The app's own Show Me screen, as a phone shows it: each view for a rep, then down the page. Its clock stands still between frames, so the speed is true. */
async function filmScreen(browser) {
  const FPS = 15;
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 1.5 });
  page.on('pageerror', (e) => { throw e; });
  const url = `http://localhost:5198/tests/form/lab/screen.html?lift=${slug}`;
  await page.goto(url); // once at full speed, so that everything is ready to load
  await page.waitForSelector('.show-word');
  await page.clock.install({ time: 1_000_000 });
  await page.goto(url);
  await page.clock.pauseAt(100_000_000);
  while (!(await page.locator('.show-word').count())) { await page.clock.runFor(20); await new Promise((r) => setTimeout(r, 30)); }
  const frames = mkdtempSync(join(tmpdir(), 'form-'));
  let n = 0;
  const shoot = async (seconds) => {
    for (let i = 0; i < Math.round(seconds * FPS); i++) { await page.clock.runFor(Math.round(1000 / FPS)); await page.screenshot({ path: join(frames, `${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 }); }
  };
  const views = page.locator('.show-views button');
  for (let i = 0; i < await views.count(); i++) { await views.nth(i).click(); await shoot(4.7); }
  for (let i = 1; i <= 60; i++) { await page.locator('.sheet').evaluate((s, part) => { s.scrollTop = (s.scrollHeight - s.clientHeight) * part; }, i / 60); await shoot(1 / FPS); }
  await shoot(2);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, '%05d.jpg'), '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', join(folder, 'screen.mp4')]);
  rmSync(frames, { recursive: true });
}
