'use client';
// Opens the 3D figure for a screen, in the person's own accent. The 3D code
// loads only now; `offline` means it could not, `cannot` that this browser
// can't draw it.
import { litColors } from '@/form/labels';
import type { Lift } from '@/form/lift';
import type { FormColors, Stage } from '@/form/stage';

export async function openStage(host: Element, canvas: HTMLCanvasElement, lift: Lift): Promise<{ stage: Stage; colors: FormColors } | 'offline' | 'cannot'> {
  let tools: typeof import('@/form/stage');
  try { tools = await import('@/form/stage'); } catch { return 'offline'; }
  try {
    const own = tools.formColors();
    const colors = { ...own, ...litColors(getComputedStyle(host).getPropertyValue('--accent').trim(), own) };
    const stage = new tools.Stage(canvas, colors);
    stage.load(lift);
    return { stage, colors };
  } catch { return 'cannot'; }
}
export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
