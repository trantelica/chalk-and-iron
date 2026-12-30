// Show Me (docs/FORM_DEMOS.md stage 2) in a real browser against Supabase's
// local version: the button on the workout screen and in the planner, for
// everyone; the demo itself; an exercise with none; and no signal. How it
// looks and moves on an iPhone is on the checklist in docs/SETUP.md (step DC).
import { expect, test, type Page } from '@playwright/test';
import { profileRow, register, sql } from './helpers';

// The test machine has no graphics card, so the browser draws 3D in software.
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

async function person(page: Page, name: string, admin: boolean) {
  const id = (await profileRow(await register(page, name))).id as string;
  if (admin) await sql(`update public.profiles set is_admin = true where id = $1`, [id]);
  return id;
}
/** An ad-hoc workout of one exercise, with Start exercise pressed. */
async function start(page: Page, name: string) {
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill(name);
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Start exercise' }).click();
}
const button = (page: Page) => page.getByRole('button', { name: 'Show Me', exact: true });
const screen = (page: Page) => page.getByRole('dialog', { name: /^Show Me/ });

test('anyone: no +0:15 or Skip rest, the next set can be logged while resting, and Show Me plays the demo', async ({ page }) => {
  await person(page, 'Friend Fay', false);
  await start(page, 'Barbell Back Squat');
  await page.getByLabel('Weight in lb').fill('135');
  await page.getByRole('button', { name: 'Log set' }).click();
  // Both timers are in the dial: the exercise clock in the middle, the rest in the tab at the top.
  const dial = page.locator('svg.dial');
  await expect(dial).toHaveAttribute('aria-label', /^Exercise clock: \d+:\d\d left\. Resting: \d+:\d\d$/);
  await expect(dial.locator('.dial-tab')).toHaveText(/^Rest \d+:\d\d$/);
  await expect(page.getByRole('button', { name: 'Skip rest' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '+0:15' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add a set' })).toBeVisible();
  await button(page).click();
  await expect(screen(page).getByRole('heading', { name: 'Barbell Back Squat' })).toBeVisible();
  await expect(screen(page).locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });
  await screen(page).getByRole('button', { name: 'Return to workout' }).last().click();
  await expect(screen(page)).toHaveCount(0);
  // A first time on this lift, so the weight box is empty again for the second set.
  await page.getByLabel('Weight in lb').fill('140');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByText('2 · Done')).toBeVisible();
});

test('six sets fit one iPhone 15 screen with no scrolling, with Undo last set showing', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  await person(page, 'Admin Ann', true);
  await start(page, 'Barbell Back Squat');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Add a set' }).click();
  await expect(page.locator('.sets .set')).toHaveCount(6);
  await page.getByLabel('Weight in lb').fill('135');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByRole('button', { name: 'Undo last set' })).toBeVisible();
  await expect(button(page)).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});

test('the admin: the demo opens from a rest, plays, pauses, turns and closes, and the workout is where it was', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await person(page, 'Admin Ada', true);
  await start(page, 'Barbell Back Squat');
  await page.getByLabel('Weight in lb').fill('135');
  await page.getByRole('button', { name: 'Log set' }).click();
  await button(page).click();
  const s = screen(page);
  await expect(s.getByRole('heading', { name: 'Barbell Back Squat' })).toBeVisible();
  await expect(s.getByText(/^Resting/)).toBeVisible();
  await expect(s.locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });
  await expect(s.getByText('Quads').first()).toBeVisible();
  await expect(s.getByText('A qualified trainer can help.')).toBeVisible();
  const slider = s.getByLabel('Move through the rep');
  const at = await slider.inputValue();
  await expect.poll(() => slider.inputValue(), { timeout: 15000 }).not.toBe(at);
  await s.getByRole('button', { name: 'Pause' }).click();
  await expect(s.getByRole('button', { name: 'Play' })).toBeVisible();
  await s.getByRole('button', { name: 'Side' }).click();
  await expect(s.getByRole('button', { name: 'Side' })).toHaveAttribute('aria-pressed', 'true');
  // Nothing hangs off the side of the phone.
  expect(await s.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await s.getByRole('button', { name: 'Return to workout' }).last().click();
  await expect(s).toHaveCount(0);
  await expect(page.getByText('1 · Done')).toBeVisible();
});

test('an exercise with no reviewed demo says so, and cardio has no button', async ({ page }) => {
  await person(page, 'Admin Abe', true);
  await start(page, 'Barbell Good Morning');
  await button(page).click();
  await expect(screen(page).getByText('No form demo yet.')).toBeVisible();
  await expect(screen(page).locator('canvas')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(screen(page)).toHaveCount(0);

  // The planner's exercise panel: the same button for a lift, none for cardio.
  await page.goto('/planner/library/workouts');
  const panel = page.getByRole('combobox', { name: 'Exercise shown in this panel' });
  await panel.click();
  await panel.fill('cable lat pulldown');
  await page.getByRole('listbox').getByRole('option', { name: 'Cable Lat Pulldown', exact: true }).click();
  await button(page).click();
  await expect(screen(page).getByRole('heading', { name: 'Cable Lat Pulldown' })).toBeVisible();
  await expect(screen(page).locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });
  await screen(page).getByRole('button', { name: 'Close' }).last().click();
  await panel.click();
  await panel.fill('rowing machine');
  await page.getByRole('listbox').getByRole('option', { name: '♥ Rowing Machine', exact: true }).click();
  await expect(page.getByLabel('Exercise panel').locator('.big-name')).toContainText('Rowing Machine');
  await expect(button(page)).toHaveCount(0);
});

test('the planner: Details opens the exercise and its Show Me from every list, on a phone and on a computer', async ({ page }) => {
  test.setTimeout(150000); // four demos, each drawn in software
  const id = await person(page, 'Planner Pip', false);
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Push Day') returning id`, [id]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps)
    select $1, $2, 0, id, 3, 8 from public.exercises where user_id = $1 and name = 'Barbell Bench Press'`, [id, w]);
  const sheet = page.getByRole('dialog', { name: 'Details: Barbell Bench Press' });
  const plays = async () => {
    await button(page).click();
    await expect(screen(page).locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });
    // Escape closes one thing at a time: Show Me, and what is under it stays.
    await page.keyboard.press('Escape');
    await expect(screen(page)).toHaveCount(0);
  };
  for (const size of [{ width: 393, height: 759 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    // Library, Exercises: over the page on any screen, and back to the same row.
    await page.goto('/planner/library/exercises');
    const details = page.locator('tr', { has: page.getByLabel('Name of Barbell Bench Press', { exact: true }) }).getByRole('button', { name: 'Details' });
    await details.click();
    await expect(sheet).toBeInViewport();
    await plays();
    await expect(sheet).toBeVisible();
    // A swap opens in its place.
    await sheet.getByRole('button', { name: 'Dumbbell Bench Press' }).click();
    await expect(page.getByRole('dialog', { name: 'Details: Dumbbell Bench Press' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(details).toBeInViewport();

    // Library, Workouts: over the page on a phone, beside it on a computer.
    await page.goto('/planner/library/workouts');
    await page.getByRole('button', { name: 'Details' }).first().click();
    if (size.width < 900) {
      await expect(sheet).toBeInViewport();
      await plays();
      await sheet.getByRole('button', { name: 'Close' }).click();
      await expect(sheet).toHaveCount(0);
    } else {
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByLabel('Exercise panel').locator('.big-name')).toContainText('Barbell Bench Press');
      await plays();
    }
  }
});

test('no signal: a demo opened before still plays, and one never opened says what it needs', async ({ page, context }) => {
  await person(page, 'Offline Oda', true);
  await start(page, 'Barbell Back Squat');
  await expect(page.getByText('Saved to your account')).toBeVisible({ timeout: 15000 });
  // Opened again so that the service worker is in charge of the page and has kept it.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app/workout');
  await expect(button(page)).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await button(page).click();
  await expect(screen(page).getByRole('alert')).toContainText('needs a connection the first time');
  await context.setOffline(false);
  await screen(page).getByRole('button', { name: 'Try again' }).click();
  await expect(screen(page).locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });

  // The app is opened again with no signal at all.
  await context.setOffline(true);
  await page.goto('/app/workout');
  await button(page).click();
  await expect(screen(page).locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });
  await expect(screen(page).getByText('Quads').first()).toBeVisible();
  await context.setOffline(false);
});

const step = (page: Page) => screen(page).locator('.show-name');
test('a guided lesson: Quick look first, no scrolling on any phone, and the same step after going back to the workout', async ({ page, context }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  await person(page, 'Admin Lee', true);
  await start(page, 'Barbell Back Squat');
  await page.getByLabel('Weight in lb').fill('45');
  await page.getByRole('button', { name: 'Log set' }).click();
  await button(page).click();
  const s = screen(page);
  await expect(s.getByRole('button', { name: 'Quick look' })).toHaveAttribute('aria-pressed', 'true');
  await expect(s.getByText('Squat inside a rack')).toBeVisible();
  await s.getByRole('button', { name: 'Step by step' }).click();
  await expect(s.locator('.lesson-stage canvas')).toBeVisible({ timeout: 30000 });
  await s.getByRole('button', { name: 'Pause' }).click();
  await expect(step(page)).toHaveText('Set the rack');
  await expect(s.getByText('Step 1 of 13')).toBeVisible();
  await expect(s.getByText(/^Resting/)).toBeVisible();
  for (const [width, height] of [[393, 759], [375, 553], [320, 480]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => s.evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth])).toEqual([0, 0]);
    await expect(s.getByRole('button', { name: 'Next' })).toBeInViewport({ ratio: 1 });
  }
  await s.getByRole('button', { name: 'Next' }).click();
  await s.getByRole('button', { name: 'Next' }).click();
  await expect(step(page)).toHaveText('Get under the bar');
  await s.getByRole('button', { name: 'Return to workout' }).click();
  await expect(s).toHaveCount(0);
  await expect(page.getByText('1 · Done')).toBeVisible();
  await button(page).click();
  await expect(step(page)).toHaveText('Get under the bar');
  await expect(s.locator('.lesson-stage canvas')).toBeVisible({ timeout: 30000 });
  // It has loaded, so it needs no signal from here on.
  await context.setOffline(true);
  await s.getByRole('button', { name: 'Return to workout' }).click();
  await button(page).click();
  await expect(s.locator('.lesson-stage canvas')).toBeVisible({ timeout: 30000 });
  await context.setOffline(false);
});

test('Reduce Motion: the lesson stands still until Play, and a friend has the lesson too', async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await person(page, 'Admin Mo', true);
  await start(page, 'Barbell Back Squat');
  await button(page).click();
  const s = screen(page);
  await s.getByRole('button', { name: 'Step by step' }).click();
  await expect(s.locator('.lesson-stage canvas')).toBeVisible({ timeout: 30000 });
  await expect(s.getByRole('button', { name: 'Play' })).toBeVisible();
  const bar = s.locator('.lesson-bars i').first();
  const at = await bar.getAttribute('style');
  await page.waitForTimeout(1000);
  expect(await bar.getAttribute('style')).toBe(at);
  await s.getByRole('button', { name: 'Next' }).click();
  await expect(step(page)).toHaveText('Test the safety bars');
  await s.getByRole('button', { name: 'Return to workout' }).click();

  const friend = await (await browser.newContext()).newPage();
  await person(friend, 'Friend Flo', false);
  await start(friend, 'Barbell Back Squat');
  await button(friend).click();
  await expect(screen(friend).locator('.show-figure canvas')).toBeVisible({ timeout: 30000 });
  await screen(friend).getByRole('button', { name: 'Step by step' }).click();
  await expect(screen(friend).locator('.lesson-stage canvas')).toBeVisible({ timeout: 30000 });
  await expect(screen(friend).getByText('Step 1 of 13')).toBeVisible();
  await friend.context().close();
});
