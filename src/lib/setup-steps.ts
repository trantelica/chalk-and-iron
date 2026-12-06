// What the first-visit screens say and how they read the phone (stage 6B,
// design Section 13). One place for the words, so the Get set up panel,
// Settings and the Add to Home Screen page agree.

export const SETUP_STEPS = ['home_screen', 'notifications', 'coach', 'plan'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];
/** Kept in profiles.setup_done beside the step names: the person closed the panel. */
export const SETUP_DISMISSED = 'dismissed';
/** Kept in profiles.setup_done: the person has no ChatGPT or Claude plan that can add a
 *  connector and chose to go without a coach. Steps 3 and 4 then count as not needed.
 *  Removing it brings them back. */
export const NO_COACH = 'no_coach';

/** True when the app runs from the home screen rather than in a Safari tab. */
export function isHomeScreenApp(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** An iPhone or iPad: the only phones where "Add to Home Screen" is needed for notifications. */
export function isApplePhone(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { maxTouchPoints: number };
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/** A computer, not a phone or tablet: a mouse or trackpad (a fine pointer) and a
 *  wide screen, and not an iPhone or iPad. Sign-in uses it to open the planner
 *  instead of the phone screens. */
export function isComputer(): boolean {
  if (typeof window === 'undefined' || isApplePhone()) return false;
  if (/Android|Mobi/i.test(navigator.userAgent)) return false;
  return window.matchMedia?.('(pointer: fine) and (min-width: 900px)').matches === true;
}

/** How to let Chalk and Iron through a Focus mode (iOS Settings > Focus). */
export const FOCUS_HOWTO =
  'To let Chalk and Iron through a Focus mode: open the iPhone\'s Settings app, tap Focus, tap the Focus you use (for example Do Not Disturb or Sleep), tap Apps under Allow Notifications From, tap Add, choose Chalk and Iron, then tap Done.';

/** Coach setup. A signed-out visit goes to sign-in and comes back here, so this
 *  is the one address to give for the computer step. */
export const COACH_SETUP_PATH = '/planner/coach-setup';

/** The words for signing in on a computer with the iPhone's passkey. The code
 *  shows only when the computer has no passkey of its own (a Mac on the same
 *  Apple Account already has it through iCloud and uses Touch ID). */
export const COMPUTER_SIGN_IN = 'Sign in with your passkey. If a code appears, scan it with your iPhone.';

/** The words every newcomer screen uses for who the walk-through is for. */
export const IPHONE_IN_SAFARI = 'iPhone, in Safari';

/** What a person goes without if they have no coach (spec Section 4: the coach is the only
 *  thing that writes plans, sends cards and makes the weekly check-in). */
export const NO_COACH_LOSE = [
  'Plans written for you.',
  'Coach cards: the coach\'s suggested changes.',
  'The weekly check-in.',
];
/** What still works, all built and not needing a coach. */
export const NO_COACH_KEEP = [
  'Build your own exercises, workouts and campaigns in the planner on a computer.',
  'Log workouts and cardio on the phone, with rest alerts.',
  'Your records, history and graphs.',
];
