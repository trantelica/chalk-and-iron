// The guided lessons, and who may see each. A lesson has a release of its own,
// apart from its lift's demo, and never opens wider than the demo does
// (tests/form/lessons.test.ts).
import type { Lesson } from '../lesson';
import { demoFor, type Release, type Slug } from '../lifts';

export const LESSONS: Partial<Record<Slug, { release: Release; load: () => Promise<{ lesson: Lesson }> }>> = {
  'barbell-back-squat': { release: 'everyone', load: () => import('./barbell-back-squat') },
  'barbell-bench-press': { release: 'everyone', load: () => import('./barbell-bench-press') },
  'barbell-deadlift': { release: 'everyone', load: () => import('./barbell-deadlift') },
  'barbell-overhead-press': { release: 'everyone', load: () => import('./barbell-overhead-press') },
  'dumbbell-bench-press': { release: 'everyone', load: () => import('./dumbbell-bench-press') },
  'dumbbell-shoulder-press': { release: 'everyone', load: () => import('./dumbbell-shoulder-press') },
  'dumbbell-bulgarian-split-squat': { release: 'everyone', load: () => import('./dumbbell-bulgarian-split-squat') },
  'plate-loaded-machine-angled-leg-press': { release: 'everyone', load: () => import('./plate-loaded-machine-angled-leg-press') },
  'barbell-romanian-deadlift': { release: 'everyone', load: () => import('./barbell-romanian-deadlift') },
  'barbell-bent-over-row': { release: 'everyone', load: () => import('./barbell-bent-over-row') },
  'bodyweight-dip': { release: 'everyone', load: () => import('./bodyweight-dip') },
  'bodyweight-pull-up': { release: 'everyone', load: () => import('./bodyweight-pull-up') },
  'cable-kneeling-crunch': { release: 'everyone', load: () => import('./cable-kneeling-crunch') },
  'cable-overhead-triceps-extension': { release: 'everyone', load: () => import('./cable-overhead-triceps-extension') },
  'cable-seated-row': { release: 'everyone', load: () => import('./cable-seated-row') },
  'dumbbell-one-arm-row': { release: 'everyone', load: () => import('./dumbbell-one-arm-row') },
  'pin-machine-seated-calf-raise': { release: 'everyone', load: () => import('./pin-machine-seated-calf-raise') },
  'pin-machine-standing-calf-raise': { release: 'everyone', load: () => import('./pin-machine-standing-calf-raise') },
  'cable-lat-pulldown': { release: 'everyone', load: () => import('./cable-lat-pulldown') },
  'kettlebell-swing': { release: 'everyone', load: () => import('./kettlebell-swing') },
  'dumbbell-incline-press': { release: 'everyone', load: () => import('./dumbbell-incline-press') },
  'barbell-close-grip-bench-press': { release: 'everyone', load: () => import('./barbell-close-grip-bench-press') },
  'bodyweight-hanging-knee-raise': { release: 'everyone', load: () => import('./bodyweight-hanging-knee-raise') },
  'dumbbell-skull-crusher': { release: 'everyone', load: () => import('./dumbbell-skull-crusher') },
  'pin-machine-seated-leg-curl': { release: 'everyone', load: () => import('./pin-machine-seated-leg-curl') },
  'cable-standing-fly': { release: 'everyone', load: () => import('./cable-standing-fly') },
  'pin-machine-leg-extension': { release: 'everyone', load: () => import('./pin-machine-leg-extension') },
  'cable-rope-pushdown': { release: 'everyone', load: () => import('./cable-rope-pushdown') },
  'barbell-curl': { release: 'everyone', load: () => import('./barbell-curl') },
  'bodyweight-push-up': { release: 'everyone', load: () => import('./bodyweight-push-up') },
  'barbell-hip-thrust': { release: 'everyone', load: () => import('./barbell-hip-thrust') },
  'cable-face-pull': { release: 'everyone', load: () => import('./cable-face-pull') },
  'cable-pallof-press': { release: 'everyone', load: () => import('./cable-pallof-press') },
  'cable-woodchop': { release: 'everyone', load: () => import('./cable-woodchop') },
  'pin-machine-hip-abduction': { release: 'everyone', load: () => import('./pin-machine-hip-abduction') },
  'pin-machine-hip-adduction': { release: 'everyone', load: () => import('./pin-machine-hip-adduction') },
  'pin-machine-preacher-curl': { release: 'everyone', load: () => import('./pin-machine-preacher-curl') },
  'barbell-reverse-curl': { release: 'everyone', load: () => import('./barbell-reverse-curl') },
  'dumbbell-hammer-curl': { release: 'everyone', load: () => import('./dumbbell-hammer-curl') },
  'dumbbell-lateral-raise': { release: 'everyone', load: () => import('./dumbbell-lateral-raise') },
  'dumbbell-incline-curl': { release: 'everyone', load: () => import('./dumbbell-incline-curl') },
  'dumbbell-wrist-curl': { release: 'everyone', load: () => import('./dumbbell-wrist-curl') },
  'bodyweight-nordic-curl': { release: 'everyone', load: () => import('./bodyweight-nordic-curl') },
  'bodyweight-reverse-nordic-curl': { release: 'everyone', load: () => import('./bodyweight-reverse-nordic-curl') },
  'bodyweight-sissy-squat': { release: 'everyone', load: () => import('./bodyweight-sissy-squat') },
  'bodyweight-dead-bug': { release: 'everyone', load: () => import('./bodyweight-dead-bug') },
  'barbell-good-morning': { release: 'everyone', load: () => import('./barbell-good-morning') },
  'dumbbell-single-leg-romanian-deadlift': { release: 'everyone', load: () => import('./dumbbell-single-leg-romanian-deadlift') },
  'cable-pull-through': { release: 'everyone', load: () => import('./cable-pull-through') },
  'cable-bayesian-curl': { release: 'everyone', load: () => import('./cable-bayesian-curl') },
  'dumbbell-zottman-curl': { release: 'everyone', load: () => import('./dumbbell-zottman-curl') },
  'barbell-seal-row': { release: 'everyone', load: () => import('./barbell-seal-row') },
};

/** Whether this person gets the Step by step tab on this exercise. */
export function lessonFor(name: string, admin: boolean): Slug | null {
  const slug = demoFor(name, admin);
  const release = slug && LESSONS[slug]?.release;
  return release === 'everyone' || (admin && release === 'admin') ? slug : null;
}
