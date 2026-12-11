// In a real browser against Supabase's local version: the fixes from Nate's
// first real workout (11 Dec 2026). On a phone, Home's screen links sit at the
// top, the library count is gone, and the week is a strip of readable day
// cards that scrolls sideways with today in view and a fade where more days
// wait. The planner has a Home button beside its Menu, and its Active week
// uses the same strip. An exercise skipped and then done is no longer Skipped.
import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { mondayOf, trainingDay, weekday } from '../../src/rules/days';

async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await c.connect();
  try { return (await c.query(text, params)).rows as T[]; } finally { await c.end(); }
}

async function register(page: Page, name: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  const code = randomBytes(24).toString('hex');
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', $2)`, [code, name]);
  const email = `firstworkout${Date.now()}@example.test`;
  await page.goto(`/register#code=${code}`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
  return (await sql<{ id: string }>(`select id from public.profiles where email = $1`, [email]))[0].id;
}

const box = async (page: Page, l: ReturnType<Page['locator']>) => (await l.boundingBox())!;

test('Home on a phone: screen links on top, no library count, and a week strip that scrolls with today in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const me = await register(page, 'Strip Sam');
  const tz = (await sql<{ time_zone: string }>(`select time_zone from public.profiles where id = $1`, [me]))[0].time_zone;
  const today = trainingDay(new Date(), tz);
  const bench = (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = 'Barbell Bench Press'`, [me]))[0].id;
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Strip Block', $2, 1, 'active') returning id`, [me, mondayOf(today)]))[0].id;
  for (let d = 1; d <= 7; d++) {
    const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, $2) returning id`, [me, `Day ${d} Lift`]))[0].id;
    await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 0, $3, 3, 8)`, [me, w, bench]);
    await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me, c, d, w]);
  }
  await page.reload();

  // The screen links sit under the greeting, above the Today panel; the library count is gone.
  const nav = page.getByRole('navigation', { name: 'Screens' });
  await expect(nav.getByRole('link', { name: 'Planner' })).toBeVisible();
  expect((await box(page, nav)).y).toBeLessThan((await box(page, page.getByRole('region', { name: 'Today' }))).y);
  await expect(page.getByText(/Your library holds/)).toHaveCount(0);

  // Seven readable cards that do not fit, so the strip scrolls; today's card is wholly in view.
  const strip = page.getByRole('group', { name: /This week/ });
  await expect(strip).toHaveAccessibleName('This week, scrolls sideways');
  const m = await strip.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, sl: el.scrollLeft, cls: el.className }));
  expect(m.sw).toBeGreaterThan(m.cw);
  const days = strip.locator('.wk-day');
  await expect(days).toHaveCount(7);
  expect((await box(page, days.first())).width).toBeGreaterThanOrEqual(96);
  const s = await box(page, strip);
  const t = await box(page, strip.locator('.wk-day.is-today'));
  expect(t.x).toBeGreaterThanOrEqual(s.x - 1);
  expect(t.x + t.width).toBeLessThanOrEqual(s.x + s.width + 1);
  // A fade marks the edge where more days wait, and leaves once the strip reaches that end.
  expect(m.cls).toMatch(/more-(left|right)/);
  await strip.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await expect(strip).toHaveClass(/more-left/);
  await expect(strip).not.toHaveClass(/more-right/);
  await strip.evaluate((el) => { el.scrollLeft = 0; });
  await expect(strip).toHaveClass(/more-right/);
  await expect(strip).not.toHaveClass(/more-left/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // The planner: a Home button beside the Menu, and the Active week in the same strip.
  await nav.getByRole('link', { name: 'Planner' }).click();
  await page.goto('/planner/active');
  const days2 = page.getByRole('group', { name: /Days of week 1/ }).locator('.wk-day');
  await expect(days2).toHaveCount(7);
  await days2.nth(6).click();
  await expect(days2.nth(6)).toHaveAttribute('aria-pressed', 'true');
  const s2 = await box(page, page.getByRole('group', { name: /Days of week 1/ }));
  await expect.poll(async () => { const b = await box(page, days2.nth(6)); return b.x + b.width <= s2.x + s2.width + 1; }).toBe(true);
  await page.locator('.planner-head').getByRole('link', { name: 'Home', exact: true }).click();
  await page.waitForURL('**/app');
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
});

test('an exercise skipped from the tray and then logged is no longer Skipped, on the phone and in the account', async ({ page }) => {
  const me = await register(page, 'Skip Back');
  const tz = (await sql<{ time_zone: string }>(`select time_zone from public.profiles where id = $1`, [me]))[0].time_zone;
  const today = trainingDay(new Date(), tz);
  const ex = async (name: string) => (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = $2`, [me, name]))[0].id;
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Curl and Press') returning id`, [me]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 0, $3, 1, 10)`, [me, w, await ex('Barbell Curl')]);
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 1, $3, 1, 8)`, [me, w, await ex('Barbell Bench Press')]);
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Skip Back Block', $2, 1, 'active') returning id`, [me, mondayOf(today)]))[0].id;
  await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me, c, weekday(today), w]);

  await page.reload();
  await page.getByRole('link', { name: 'Start Curl and Press' }).click();
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  const curl = page.locator('.tray-block').filter({ hasText: 'Barbell Curl' });
  await curl.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(curl.getByText('Skipped')).toBeVisible();

  // Back to it, and its one set logged.
  await curl.getByRole('button', { name: /Barbell Curl/ }).click();
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible();
  const action = page.getByRole('button', { name: /^(Start exercise|Log set)$/ });
  if ((await action.textContent()) === 'Start exercise') await action.click();
  await page.getByLabel('Weight in lb').fill('60');
  await page.getByRole('button', { name: 'Log set' }).click();
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await expect(curl.getByText('Done')).toBeVisible();
  await expect(curl.getByText('Skipped')).toHaveCount(0);
  await expect(page.getByText('Saved to your account')).toBeVisible({ timeout: 30000 });
  await expect.poll(async () => (await sql<{ state: string }>(
    `select x.state from public.session_exercises x join public.exercises e on e.id = x.exercise_id where x.user_id = $1 and e.name = 'Barbell Curl'`, [me]))[0]?.state).toBe('done');
});
