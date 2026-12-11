// The Theming acceptance test (docs/SPEC.md Section 8): "Switching skins
// changes no element's position or size on the active workout screen" (rule 6:
// one layout, many skins). Every skin, accent and background is put on a
// running workout and each box is measured against Chalk and Iron's.
//
// What is compared: every box on the screen that is not a run of text. A box
// that holds other boxes (a row, a panel, the screen) must keep its exact
// position and size. A box that holds only text (a button, a line) must keep
// its exact top and height; its width and left edge follow the length of its
// words, which a different font changes, so only the boxes around it are held
// to them. Text sits in boxes of fixed height, so no line may grow or shrink.
import { expect, test, type Page } from '@playwright/test';
import { register } from './helpers';

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(`--- ${info.title}\n` + (await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'no screen')).slice(0, 1500));
});

type Box = { who: string; box: boolean; x: number; y: number; w: number; h: number };

async function measure(page: Page): Promise<Box[]> {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.dust')).toHaveCount(0, { timeout: 5000 }); // the celebration clears itself; it moves on purpose
  return page.evaluate(() => {
    const out: { who: string; box: boolean; x: number; y: number; w: number; h: number }[] = [];
    const all = [document.querySelector('main.phone'), ...document.querySelectorAll('main.phone *')].filter(Boolean) as Element[];
    all.forEach((el, i) => {
      if (el.closest('.fx-layer')) return; // celebrations are effects, not layout
      const cs = getComputedStyle(el);
      if (cs.display === 'inline' || cs.display === 'none' || cs.display === 'contents') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      out.push({
        who: `#${i} <${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}">`,
        box: el.children.length > 0, x: Math.round(r.x * 2) / 2, y: Math.round(r.y * 2) / 2, w: Math.round(r.width * 2) / 2, h: Math.round(r.height * 2) / 2,
      });
    });
    return out;
  });
}

const wear = (page: Page, skin: string, accent: string | null, bg: string) => page.evaluate(([s, a, b]) => {
  const el = document.documentElement;
  el.setAttribute('data-skin', s!);
  if (a) el.setAttribute('data-accent', a); else el.removeAttribute('data-accent');
  el.setAttribute('data-bg', b!);
}, [skin, accent, bg]);

function differences(base: Box[], now: Box[]): string[] {
  const bad: string[] = [];
  if (base.length !== now.length) bad.push(`the number of boxes changed: ${base.length} to ${now.length}`);
  base.forEach((b, i) => {
    const n = now[i];
    if (!n) return;
    const same = b.box ? b.x === n.x && b.y === n.y && b.w === n.w && b.h === n.h : b.y === n.y && b.h === n.h;
    if (!same) bad.push(`${b.who}: was ${b.x},${b.y} ${b.w}x${b.h}, now ${n.x},${n.y} ${n.w}x${n.h}`);
  });
  return bad;
}

async function startCurl(page: Page) {
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await page.getByLabel('Weight in lb').fill('45');
  await page.getByLabel('Reps').fill('8');
}

test('switching skins, accents and backgrounds moves and resizes nothing on the active workout screen', async ({ page }) => {
  await register(page, 'Theme Tess');
  await startCurl(page);
  await wear(page, 'chalk', null, 'flat');
  const base = await measure(page);
  expect(base.length).toBeGreaterThan(20); // a real screen, not an empty one

  for (const [skin, accent, bg] of [
    ['arcade', null, 'flat'], ['liquid', null, 'flat'], ['arcade', 'pink', 'flat'], ['liquid', 'green', 'flat'],
    ['chalk', 'blue', 'flat'], ['chalk', null, 'steel'], ['chalk', null, 'plates'], ['chalk', null, 'board'], ['chalk', 'yellow', 'board'],
  ] as const) {
    await wear(page, skin, accent, bg);
    const now = await measure(page);
    expect(differences(base, now), `${skin}, accent ${accent ?? 'own'}, background ${bg}`).toEqual([]);
  }

  // The skins really are different (the test is not measuring nothing).
  await wear(page, 'arcade', null, 'flat');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--display-font'))).toContain('Bungee');
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Space Grotesk');
  await wear(page, 'liquid', null, 'flat');
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Outfit');
});

test('the same holds after a set is logged', async ({ page }) => {
  await register(page, 'Theme Tom');
  await startCurl(page);
  await page.getByRole('button', { name: 'Log set' }).click();
  await wear(page, 'chalk', null, 'flat');
  const base = await measure(page);
  await wear(page, 'liquid', 'pink', 'flat');
  expect(differences(base, await measure(page)), 'liquid with pink after a logged set').toEqual([]);
  await wear(page, 'arcade', null, 'flat');
  expect(differences(base, await measure(page)), 'arcade after a logged set').toEqual([]);
});
