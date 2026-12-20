// In a real browser against Supabase's local version: the coach's card list is
// called "Input from Coach" (phone Home, the Coach screen, the planner's tab),
// the Coach screen shows the cards above its about panel and the examples, and
// Home offers Start today for a campaign waiting to start (newest draft only;
// no button while another campaign still has days left; the confirm; Week 1
// shows after). Once the running campaign has had its last day, Start today
// ends it and starts the new one (Nate, 20 Dec). The start date is the
// training day when the button is tapped, not when Home was made.
import { expect, test } from '@playwright/test';
import { register, sql } from './helpers';
import { addDays, trainingDay } from '../../src/rules/days';

async function userId(email: string) {
  return (await sql<{ id: string }>('select id from public.profiles where lower(email) = lower($1)', [email]))[0].id;
}
async function draft(me: string, name: string, createdAt: string, status = 'draft', startDate = '2026-01-05') {
  const id = (await sql<{ id: string }>(
    `insert into public.campaigns (user_id, name, start_date, week_count, status, created_at) values ($1, $2, $5, 4, $3, $4) returning id`,
    [me, name, status, createdAt, startDate],
  ))[0].id;
  return id;
}
async function cardRow(me: string) {
  await sql(
    `insert into public.proposals (user_id, source, kind, applies_to, summary_lines, payload, status, expires_at)
     values ($1, 'ChatGPT', 'exercise', 'library', array['Waiting card line'], '{}'::jsonb, 'pending', now() + interval '1 day')`,
    [me],
  );
}

test('the Coach screen shows Input from Coach first, above the about panel and the examples; Home and the planner use the same name', async ({ page }) => {
  const me = await userId(await register(page, 'Input Ida'));
  await cardRow(me);
  await page.goto('/app/coach');
  const list = page.getByRole('region', { name: 'Input from Coach', exact: true });
  await expect(list).toContainText('Input from Coach · 1 waiting');
  const about = page.getByRole('region', { name: 'About your coach' });
  const guide = page.getByRole('region', { name: 'What you can ask your coach' });
  const [l, a, g] = await Promise.all([list.boundingBox(), about.boundingBox(), guide.boundingBox()]);
  expect(l!.y).toBeLessThan(a!.y);
  expect(a!.y).toBeLessThan(g!.y);
  await page.goto('/app');
  await expect(page.getByRole('region', { name: 'Input from Coach summary' })).toContainText('Input from Coach');
  await expect(page.getByText('Inbox', { exact: true })).toHaveCount(0);
  await page.goto('/planner/proposals');
  await expect(page.getByRole('link', { name: /^Input from Coach/ })).toBeVisible();
  await expect(page.getByText('Proposals', { exact: true })).toHaveCount(0);
});

test('Home shows no Start button with no waiting campaign', async ({ page }) => {
  await register(page, 'Start None');
  await page.goto('/app');
  await expect(page.getByRole('region', { name: 'Campaign ready' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start today' })).toHaveCount(0);
});

test('Home offers only the newest waiting campaign; Start today asks first, then starts it today', async ({ page }) => {
  const me = await userId(await register(page, 'Start Sam'));
  await draft(me, 'Older Block', '2026-12-01T10:00:00Z');
  const newest = await draft(me, 'Newest Block', '2026-12-10T10:00:00Z');
  await page.goto('/app');
  const panel = page.getByRole('region', { name: 'Campaign ready' });
  await expect(panel).toContainText('Newest Block is ready.');
  await expect(page.getByText('Older Block')).toHaveCount(0);
  // Declining the question leaves it a draft.
  let asked = '';
  page.once('dialog', (d) => { asked = d.message(); void d.dismiss(); });
  await panel.getByRole('button', { name: 'Start today' }).click();
  await expect.poll(() => asked).toBe('Week 1 is this week. Start Newest Block?');
  expect((await sql<{ status: string }>('select status from public.campaigns where id = $1', [newest]))[0].status).toBe('draft');
  // Accepting starts it with today as the start date, and Home shows Week 1.
  page.once('dialog', (d) => { void d.accept(); });
  await panel.getByRole('button', { name: 'Start today' }).click();
  await expect(page.getByText('Newest Block · Week 1 of 4')).toBeVisible();
  const row = (await sql<{ status: string; start_date: string }>(`select status, to_char(start_date, 'YYYY-MM-DD') as start_date from public.campaigns where id = $1`, [newest]))[0];
  expect(row.status).toBe('active');
  expect(row.start_date).not.toBe('2026-01-05');
  expect(new Date(`${row.start_date}T12:00:00Z`).getTime()).toBeGreaterThan(Date.now() - 2 * 86400_000);
});

test('with a campaign running, Home says when the waiting one can start and has no button', async ({ page }) => {
  const me = await userId(await register(page, 'Start Rae'));
  // Started a week ago, four weeks long: days left.
  await draft(me, 'Running Block', '2026-11-01T10:00:00Z', 'active', addDays(new Date().toISOString().slice(0, 10), -7));
  await draft(me, 'Waiting Block', '2026-12-10T10:00:00Z');
  await page.goto('/app');
  await expect(page.getByRole('region', { name: 'Campaign ready' })).toContainText('is ready. It can start after Running Block ends.');
  await expect(page.getByRole('button', { name: 'Start today' })).toHaveCount(0);
});

test('once the running campaign has had its last day, Start today ends it and starts the waiting one', async ({ page }) => {
  const me = await userId(await register(page, 'Start Uma'));
  // Four weeks from 5 Jan 2026: long over, but still marked running until something ends it.
  const old = await draft(me, 'Old Block', '2026-01-01T10:00:00Z', 'active');
  const next = await draft(me, 'Next Block', '2026-12-10T10:00:00Z');
  await page.goto('/app');
  const panel = page.getByRole('region', { name: 'Campaign ready' });
  await expect(panel).toContainText('Next Block is ready. Old Block has had its last day.');
  let asked = '';
  page.once('dialog', (d) => { asked = d.message(); void d.accept(); });
  await panel.getByRole('button', { name: 'Start today' }).click();
  await expect(page.getByText('Next Block · Week 1 of 4')).toBeVisible();
  expect(asked).toBe('Week 1 is this week. Start Next Block? Old Block has had its last day and will end.');
  const rows = await sql<{ id: string; status: string }>('select id, status from public.campaigns where id = any($1)', [[old, next]]);
  expect(rows.find((r) => r.id === old)!.status).toBe('finished');
  expect(rows.find((r) => r.id === next)!.status).toBe('active');
  await expect(page.getByRole('region', { name: 'Campaign ready' })).toHaveCount(0);
});

test('Start today saves the training day when it is tapped, not the day Home was made', async ({ page }) => {
  const email = await register(page, 'Start Vic');
  const me = await userId(email);
  const next = await draft(me, 'Clock Block', '2026-12-10T10:00:00Z');
  const zone = (await sql<{ time_zone: string }>('select time_zone from public.profiles where id = $1', [me]))[0].time_zone;
  // The phone's clock says two days ago while the server made Home for today: the saved date follows the
  // phone's clock at the tap, as for a Home left open overnight or a kept copy shown the next morning.
  const tapped = new Date(Date.now() - 2 * 86400_000);
  await page.clock.setFixedTime(tapped);
  await page.goto('/app');
  const panel = page.getByRole('region', { name: 'Campaign ready' });
  page.once('dialog', (d) => { void d.accept(); });
  await panel.getByRole('button', { name: 'Start today' }).click();
  await expect.poll(async () => (await sql<{ status: string }>('select status from public.campaigns where id = $1', [next]))[0].status).toBe('active');
  const row = (await sql<{ start_date: string }>(`select to_char(start_date, 'YYYY-MM-DD') as start_date from public.campaigns where id = $1`, [next]))[0];
  expect(row.start_date).toBe(trainingDay(tapped, zone));
  expect(row.start_date).not.toBe(trainingDay(new Date(), zone));
});
