// Home's Get set up panel: its four steps, and the two other marks kept
// beside them in profiles.setup_done (stage 6B, design Section 13). Used by
// the panel (src/components/setup-panel.tsx, through src/lib/setup-steps.ts)
// and by the feature introduction (src/rules/intro.ts).

export const SETUP_STEPS = ['home_screen', 'notifications', 'coach', 'plan'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];
/** Kept in profiles.setup_done beside the step names: the person closed the panel. */
export const SETUP_DISMISSED = 'dismissed';
/** Kept in profiles.setup_done: the person has no ChatGPT or Claude plan that can add a
 *  connector and chose to go without a coach. Steps 3 and 4 then count as not needed.
 *  Removing it brings them back. */
export const NO_COACH = 'no_coach';
