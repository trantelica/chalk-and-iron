// The tool for building a form demo (docs/FORM_DEMOS.md). Run it as:
//   npm run form -- lab                      the drawing page, at http://localhost:5199/tests/form/lab/
//   npm run form -- measure <slug>           every number, and what is outside its limit
//   npm run form -- packet <slug> <folder>   the pictures, recordings and numbers for its review
//   npm run form -- reviewed <slug> <folder> files the packet's fingerprint, once the reviewer has judged that packet
//   npm run form -- lesson <slug> <folder>   the same packet for its guided lesson; `reviewed` then files the lesson
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const root = join(import.meta.dirname, '..');
const [command, slug, folder] = process.argv.slice(2);
const usage = readFileSync(import.meta.filename, 'utf8').split('\n').slice(0, 6).map((l) => l.replace(/^\/\/ ?/, '')).join('\n');
if (!['lab', 'measure', 'packet', 'reviewed', 'lesson'].includes(command) || (command !== 'lab' && !slug) || (['packet', 'reviewed', 'lesson'].includes(command) && !folder)) { console.error(usage); process.exit(1); }

// Another port lets two packets be made at the same time.
const PORT = Number(process.env.FORM_PORT ?? 5198);
const server = await createServer({ configFile: join(root, 'tests/form/lab/vite.config.ts'), logLevel: 'warn', ...(command === 'lab' ? {} : { server: { port: PORT } }) });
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
    const files = join(root, 'data/form-reviews', seen.lesson ? 'lessons/motion' : 'motion');
    mkdirSync(files, { recursive: true });
    writeFileSync(join(files, `${slug}.json`), `${JSON.stringify(seen.motion)}\n`);
    return console.log(`The reviewed drawing is on file. Put this in the record's review.words:\n${seen.words}`);
  }
  mkdirSync(folder, { recursive: true });
  if (command === 'lesson') return lessonPacket(print);
  writeFileSync(join(folder, 'numbers.txt'), (await report(slug)).text);
  await server.listen();
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.FORM_BROWSER || undefined, args: ['--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [])] });
  const blank = async (viewport) => { const p = await browser.newPage({ viewport }); p.on('pageerror', (e) => { throw e; }); return p; };
  const page = await blank({ width: 1500, height: 900 });
  const open = async (page, query) => { await page.goto(`http://localhost:${PORT}/tests/form/lab/?lift=${slug}&${query}`); await page.waitForSelector('body[data-ready=yes]'); };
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

/** Every step of the guided lesson on the real screen: a still of each, the whole of it at true speed, and a second recording that may hold a planted fault. */
async function lessonPacket(print) {
  const { LESSONS } = await server.ssrLoadModule('/src/form/lessons/index.ts');
  const { lessonProblems, lessonWords, lessonMotion } = await server.ssrLoadModule('/tests/form/lesson-record.ts');
  const { faultsOf, filmed } = await server.ssrLoadModule('/tests/form/lesson-faults.ts');
  if (!LESSONS[slug]) throw new Error(`${slug} has no lesson`);
  const { lesson } = await LESSONS[slug].load();
  const problems = lessonProblems(lesson);
  if (problems.length) throw new Error(problems.join('\n'));
  writeFileSync(join(folder, 'words.txt'), lesson.steps.map((s, i) => `${i + 1}. ${s.title} (${s.seconds.toFixed(1)} s)\n${s.text}\n`).join('\n'));
  await server.listen();
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env.FORM_BROWSER || undefined, args: ['--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [])] });
  const FPS = 12;
  const screen = async (options) => { const p = await (await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 1.5, ...options })).newPage(); p.on('pageerror', (e) => { throw e; }); return p; };
  const url = (step, fault) => `http://localhost:${PORT}/tests/form/lab/screen.html?lift=${slug}&lesson=${step}${fault ? `&fault=${fault}` : ''}`;
  const ready = '.lesson-stage canvas';
  const stills = await screen({ reducedMotion: 'reduce' });
  await stills.goto(url(1));
  await stills.waitForSelector(ready);
  for (let i = 0; i < lesson.steps.length; i++) {
    await stills.waitForTimeout(150);
    await stills.screenshot({ path: join(folder, `step-${String(i + 1).padStart(2, '0')}.png`) });
    if (i < lesson.steps.length - 1) await stills.getByRole('button', { name: 'Next', exact: true }).click();
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', join(folder, 'step-%02d.png'), '-vf', `tile=4x${Math.ceil(lesson.steps.length / 4)}`, '-frames:v', '1', join(folder, 'steps.png')]);
  // Three steps to a lane, two lanes at a time. Each lane begins on the step before and presses Next, so every change of view is in the film.
  const film = async (name, from, to, fault) => {
    const frames = mkdtempSync(join(tmpdir(), 'form-'));
    const lane = async (a, b) => {
      const p = await screen({});
      await p.goto(url(Math.max(1, a), fault));
      await p.waitForSelector(ready);
      await p.clock.install({ time: 1_000_000 });
      await p.goto(url(Math.max(1, a), fault));
      await p.evaluate(() => sessionStorage.clear());
      await p.goto(url(Math.max(1, a), fault));
      await p.clock.pauseAt(100_000_000);
      while (!(await p.locator(ready).count())) { await p.clock.runFor(20); await new Promise((r) => setTimeout(r, 20)); }
      await p.clock.runFor(100); // the first picture is drawn, so Next turns away from the step's own view
      if (a > 0) await p.getByRole('button', { name: 'Next', exact: true }).click();
      const seconds = lesson.steps.slice(a, b).reduce((sum, s) => sum + s.seconds + 0.9, a > 0 ? 0 : -0.9);
      for (let n = 0; n < Math.round(seconds * FPS); n++) { await p.clock.runFor(1000 / FPS); await p.screenshot({ path: join(frames, `${String(a).padStart(2, '0')}-${String(n).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
      await p.close();
    };
    const lanes = [];
    for (let a = from; a < to; a += 3) lanes.push([a, Math.min(to, a + 3)]);
    await Promise.all([0, 1].map(async (odd) => { for (let i = odd; i < lanes.length; i += 2) await lane(...lanes[i]); }));
    const list = join(frames, 'list.txt');
    writeFileSync(list, readdirSync(frames).filter((x) => x.endsWith('.jpg')).sort().map((x) => `file '${x}'\nduration ${1 / FPS}`).join('\n'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-r', String(FPS), '-pix_fmt', 'yuv420p', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', join(folder, `${name}.mp4`)]);
    rmSync(frames, { recursive: true });
  };
  await film('lesson', 0, lesson.steps.length);
  // As for a lift: chance picks whether there is a fault and which, and the same stretch is filmed twice.
  const FAULTS = faultsOf(lesson);
  const fault = Math.random() < 0.3 ? null : FAULTS[Math.floor(Math.random() * FAULTS.length)];
  const [good, bad] = Math.random() < 0.5 ? ['recording-A', 'recording-B'] : ['recording-B', 'recording-A'];
  await film(good, ...filmed(lesson));
  await film(bad, ...filmed(lesson), fault);
  await browser.close();
  writeFileSync(print, JSON.stringify({ slug, lesson: true, words: lessonWords(lesson), motion: lessonMotion(lesson) }));
  const truth = fault ? `The planted fault is in ${bad}.mp4: ${fault} (tests/form/lesson-faults.ts).` : 'This pair has no planted fault: the two recordings are the same.';
  writeFileSync(join(folder, 'do-not-send.txt'), `${truth}\n`);
  console.log(`${readdirSync(folder).join('\n')}\n\n${truth} Do not tell the reviewer that faults are planted, and do not send do-not-send.txt or fingerprint.json.`);
}

/** The app's own Show Me screen, as a phone shows it: each view for a rep, then down the page. Its clock stands still between frames, so the speed is true. */
async function filmScreen(browser) {
  const FPS = 15;
  const page = await browser.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 1.5 });
  page.on('pageerror', (e) => { throw e; });
  const url = `http://localhost:${PORT}/tests/form/lab/screen.html?lift=${slug}`;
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
