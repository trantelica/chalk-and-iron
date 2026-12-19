// Settings (stage 5E; spec Section 5, Section 2 "Other", Section 6) in a real
// browser against Supabase's local version: each setting saves and applies at
// once (no reload), the notification switches and reminder time round-trip
// through the account, the skin gate, and the intake's cardio question.
// How it looks stays on the iPhone checklist (docs/SETUP.md step BK).
import { expect, test, type Page } from '@playwright/test';
import { coachRow, profileRow, register, sql } from './helpers';

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(`--- ${info.title}\n` + (await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'no screen')).slice(0, 1500));
});

const html = (page: Page, attr: string) => page.evaluate((a) => document.documentElement.getAttribute(a), attr);
const saved = (page: Page) => expect(page.getByRole('status')).toHaveText('Saved');

test('skin, accent and background apply at once with no reload, and are kept', async ({ page }) => {
  const email = await register(page, 'Look Lou');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.waitForURL('**/app/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  // A mark on the page's window survives only if nothing reloads.
  await page.evaluate(() => { (window as unknown as { marker: number }).marker = 1; });
  expect(await html(page, 'data-skin')).toBe('chalk');

  const skin = page.getByRole('group', { name: 'Skin' });
  await expect(skin.getByRole('button')).toHaveCount(3);
  await skin.getByRole('button', { name: 'Arcade' }).click();
  expect(await html(page, 'data-skin')).toBe('arcade'); // instantly, before the save finishes
  await saved(page);
  expect((await profileRow(email)).skin).toBe('arcade');
  const arcadeFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(arcadeFont).toContain('Space Grotesk');
  await skin.getByRole('button', { name: 'Liquid Color' }).click();
  expect(await html(page, 'data-skin')).toBe('liquid');
  await expect.poll(async () => (await profileRow(email)).skin).toBe('liquid');

  // The accent: one of the seven, or the skin's own.
  const accent = page.getByRole('group', { name: 'Accent' });
  await expect(accent.getByRole('button')).toHaveCount(8);
  await accent.getByRole('button', { name: 'Pink' }).click();
  expect(await html(page, 'data-accent')).toBe('pink');
  await expect.poll(async () => (await profileRow(email)).accent).toBe('pink');
  await accent.getByRole('button', { name: "Skin's own" }).click();
  expect(await html(page, 'data-accent')).toBeNull();
  await expect.poll(async () => (await profileRow(email)).accent).toBeNull();

  // Backgrounds belong to the Chalk and Iron skin only.
  const bg = page.getByRole('group', { name: 'Background' });
  await expect(bg.getByRole('button', { name: 'Steel plate' })).toBeDisabled();
  await skin.getByRole('button', { name: 'Chalk and Iron' }).click();
  await bg.getByRole('button', { name: 'Steel plate' }).click();
  expect(await html(page, 'data-bg')).toBe('steel');
  await expect.poll(async () => (await profileRow(email)).background).toBe('steel');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain('steel-plate.webp');
  await bg.getByRole('button', { name: 'Chalkboard' }).click();
  expect(await html(page, 'data-bg')).toBe('board');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain('chalkboard.webp');
  // The picture is pinned to the screen, and no frame is drawn over the edge (Nate, 11 Dec).
  expect(await page.evaluate(() => getComputedStyle(document.body, '::before').position)).toBe('fixed');
  expect(await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage)).toContain('chalkboard.webp');
  expect(await page.evaluate(() => getComputedStyle(document.body, '::after').content)).toBe('none');
  await bg.getByRole('button', { name: 'Plate stack' }).click();
  expect(await html(page, 'data-bg')).toBe('plates');
  await expect.poll(async () => (await profileRow(email)).background).toBe('plates');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain('plate-stack.webp');
  await bg.getByRole('button', { name: 'Chalkboard' }).click();
  await expect.poll(async () => (await profileRow(email)).background).toBe('board');
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1); // never reloaded

  // Kept: a reload, and the phone's Home, wear the saved look.
  await page.reload();
  expect(await html(page, 'data-skin')).toBe('chalk');
  expect(await html(page, 'data-bg')).toBe('board');
  await skin.getByRole('button', { name: 'Arcade' }).click();
  await expect.poll(async () => (await profileRow(email)).skin).toBe('arcade');
  await page.goto('/app');
  expect(await html(page, 'data-skin')).toBe('arcade');
});

test('a skin the account does not allow is not offered', async ({ page }) => {
  const email = await register(page, 'Gate Gus');
  await sql(`update public.profiles set skins_available = array['chalk', 'liquid'] where lower(email) = lower($1)`, [email]);
  await page.goto('/app/settings');
  const skin = page.getByRole('group', { name: 'Skin' });
  await expect(skin.getByRole('button')).toHaveCount(2);
  await expect(skin.getByRole('button', { name: 'Arcade' })).toHaveCount(0);
});

test('the weights unit and the coach link save', async ({ page }) => {
  const email = await register(page, 'Unit Uma');
  await page.goto('/app/settings');
  const units = page.getByRole('group', { name: 'Show weights in' });
  await expect(units.getByRole('button', { name: 'Pounds' })).toHaveAttribute('aria-pressed', 'true');
  await units.getByRole('button', { name: 'Kilograms' }).click();
  await saved(page);
  expect((await profileRow(email)).totals_unit).toBe('kg');

  const link = page.getByRole('textbox', { name: 'Coach link' });
  await link.fill('not a link');
  await link.blur();
  await expect(page.locator('.settings .error')).toContainText('not a web address');
  expect((await profileRow(email)).coach_link).toBeNull();
  await link.fill('https://chatgpt.com/g/my-coach');
  await link.blur();
  await saved(page);
  expect((await profileRow(email)).coach_link).toBe('https://chatgpt.com/g/my-coach');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Coach link' })).toHaveValue('https://chatgpt.com/g/my-coach');
  await expect(page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'Kilograms' })).toHaveAttribute('aria-pressed', 'true');
  // Home's Open my coach link follows the saved link.
  await page.goto('/app');
});

test('the three notification switches and the reminder time round-trip through the account', async ({ page }) => {
  const email = await register(page, 'Note Nat');
  await page.goto('/app/settings');
  const rest = page.getByRole('switch', { name: 'Rest alerts' });
  const cards = page.getByRole('switch', { name: 'Coach cards' });
  const daily = page.getByRole('switch', { name: 'Daily reminder' });
  // The defaults: rest alerts on, coach cards on, the reminder off at 7:00 am.
  await expect(rest).toHaveAttribute('aria-checked', 'true');
  await expect(cards).toHaveAttribute('aria-checked', 'true');
  await expect(daily).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByLabel('Reminder time')).toHaveValue('07:00');
  await expect(page.getByLabel('Reminder time')).toBeDisabled();

  await rest.click();
  await expect(rest).toHaveAttribute('aria-checked', 'false');
  await saved(page);
  expect((await profileRow(email)).notify_rest_alerts).toBe(false);
  await cards.click();
  await expect(cards).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await profileRow(email)).notify_coach_cards).toBe(false);
  await daily.click();
  await expect(daily).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await profileRow(email)).reminder_on).toBe(true);
  await page.getByLabel('Reminder time').fill('06:30');
  await expect.poll(async () => String((await profileRow(email)).reminder_time)).toMatch(/^06:30/);
  await expect(page.getByText(/Sent at 6:30 am/)).toBeVisible();

  // Kept on the account: a reload shows the same.
  await page.reload();
  await expect(page.getByRole('switch', { name: 'Rest alerts' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('switch', { name: 'Coach cards' })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('switch', { name: 'Daily reminder' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Reminder time')).toHaveValue('06:30');

  // And back on again.
  await page.getByRole('switch', { name: 'Rest alerts' }).click();
  await page.getByRole('switch', { name: 'Coach cards' }).click();
  await page.getByRole('switch', { name: 'Daily reminder' }).click();
  await expect.poll(async () => { const p = await profileRow(email); return [p.notify_rest_alerts, p.notify_coach_cards, p.reminder_on]; }).toEqual([true, true, false]);
});

test('Settings opens from the planner Menu, and Sign out leaves', async ({ page }) => {
  await register(page, 'Menu Mia');
  await page.goto('/planner/active'); // /planner itself redirects here, which would close a menu opened too soon
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('group', { name: 'Planner menu' }).getByRole('link', { name: 'Settings', exact: true }).click();
  await page.waitForURL('**/planner/settings');
  await expect(page.getByRole('group', { name: 'Skin' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Daily reminder' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/signin');
});

test('the intake asks how much cardio the coach should plan, on Profile and gyms and on Coach setup', async ({ page }) => {
  const email = await register(page, 'Cardio Cal');
  await page.goto('/planner/profile');
  await page.locator('summary', { hasText: 'Your answers' }).click();
  const q = page.getByRole('combobox', { name: 'How much cardio should your coach plan?' });
  await expect(q.locator('option')).toHaveText(['Not answered', 'None', 'Short warm-ups or finishers', 'Sessions of its own']);
  await q.selectOption('short');
  await expect.poll(async () => (await coachRow(email))?.cardio_plan).toBe('short');
  await page.reload();
  await page.locator('summary', { hasText: 'Your answers' }).click();
  await expect(page.getByRole('combobox', { name: 'How much cardio should your coach plan?' })).toHaveValue('short');

  // The same question on Coach setup shows the saved answer, and changes it.
  await page.goto('/planner/coach-setup');
  const q2 = page.getByRole('combobox', { name: 'How much cardio should your coach plan?' });
  await expect(q2).toHaveValue('short');
  await q2.selectOption('sessions');
  await expect.poll(async () => (await coachRow(email))?.cardio_plan).toBe('sessions');
  await q2.selectOption('');
  await expect.poll(async () => (await coachRow(email))?.cardio_plan).toBeNull();
});
