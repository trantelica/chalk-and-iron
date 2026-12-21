// Fix-order item 8, in a real browser against Supabase's local version: Admin
// has ‹ Back at the top and the bottom, its Links list shows every waiting link
// and only the five most recent others until Show older links is tapped, and
// the workout dial's fill is the accent color in every skin and background.
import { expect, test } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { register, profileRow, sql } from './helpers';

test('Admin has Back at the top and the bottom, and a short Links list with Show older links', async ({ page }) => {
  const email = await register(page, 'Admin Tidy');
  const me = await profileRow(email);
  await sql(`update public.profiles set is_admin = true where id = $1`, [me.id]);
  // A known set of links: 2 waiting, then 8 others (cancelled, expired) made a day apart, newest first.
  await sql(`delete from public.invites`);
  const make = (label: string, daysAgo: number, state: 'waiting' | 'cancelled' | 'expired') =>
    sql(
      `insert into public.invites (code_hash, purpose, label, created_at, expires_at, cancelled_at)
       values (app.hash_code($1), 'invite', $2, now() - make_interval(days => $3),
               case when $4 = 'expired' then now() - interval '1 hour' else now() + interval '5 days' end,
               case when $4 = 'cancelled' then now() else null end)`,
      [randomBytes(24).toString('hex'), label, daysAgo, state]);
  await make('Waiting old', 40, 'waiting'); // a waiting link is shown however old it is
  await make('Waiting new', 0, 'waiting');
  for (let i = 1; i <= 8; i++) await make(`Other ${i}`, i, i % 2 ? 'cancelled' : 'expired');

  await page.goto('/planner/admin');
  const rows = page.getByRole('heading', { name: 'Links' }).locator('xpath=following-sibling::table[1]//tbody/tr');
  await expect(rows).toHaveCount(7); // 2 waiting + the 5 most recent others

  // Back is at the top (before the first heading after Admin) and at the bottom.
  const backs = page.getByRole('link', { name: '‹ Back' });
  await expect(backs).toHaveCount(2);
  const [top, bottom] = [await backs.first().boundingBox(), await backs.last().boundingBox()];
  const h2 = await page.getByRole('heading', { name: 'Invite someone' }).boundingBox();
  expect(top!.y).toBeLessThan(h2!.y);
  expect(bottom!.y).toBeGreaterThan(h2!.y);
  await expect(backs.first()).toHaveAttribute('href', '/app');

  for (const l of ['Waiting old', 'Waiting new', 'Other 1', 'Other 5']) await expect(rows.filter({ hasText: l })).toHaveCount(1);
  for (const l of ['Other 6', 'Other 7', 'Other 8']) await expect(rows.filter({ hasText: l })).toHaveCount(0);

  await page.getByRole('button', { name: 'Show older links' }).click();
  await expect(rows).toHaveCount(10);
  for (const l of ['Other 6', 'Other 7', 'Other 8']) await expect(rows.filter({ hasText: l })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Show older links' })).toHaveCount(0);
  expect(page.url()).toContain('/planner/admin'); // revealed in place
});

test('Admin shows no Show older links button when there are five or fewer other links', async ({ page }) => {
  const email = await register(page, 'Admin Few');
  await sql(`update public.profiles set is_admin = true where lower(email) = lower($1)`, [email]);
  await sql(`delete from public.invites`);
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', 'Only one')`, [randomBytes(24).toString('hex')]);
  await page.goto('/planner/admin');
  await expect(page.getByText('Only one')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show older links' })).toHaveCount(0);
});

for (const [skin, bg] of [['chalk', 'flat'], ['chalk', 'steel'], ['chalk', 'plates'], ['chalk', 'board'], ['arcade', ''], ['liquid', '']] as const) {
  test(`the dial's fill is the accent color (${skin}${bg ? `, ${bg}` : ''})`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 759 });
    const email = await register(page, `Dial ${skin}`);
    await sql(`update public.profiles set skin = $2 where lower(email) = lower($1)`, [email, skin]);
    await page.goto('/app/workout');
    await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
    await page.getByLabel('Search your library').fill('Barbell Curl');
    await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
    await page.getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: 'Start exercise' }).click();
    if (bg) await page.evaluate((b) => document.documentElement.setAttribute('data-bg', b), bg);
    const fill = page.locator('svg.dial .dial-fill');
    await expect(fill).toHaveCount(1);
    const read = () => page.evaluate(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--accent)';
      document.body.appendChild(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      return { accent, fill: getComputedStyle(document.querySelector('svg.dial .dial-fill')!).fill };
    });
    const colors = await read();
    expect(colors.fill).toBe(colors.accent);
    // It follows the chosen accent too.
    await page.evaluate(() => document.documentElement.setAttribute('data-accent', 'blue'));
    const blue = await read();
    expect(blue.fill).toBe(blue.accent);
    expect(blue.accent).not.toBe(colors.accent);
    // The rest ring and the dial background keep their own colors.
    const back = await page.evaluate(() => getComputedStyle(document.querySelector('svg.dial .dial-back')!).fill);
    expect(back).not.toBe(colors.accent);
  });
}
