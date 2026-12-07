// Stage 6A, the time zone (spec Section 5, Settings and Home; design Section
// 13) in a real browser against Supabase's local version: the choice in
// Settings (the phone's zone first, then a searchable list) saves at once,
// and Home's notice offers the phone's zone when it differs from the
// account's. The test browser plays a phone set to Tokyo time. How it looks
// stays on the iPhone checklist (docs/SETUP.md step BS).
import { expect, test, type Page } from '@playwright/test';
import { profileRow, register, sql } from './helpers';
import { trainingDay } from '../../src/rules/days';

test.use({ timezoneId: 'Asia/Tokyo' });

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(`--- ${info.title}\n` + (await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'no screen')).slice(0, 1500));
});

const saved = (page: Page) => expect(page.getByRole('status')).toHaveText('Saved');
const setZone = (email: string, zone: string) => sql(`update public.profiles set time_zone = $2 where lower(email) = lower($1)`, [email, zone]);
const todayLabel = (zone: string) => {
  const d = trainingDay(new Date(), zone);
  return `Today · ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}`;
};

test('joining keeps the phone\'s zone, and Home shows no notice while they match', async ({ page }) => {
  const email = await register(page, 'Zone Zara');
  expect((await profileRow(email)).time_zone).toBe('Asia/Tokyo');
  await expect(page.getByText(todayLabel('Asia/Tokyo'))).toBeVisible();
  await expect(page.getByRole('note', { name: 'Time zone' })).toHaveCount(0);
});

test('Home offers the phone\'s zone when the account\'s differs: Switch moves the account, and Home follows at once', async ({ page }) => {
  const email = await register(page, 'Zone Zeke');
  await setZone(email, 'America/Denver');
  await page.goto('/app');
  const notice = page.getByRole('note', { name: 'Time zone' });
  await expect(notice).toContainText('This phone is on Tokyo time (Asia/Tokyo). Your account is on Denver time (America/Denver).');
  await expect(page.getByText(todayLabel('America/Denver'))).toBeVisible();
  await notice.getByRole('button', { name: 'Switch to Tokyo' }).click();
  await expect(notice).toHaveCount(0);
  await expect.poll(async () => (await profileRow(email)).time_zone).toBe('Asia/Tokyo');
  // Home follows the new zone without a reload by hand.
  await expect(page.getByText(todayLabel('Asia/Tokyo'))).toBeVisible();
  await page.reload();
  await expect(page.getByRole('note', { name: 'Time zone' })).toHaveCount(0);
});

test('Keep hides the notice on this phone until the zones change again', async ({ page }) => {
  const email = await register(page, 'Zone Kim');
  await setZone(email, 'America/Denver');
  await page.goto('/app');
  const notice = page.getByRole('note', { name: 'Time zone' });
  await notice.getByRole('button', { name: 'Keep Denver' }).click();
  await expect(notice).toHaveCount(0);
  expect((await profileRow(email)).time_zone).toBe('America/Denver');
  await page.reload();
  await expect(page.getByText(todayLabel('America/Denver'))).toBeVisible();
  await expect(page.getByRole('note', { name: 'Time zone' })).toHaveCount(0);
  // A different account zone is a new difference: the notice comes back.
  await setZone(email, 'Europe/London');
  await page.reload();
  await expect(page.getByRole('note', { name: 'Time zone' })).toContainText('Your account is on London time (Europe/London).');
});

test('Settings: the phone\'s zone first, then a searchable list; each choice saves at once', async ({ page }) => {
  const email = await register(page, 'Zone Zed');
  await setZone(email, 'America/Denver');
  await page.goto('/app/settings');
  const group = page.getByRole('group', { name: 'Time zone' });
  await expect(group).toContainText('Denver (America/Denver)');

  // Searching for a city, and picking it.
  await group.getByRole('button', { name: 'Change time zone' }).click();
  const options = group.getByRole('list', { name: 'Time zones' });
  // The phone's zone comes first, before the search box.
  await expect(group.getByRole('button', { name: 'This device: Tokyo (Asia/Tokyo)' })).toBeVisible();
  await group.getByRole('searchbox', { name: 'Search time zones' }).fill('chica');
  await expect(options.getByRole('button')).toHaveCount(1);
  await options.getByRole('button', { name: /^Chicago \(America\/Chicago\), UTC−[56]$/ }).click();
  await saved(page);
  await expect(group).toContainText('Chicago (America/Chicago)');
  await expect.poll(async () => (await profileRow(email)).time_zone).toBe('America/Chicago');

  // Nothing matches: says so, and changes nothing.
  await group.getByRole('button', { name: 'Change time zone' }).click();
  await group.getByRole('searchbox', { name: 'Search time zones' }).fill('Atlantis');
  await expect(options).toContainText('No time zone matches “Atlantis”.');
  // The phone's zone, in one tap.
  await group.getByRole('button', { name: 'This device: Tokyo (Asia/Tokyo)' }).click();
  await saved(page);
  await expect.poll(async () => (await profileRow(email)).time_zone).toBe('Asia/Tokyo');

  // The daily reminder's line names the zone it follows.
  await page.getByRole('switch', { name: 'Daily reminder' }).click();
  await saved(page);
  await expect(page.getByText('Sent at 7:00 am (Asia/Tokyo)', { exact: false })).toBeVisible();

  // Kept, and Home has no notice now that the zones match.
  await page.reload();
  await expect(page.getByRole('group', { name: 'Time zone' })).toContainText('Tokyo (Asia/Tokyo)');
  await page.goto('/app');
  await expect(page.getByText(todayLabel('Asia/Tokyo'))).toBeVisible();
  await expect(page.getByRole('note', { name: 'Time zone' })).toHaveCount(0);
});

test('a zone the account does not know is refused and the choice goes back', async ({ page }) => {
  const email = await register(page, 'Zone Ned');
  await page.goto('/app/settings');
  const group = page.getByRole('group', { name: 'Time zone' });
  await expect(group).toContainText('Tokyo (Asia/Tokyo)');
  // Pretend the database refuses the save, as it would for a name that is not real.
  await page.route('**/rest/v1/rpc/set_notification_settings', (r) => r.fulfill({
    status: 400, contentType: 'application/json',
    body: JSON.stringify({ code: '22023', message: '"Asia/Tokyo2" is not a time zone this app knows. Pick one from the list, for example America/Denver.' }),
  }));
  await group.getByRole('button', { name: 'Change time zone' }).click();
  await group.getByRole('searchbox', { name: 'Search time zones' }).fill('denver');
  await group.getByRole('list', { name: 'Time zones' }).getByRole('button').first().click();
  await expect(page.getByText('Not saved: "Asia/Tokyo2" is not a time zone this app knows', { exact: false })).toBeVisible();
  await expect(group).toContainText('Tokyo (Asia/Tokyo)');
  expect((await profileRow(email)).time_zone).toBe('Asia/Tokyo');
});
