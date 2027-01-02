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
  'barbell-back-squat': { name: 'Barbell Back Squat', release: 'everyone', load: () => import('./barbell-back-squat') },
  'dumbbell-one-arm-row': { name: 'Dumbbell One-Arm Row', release: 'everyone', load: () => import('./dumbbell-one-arm-row') },
  'cable-lat-pulldown': { name: 'Cable Lat Pulldown', release: 'everyone', load: () => import('./cable-lat-pulldown') },
  'barbell-bench-press': { name: 'Barbell Bench Press', release: 'everyone', load: () => import('./barbell-bench-press') },
  'dumbbell-bench-press': { name: 'Dumbbell Bench Press', release: 'everyone', load: () => import('./dumbbell-bench-press') },
  'barbell-close-grip-bench-press': { name: 'Barbell Close-Grip Bench Press', release: 'everyone', load: () => import('./barbell-close-grip-bench-press') },
  'dumbbell-incline-press': { name: 'Dumbbell Incline Press', release: 'everyone', load: () => import('./dumbbell-incline-press') },
  'bodyweight-push-up': { name: 'Bodyweight Push-Up', release: 'everyone', load: () => import('./bodyweight-push-up') },
  'cable-standing-fly': { name: 'Cable Standing Fly', release: 'everyone', load: () => import('./cable-standing-fly') },
  'barbell-bent-over-row': { name: 'Barbell Bent-Over Row', release: 'everyone', load: () => import('./barbell-bent-over-row') },
  'barbell-deadlift': { name: 'Barbell Deadlift', release: 'everyone', load: () => import('./barbell-deadlift') },
  'barbell-romanian-deadlift': { name: 'Barbell Romanian Deadlift', release: 'everyone', load: () => import('./barbell-romanian-deadlift') },
  'kettlebell-swing': { name: 'Kettlebell Swing', release: 'everyone', load: () => import('./kettlebell-swing') },
  'cable-seated-row': { name: 'Cable Seated Row', release: 'everyone', load: () => import('./cable-seated-row') },
  'cable-face-pull': { name: 'Cable Face Pull', release: 'everyone', load: () => import('./cable-face-pull') },
  'barbell-overhead-press': { name: 'Barbell Overhead Press', release: 'everyone', load: () => import('./barbell-overhead-press') },
  'dumbbell-shoulder-press': { name: 'Dumbbell Shoulder Press', release: 'everyone', load: () => import('./dumbbell-shoulder-press') },
  'dumbbell-lateral-raise': { name: 'Dumbbell Lateral Raise', release: 'everyone', load: () => import('./dumbbell-lateral-raise') },
  'barbell-curl': { name: 'Barbell Curl', release: 'everyone', load: () => import('./barbell-curl') },
  'dumbbell-hammer-curl': { name: 'Dumbbell Hammer Curl', release: 'everyone', load: () => import('./dumbbell-hammer-curl') },
  'barbell-reverse-curl': { name: 'Barbell Reverse Curl', release: 'everyone', load: () => import('./barbell-reverse-curl') },
  'dumbbell-incline-curl': { name: 'Dumbbell Incline Curl', release: 'everyone', load: () => import('./dumbbell-incline-curl') },
  'dumbbell-wrist-curl': { name: 'Dumbbell Wrist Curl', release: 'everyone', load: () => import('./dumbbell-wrist-curl') },
  'pin-machine-preacher-curl': { name: 'Pin Machine Preacher Curl', release: 'everyone', load: () => import('./pin-machine-preacher-curl') },
  'cable-rope-pushdown': { name: 'Cable Rope Pushdown', release: 'everyone', load: () => import('./cable-rope-pushdown') },
  'cable-overhead-triceps-extension': { name: 'Cable Overhead Triceps Extension', release: 'everyone', load: () => import('./cable-overhead-triceps-extension') },
  'dumbbell-skull-crusher': { name: 'Dumbbell Skull Crusher', release: 'everyone', load: () => import('./dumbbell-skull-crusher') },
  'bodyweight-pull-up': { name: 'Bodyweight Pull-Up', release: 'everyone', load: () => import('./bodyweight-pull-up') },
  'bodyweight-dip': { name: 'Bodyweight Dip', release: 'everyone', load: () => import('./bodyweight-dip') },
  'bodyweight-hanging-knee-raise': { name: 'Bodyweight Hanging Knee Raise', release: 'everyone', load: () => import('./bodyweight-hanging-knee-raise') },
  'cable-kneeling-crunch': { name: 'Cable Kneeling Crunch', release: 'everyone', load: () => import('./cable-kneeling-crunch') },
  'cable-pallof-press': { name: 'Cable Pallof Press', release: 'everyone', load: () => import('./cable-pallof-press') },
  'cable-woodchop': { name: 'Cable Woodchop', release: 'everyone', load: () => import('./cable-woodchop') },
  'dumbbell-bulgarian-split-squat': { name: 'Dumbbell Bulgarian Split Squat', release: 'everyone', load: () => import('./dumbbell-bulgarian-split-squat') },
  'barbell-hip-thrust': { name: 'Barbell Hip Thrust', release: 'everyone', load: () => import('./barbell-hip-thrust') },
  'plate-loaded-machine-angled-leg-press': { name: 'Plate-Loaded Machine Angled Leg Press', release: 'everyone', load: () => import('./plate-loaded-machine-angled-leg-press') },
  'pin-machine-leg-extension': { name: 'Pin Machine Leg Extension', release: 'everyone', load: () => import('./pin-machine-leg-extension') },
  'pin-machine-seated-leg-curl': { name: 'Pin Machine Seated Leg Curl', release: 'everyone', load: () => import('./pin-machine-seated-leg-curl') },
  'pin-machine-hip-adduction': { name: 'Pin Machine Hip Adduction', release: 'everyone', load: () => import('./pin-machine-hip-adduction') },
  'pin-machine-hip-abduction': { name: 'Pin Machine Hip Abduction', release: 'everyone', load: () => import('./pin-machine-hip-abduction') },
  'pin-machine-standing-calf-raise': { name: 'Pin Machine Standing Calf Raise', release: 'everyone', load: () => import('./pin-machine-standing-calf-raise') },
  'pin-machine-seated-calf-raise': { name: 'Pin Machine Seated Calf Raise', release: 'everyone', load: () => import('./pin-machine-seated-calf-raise') },
  'bodyweight-nordic-curl': { name: 'Bodyweight Nordic Curl', release: 'everyone', load: () => import('./bodyweight-nordic-curl') },
  'bodyweight-reverse-nordic-curl': { name: 'Bodyweight Reverse Nordic Curl', release: 'everyone', load: () => import('./bodyweight-reverse-nordic-curl') },
  'bodyweight-sissy-squat': { name: 'Bodyweight Sissy Squat', release: 'everyone', load: () => import('./bodyweight-sissy-squat') },
  'bodyweight-dead-bug': { name: 'Bodyweight Dead Bug', release: 'everyone', load: () => import('./bodyweight-dead-bug') },
  'barbell-good-morning': { name: 'Barbell Good Morning', release: 'everyone', load: () => import('./barbell-good-morning') },
  'dumbbell-single-leg-romanian-deadlift': { name: 'Dumbbell Single-Leg Romanian Deadlift', release: 'everyone', load: () => import('./dumbbell-single-leg-romanian-deadlift') },
  'cable-pull-through': { name: 'Cable Pull-Through', release: 'everyone', load: () => import('./cable-pull-through') },
  'cable-bayesian-curl': { name: 'Cable Bayesian Curl', release: 'everyone', load: () => import('./cable-bayesian-curl') },
  'dumbbell-zottman-curl': { name: 'Dumbbell Zottman Curl', release: 'everyone', load: () => import('./dumbbell-zottman-curl') },
  'barbell-seal-row': { name: 'Barbell Seal Row', release: 'everyone', load: () => import('./barbell-seal-row') },
} satisfies Record<string, Demo>;
export type Slug = keyof typeof all;
export const DEMOS: Record<Slug, Demo> = all;

/** The lifts this person may see. Drafts are never among them. */
export function demosFor(admin: boolean): Slug[] {
  return (Object.keys(DEMOS) as Slug[]).filter((s) => { const r = DEMOS[s].release; return r === 'everyone' || (admin && r === 'admin'); });
}

/** Whether this person gets the Show Me button at all: everyone, now that lifts are open to everyone (Nate, 29 Dec). */
export const showMeOffered = (admin: boolean) => admin || demosFor(false).length > 0;

const plain = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
/**
 * The demo for an exercise, or null. Only the very same name counts. Any other
 * exercise asks for its own demo (Nate, 29 Dec: no search, no lookalikes).
 */
export function demoFor(name: string, admin: boolean): Slug | null {
  return demosFor(admin).find((s) => plain(DEMOS[s].name) === plain(name)) ?? null;
}
