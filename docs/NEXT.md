# Next: Chalk and Iron

The current body of work, on one screen. Rewrite it as work moves and remove what is finished; the finished item gets a short entry in `docs/LOG.md`. Last updated 18 December 2026 (#129 merged; the fix order from the 17 Dec review; the guide check is on).

## Now

**Phase 6, friends: accepted by Nate on 6 December 2026.** Phases 1 to 6, every phase in `docs/SPEC.md` Section 7, are accepted. The live app is https://chalkandiron.vercel.app, built from `main`. Plan and detail: `docs/TECHNICAL_DESIGN.md` Section 13; history: `docs/LOG.md`, 5 and 6 Dec.

- **Built and merged:** 6A, the free nightly backup to the private repository https://github.com/trantelica/chalk-and-iron-backups and the time zone choice (#114); 6B, the first visit on the phone (#113), redesigned after Nate's wife's first test failed (#116); 6C, Coach setup a newcomer can follow (#112); 6D, capitalized names and the Log set smoke (#111); the dry run fixes, including the no-coach path (#117); and a "Make a project for your coach" step after the friend test (#119).
- **Tested:** Nate's dry run (6E: BT and BU) passed on 6 Dec. The friend test (6F) passed on 6 Dec: Nate's daughter, with ChatGPT, joined and finished Coach setup without help, so both Friends tests in `docs/SPEC.md` Section 8 are ticked. The full coach eval pass, E1 to E20, passed (#115; E18 run by Nate). Steps BS, BW, BX, BY and BZ passed.
- **Reviewed:** ready to accept, with nothing that must be fixed (#120; fresh Opus 5.5, high). Its fixes are merged (#121, and the re-delete step in the backups repository's `RESTORE.md`). Nate waived the fresh check of those fixes (6 Dec).
- **Rule 1 kept (Nate, 27 Nov):** the app makes no calls to any AI. The coach is the user's own ChatGPT or Claude project; Chalk and Iron receives its cards. Reasons are in `docs/LOG.md`; revisit after real use.

## Waiting on Nate

- **Input from Coach and the Start button (this pull request, once merged):** re-paste your coach instructions (`docs/SETUP.md` step CG), then run step CH on the iPhone and report "CG passed" and "CH passed" or what went wrong.
- **What comes next is Nate's call.** Phase 6 was the last planned phase. The live app was reset to a clean state on 7 Dec: the Phase 6 test accounts and the coach eval account are deleted, Nate's account is back to brand-new (sign-in, name and admin kept, fresh starter library), and his daughter's account is kept. Choices include inviting real friends (the pre-release rule in `AGENTS.md` lasts until Nate says the app is released), using the coach for real and revising `docs/COACH_INSTRUCTIONS.md`, the later enhancements in `docs/SPEC.md` Section 10, and the open items below.
- **Before the next coach eval:** make a new eval account and mark it (see Open items).

## Open items

- **From the Phase 6 review (6 Dec), not blocking:** the Get set up panel does not say when a save fails, and stays blank for a visit if the grant lookup throws (`src/components/setup-panel.tsx`); ticks saved from two devices at once can undo each other for a while; the backup job could pin its GitHub building blocks to exact commits; a skipped GitHub night sends no failure email. Details in design Section 13, "Phase 6 review", Notes.
- **Flaky browser tests (6 Dec):** three different browser tests each failed once and passed on a rerun with no change: on #120 (documents only) `tests/browser/cardio-screens.spec.ts` line 152 and `tests/browser/coach-setup.spec.ts` line 207; on #121 `tests/browser/bl-fixes.spec.ts` line 79. Each looks like a save the test checks before it lands. Worth a look if it keeps happening.
- **Daily reminder (Nate, 3 Dec):** once a day's reminder is held back (a workout already started), changing the time the same day does not send another. Not worth changing now; revisit after real use.
- **No coach eval account now (7 Dec).** The old one, "Test Account", was deleted with the other test accounts at Nate's request, so the eval reset (`.github/workflows/coach-eval-reset.yml`) fails until there is one. Before the next eval: Nate invites and joins a new account named "Test Account", runs `docs/SETUP.md` step AH again to mark it, and reconnects a coach to it.
- **Open from the Phase 4 eval rerun (30 Nov):** the coach tone wording. (ChatGPT's "Suspicious Instruction" warning is gone: none appeared in the friend test, 6 Dec.) The guide check `COACH_GUIDES_REQUIRED` is **on** since 17 Dec (Nate).
- Opening ChatGPT inside the coach project: the Open my coach link opens the saved project link; the Coach setup note tells ChatGPT users to start chats inside the project. Revisit after real use.
- Default work and rest seconds have no researched source (`docs/SPEC.md` Section 9, rows 3 and 14).
- The coach instructions in `docs/COACH_INSTRUCTIONS.md` are a parked draft. Nate will revise them after using the coach for real.
- Whether a ChatGPT scheduled task can use the connector (for the weekly summary on a schedule). Not tested; Nate expects it to work.
- Open product decisions with a default to build: `docs/SPEC.md` Section 9.
- To confirm (`docs/TECHNICAL_DESIGN.md` Section 10C): whether ChatGPT and the Claude app give their model the connector's own instructions (Claude Code does, and an agent session can attach for the eval agent pass: both confirmed 27 Nov).
- Plan against actual in the coach's tools: Nate said not yet (24 Nov). Listed in `docs/SPEC.md` Section 10, Later enhancements.
- **Polish idea (Nate, 27 Nov):** after a coach's "add exercise first" card is accepted in the middle of a workout, the phone stays on the exercise it was on. Deliberately unchanged; consider jumping to the new first exercise.
- A "fully equipped" setting on a gym (assume everything except what is listed as not available) for a large gym. Nate is not sure it is needed with the coach asking and remembering (27 Nov); revisit after real use. The gym screen is built so it can be added: it would be one more field on a gym beside the list (a database change), with the list then holding the exceptions (`src/rules/gym-equipment.ts`).
- A server-side `check_setup` tool was considered (28 Nov) and is not being built unless a dedicated coach-only project still fails "check setup".

## Decided, not yet built

- **Fix order from the 17 Dec review** (four reviews: code, documents, speed, use; Nate agreed the order, 17 Dec). One pull request each, Nate's go-ahead before each:
  1. Workout screen fits: **done** (#129).
  2. **In progress (pull request open): "Input from Coach"**: the coach list renamed everywhere (Nate's name); cards first on the Coach screen; a **Start** button on the phone for a waiting campaign (Home: "X is ready. Start today" with a confirm; if one is running, "starts when that ends" and no button; with several waiting, the newest); "activate" wording changed to Start; the documents say the guide check is on.
  3. Quick fixes: the planner's 1,000-row limit, the kilograms setting in volume, Done goes to Home, the phone graph's label, a plain message for cardio offline. **Nate added three items (18 Dec):** (a) long exercise names on the workout screen scroll slowly sideways (marquee), pausing at each end; names that fit stay still; no wrapping; with Reduce Motion on, the name stays still and ends with "…" (today `.ex-name` is a fixed 38 px line and a long name's second line is cut off); (b) long exercise notes on the workout screen scroll the same way (chosen over wrapping to 2 lines, to keep the screen fitting), and tapping the note edits it (today it is a one-line typing box); (c) a ‹ Back button at the top as well as the bottom of every phone screen other than Home and the workout screen (Settings has Back only at the bottom today); from Settings, Back returns to where you came from (Home on the phone, the planner if opened from its Menu). The planner already has Home and Menu at the top of every page.
  4. Loading screens, and a 2 to 3 second limit before the phone shows its saved copy.
  5. Smaller pictures (chalkboard and add-to-home images).
  6. Documents tidy-up: stale numbers (the library has 240 exercises), a code map, the model guide by kind of work, the live-database rule.
  7. **Feature introduction** (Nate, 18 Dec: yes, as recommended): a short tour once after setup and at the first workout, then one tip at a time for features not yet used, from the third workout on. Spec: `docs/SPEC.md` Section 5, "Feature introduction". Nate accepted the words (18 Dec); the four tips he added (gym, own workout, own exercise) have draft words to check. Building it needs a small database change (what was used and seen, kept with the account): that part goes to Opus 5.5, high; the cards and screens to Sonnet 5.5, medium.
  - Then: an iPhone check of whether Home jumps as it loads, the medium items, the later ones. Left alone on purpose: the sync and timers, splitting the workout screen's code (only during its next big change), squashing the database changes.
- **A Gemini coach** (Nate, 12 Dec: yes). It keeps Rule 1, since the coach is the user's own AI. First find out whether the Gemini app lets a user add their own connector (an MCP server, as ChatGPT and Claude do) and keep the coach's instructions in a Gem; then a Phase 0 style read and propose test, before any Coach setup steps.
- **Sharing a library item with another user** (Nate, 12 Dec: yes, as recommended). A simple export and import: **Share** on an exercise, workout or campaign gives a short file or text block; **Import** in another account adds it as that user's own copy, matching exercises by name and adding any that are missing. A coach can read the same text. Dismissed: a package for the other user's coach only (it can only propose, and depends on each coach); direct sharing between accounts (breaks one owner per record, needs a friends list).
