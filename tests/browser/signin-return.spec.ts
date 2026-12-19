// The 6B fix (design Section 13): sign-in returns to the page that sent the
// person there, only ever on this site; with nowhere to return to, a computer
// opens Coach setup (or the planner once a coach is connected) and a phone
// opens Home. From the Home Screen app, sign-in says the last Face ID is expected.
import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { profileRow, register, sql } from './helpers';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function signOut(page: Page) {
  await page.goto('/app');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/signin');
}
const signIn = (page: Page) => page.getByRole('button', { name: 'Sign in' }).click();
const path = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search;

test('a signed-out planner or phone page passes its own path, and sign-in returns there', async ({ page }) => {
  await register(page, 'Return Rae');
  await signOut(page);

  await page.goto('/planner/library');
  await page.waitForURL('**/signin?next=*');
  expect(path(page)).toBe('/signin?next=%2Fplanner%2Flibrary');
  await signIn(page);
  await page.waitForURL('**/planner/library');
  await signOut(page);

  // The loading screen is already on its way when the page finds nobody signed in, so the move to sign-in follows a moment later.
  await page.goto('/planner/coach-setup');
  await page.waitForURL('**/signin?next=*');
  expect(path(page)).toBe('/signin?next=%2Fplanner%2Fcoach-setup');
  await expect(page.locator('main')).toContainText('Sign in with your passkey. If a code appears, scan it with your iPhone.');

  await page.goto('/app/settings');
  await page.waitForURL('**/signin?next=*');
  expect(path(page)).toBe('/signin?next=%2Fapp%2Fsettings');
  await signIn(page);
  await page.waitForURL('**/app/settings');
});

test('sign-in refuses to send anyone to another site', async ({ page }) => {
  await register(page, 'Safe Sid');
  await signOut(page);
  for (const next of ['//evil.com', '%2F%2Fevil.com', '/%5Cevil.com', 'https://evil.com']) {
    await page.goto(`/signin?next=${next}`);
    await signIn(page);
    await page.waitForURL('**/planner/coach-setup');
    expect(new URL(page.url()).host).toBe('localhost:3000');
    await signOut(page);
  }
});

test('on a computer with no return path: Coach setup until a coach is connected, then the planner', async ({ page }) => {
  const email = await register(page, 'Desk Dana');
  await signOut(page);
  await signIn(page);
  await page.waitForURL('**/planner/coach-setup');

  await sql(`update public.profiles set setup_done = array['coach'] where id = $1`, [(await profileRow(email)).id]);
  await signOut(page);
  await signIn(page);
  await page.waitForURL((u) => u.pathname.startsWith('/planner') && !u.pathname.startsWith('/planner/coach-setup'));
});

test('on a computer, someone who chose to go without a coach opens the planner, not Coach setup', async ({ page }) => {
  const email = await register(page, 'Solo Sam');
  await sql(`update public.profiles set setup_done = array['no_coach'] where id = $1`, [(await profileRow(email)).id]);
  await signOut(page);
  await signIn(page);
  await page.waitForURL((u) => u.pathname.startsWith('/planner') && !u.pathname.startsWith('/planner/coach-setup'));
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('with no return path, sign-in opens Home', async ({ page }) => {
    // Joined in Safari: the walk-through comes after the account-ready check.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
    });
    const code = randomBytes(24).toString('hex');
    await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', $2)`, [code, 'Phone Pia']);
    await page.goto(`/register#code=${code}`);
    await page.getByLabel('Email').fill(`pia${Date.now()}@example.test`);
    await page.getByRole('button', { name: 'Create passkey' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.waitForURL('**/register/add-to-home');
    await signOut(page);
    await expect(page.locator('main')).toContainText('Sign in with Face ID or Touch ID.');
    await signIn(page);
    await page.waitForURL('**/app');
    await expect(page.getByText('Hi, Phone Pia')).toBeVisible();
  });

  test('from the Home Screen, sign-in says the last Face ID is expected', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto('/app');
    await page.waitForURL('**/signin?next=%2Fapp');
    await expect(page.locator('main p').first()).toHaveText("One last Face ID and you're in.");
  });
});
