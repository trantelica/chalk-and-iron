# Next: Chalk and Iron

The current body of work, on one screen. Rewrite it as work moves and remove what is finished; the finished item gets a short entry in `docs/LOG.md`. Last updated 12 December 2026 (Nate's feedback logged).

## Now

**Phase 6, friends: accepted by Nate on 6 December 2026.** Phases 1 to 6, every phase in `docs/SPEC.md` Section 7, are accepted. The live app is https://chalkandiron.vercel.app, built from `main`. Plan and detail: `docs/TECHNICAL_DESIGN.md` Section 13; history: `docs/LOG.md`, 5 and 6 Dec.

- **Built and merged:** 6A, the free nightly backup to the private repository https://github.com/trantelica/chalk-and-iron-backups and the time zone choice (#114); 6B, the first visit on the phone (#113), redesigned after Nate's wife's first test failed (#116); 6C, Coach setup a newcomer can follow (#112); 6D, capitalized names and the Log set smoke (#111); the dry run fixes, including the no-coach path (#117); and a "Make a project for your coach" step after the friend test (#119).
- **Tested:** Nate's dry run (6E: BT and BU) passed on 6 Dec. The friend test (6F) passed on 6 Dec: Nate's daughter, with ChatGPT, joined and finished Coach setup without help, so both Friends tests in `docs/SPEC.md` Section 8 are ticked. The full coach eval pass, E1 to E20, passed (#115; E18 run by Nate). Steps BS, BW, BX, BY and BZ passed.
- **Reviewed:** ready to accept, with nothing that must be fixed (#120; fresh Opus 5.5, high). Its fixes are merged (#121, and the re-delete step in the backups repository's `RESTORE.md`). Nate waived the fresh check of those fixes (6 Dec).
- **Rule 1 kept (Nate, 27 Nov):** the app makes no calls to any AI. The coach is the user's own ChatGPT or Claude project; Chalk and Iron receives its cards. Reasons are in `docs/LOG.md`; revisit after real use.

## Nate's feedback, 12 December 2026 (to decide, then build)

Logged from Nate's notes; findings from reading the code. Each needs Nate's yes on the recommendation before it is built.

1. **"Selectorized Machine" is too long and gets cut off.** It is one of ten equipment names and starts 25 starter exercise names. Plain "Machine" alone would blur with Plate-Loaded Machine, Smith Machine and Cardio Machine. **Recommended:** rename it to "Machine" (what most lifters say: "machine chest press") and keep the other three as they are. Considered: "Stack Machine" and "Pin Machine" (clear but less common). A rename touches the vocabulary, the starter library and its document, existing exercises, the coach's guides and some tests.
2. **No rest after a set added past the last one.** Confirmed in the code (`src/rules/session.ts`, `logSet`): after the last planned set no rest starts, since the exercise is done; pressing + Set afterwards reopens the exercise but starts no rest. **Recommended:** on + Set after the last set, start the rest counted from when that set was logged (rest minus the time already passed; none if it has already run out). Considered: always ask (one more tap at a tired moment); a full fresh rest (overcounts when Nate waited before adding).
3. **Getting back to the workout from the Coach screen.** A "Back to my workout" button already sits at the top of the Coach screen while a workout is running (`src/components/back-to-workout.tsx`). Nate did not find it, or it did not show. **Next:** ask Nate which; if missed, make it more visible (for example a fixed bar at the bottom); if it did not show, find out why on the iPhone.
4. **A Gemini coach.** It fits Rule 1 (the coach is the user's own AI; the app calls none). It depends on whether the Gemini app lets a user add their own connector (an MCP server, as ChatGPT and Claude do) and keep instructions in a Gem. **Next:** research that, then a Phase 0 style read and propose test before any Coach setup steps.
5. **Sharing a library item with another user.** **Recommended:** a simple export and import: Share on an exercise, workout or campaign gives a short file or text block; Import on the other account adds it as that user's own copy, matching exercises by name and adding any missing ones. A coach could read the same text. Considered: handing only a package to the other user's coach (no app change, but the coach can only propose, and it depends on each coach); direct sharing between accounts (breaks one-owner-per-record and needs a friends list).
6. **Do edits to a set true up records?** **Verified: yes.** Records are never kept as a separate list: every edit or delete of a set, during the workout or in History, works out the whole exercise's records again from every set in date order (`app.recalc_records`, latest in `supabase/migrations/20261202000200_cardio.sql`). So when an edit takes away a record, the earlier record holder gets it back by itself; nothing needs reinstating. Cardio entries work the same way. Tested in `tests/db/planner-history.test.ts` (a lighter edit loses what it no longer beats; deleting an earlier set changes a later one's). One limit: a record celebration that already played is not taken back.

## Waiting on Nate

- **Fixes from the first real workout (#125, merged 11 Dec):** step CC in `docs/SETUP.md` on the iPhone is optional; nothing to report unless something looks wrong.
- **What comes next is Nate's call.** Phase 6 was the last planned phase. The live app was reset to a clean state on 7 Dec: the Phase 6 test accounts and the coach eval account are deleted, Nate's account is back to brand-new (sign-in, name and admin kept, fresh starter library), and his daughter's account is kept. Choices include inviting real friends (the pre-release rule in `AGENTS.md` lasts until Nate says the app is released), using the coach for real and revising `docs/COACH_INSTRUCTIONS.md`, the later enhancements in `docs/SPEC.md` Section 10, and the open items below.
- **Before the next coach eval:** make a new eval account and mark it (see Open items).

## Open items

- **From the Phase 6 review (6 Dec), not blocking:** the Get set up panel does not say when a save fails, and stays blank for a visit if the grant lookup throws (`src/components/setup-panel.tsx`); ticks saved from two devices at once can undo each other for a while; the backup job could pin its GitHub building blocks to exact commits; a skipped GitHub night sends no failure email. Details in design Section 13, "Phase 6 review", Notes.
- **Flaky browser tests (6 Dec):** three different browser tests each failed once and passed on a rerun with no change: on #120 (documents only) `tests/browser/cardio-screens.spec.ts` line 152 and `tests/browser/coach-setup.spec.ts` line 207; on #121 `tests/browser/bl-fixes.spec.ts` line 79. Each looks like a save the test checks before it lands. Worth a look if it keeps happening.
- **Daily reminder (Nate, 3 Dec):** once a day's reminder is held back (a workout already started), changing the time the same day does not send another. Not worth changing now; revisit after real use.
- **No coach eval account now (7 Dec).** The old one, "Test Account", was deleted with the other test accounts at Nate's request, so the eval reset (`.github/workflows/coach-eval-reset.yml`) fails until there is one. Before the next eval: Nate invites and joins a new account named "Test Account", runs `docs/SETUP.md` step AH again to mark it, and reconnects a coach to it.
- **Open from the Phase 4 eval rerun (30 Nov):** the coach tone wording. (ChatGPT's "Suspicious Instruction" warning is gone: none appeared in the friend test, 6 Dec.) The guide check `COACH_GUIDES_REQUIRED` stays **off**: ChatGPT could not see `get_guide` until Nate refreshed the connector.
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

- Nothing.
