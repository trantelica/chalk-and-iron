// Ask for a demo (29 Dec 2026), in a real browser against Supabase's local
// version: a friend asks from the workout, the admin decides on the Admin page,
// and the friend sees the answer. The rules themselves: tests/db/demo-requests.test.ts.
import { expect, test, type Page } from '@playwright/test';
import { profileRow, register, sql } from './helpers';

const showMe = (page: Page) => page.getByRole('button', { name: 'Show Me', exact: true });
const screen = (page: Page) => page.getByRole('dialog', { name: /^Show Me/ });

test('a friend asks, the admin says make it, then declines, and the friend sees each answer', async ({ page, browser }) => {
  // A name of its own, so other tests' requests cannot share its card.
  const name = `Landmine Press ${Date.now()}`;
  const friend = await register(page, 'Asking Amy');
  const me = await profileRow(friend);
  await sql(`update public.exercises set name = $2 where user_id = $1 and name = 'Barbell Good Morning'`, [me.id, name]);

  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill(name);
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await showMe(page).click();
  await expect(screen(page).getByText('No form demo yet.')).toBeVisible();
  await expect(screen(page).getByText('Your name and email go with the request.')).toBeVisible();
  await screen(page).getByRole('button', { name: 'Ask for a demo' }).click();
  await expect(screen(page).getByText(/^You asked for this demo on /)).toBeVisible();
  await expect(screen(page).getByRole('button', { name: 'Ask for a demo' })).toHaveCount(0);

  const other = await browser.newContext();
  const admin = await other.newPage();
  const boss = await profileRow(await register(admin, 'Admin Al'));
  await sql(`update public.profiles set is_admin = true where id = $1`, [boss.id]);
  await admin.goto('/app');
  const link = admin.getByRole('navigation', { name: 'Screens' }).getByRole('link', { name: /^Admin/ });
  await expect(link.getByLabel(/^\d+ waiting$/)).toBeVisible();
  await link.click();
  await admin.waitForURL('**/planner/admin');
  const requests = admin.getByRole('region', { name: 'Demo requests' });
  const card = requests.locator('.panel').filter({ hasText: name }).filter({ hasNotText: 'To make' });
  await expect(card).toContainText(`Asking Amy, ${friend}`);
  await expect(card).toContainText('Barbell · Back');
  await card.getByRole('button', { name: 'Make it' }).click();
  const back = requests.getByRole('button', { name: `Put back ${name}` });
  await expect(back).toBeVisible();
  await expect(card).toHaveCount(0);

  // Opened again, the exercise shows the answer.
  const reopen = async () => { await page.keyboard.press('Escape'); await expect(screen(page)).toHaveCount(0); await showMe(page).click(); };
  await reopen();
  await expect(screen(page).getByText('This demo is being made.')).toBeVisible();

  await back.click();
  await card.getByRole('button', { name: 'Decline' }).click();
  await card.getByLabel('Reason for declining (optional)').fill('The incline press demo is close.');
  await card.getByRole('button', { name: 'Decline request' }).click();
  await expect(card).toHaveCount(0);
  await reopen();
  await expect(screen(page).getByText('No demo is planned for this one. The incline press demo is close.')).toBeVisible();
  await other.close();
});

test('no signal: it says asking needs a connection, and works once there is one', async ({ page, context }) => {
  await register(page, 'Offline Asker');
  await page.goto('/planner/library/workouts');
  const panel = page.getByRole('combobox', { name: 'Exercise shown in this panel' });
  await panel.click();
  await panel.fill('barbell good morning');
  await page.getByRole('listbox').getByRole('option', { name: 'Barbell Good Morning', exact: true }).click();
  await context.setOffline(true);
  await showMe(page).click();
  await expect(screen(page).getByRole('alert')).toHaveText('Asking for a demo needs a connection.');
  await context.setOffline(false);
  await screen(page).getByRole('button', { name: 'Try again' }).click();
  await expect(screen(page).getByRole('button', { name: 'Ask for a demo' })).toBeVisible();
});

test('with a connection it never blames the connection: a fault on our side is said as one, and one lost answer is asked again', async ({ page, context }) => {
  await register(page, 'Online Asker');
  await page.goto('/planner/library/workouts');
  const panel = page.getByRole('combobox', { name: 'Exercise shown in this panel' });
  await panel.click();
  await panel.fill('barbell good morning');
  await page.getByRole('listbox').getByRole('option', { name: 'Barbell Good Morning', exact: true }).click();
  // What the live database answered on 29 Dec 2026.
  const table = /\/rest\/v1\/demo_requests/;
  await context.route(table, (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: 'Could not find the table' }) }));
  await showMe(page).click();
  await expect(screen(page).getByRole('alert')).toHaveText('Something went wrong on our side. Your connection is fine. Try again later.');
  await context.unroute(table);
  await context.route(table, (r) => r.abort(), { times: 1 });
  await screen(page).getByRole('button', { name: 'Try again' }).click();
  await expect(screen(page).getByRole('button', { name: 'Ask for a demo' })).toBeVisible();
});
