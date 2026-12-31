// The finished-workout summary stays on the screen when Show: lb | kg is
// tapped, whatever its drawing is doing (30 Dec 2026). The Steel threw when it
// was tapped before its first frame, and the error page took the summary's
// place: the failure tests/browser/one-unit.spec.ts met now and then.
import { expect, test, type Page } from '@playwright/test';
import { register } from './helpers';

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

/** Logs 100 lb for 10 and stops at the last Finish workout button. */
async function toTheFinish(page: Page) {
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await page.getByLabel('Weight in lb').fill('100');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByText('100 lb × 10')).toBeVisible();
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.getByRole('dialog', { name: 'Full workout' }).getByRole('button', { name: 'Finish workout' }).click();
}
const finish = (page: Page) => page.getByRole('button', { name: 'Finish workout' }).last();
/** The random pick lands on the last of the skin's three: for Chalk and Iron, The Steel. */
const pickTheSteel = (page: Page) => page.evaluate(() => { Math.random = () => 0.99; });
const show = (page: Page, unit: 'lb' | 'kg') => page.getByRole('group', { name: 'Show weights in' }).getByRole('button', { name: unit, exact: true });

test('kg tapped before The Steel has drawn its first frame: the summary stays, in kg', async ({ page }) => {
  // Holds every animation frame while asked to, so the tap always lands in the moment before the first one.
  await page.addInitScript(() => {
    const w = window as unknown as { hold: boolean; held: FrameRequestCallback[] };
    const real = window.requestAnimationFrame.bind(window);
    w.hold = false;
    w.held = [];
    window.requestAnimationFrame = (f) => (w.hold && document.querySelector('.s-steel canvas') ? w.held.push(f) : real(f));
  });
  await register(page, 'Early Tap Ada');
  await toTheFinish(page);
  await pickTheSteel(page);
  await page.evaluate(() => { (window as unknown as { hold: boolean }).hold = true; });
  await finish(page).dispatchEvent('click');
  await expect(page.locator('main[data-summary="steel"]')).toBeAttached();
  await expect.poll(() => page.evaluate(() => (window as unknown as { held: unknown[] }).held.length)).toBeGreaterThan(0);
  await show(page, 'kg').dispatchEvent('click'); // sent straight to the button: an ordinary tap waits for a frame
  await expect(page.getByTestId('summary-total')).toHaveText('454 kg');
  await page.evaluate(() => {
    const w = window as unknown as { hold: boolean; held: FrameRequestCallback[] };
    w.hold = false;
    w.held.splice(0).forEach((f) => requestAnimationFrame(f));
  });
  await expect(page.locator('.s-steel canvas').first()).toBeVisible();
  await show(page, 'lb').click();
  await expect(page.getByTestId('summary-total')).toHaveText('1,000 lb');
  await expect(page.getByTestId('summary-scene')).toBeVisible();
});

test('a summary that cannot redraw in the other unit gives way to the plain one, not the error page', async ({ page }) => {
  await register(page, 'Plain Pat');
  await toTheFinish(page);
  await pickTheSteel(page);
  await finish(page).click();
  await expect(page.locator('main[data-summary="steel"]')).toBeAttached();
  await expect(page.locator('.s-steel .hint')).toHaveCSS('opacity', '0', { timeout: 20000 }); // it has wiped itself clean, so it has drawn
  await page.evaluate(() => { CanvasRenderingContext2D.prototype.getImageData = () => { throw new Error('This phone cannot redraw'); }; });
  await show(page, 'kg').click();
  await expect(page.getByTestId('summary-plain')).toContainText('454');
  await expect(page.getByTestId('summary-total')).toHaveText('454 kg');
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
});
