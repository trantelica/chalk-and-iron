// TEMPORARY, removed in the next commit: how often an ordinary tap right after the finish loses The Steel.
import { expect, test } from '@playwright/test';
import { register } from './helpers';

test('count: ordinary taps on The Steel as soon as it opens', async ({ page }) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await register(page, 'Count Cy');
  const tally = { stayed: 0, errorPage: 0, cameBack: 0, other: 0 };
  const until = Date.now() + 150000;
  for (let i = 0; i < 20 && Date.now() < until; i++) {
    await page.goto('/app/workout');
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith(':summary')).forEach((k) => localStorage.removeItem(k)));
    await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
    await page.getByLabel('Search your library').fill('Barbell Curl');
    await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
    await page.getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: 'Start exercise' }).click();
    await page.getByLabel('Weight in lb').fill('100');
    await page.getByLabel('Reps').fill('10');
    await page.getByRole('button', { name: 'Log set' }).click();
    await page.getByRole('button', { name: 'Pull down the full workout' }).click();
    await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
    await page.evaluate(() => { Math.random = () => 0.99; });
    await page.getByRole('button', { name: 'Finish workout' }).last().click();
    // From here, the same steps as one-unit.spec.ts lines 52 to 56.
    await expect(page.getByText('Workout complete')).toBeVisible();
    await expect(page.getByTestId('summary-total')).toHaveText(/1,000 lb|454 kg/);
    await page.getByRole('group', { name: 'Show weights in' }).locator('button[aria-pressed="false"]').click();
    await page.waitForTimeout(700);
    if (await page.getByText("This page didn't load").count()) {
      tally.errorPage++;
      await page.getByRole('button', { name: 'Try again' }).click();
      if (await page.getByTestId('summary-total').waitFor({ state: 'attached', timeout: 8000 }).then(() => true, () => false)) tally.cameBack++;
    } else if (await page.getByTestId('summary-total').count()) tally.stayed++; else tally.other++;
    const done = page.getByRole('button', { name: 'Done' });
    if (await done.count()) { await done.click(); await page.waitForURL('**/app'); }
  }
  console.log('STEEL COUNT', JSON.stringify(tally), JSON.stringify([...new Set(errors)].slice(0, 4)));
});
