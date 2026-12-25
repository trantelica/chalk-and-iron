// Celebrations (spec Section 6) in a real browser against Supabase's local
// version: a smoke cloud on a logged set, the crack-and-shake record card, the finished
// workout in the user's own skin; never blocking input, never the same twice in a row,
// and the reduced-motion forms (acceptance test: "With reduced motion on, no
// dust or shake plays"). How it looks and feels stays on the iPhone checklist.
import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

// When one fails, print what the screen said, so the run's log shows why.
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(`--- ${info.title}\n` + (await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'no screen')).slice(0, 1500));
});

async function sql(text: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await c.connect();
  try { await c.query(text, params); } finally { await c.end(); }
}

async function register(page: Page, name: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  const code = randomBytes(24).toString('hex');
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', $2)`, [code, name]);
  await page.goto(`/register#code=${code}`);
  await page.getByLabel('Email').fill(`cel${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
}

/** The test browser's clock can be moved on a day, so an earlier workout counts as history. */
async function movableClock(page: Page) {
  await page.addInitScript(() => {
    const Real = Date;
    const off = () => { try { return Number(localStorage.getItem('test-day-offset') ?? 0); } catch { return 0; } };
    class Moved extends Real {
      constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(Real.now() + off()); }
      static now() { return Real.now() + off(); }
    }
    window.Date = Moved as unknown as DateConstructor;
  });
}
const moveDays = (page: Page, n: number) => page.evaluate((d) => localStorage.setItem('test-day-offset', String(d * 86400000)), n);

async function startCurl(page: Page) {
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
}

/** Opens the full workout, then confirms Finish workout in its sheet. */
async function finishWorkout(page: Page) {
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).last().click();
}

const logSet = (page: Page) => page.getByRole('button', { name: 'Log set' }).click();

/** An earlier workout that holds 50 lb for 8, so a heavier set on a later day is a record. */
async function earlierWorkout(page: Page) {
  await movableClock(page);
  await page.goto('/app');
  await startCurl(page);
  await page.getByLabel('Weight in lb').fill('50');
  await page.getByLabel('Reps').fill('8');
  await logSet(page);
  await moveDays(page, 2);
}

test('a logged set puffs a big dense smoke cloud with no round balls from the main button, and the next puff differs in size', async ({ page }) => {
  await register(page, 'Dust Dana');
  await startCurl(page);
  await page.getByRole('button', { name: 'Add a set' }).click(); // plenty of sets to log; the + Set button hides while typing
  await page.getByRole('button', { name: 'Add a set' }).click();
  const sizes: string[] = [];
  for (let i = 0; i < 3; i++) {
    await page.getByLabel('Weight in lb').fill('40'); // each round starts a fresh entry
    await page.getByLabel('Reps').fill('8');
    await logSet(page);
    const puff = page.getByTestId('dust-puff');
    await expect(puff).toHaveCount(1);
    sizes.push((await puff.getAttribute('data-variant')) ?? '');
    expect(await page.locator('.dust-wisp').count()).toBeGreaterThanOrEqual(10);
    expect(await page.locator('.dust-blob').count()).toBe(0); // the old round balls are gone
    // Each wisp is a big soft blur with no round edge; none is a ball.
    const looks = await page.locator('.dust-wisp').evaluateAll((els) => els.map((el) => { const s = getComputedStyle(el); return { radius: s.borderTopLeftRadius, blur: s.filter, w: parseFloat(s.width) }; }));
    for (const l of looks) { expect(l.radius).toBe('0px'); expect(l.blur).toContain('blur'); expect(l.w).toBeGreaterThanOrEqual(70); }
    expect(await page.locator('.dust-specks').count()).toBe(1);
    expect(await puff.evaluate((el) => el.querySelectorAll('*').length)).toBeLessThanOrEqual(24); // cheap: wisps plus one layer of specks, not hundreds of nodes
    await expect(puff).toHaveCount(0, { timeout: 3000 }); // it clears itself
  }
  expect(sizes[1]).not.toBe(sizes[0]);
  expect(sizes[2]).not.toBe(sizes[1]);
});

test('the smoke never blocks a tap: its layer takes none, and the button under it still logs a set', async ({ page }) => {
  await register(page, 'Tap Tobi');
  await startCurl(page);
  await page.getByRole('button', { name: 'Add a set' }).click();
  await page.getByLabel('Weight in lb').fill('40');
  await page.getByLabel('Reps').fill('8');
  await logSet(page);
  await expect(page.getByTestId('dust-puff')).toHaveCount(1);
  expect(await page.getByTestId('celebrations').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  const hit = await page.evaluate(() => { const b = document.getElementById('log-btn')!.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.id; });
  expect(hit).toBe('log-btn');
  await page.getByLabel('Weight in lb').fill('45');
  await logSet(page); // while the smoke is still up
  await expect(page.getByText('2 · Done')).toBeVisible();
});

test('with reduced motion on, no dust or shake plays', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await register(page, 'Calm Cal');
  await startCurl(page);
  await page.getByLabel('Weight in lb').fill('40');
  await page.getByLabel('Reps').fill('8');
  await logSet(page);
  await page.waitForTimeout(300);
  await expect(page.getByTestId('dust-puff')).toHaveCount(0);
  await expect(page.locator('.dust-wisp')).toHaveCount(0);
  await expect(page.locator('main.phone.shake')).toHaveCount(0);
});

test('a record cracks and shakes the screen, shows the Arcade record card, and clears itself in about three seconds', async ({ page }) => {
  await register(page, 'Record Rae');
  await earlierWorkout(page);
  await finishWorkout(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await startCurl(page);
  await page.getByLabel('Reps').fill('8');
  await page.getByLabel('Weight in lb').fill('60');
  await logSet(page);
  const card = page.getByTestId('record-card');
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('data-skin', 'arcade');
  await expect(card.locator('path').first()).toBeAttached(); // the crack
  await expect(page.locator('main.phone.shake')).toHaveCount(1);
  await expect(card).toContainText('New personal record');
  // The color cycle uses only the accent tokens.
  const cycle = await page.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules]).map((r) => r.cssText).filter((t) => t.startsWith('@keyframes cycle')).join(''));
  expect(cycle).toMatch(/--accent-/);
  expect(cycle).not.toMatch(/#[0-9a-f]{3,6}|rgb/i);
  await expect(card).toHaveCount(0, { timeout: 5000 });
});

test('two records in a row do not look the same', async ({ page }) => {
  await register(page, 'Twice Tess');
  await earlierWorkout(page);
  await finishWorkout(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await startCurl(page);
  await page.getByLabel('Reps').fill('8');
  await page.getByLabel('Weight in lb').fill('60');
  await logSet(page);
  const first = await page.getByTestId('record-card').getAttribute('data-look');
  await page.getByLabel('Weight in lb').fill('70');
  await logSet(page);
  await expect(page.getByTestId('record-card')).not.toHaveAttribute('data-look', first ?? '');
});

test('with reduced motion on, the record card fades in and out with no crack', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await register(page, 'Fade Fay');
  await earlierWorkout(page);
  await finishWorkout(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await startCurl(page);
  await page.getByLabel('Reps').fill('8');
  await page.getByLabel('Weight in lb').fill('60');
  await logSet(page);
  const card = page.getByTestId('record-card');
  await expect(card).toBeVisible();
  await expect(card).toHaveClass(/reduced/);
  await expect(card.locator('path')).toHaveCount(0);
  await expect(page.locator('main.phone.shake')).toHaveCount(0);
  await expect(page.getByTestId('dust-puff')).toHaveCount(0);
  const anim = await card.evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe('record-fade');
  await expect(card).toHaveCount(0, { timeout: 5000 });
});

test('a celebration never blocks input: the next set logs through it, and nothing moves', async ({ page }) => {
  await register(page, 'Tap Tam');
  await earlierWorkout(page);
  await finishWorkout(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await startCurl(page);
  await page.getByLabel('Reps').fill('8');
  await page.getByLabel('Weight in lb').fill('60');
  const main = page.getByRole('button', { name: 'Log set' });
  // The screen shrinks while a number box has the keyboard; measure with it closed.
  const settle = async () => { await page.getByLabel('Reps').blur(); await page.getByLabel('Weight in lb').blur(); await page.waitForTimeout(600); };
  await settle();
  const before = await main.boundingBox();
  await logSet(page);
  await expect(page.getByTestId('record-card')).toBeVisible();
  // The layer takes no taps and sits over everything.
  expect(await page.getByTestId('celebrations').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  const hit = await page.evaluate(() => { const b = document.getElementById('log-btn')!.getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.id; });
  expect(hit).toBe('log-btn');
  await page.getByLabel('Weight in lb').fill('65');
  await logSet(page); // while the record card is still up
  await expect(page.getByText('2 · Done')).toBeVisible();
  await settle();
  const after = await main.boundingBox();
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((after?.height ?? 0) - (before?.height ?? 0))).toBeLessThanOrEqual(1);
});

test('the finished workout summary shows in the user\'s own skin, not Liquid Color', async ({ page }) => {
  await register(page, 'Done Dee');
  await startCurl(page);
  await page.getByLabel('Weight in lb').fill('40');
  await page.getByLabel('Reps').fill('8');
  await logSet(page);
  await finishWorkout(page);
  await expect(page.getByText('Workout complete')).toBeVisible();
  await expect(page.locator('main.phone[data-skin="liquid"]')).toHaveCount(0);
  await expect(page.locator('.skin-backdrop')).toHaveCount(0);
  const skin = await page.evaluate(() => document.documentElement.dataset.skin);
  expect(skin).not.toBe('liquid');
  expect(await page.locator('main.phone').getAttribute('data-skin')).toBeNull();
  // One of the skin's own three, and the same one when the app is opened again.
  const which = await page.locator('main.phone').getAttribute('data-summary');
  expect(['stack', 'poster', 'steel']).toContain(which);
  await page.reload();
  await expect(page.locator('main.phone')).toHaveAttribute('data-summary', which!);
});

/** Puts the signed-in person in a skin; their id is in the names of what the phone keeps. */
async function wear(page: Page, skin: string) {
  const id = await page.evaluate(() => Object.keys(localStorage).map((k) => /^ci2:([0-9a-f-]{36}):/.exec(k)?.[1]).find(Boolean));
  await sql('update public.profiles set skin = $1 where id = $2', [skin, id]);
}

test('a workout that ends with no signal still gets its summary', async ({ page, context }) => {
  await register(page, 'Off Ollie');
  await startCurl(page);
  await wear(page, 'arcade'); // its three need no graphics hardware, which the test machine may not have
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-skin', 'arcade');
  await page.getByLabel('Weight in lb').fill('40');
  await page.getByLabel('Reps').fill('8');
  await logSet(page);
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await finishWorkout(page);
  await expect(page.getByTestId('summary-total')).toHaveText('320 lb');
  await expect(page.getByTestId('summary-scene').locator('canvas')).toBeVisible();
  await expect(page.getByTestId('summary-plain')).toHaveCount(0);
  await context.setOffline(false);
});

test('all nine finished-workout summaries draw, each in its own skin, and Details shows every set', async ({ page }) => {
  await register(page, 'Nine Nan');
  await startCurl(page);
  await page.getByLabel('Weight in lb').fill('40');
  await page.getByLabel('Reps').fill('8');
  await logSet(page);
  await finishWorkout(page);
  await expect(page.getByTestId('summary-total')).toHaveText('320 lb');
  const broken: string[] = [];
  page.on('pageerror', (e) => broken.push(e.message));
  const nine = { chalk: ['stack', 'poster', 'steel'], arcade: ['boss', 'run', 'prize'], liquid: ['pour', 'drops', 'ribbon'] };
  for (const [skin, scenes] of Object.entries(nine)) {
    await wear(page, skin);
    for (const scene of scenes) {
      await page.evaluate(([k, v]) => {
        const key = Object.keys(localStorage).find((x) => x.endsWith(':summary'))!;
        const m = JSON.parse(localStorage.getItem(key)!);
        m.scene[k] = v;
        localStorage.setItem(key, JSON.stringify(m));
      }, [skin, scene]);
      await page.reload();
      await expect(page.locator('main.phone')).toHaveAttribute('data-summary', scene);
      // The test machine may have no graphics for three of them; then the plain summary must stand in.
      await expect(page.getByTestId('summary-scene').locator('*').first().or(page.getByTestId('summary-plain'))).toBeAttached({ timeout: 10000 });
      if (['poster', 'boss', 'run', 'prize', 'ribbon'].includes(scene)) await expect(page.getByTestId('summary-scene')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeInViewport();
    }
  }
  expect(broken).toEqual([]);
  await page.getByRole('button', { name: 'Details' }).click();
  await expect(page.getByRole('heading', { name: 'What you earned' })).toBeInViewport();
  await expect(page.getByText('40 × 8', { exact: true }).last()).toBeVisible();
});

test('a record card has one of six distinct looks', async ({ page }) => {
  await register(page, 'Look Lou');
  await earlierWorkout(page);
  await finishWorkout(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await startCurl(page);
  await page.getByLabel('Reps').fill('8');
  await page.getByLabel('Weight in lb').fill('60');
  await logSet(page);
  const fx = page.getByTestId('record-card');
  await expect(fx).toHaveClass(/look-[0-5]/);
  // Each look sets its own crack color and backdrop, so the six cannot read as one.
  const css = await page.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules]).map((r) => r.cssText).join('\n'));
  for (let i = 0; i < 6; i++) expect(css).toContain(`.look-${i}`);
});
