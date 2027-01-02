# Next: Chalk and Iron

The current body of work, on one screen. Rewrite it as work moves and remove what is finished; the finished item gets a short entry in `docs/LOG.md`. Last updated 1 January 2027 (nothing in progress; 52 lifts have a form demo and a lesson, open to everyone).

## Now

**Nothing is being built, and no pull request waits for Nate.**

- **Released (Nate, 27 Dec 2026).** Nate and invited friends use the live app for real: https://chalkandiron.vercel.app, built from `main`. Changes must keep existing data working (`AGENTS.md`, "Building rules").
- **Phases 1 to 6 are accepted**, which is every phase in `docs/SPEC.md` Section 7. The fix order from the 17 Dec review, items 1 to 12, is accepted too (22 Dec).
- **Form demos: stages 1 to 4 and 6 are done** (`docs/FORM_DEMOS.md` Section 7). 52 lifts have **Show Me** and a **Step by step** lesson, open to everyone: the 42 core lifts, and ten less common ones (1 Jan). **Ask for a demo** is live on every exercise without one.
- **How work runs** (Nate, 18 Dec): one item open at a time; the next starts only when the current one is merged and its iPhone checks pass. A fault in work just built is fixed inside that item. A new idea is written here, at a place Nate approves, and is not started right away.

## Waiting on Nate

- **The Dead Bug request:** the name on its card (**Admin**, then **Demo requests**). If it says exactly "Bodyweight Dead Bug", the card goes away by itself, because that demo is open to everyone. If it says anything else, such as "Dead Bug", that exercise needs a second name for the same lift (`docs/FORM_DEMOS.md` Section 5; not built).
- **What comes next.** Nothing is scheduled. The choices:
  - **More form demos** (stage 5 of the plan): 175 lifts have none. The plan is to pick by what people ask for and really use.
  - **A Gemini coach** or **sharing a library item** (Decided, not yet built, below).
  - **New ideas on the list** (24 and 28 Dec; `docs/SPEC.md`, "Later enhancements"): daily steps, body weight, and **See details** on a campaign card.
  - **Revising the coach wording** in `docs/COACH_INSTRUCTIONS.md`, a parked draft, from real use.
  - Anything Nate and his friends have run into.
- **Before the next coach eval:** a new eval account (see Coach, below).

## Decided, not yet built

- **A Gemini coach** (Nate, 12 Dec: yes). It keeps Rule 1, since the coach is the user's own AI. First find out whether the Gemini app lets a user add their own connector (an MCP server, as ChatGPT and Claude do) and keep the coach's instructions in a Gem; then a Phase 0 style read and propose test, before any Coach setup steps.
- **Sharing a library item with another user** (Nate, 12 Dec: yes, as recommended). **Share** on an exercise, workout or campaign gives a short file or text block; **Import** in another account adds it as that user's own copy, matching exercises by name and adding any that are missing. A coach can read the same text. Dismissed: a package for the other user's coach only (it can only propose, and depends on each coach); direct sharing between accounts (breaks one owner per record, needs a friends list).

## Open items

None of these blocks anything.

**Coach**

- **No coach eval account** (since 7 Dec), so the eval reset (`.github/workflows/coach-eval-reset.yml`) fails. Before the next eval: Nate invites and joins a new account named "Test Account", runs `docs/SETUP.md` step AH again to mark it, and reconnects a coach to it.
- **Coach eval E21, variety, not run yet** (28 Dec): the same request with "Keep it familiar" and with "Lots of variety" (`docs/SPEC.md` Section 8). The guides it tests are live (`campaign_design` version 5, `workout_design` version 4).
- The coach tone wording, from the Phase 4 eval rerun (30 Nov).
- Open my coach opens the saved project link; the Coach setup note tells ChatGPT users to start chats inside the project. Revisit after real use.
- Not tested: whether a ChatGPT scheduled task can use the connector for the weekly summary (Nate expects it to), and whether ChatGPT and the Claude app give their model the connector's own instructions (`docs/TECHNICAL_DESIGN.md` Section 10C).
- Later ideas: the connector reading which tips were shown (20 Dec); plan against actual in the coach's tools (Nate: not yet, 24 Nov); a server-side `check_setup` tool, only if a dedicated coach project still fails "check setup" (28 Nov).

**App**

- **Crawling connections** (20 Dec; decision D: not built). The 2.5-second limit covers only the first bytes of a page. If the page then crawls, the loading screen stays and the kept copy is never shown. Home is not affected. A fix needs a browser test of a crawling connection; `tests/browser/slow-connection.spec.ts` covers only one that never answers.
- **Speed, before many friends join** (23 Dec, not decided): Home's server work is 7 steps one after another, 2 of them the same sign-in check (`src/proxy.ts` and the page); `session_exercises` and `session_blocks` have no index on `session_id`.
- **After about 1,000 sessions:** `loadWorkoutNames` and the `session_exercises` read in `loadExerciseSets` (`src/app/planner/history-data.ts`) still stop at 1,000 rows. Use `readAllRows`.
- **From the Phase 6 review** (design Section 13): the Get set up panel does not say when a save fails, and stays blank for a visit if the grant lookup throws (`src/components/setup-panel.tsx`); ticks saved from two devices at once can undo each other for a while; the backup job could pin its GitHub building blocks to exact commits; a skipped GitHub night sends no failure email.
- **From the fresh check of items 7 to 12** (22 Dec), all minor: the Pause tip may rarely show, because the iPhone often reloads the app after a long break (a guess, not tested); a tour or tip card is not announced by a screen reader (`src/components/intro-card.tsx`); the planner's exercise panel search box is blank for an archived exercise.
- **Daily reminder** (Nate, 3 Dec): once a day's reminder is held back because a workout has started, changing the time that day does not send another. Revisit after real use.
- **Ideas to revisit after real use:** jumping to the new first exercise after an "add exercise first" card is accepted mid-workout (27 Nov); a "fully equipped" setting on a gym, with the list holding the exceptions (27 Nov; a database change; `src/rules/gym-equipment.ts`); a small line on Home saying when it is the saved copy (18 Dec).
- Default work and rest seconds have no researched source (`docs/SPEC.md` Section 9, rows 3 and 14). Other open product decisions, each with a default: the same section.
- **Left alone on purpose:** the sync and timers, splitting the workout screen's code (only during its next big change), and squashing the database changes.

**Form demos**

- A check that measures a bar against the whole area it may rest on, not one body part at a time.
- A separate drawing of the rack setup for lifts that start from a rack, and a link from the moving figure to the setup words.
- In the leg press's Quick look, show the catches locked and then released (its lesson already does).
- Drawing details: the closed fingers are the same shape on both hands (about 3 mm; changing it alters every lift); a rounded bend where a rope leaves the fist; the deadlift lesson's bar moves 5.1 cm forward and back, and 1 to 2 cm less would be better if it still clears the legs.

**Browser tests that fail now and then**

Each passed on a rerun with no change. Look into one if it keeps happening.

- "Create passkey", while a test makes its account: `kept-pages.spec.ts` line 51 and `show-me.spec.ts` line 61 (29 Dec).
- A save checked before it lands: `bl-fixes.spec.ts` line 79 (6 Dec). `coach-setup.spec.ts` had the same cause, fixed on 22 Dec; watch for another failure there.
- A card accepted in the planner, then **Library**: `planner-reads.spec.ts` line 77 (1 Jan). The bench press was not on the screen five seconds after the click. The same code had passed it one run earlier. Cause not found.
- `one-unit.spec.ts` line 56 had a real cause, fixed on 30 Dec. Line 94 is another one: on `main` on 1 Jan, after #206, **Pounds** was tapped in the planner's Settings and had not been saved five seconds later. It has passed on every run since. Cause not found.
