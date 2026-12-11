import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ACCENTS, BACKGROUNDS, SKINS, backgroundApplies, lookAttributes, skinsFor } from '@/rules/look';
import { CARDIO_PLANS } from '@/rules/coach-intake';
// @ts-expect-error plain JavaScript build script
import { buildCss, loadTokens } from '../../scripts/build-tokens.mjs';

const root = join(import.meta.dirname, '..', '..');

describe('the look choices', () => {
  const t = loadTokens();
  it('are the skins, accents and backgrounds the token files define', () => {
    expect(SKINS.map(([id, n]) => [id, n])).toEqual(t.skins.map((s: { id: string; name: string }) => [s.id, s.name]).sort((a: string[], b: string[]) => SKINS.findIndex(([i]) => i === a[0]) - SKINS.findIndex(([i]) => i === b[0])));
    expect(ACCENTS.map(([id, n]) => [id, n])).toEqual(t.accents.accents.map((a: { id: string; name: string }) => [a.id, a.name]));
    expect(BACKGROUNDS.map(([id, n]) => [id, n])).toEqual(t.backgrounds.backgrounds.map((b: { id: string; name: string }) => [b.id, b.name]));
  });
  it('offer only the skins the account allows, all three by default', () => {
    expect(skinsFor(undefined).map(([id]) => id)).toEqual(['chalk', 'arcade', 'liquid']);
    expect(skinsFor(['chalk', 'arcade', 'liquid']).map(([id]) => id)).toEqual(['chalk', 'arcade', 'liquid']);
    expect(skinsFor(['liquid', 'chalk']).map(([id]) => id)).toEqual(['chalk', 'liquid']);
    expect(skinsFor(['chalk']).map(([id]) => id)).toEqual(['chalk']);
  });
  it('keep backgrounds to the Chalk and Iron skin', () => {
    expect(backgroundApplies('chalk')).toBe(true);
    expect(backgroundApplies('arcade')).toBe(false);
    expect(backgroundApplies('liquid')).toBe(false);
  });
  it('become the page attributes; no accent means the skin\'s own', () => {
    expect(lookAttributes({ skin: 'arcade', accent: null, background: 'flat' })).toEqual({ skin: 'arcade', accent: null, bg: 'flat' });
    expect(lookAttributes({ skin: 'chalk', accent: 'pink', background: 'steel' })).toEqual({ skin: 'chalk', accent: 'pink', bg: 'steel' });
    expect(lookAttributes({ skin: 'chalk', accent: 'chartreuse', background: 'flat' }).accent).toBeNull();
  });
});

describe('the pre-rendered backgrounds', () => {
  const css: string = buildCss();
  it('are pictures kept in the app, behind the base color, for the Chalk and Iron skin only', () => {
    for (const f of ['steel-plate.webp', 'plate-stack.webp', 'chalkboard.webp']) expect(existsSync(join(root, 'public', 'backgrounds', f))).toBe(true);
    expect(css).toMatch(/\[data-skin="chalk"\]\[data-bg="steel"\] \{\n  --background: url\('\/backgrounds\/steel-plate\.webp'\) center \/ cover, #1f1e1c;/);
    expect(css).toMatch(/\[data-skin="chalk"\]\[data-bg="plates"\] \{\n  --background: url\('\/backgrounds\/plate-stack\.webp'\) center \/ cover, #1c1918;/);
    expect(css).toMatch(/\[data-skin="chalk"\]\[data-bg="board"\] \{\n  --background: url\('\/backgrounds\/chalkboard\.webp'\) center \/ cover, #2a292e;/);
    expect(css).not.toMatch(/\[data-skin="(arcade|liquid)"\]\[data-bg/);
  });
  it('are offered in Settings, each with its own tokens', () => {
    expect(BACKGROUNDS.map(([id]) => id)).toEqual(t_backgrounds().backgrounds.map((b) => b.id));
  });
  it('adjust only the tokens backgrounds.json names, and no frame is drawn (Nate, 11 Dec)', () => {
    const b = t_backgrounds();
    for (const bg of b.backgrounds) {
      const block = css.slice(css.indexOf(`[data-bg="${bg.id}"]`));
      const vars = block.slice(block.indexOf('{') + 1, block.indexOf('}')).match(/--[a-z-]+/g) ?? [];
      if (!bg.tokens || !Object.keys(bg.tokens).length) continue;
      const allowed = new Set(Object.keys(bg.tokens).map((k) => `--${k}`));
      expect(vars.every((v: string) => allowed.has(v))).toBe(true);
    }
    expect(css).not.toMatch(/--frame/);
  });
  it('are pinned to the screen, not stretched down the page', () => {
    const g = readFileSync(join(root, 'src', 'styles', 'globals.css'), 'utf8');
    expect(g).toMatch(/body::before \{[^}]*position: fixed; inset: 0; z-index: -1;[^}]*background: var\(--background\);/);
    expect(g).not.toMatch(/body::after/);
  });
});

describe('the cardio question', () => {
  it('offers None, Short warm-ups or finishers, and Sessions of its own', () => {
    expect(CARDIO_PLANS).toEqual([['none', 'None'], ['short', 'Short warm-ups or finishers'], ['sessions', 'Sessions of its own']]);
  });
});

function t_backgrounds(): { backgrounds: { id: string; tokens: Record<string, string> }[] } {
  return JSON.parse(readFileSync(join(root, 'tokens', 'backgrounds.json'), 'utf8'));
}
