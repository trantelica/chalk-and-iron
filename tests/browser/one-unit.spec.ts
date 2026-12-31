// One setting governs what you see (Nate, 18 Dec 2026), in a real browser
// against Supabase's local version: Settings > "Show weights in" drives the
// Stats graph and records, the workout total and the planner's History. The
// lb/kg switch on an exercise changes only what you type: the weight box, its
// steps and the set list. The planner's History set editor types in the
// exercise's own unit too, never Show weights in (Nate, 20 Dec, decision B).
import { expect, test, type Page } from '@playwright/test';
import { register, profileRow, sql } from './helpers';

// When one fails, print what the screen and the browser said, so the run's log shows why.
const said = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const lines: string[] = [];
  said.set(page, lines);
  page.on('console', (m) => { if (m.type() === 'error') lines.push(m.text()); });
  page.on('pageerror', (e) => lines.push(e.message));
});
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(`--- ${info.title}\n${(await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'no screen')).slice(0, 1500)}\n${(said.get(page) ?? []).join('\n').slice(0, 3000)}`);
});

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
  await expect(page.getByTestId('summary-total')).toHaveText('454 kg');
  // The summary has the same toggle.
  await page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'lb', exact: true }).click();
  await expect(page.getByTestId('summary-total')).toHaveText('1,000 lb');
  await page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: 'kg', exact: true }).click();
  await expect(page.getByTestId('summary-total')).toHaveText('454 kg');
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

test("the planner's History set editor types in the exercise's own unit, not Show weights in", async ({ page }) => {
  const email = await register(page, 'One Unit Max');
  await startCurl(page, email);
  // On the phone this curl is typed in kg; the account shows pounds.
  await page.getByRole('group', { name: 'Enter in' }).getByRole('button', { name: 'kg', exact: true }).click();
  await page.getByLabel('Weight in kg').fill('50');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByText('50 kg × 10')).toBeVisible();
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).last().click();
  await expect(page.getByText('Workout complete')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.poll(async () => (await sql<{ unit: string }>(
    'select d.unit from public.exercise_display_units d join public.profiles p on p.id = d.user_id where lower(p.email) = lower($1)', [email]))[0]?.unit).toBe('kg');
  expect((await profileRow(email)).totals_unit).toBe('lb');

  await page.goto('/planner/history');
  await page.getByRole('row', { name: /1,102 lb/ }).click();
  await expect(page.getByText(/^110\.\d+ lb × 10$/)).toBeVisible(); // shown in Show weights in
  await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
  // The box is in kg, the curl's own unit, holding what was typed.
  await expect(page.getByText('Weight (kg)', { exact: true })).toBeVisible();
  const box = page.getByLabel('Weight in kg of set 1');
  await expect(box).toHaveValue('50');
  await box.fill('60');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(async () => (await sql<{ v: string; u: string }>(
    `select l.entered_value::text as v, l.entered_unit as u from public.set_logs l join public.profiles p on p.id = l.user_id
     where lower(p.email) = lower($1) and l.deleted_at is null`, [email]))[0]).toEqual({ v: '60.000', u: 'kg' });
  await expect(page.getByText(/^132\.\d+ lb × 10$/)).toBeVisible(); // still shown in pounds
});
