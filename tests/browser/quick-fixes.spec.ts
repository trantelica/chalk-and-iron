// The quick fixes (fix-order item 3), in a real browser against Supabase's local
// version: a long exercise name and a long note scroll and the workout screen
// still fits one screen in every skin; tapping the note edits it; every phone
// screen but Home and the workout has Back at the top and the bottom; Done goes
// Home; volume follows the kilograms setting; cardio offline says so plainly.
import { expect, test, type Page } from '@playwright/test';
import { register, profileRow, sql } from './helpers';

const LONG_NAME = 'Single-Arm Cable Crossover Press With A Very Long Name Indeed';
const LONG_NOTE = 'Keep the elbow tucked, pause one full second at the bottom, and breathe out slowly on the way up every single rep';

/** Gives the person's Barbell Curl a long name and note (or none), then opens the workout on it. */
async function startOn(page: Page, email: string, name: string, note: string) {
  const me = await profileRow(email);
  await sql(`update public.exercises set name = $2, note = $3 where user_id = $1 and name = 'Barbell Curl'`, [me.id, name, note]);
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill(name.slice(0, 12));
  await page.getByRole('button', { name: new RegExp(`^${name.slice(0, 12)}`) }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
}

for (const skin of ['chalk', 'arcade', 'liquid']) {
  test(`a long name and a long note scroll, and the workout screen still fits one screen (${skin})`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 759 });
    const email = await register(page, `Marquee ${skin}`);
    await sql(`update public.profiles set skin = $2 where lower(email) = lower($1)`, [email, skin]);
    await startOn(page, email, LONG_NAME, LONG_NOTE);
    const name = page.locator('.ex-name .marquee');
    await expect(name).toHaveAttribute('data-scrolls', 'true');
    const run = await name.locator('.marquee-in').evaluate((el) => { const s = getComputedStyle(el); return { name: s.animationName, iterations: s.animationIterationCount, direction: s.animationDirection }; });
    expect(run.name).not.toBe('none');
    expect(run.iterations).toBe('infinite');
    expect(run.direction).toBe('alternate');
    await expect(page.locator('.note-text .marquee')).toHaveAttribute('data-scrolls', 'true');
    // One line each: the name is still 38 px tall, the note 40, and nothing makes the page scroll.
    expect((await page.locator('.ex-name').boundingBox())!.height).toBe(38);
    expect((await page.locator('.note-text').boundingBox())!.height).toBe(40);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    await expect(page.getByRole('button', { name: 'Log set' })).toBeInViewport();
  });
}

test('a name and a note that fit stay still', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  const email = await register(page, 'Marquee Still');
  await startOn(page, email, 'Barbell Curl', 'Slow');
  await expect(page.locator('.ex-name .marquee')).toHaveAttribute('data-scrolls', 'false');
  await expect(page.locator('.note-text .marquee')).toHaveAttribute('data-scrolls', 'false');
});

test('with Reduce Motion a long name and note stay still and end with an ellipsis', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const email = await register(page, 'Marquee Reduced');
  await startOn(page, email, LONG_NAME, LONG_NOTE);
  for (const where of ['.ex-name', '.note-text']) {
    const look = await page.locator(`${where} .marquee`).evaluate((el) => {
      const inner = getComputedStyle(el.querySelector('.marquee-in')!);
      return { anim: inner.animationName, overflow: getComputedStyle(el).textOverflow, display: inner.display };
    });
    expect(look, where).toEqual({ anim: 'none', overflow: 'ellipsis', display: 'inline' });
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
});

test('tapping the note edits it, leaving it saves it, and an empty note offers the placeholder', async ({ page }) => {
  const email = await register(page, 'Note Tap');
  await startOn(page, email, 'Barbell Curl', LONG_NOTE);
  const me = await profileRow(email);
  await expect(page.getByLabel('Note for this exercise', { exact: true })).toHaveCount(0); // it is text until tapped
  await page.locator('.note-text').click();
  const box = page.getByLabel('Note for this exercise', { exact: true });
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(LONG_NOTE);
  await box.fill('');
  await expect.poll(async () => (await sql<{ note: string }>(`select note from public.exercises where user_id = $1 and name = 'Barbell Curl'`, [me.id]))[0]?.note ?? 'x', { timeout: 10000 }).toBe('');
  await box.fill('Short and sweet');
  await page.locator('.ex-name').click(); // leave the box
  await expect(page.locator('.note-text')).toContainText('Short and sweet');
  await expect.poll(async () => (await sql<{ note: string }>(`select note from public.exercises where user_id = $1 and name = 'Barbell Curl'`, [me.id]))[0].note, { timeout: 10000 }).toBe('Short and sweet');
  // Empty: the placeholder shows as text, and a tap edits.
  await page.locator('.note-text').click();
  await page.getByLabel('Note for this exercise', { exact: true }).fill('');
  await page.locator('.ex-name').click();
  await expect(page.locator('.note-text')).toContainText('Add a note that stays with this exercise');
  await page.locator('.note-text').click();
  await expect(page.getByLabel('Note for this exercise', { exact: true })).toBeFocused();
});

test('Settings, Cardio and Coach each have Back at the top and the bottom, and Back goes Home', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  await register(page, 'Back Bea');
  for (const path of ['/app/settings', '/app/cardio', '/app/coach']) {
    await page.goto(path);
    const backs = page.getByRole('link', { name: '‹ Back' });
    await expect(backs).toHaveCount(2);
    for (const i of [0, 1]) expect((await backs.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const tops = await backs.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top + window.scrollY));
    expect(tops[0]).toBeLessThan(tops[1]);
    await backs.first().click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto(path);
    await backs.last().click();
    await expect(page).toHaveURL(/\/app$/);
  }
});

test('volume shows in the totals unit, and Done on the finished workout goes Home', async ({ page }) => {
  const email = await register(page, 'Kilo Kim');
  await sql(`update public.profiles set totals_unit = 'kg' where lower(email) = lower($1)`, [email]);
  await startOn(page, email, 'Barbell Curl', '');
  await page.getByLabel('Weight in lb').fill('100');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await page.getByRole('button', { name: 'Stats' }).click();
  await expect(page.getByText('454 kg')).toBeVisible(); // 1,000 lb
  await page.getByRole('button', { name: 'Return to workout' }).click();
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).last().click();
  await expect(page.getByText('Workout complete')).toBeVisible();
  await expect(page.getByTestId('summary-total')).toHaveText('454 kg');
  await expect(page.getByText(/1,000 lb/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test('a pounds account still sees pounds', async ({ page }) => {
  const email = await register(page, 'Pound Pat');
  await startOn(page, email, 'Barbell Curl', '');
  await page.getByLabel('Weight in lb').fill('100');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await page.getByRole('button', { name: 'Stats' }).click();
  await expect(page.getByText('1,000 lb')).toBeVisible();
});

test('the graph names what its line shows', async ({ page }) => {
  const email = await register(page, 'Graph Gus');
  await startOn(page, email, 'Barbell Curl', '');
  await page.getByLabel('Weight in lb').fill('100');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await page.getByRole('button', { name: 'Stats' }).click();
  await expect(page.getByRole('img', { name: /The line is session volume \(lb\)/ })).toBeVisible();
  await expect(page.getByText('The line is session volume (lb).')).toBeVisible();
});

test('cardio offline says so plainly and keeps what was typed', async ({ page, context }) => {
  await register(page, 'Offline Ollie');
  await page.goto('/app/cardio');
  await page.getByLabel('Type').selectOption({ label: 'Outdoor Run' });
  await page.getByLabel('Minutes').fill('30');
  await page.getByLabel('Notes (optional)').fill('easy pace');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Log cardio' }).click();
  await expect(page.locator('.error[role="alert"]')).toHaveText("No connection. Cardio saves only when you're online: try again when you have signal.");
  await expect(page.getByLabel('Minutes')).toHaveValue('30');
  await expect(page.getByLabel('Notes (optional)')).toHaveValue('easy pace');
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Log cardio' }).click();
  await expect(page.getByRole('group', { name: /Outdoor Run on/ })).toBeVisible();
});
