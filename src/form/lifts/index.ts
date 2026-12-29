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
  'dumbbell-incline-press': { name: 'Dumbbell Incline Press', release: 'admin', load: () => import('./dumbbell-incline-press') },
  'bodyweight-push-up': { name: 'Bodyweight Push-Up', release: 'admin', load: () => import('./bodyweight-push-up') },
  'cable-standing-fly': { name: 'Cable Standing Fly', release: 'admin', load: () => import('./cable-standing-fly') },
  'barbell-bent-over-row': { name: 'Barbell Bent-Over Row', release: 'admin', load: () => import('./barbell-bent-over-row') },
  'barbell-deadlift': { name: 'Barbell Deadlift', release: 'admin', load: () => import('./barbell-deadlift') },
  'barbell-romanian-deadlift': { name: 'Barbell Romanian Deadlift', release: 'admin', load: () => import('./barbell-romanian-deadlift') },
  'kettlebell-swing': { name: 'Kettlebell Swing', release: 'admin', load: () => import('./kettlebell-swing') },
  'cable-seated-row': { name: 'Cable Seated Row', release: 'admin', load: () => import('./cable-seated-row') },
  'cable-face-pull': { name: 'Cable Face Pull', release: 'admin', load: () => import('./cable-face-pull') },
  'barbell-overhead-press': { name: 'Barbell Overhead Press', release: 'admin', load: () => import('./barbell-overhead-press') },
  'dumbbell-shoulder-press': { name: 'Dumbbell Shoulder Press', release: 'admin', load: () => import('./dumbbell-shoulder-press') },
  'dumbbell-lateral-raise': { name: 'Dumbbell Lateral Raise', release: 'admin', load: () => import('./dumbbell-lateral-raise') },
  'barbell-curl': { name: 'Barbell Curl', release: 'admin', load: () => import('./barbell-curl') },
  'dumbbell-hammer-curl': { name: 'Dumbbell Hammer Curl', release: 'admin', load: () => import('./dumbbell-hammer-curl') },
  'barbell-reverse-curl': { name: 'Barbell Reverse Curl', release: 'admin', load: () => import('./barbell-reverse-curl') },
  'dumbbell-incline-curl': { name: 'Dumbbell Incline Curl', release: 'admin', load: () => import('./dumbbell-incline-curl') },
  'dumbbell-wrist-curl': { name: 'Dumbbell Wrist Curl', release: 'admin', load: () => import('./dumbbell-wrist-curl') },
  'pin-machine-preacher-curl': { name: 'Pin Machine Preacher Curl', release: 'admin', load: () => import('./pin-machine-preacher-curl') },
  'cable-rope-pushdown': { name: 'Cable Rope Pushdown', release: 'admin', load: () => import('./cable-rope-pushdown') },
  'cable-overhead-triceps-extension': { name: 'Cable Overhead Triceps Extension', release: 'admin', load: () => import('./cable-overhead-triceps-extension') },
  'dumbbell-skull-crusher': { name: 'Dumbbell Skull Crusher', release: 'admin', load: () => import('./dumbbell-skull-crusher') },
  'bodyweight-pull-up': { name: 'Bodyweight Pull-Up', release: 'admin', load: () => import('./bodyweight-pull-up') },
  'bodyweight-dip': { name: 'Bodyweight Dip', release: 'admin', load: () => import('./bodyweight-dip') },
  'bodyweight-hanging-knee-raise': { name: 'Bodyweight Hanging Knee Raise', release: 'admin', load: () => import('./bodyweight-hanging-knee-raise') },
  'cable-kneeling-crunch': { name: 'Cable Kneeling Crunch', release: 'admin', load: () => import('./cable-kneeling-crunch') },
  'cable-pallof-press': { name: 'Cable Pallof Press', release: 'admin', load: () => import('./cable-pallof-press') },
  'cable-woodchop': { name: 'Cable Woodchop', release: 'admin', load: () => import('./cable-woodchop') },
  'dumbbell-bulgarian-split-squat': { name: 'Dumbbell Bulgarian Split Squat', release: 'admin', load: () => import('./dumbbell-bulgarian-split-squat') },
  'barbell-hip-thrust': { name: 'Barbell Hip Thrust', release: 'admin', load: () => import('./barbell-hip-thrust') },
  'plate-loaded-machine-angled-leg-press': { name: 'Plate-Loaded Machine Angled Leg Press', release: 'admin', load: () => import('./plate-loaded-machine-angled-leg-press') },
  'pin-machine-leg-extension': { name: 'Pin Machine Leg Extension', release: 'admin', load: () => import('./pin-machine-leg-extension') },
  'pin-machine-seated-leg-curl': { name: 'Pin Machine Seated Leg Curl', release: 'admin', load: () => import('./pin-machine-seated-leg-curl') },
  'pin-machine-hip-adduction': { name: 'Pin Machine Hip Adduction', release: 'admin', load: () => import('./pin-machine-hip-adduction') },
  'pin-machine-hip-abduction': { name: 'Pin Machine Hip Abduction', release: 'admin', load: () => import('./pin-machine-hip-abduction') },
  'pin-machine-standing-calf-raise': { name: 'Pin Machine Standing Calf Raise', release: 'admin', load: () => import('./pin-machine-standing-calf-raise') },
  'pin-machine-seated-calf-raise': { name: 'Pin Machine Seated Calf Raise', release: 'admin', load: () => import('./pin-machine-seated-calf-raise') },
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
