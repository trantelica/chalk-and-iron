'use client';
import { lookAttributes, type Look } from '@/rules/look';

/**
 * Puts the chosen look on the page at once: one attribute each for skin,
 * accent and background (design Section 8). No reload, and no layout rule
 * refers to a skin, so nothing moves.
 */
export function applyLook(l: Look): void {
  const a = lookAttributes(l);
  const el = document.documentElement;
  el.setAttribute('data-skin', a.skin);
  if (a.accent) el.setAttribute('data-accent', a.accent); else el.removeAttribute('data-accent');
  el.setAttribute('data-bg', a.bg);
}
