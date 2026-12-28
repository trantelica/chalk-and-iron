// Every lift that has been drawn, and who may see it. Each loads only when
// someone opens it. tests/form/records.test.ts blocks a merge when a lift is
// shown to anyone without a passing review on record.
import type { Lift } from '../lift';

/**
 * draft: nobody sees it; its review is not finished or it changed since.
 * admin: its review passed, and Nate can look at it on his own phone.
 * everyone: Nate has said yes.
 */
export type Release = 'draft' | 'admin' | 'everyone';
export interface Demo { name: string; release: Release; load: () => Promise<{ lift: Lift }> }

const all = {
  'barbell-back-squat': { name: 'Barbell Back Squat', release: 'admin', load: () => import('./barbell-back-squat') },
  'dumbbell-one-arm-row': { name: 'Dumbbell One-Arm Row', release: 'admin', load: () => import('./dumbbell-one-arm-row') },
  'cable-lat-pulldown': { name: 'Cable Lat Pulldown', release: 'admin', load: () => import('./cable-lat-pulldown') },
  'barbell-bench-press': { name: 'Barbell Bench Press', release: 'admin', load: () => import('./barbell-bench-press') },
  'dumbbell-bench-press': { name: 'Dumbbell Bench Press', release: 'admin', load: () => import('./dumbbell-bench-press') },
  'barbell-close-grip-bench-press': { name: 'Barbell Close-Grip Bench Press', release: 'admin', load: () => import('./barbell-close-grip-bench-press') },
} satisfies Record<string, Demo>;
export type Slug = keyof typeof all;
export const DEMOS: Record<Slug, Demo> = all;

/** The lifts this person may see. Drafts are never among them. */
export function demosFor(admin: boolean): Slug[] {
  return (Object.keys(DEMOS) as Slug[]).filter((s) => { const r = DEMOS[s].release; return r === 'everyone' || (admin && r === 'admin'); });
}

/** Whether this person gets the Show Me button at all: the admin now, everyone once a lift opens to everyone. */
export const showMeOffered = (admin: boolean) => admin || demosFor(false).length > 0;

const plain = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
/**
 * The demo for an exercise, or null. Only the very same name counts for now;
 * likely matches, which the person confirms, come in stage 3.
 */
export function demoFor(name: string, admin: boolean): Slug | null {
  return demosFor(admin).find((s) => plain(DEMOS[s].name) === plain(name)) ?? null;
}
