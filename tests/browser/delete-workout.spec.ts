// Delete workout in the planner's History (Nate, 26 Dec 2026), in a real
// browser against Supabase's local version. The phone's own copy cannot bring
// a deleted workout back, by Reopen or in "Last time".
import { expect, test } from '@playwright/test';
import { register, sql } from './helpers';

test('a workout deleted in History is gone, and the phone cannot reopen it', async ({ page, context }) => {
  const email = await register(page, 'Delete Dee');
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await page.getByLabel('Weight in lb').fill('100');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  const sessions = () => sql<{ status: string }>('select s.status from public.sessions s join public.profiles p on p.id = s.user_id where p.email = $1', [email]);
  await expect.poll(sessions).toEqual([{ status: 'active' }]);

  // While it runs, History does not offer it.
  const planner = await context.newPage();
  await planner.goto('/planner/history');
  await planner.getByRole('row', { name: /Ad-hoc workout/ }).click();
  await expect(planner.getByText('This workout is still running on the phone')).toBeVisible();
  await expect(planner.getByRole('button', { name: 'Delete workout' })).toHaveCount(0);

  await page.bringToFront();
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).last().click();
  await expect(page.getByText('Workout complete')).toBeVisible();
  await expect.poll(sessions).toEqual([{ status: 'finished' }]);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForURL('**/app');
  await page.goto('/app/workout');
  await expect(page.getByRole('button', { name: 'Reopen Ad-hoc workout' })).toBeVisible();

  // Cancel changes nothing; OK deletes it.
  await planner.reload();
  await planner.getByRole('row', { name: /Ad-hoc workout/ }).click();
  let asked = '';
  planner.once('dialog', (d) => { asked = d.message(); void d.dismiss(); });
  await planner.getByRole('button', { name: 'Delete workout' }).click();
  await expect(planner.getByRole('button', { name: 'Delete workout' })).toBeEnabled();
  expect(asked).toContain('everything logged in it (1 set');
  expect(await sessions()).toHaveLength(1);
  planner.once('dialog', (d) => void d.accept());
  await planner.getByRole('button', { name: 'Delete workout' }).click();
  await expect(planner.getByText('No sessions yet.')).toBeVisible();
  expect(await sessions()).toHaveLength(0);

  // The phone still shows its own copy until it asks; Reopen finds it deleted.
  await page.bringToFront();
  await page.getByRole('button', { name: 'Reopen Ad-hoc workout' }).click();
  await expect(page.getByText("Ad-hoc workout was deleted in History, so it can't be reopened.")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reopen Ad-hoc workout' })).toHaveCount(0);
  expect(await sessions()).toHaveLength(0);
});
