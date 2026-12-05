# Next: Chalk and Iron

The current body of work, on one screen. Rewrite it as work moves and remove what is finished; the finished item gets a short entry in `docs/LOG.md`. Last updated 5 December 2026 (Phase 5 review).

## Now

**Phase 4, the coach: accepted by Nate on 30 November 2026.** Phases 1 to 4 are accepted. The live app is https://chalkandiron.vercel.app, built from `main`. What Phase 4 built, stage by stage, is in `docs/LOG.md` (24 to 30 November).

- **Phase 5 review (5 Dec; fresh Opus 5.5, high): done, and its fresh Opus 5.5 high-effort check passed (5 Dec).** Nate's two answers are under Waiting on Nate. The eight rules hold, each person's data stays their own in every new table, view, function and the export, and every stage's test is met. One small export bug fixed (`records.csv` listed a cardio record set inside a workout as a lift's); documents brought up to date. Findings: `docs/TECHNICAL_DESIGN.md` Section 12, "Phase 5 review". Fixes: #107, merged on Nate's yes (5 Dec).
- **Phase 5, reach, is planned** (`docs/SPEC.md` Section 7, item 6): notifications for coach cards, the daily workout reminder, cardio (with cardio rows inside a workout), export, the Arcade and Liquid Color skins, backgrounds and celebrations. Seven stages, one pull request each: `docs/TECHNICAL_DESIGN.md` Section 12. Models: `docs/MODEL_AND_EFFORT.md`, Phase 5. Nate agreed the outline on 30 Nov.
- **Stage 5A, Phase 4 carry-overs: merged** (#93, 2 Dec). Nate ran step BB before the merge and step BC after it: both coaches answer "check setup" with version 8 (ChatGPT needed a plain chat inside the project and "Use my project instructions").
- **Stage 5F, celebrations: merged** (#92, 2 Dec). Nate's step BD passed with feedback; the follow-up (smoke instead of crumbs, more distinct record looks, the summary in the user's own skin) is **merged** (#96, 3 Dec). Step BI passed (Nate, 3 Dec).
- **Stage 5B, cardio data: merged** (#97). Nate ran steps BE and BF on 3 Dec (BE: 27 cardio exercises: 13 in each account plus "Rower" in the Test Account, made by the migration from the eval's old cardio entries; it goes at the next eval reset; BF passed) and answered its questions on 3 Dec. **Follow-up merged** (#99, 3 Dec; Nate ran step BJ before the merge): E20 reworded and approved; Skip confirmed for a cardio row, with tests; a campaign day (and a coach's campaign card) may now clear a cardio row's distance or calories. Nate refreshed the ChatGPT connector (step BJ item 2) on 3 Dec. **Agent pass on E3, E4, E9, E15, E16, E18 and E20: passed** (4 Dec, #106, 7 of 7 with E18 simulated; run again on 5 Dec: E3, E4, E9, E15, E16 and E20 passed, E18 not run, as the connector cannot be switched off from a side session; results in `tests/coach-evals/results/2026-12-05-agent-pass-5b.md`). No fixes needed.
- **Stage 5D, cardio screens, its fixes and its review fixes: merged and accepted by Nate on 5 Dec** (#100, #102, #103, #104; steps BL, BN, BO and BP passed; a fresh Opus 5.5 high-effort check was run). The planner's Plan screen is now **Active**; coach instructions are version 9.
- **Stage 5G, the data export: merged** (#101, 5 Dec; Sonnet 5.5, medium; no database change). Nate's step BM passed on 5 Dec: **Download my data** on Account and Settings and before a deletion is confirmed.
- **Stage 5C, notifications on the server: merged** (#95, 2 Dec). Three switches on the account, one notification per coach card, and the daily reminder. Nate ran step BG; step BH accepted on 3 Dec (see Open items on the one-reminder-a-day rule).
- **Stage 5E, Settings, skins and backgrounds: merged** (#98, 3 Dec; Sonnet 5.5, medium; no database step). One Settings page from Home and the planner's Menu (skin, accent, background, totals unit, the three notification switches and reminder time, coach link, sign out), Steel plate and Chalkboard as pictures, Arcade and Liquid Color usable everywhere, and the intake's cardio question on Coach setup and Profile and gyms. Nate's step BK passed on 3 Dec.
- **Rule 1 kept (Nate, 27 Nov):** the app makes no calls to any AI. The coach is the user's own ChatGPT or Claude project; Chalk and Iron receives its cards. Reasons are in `docs/LOG.md`; revisit after real use.

## Waiting on Nate

- **Phase 5 review, two answers:** (1) Home says "Finish or discard this workout to start another." but the app has no Discard, only Finish: drop "or discard" (recommended, one line), or add a Discard action; (2) design Section 9 asks for the full coach eval pass (E1 to E20) before acceptance, as 5B and 5D changed tool descriptions and instructions; only the seven 5B touches have run: run the other thirteen (recommended) or accept on the seven.
- Nothing for Phase 5 planning: Nate answered the nine Phase 5 questions on 30 Nov (rules in `docs/SPEC.md`, stages in `docs/TECHNICAL_DESIGN.md` Section 12).
- **Stage 5C, one question (not needed to merge):** should a day sent from the planner (the "Sent from the planner" card) also send a notification? Built as no, the recommendation: you sent it yourself from the computer, usually just before picking up the phone. Saying yes is a one-line change.
- **Screenshots for Coach setup** (not needed to merge): the ChatGPT and Claude steps show grey placeholders. Six screens to capture are listed at the end of step AO in `docs/SETUP.md`.

## Open items

- **Capitalization (Nate, 5 Dec):** a rule that gives names (Vocabulary terms, then exercises, workouts and campaigns) normal capitalization on entry. Deferred by Nate; recommendation was "capitalize each word", on entry only.
- **Celebration cleanup (Nate, 3 Dec):** remove the larger round "balls" from the Log set smoke and make the smoke much bigger and denser. Nate likes the smoke. For a later cleanup pass, not 5D.
- **Time zone (Phase 5 review, 5 Dec):** taken from the browser when an account is made and shown beside the reminder time in Settings, but it cannot be changed; after a move, the reminder and the training day follow the old zone. Consider a time zone choice in Settings before friends join.
- **Daily reminder (Nate, 3 Dec):** once a day's reminder is held back (a workout already started), changing the time the same day does not send another. Not worth changing now; revisit after real use.
- The coach eval account is Nate's Phase 1 test account, "Test Account" (Nate, 25 Nov). Nothing to make; each eval reset replaces its library, history, plans, cards, gyms and coach profile (`docs/SETUP.md` step AH, run by Nate on 25 Nov).
- **Open from the Phase 4 eval rerun (30 Nov):** ChatGPT's "Suspicious Instruction" warning on `propose_profile_update`, and the coach tone wording. The guide check `COACH_GUIDES_REQUIRED` stays **off**: ChatGPT could not see `get_guide` until Nate refreshed the connector.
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

- **Before the first friend is invited (Phase 6):** move Supabase to its paid plan or add a scheduled backup. Setup must tell users that a Focus mode can hold back rest alerts, and how to let Chalk and Iron through.
