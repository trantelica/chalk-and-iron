// One setting governs what you see (Nate, 18 Dec 2026), in a real browser
// against Supabase's local version: Settings > "Show weights in" drives the
// Stats graph and records, the workout total and the planner's History. The
// lb/kg switch on an exercise changes only what you type: the weight box, its
// steps and the set list.
import { expect, test, type Page } from '@playwright/test';
import { register, profileRow, sql } from './helpers';

async function startCurl(page: Page, email: string) {
  await profileRow(email);
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
}

test('a kilograms account sees kg in Stats, the total and the planner, while typing in lb', async ({ page }) => {
  const email = await register(page, 'One Unit Kim');
  await sql(`update public.profiles set totals_unit = 'kg' where lower(email) = lower($1)`, [email]);
  await startCurl(page, email);
  // The exercise's own switch is still lb: typing and the set list stay in lb.
  await page.getByLabel('Weight in lb').fill('100');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByText('100 lb × 10')).toBeVisible();
  await page.getByRole('button', { name: 'Stats' }).click();
  await expect(page.getByText('Weight (kg)', { exact: true })).toBeVisible();
  await expect(page.getByText('Volume (kg)', { exact: true })).toBeVisible();
  await expect(page.getByText('45.4 kg × 10').first()).toBeVisible(); // records
  await expect(page.getByText('454 kg')).toBeVisible(); // volume of 1,000 lb
  await expect(page.getByText('Weight (lb)', { exact: true })).toHaveCount(0);
  // The Show toggle on Stats writes the one account setting: everything follows, entry does not.
  const show = page.getByRole('group', { name: 'Show weights in' });
  await show.getByRole('button', { name: 'lb', exact: true }).click();
  await expect(page.getByText('Weight (lb)', { exact: true })).toBeVisible();
  await expect(page.getByText('100 lb × 10').first()).toBeVisible();
  await expect.poll(async () => (await profileRow(email)).totals_unit).toBe('lb');
  await show.getByRole('button', { name: 'kg', exact: true }).click();
  await expect(page.getByText('Weight (kg)', { exact: true })).toBeVisible();
  await expect.poll(async () => (await profileRow(email)).totals_unit).toBe('kg');
  await page.getByRole('button', { name: 'Return to workout' }).click();
  // Entry never moves with the account setting.
  await expect(page.getByLabel('Weight in lb')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add 5 lb' })).toBeVisible();
  await expect(page.getByText('100 lb × 10')).toBeVisible();
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).last().click();
  await expect(page.getByText('Workout complete')).toBeVisible();
  await expect(page.getByText('454 kg')).toBeVisible();
  // The summary has the same toggle.
  await page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'lb', exact: true }).click();
  await expect(page.getByText('1,000 lb')).toBeVisible();
  await page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'kg', exact: true }).click();
  await expect(page.getByText('454 kg')).toBeVisible();
  await expect.poll(async () => (await profileRow(email)).totals_unit).toBe('kg');
  await page.getByRole('button', { name: 'Done' }).click();

  // The planner reads the same setting; it has no weights switch of its own.
  await page.goto('/planner/history');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByText('Weights in', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('row', { name: /454 kg/ }).click();
  await expect(page.getByText('45.4 kg × 10')).toBeVisible();
  await expect(page.getByText(/100 lb/)).toHaveCount(0);
  // History has the same toggle: it flips the one setting for the planner too.
  const planShow = page.getByRole('group', { name: 'Show weights in' });
  await planShow.getByRole('button', { name: 'lb', exact: true }).click();
  await expect(page.getByRole('row', { name: /1,000 lb/ })).toBeVisible();
  await expect.poll(async () => (await profileRow(email)).totals_unit).toBe('lb');
  await planShow.getByRole('button', { name: 'kg', exact: true }).click();
  await expect(page.getByRole('row', { name: /454 kg/ })).toBeVisible();

  // Changing the setting in Settings takes effect in the planner.
  await page.goto('/planner/settings');
  await page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'Pounds' }).click();
  await expect.poll(async () => (await profileRow(email)).totals_unit).toBe('lb');
  await page.goto('/planner/history');
  await page.getByRole('row', { name: /1,000 lb/ }).click();
  await expect(page.getByText('100 lb × 10')).toBeVisible();
});

test('a pounds account that types in kg still sees pounds in Stats; the switch changes only entry', async ({ page }) => {
  const email = await register(page, 'One Unit Lee');
  await startCurl(page, email);
  await page.getByRole('group', { name: 'Enter in' }).getByRole('button', { name: 'kg', exact: true }).click();
  await page.getByLabel('Weight in kg').fill('50');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByText('50 kg × 10')).toBeVisible(); // the set list shows what was typed
  await page.getByRole('button', { name: 'Stats' }).click();
  await expect(page.getByText('Weight (lb)', { exact: true })).toBeVisible();
  await expect(page.getByText('110.2 lb × 10').first()).toBeVisible(); // 50 kg, stored as pounds
  await expect(page.getByText('Weight (kg)', { exact: true })).toHaveCount(0);
  expect((await profileRow(email)).totals_unit).toBe('lb');
  // Changing the account setting leaves the entry box, its steps and the set rows alone.
  await page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'kg', exact: true }).click();
  await expect(page.getByText('Weight (kg)', { exact: true })).toBeVisible();
  await expect(page.getByText('50 kg × 10').first()).toBeVisible(); // heaviest record, 50 kg
  await page.getByRole('button', { name: 'Return to workout' }).click();
  await expect(page.getByLabel('Weight in kg')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add 5 kg' })).toBeVisible();
  await expect(page.getByText('50 kg × 10')).toBeVisible();
});
