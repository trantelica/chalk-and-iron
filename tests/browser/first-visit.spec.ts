// Stage 6B (design Section 13), with the fix after the first friend test
// (5 Dec 2026): the first visit on the phone, in a real browser against
// Supabase's own local version. The Join page's email line and privacy note;
// the account-ready check right after the passkey; the Add to Home Screen
// walk-through, one step per screen (iPhone in Safari only); the Get set up
// panel on Home, each step ticking from real state, hiding when closed or
// finished, and coming back from Settings; the empty Today pointing to step 3;
// the Focus mode how-to in Settings. How it looks on a real iPhone stays on
// the checklist in docs/SETUP.md (steps BT and BU).
import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { profileRow, register, sql } from './helpers';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function authenticator(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
}
async function newInvite(name: string) {
  const code = randomBytes(24).toString('hex');
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', $2)`, [code, name]);
  return code;
}
const panel = (page: Page) => page.getByRole('region', { name: 'Get set up' });
const step = (page: Page, n: number, name: string, state: 'done' | 'to do' | 'not needed') => expect(panel(page).getByRole('listitem', { name: `Step ${n}, ${name}, ${state}` })).toBeVisible();
const setupDone = async (email: string) => ((await profileRow(email)).setup_done as string[]).slice().sort();

test('the Join page says the email is only the account name, and in three lines what the admin and the coach can see', async ({ page }) => {
  await page.goto(`/register#code=${await newInvite('Privacy Pat')}`);
  await expect(page.locator('#email-note')).toHaveText('Just your account name. Nothing is emailed to you.');
  const note = page.getByLabel('Privacy', { exact: true });
  await expect(note).toContainText('The admin sees your name, email, the date you joined and how often you use the app and finish workouts, never what is in your workouts or your coach notes.');
  await expect(note).toContainText("The app's owner keeps an encrypted nightly backup for 30 days and does not look at it.");
  await expect(note).toContainText('Your coach sees only what you allow.');
  await expect(note).toContainText('You can download or delete everything at any time.');
});

test.describe('on an iPhone in Safari', () => {
  test.use({ userAgent: IPHONE });
  test('after the passkey: account ready, then Add to Home Screen one step per screen (six), before Home', async ({ page }) => {
    await authenticator(page);
    await page.goto(`/register#code=${await newInvite('Safari Sam')}`);
    await page.getByLabel('Email').fill(`safari${Date.now()}@example.test`);
    await page.getByRole('button', { name: 'Create passkey' }).click();

    // Right after Face ID, before anything else.
    const ready = page.getByRole('region', { name: 'Your account is ready' });
    await expect(ready).toContainText('Your account is ready.');
    await expect(ready).toContainText("You're signed in.");
    await expect(ready).toContainText('No email needed');
    await page.getByRole('button', { name: 'Next' }).click();

    await page.waitForURL('**/register/add-to-home');
    await expect(page.getByRole('heading', { name: 'Add to Home Screen' })).toBeVisible();
    await expect(page.locator('main')).toContainText('iPhone, in Safari');
    await expect(page.locator('main')).toContainText('Or bookmark this page and come back any time.');
    const main = page.locator('main');
    const lines = [
      ['Step 1 of 6', 'Tap the three-line button at the bottom left.'],
      ['Step 2 of 6', 'Tap Share.'],
      ['Step 3 of 6', 'Tap View More.'],
      ['Step 4 of 6', 'Tap Add to Home Screen.'],
      ['Step 5 of 6', 'Keep Open as Web App on. Tap Add.'],
      ['Step 6 of 6', 'Find Chalk and Iron on your Home Screen. Tap it.'],
    ];
    for (const [i, [count, line]] of lines.entries()) {
      await expect(main).toContainText(count);
      await expect(main.locator('.lead')).toHaveText(line);
      await expect(main.getByRole('img')).toHaveCount(1); // one picture per step
      if (i < 5) await expect.poll(() => main.locator('.walk-shot img').evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0); // Nate's screenshot loads, steps 1 to 5
      if (i < lines.length - 1) await page.getByRole('button', { name: 'Next' }).click();
    }
    await expect(main).toContainText("It asks for Face ID one last time. That's expected.");
    await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(main).toContainText('Step 5 of 6');

    await page.getByRole('link', { name: 'Skip for now' }).click();
    await page.waitForURL('**/app');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toContainText('iPhone, in Safari');
    await panel(page).getByRole('link', { name: 'Show me how' }).click();
    await page.waitForURL('**/register/add-to-home');
    // It has its own address that works any time, even signed out (a bookmark, or Skip for now and back).
    await page.context().clearCookies();
    await page.goto('/register/add-to-home');
    await expect(page.getByRole('heading', { name: 'Add to Home Screen' })).toBeVisible();
    await expect(page.locator('main')).toContainText('Step 1 of 6');
  });
});

test.describe('on an iPhone from the home screen', () => {
  test.use({ userAgent: IPHONE });
  test('the passkey goes straight to Home, and step 1 is ticked', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await authenticator(page);
    await page.goto(`/register#code=${await newInvite('Home Hana')}`);
    await page.getByLabel('Email').fill(`homes${Date.now()}@example.test`);
    await page.getByRole('button', { name: 'Create passkey' }).click();
    await expect(page.getByRole('region', { name: 'Your account is ready' })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.waitForURL('**/app');
    await step(page, 1, 'add to Home Screen', 'done');
  });
});

test('Get set up: four steps from real state, kept, hidden when closed, and shown again from Settings', async ({ page }) => {
  const email = await register(page, 'Setup Sue');
  const me = (await profileRow(email)).id as string;

  // A new account: nothing done, the computer steps are spelled out, and Today points to step 3.
  await expect(panel(page)).toBeVisible();
  await step(page, 1, 'add to Home Screen', 'to do');
  await step(page, 2, 'allow notifications', 'to do');
  await step(page, 3, 'set up your coach on a computer', 'to do');
  await step(page, 4, 'ask your coach for your first plan', 'to do');
  await expect(panel(page)).toContainText('/planner/coach-setup');
  await expect(panel(page)).toContainText('Sign in with your passkey. If a code appears, scan it with your iPhone.');
  await expect(panel(page)).not.toContainText('/signin');
  await expect(panel(page)).toContainText('Settings app, tap Focus'); // behind "Use a Focus mode?"
  await expect(panel(page).getByRole('button', { name: 'Allow notifications' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('see step 3 of Get set up');

  // Step 4 ticks from a first accepted plan, and is kept.
  await sql(
    `insert into public.proposals (user_id, source, kind, applies_to, summary_lines, payload, status, decided_at)
     values ($1, 'ChatGPT', 'campaign', 'campaign', array['A plan'], '{}'::jsonb, 'accepted', now())`, [me]);
  await page.reload();
  await step(page, 4, 'ask your coach for your first plan', 'done');
  await expect.poll(async () => await setupDone(email)).toEqual(['plan']);

  // Step 2 ticks when this phone has allowed notifications and its address is saved.
  // The test browser cannot be asked; stand in for "allowed" the way an iPhone would answer.
  await page.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => 'granted' }));
  await page.evaluate((id) => localStorage.setItem(`ci2:${id}:push`, JSON.stringify('https://push.example.test/x')), me);
  await page.reload();
  await step(page, 2, 'allow notifications', 'done');

  // Step 1 ticks when the app runs from the home screen; step 3 stays kept once seen.
  await sql(`update public.profiles set setup_done = setup_done || array['coach'] where id = $1`, [me]);
  await page.reload();
  await step(page, 3, 'set up your coach on a computer', 'done');
  await step(page, 1, 'add to Home Screen', 'to do');

  // Closing it hides it, and it stays hidden.
  await panel(page).getByRole('button', { name: 'Hide' }).click();
  await expect(panel(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Hi, Setup Sue')).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  expect(await setupDone(email)).toContain('dismissed');

  // Settings > Getting started > Show setup steps brings it back.
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.waitForURL('**/app/settings');
  await expect(page.locator('main')).toContainText('Settings app, tap Focus');
  await expect(page.getByRole('heading', { name: 'Getting started' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Account' })).toHaveCount(0); // "Account" is the planner's page for deleting
  await page.getByRole('button', { name: 'Show setup steps' }).click();
  await expect(page.getByText('The setup steps are back on Home.')).toBeVisible();
  expect(await setupDone(email)).not.toContain('dismissed');
  await page.goto('/app');
  await expect(panel(page)).toBeVisible();
});

test('no plan that works: Go without a coach makes steps 3 and 4 not needed, the panel finishes, and it can be undone', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const email = await register(page, 'Free Fay');
  const me = (await profileRow(email)).id as string;
  await expect.poll(async () => await setupDone(email)).toEqual(['home_screen']); // the first visit's own save has landed
  await expect(panel(page)).toBeVisible();
  await panel(page).getByText('No ChatGPT or Claude plan that works?').click();
  await expect(panel(page)).toContainText('Without a coach you won');
  await expect(panel(page)).toContainText('Still works:');
  await panel(page).getByRole('button', { name: 'Go without a coach' }).click();
  await step(page, 3, 'set up your coach on a computer', 'not needed');
  await step(page, 4, 'ask your coach for your first plan', 'not needed');
  await expect.poll(async () => await setupDone(email)).toContain('no_coach');
  // Step 1 ticks from the home-screen app; once step 2 is done too, every step is done or not needed, so the panel goes.
  await sql(`update public.profiles set setup_done = setup_done || array['notifications'] where id = $1`, [me]);
  await page.reload();
  await expect(page.getByText('Hi, Free Fay')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Today' })).toContainText('Build a workout or campaign in the planner');
  await expect(panel(page)).toHaveCount(0);
  // Undo from Coach setup, so a coach can still be set up later.
  await page.goto('/planner/coach-setup');
  await page.getByRole('button', { name: 'Set up a coach after all' }).click();
  await expect.poll(async () => await setupDone(email)).not.toContain('no_coach');
});

test('the panel disappears by itself when all four steps are done', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const email = await register(page, 'Done Dee');
  const me = (await profileRow(email)).id as string;
  // Wait for the first visit's own save first: landing after the update below, it would write back ['home_screen'] alone.
  await expect.poll(async () => await setupDone(email)).toEqual(['home_screen']);
  await sql(`update public.profiles set setup_done = array['notifications','coach','plan'] where id = $1`, [me]);
  await page.reload();
  await expect(page.getByText('Hi, Done Dee')).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect.poll(async () => await setupDone(email)).toContain('home_screen');
});
