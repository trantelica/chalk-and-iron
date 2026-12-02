# Next: Chalk and Iron

The current body of work, on one screen. Rewrite it as work moves and remove what is finished; the finished item gets a short entry in `docs/LOG.md`. Last updated 30 November 2026 (Phase 4 accepted; Phase 5 planned and its questions answered).

## Now

**Phase 4, the coach: accepted by Nate on 30 November 2026.** Phases 1 to 4 are accepted. The live app is https://chalkandiron.vercel.app, built from `main`. What Phase 4 built, stage by stage, is in `docs/LOG.md` (24 to 30 November).

- **Phase 5, reach, is planned** (`docs/SPEC.md` Section 7, item 6): notifications for coach cards, the daily workout reminder, cardio (with cardio rows inside a workout), export, the Arcade and Liquid Color skins, backgrounds and celebrations. Seven stages, one pull request each: `docs/TECHNICAL_DESIGN.md` Section 12. Models: `docs/MODEL_AND_EFFORT.md`, Phase 5. Nate agreed the outline on 30 Nov.
- **Building in parallel (30 Nov):** stage 5A and stage 5F, celebrations (Sonnet 5.5, medium, branch `phase5-5f-celebrations`). Next after 5A merges: 5B (cardio data) and 5C (notifications), side by side.
- **Stage 5A, Phase 4 carry-overs: built, waiting on Nate's SQL step** (Opus 5.5, high; its pull request is not merged yet):
  - a coach's card and its targets are saved as one step (Nate, 30 Nov: done now rather than before Phase 6);
  - Accept refuses an equipment item that is not text, an exercise archived since the card was made, and a campaign day put onto a workout archived since the card was made (found by the fresh check of pull request 84);
  - the whole-list gym `equipment` path is removed from `app.accept_profile` and the design; the connector's message telling a coach to use `add_equipment` and `remove_equipment` stays;
  - the coach instructions say "If I decline one of your cards" (version 8);
  - `campaign_design` says the pace rule decides when to add weight (version 3).
  Nate's part: run step BB in `docs/SETUP.md` (Supabase SQL Editor) just before saying yes to the merge, then step BC after it (paste the version 8 instructions into both coach projects and send "check setup").
- **Stage 5F, celebrations: built, in review** (Sonnet 5.5, medium; its own pull request, not merged). Dust on a logged set, the crack-and-shake record card in Arcade, the summary in Liquid Color, reduced-motion forms. Nate's part after the merge: `docs/SETUP.md` step BD on his iPhone.
- **Stage 5B, cardio data: built, waiting on Nate** (Opus 5.5, high; branch `phase5-5b-cardio-data`, pull request not merged). Cardio exercises with the thirteen starters in every account, cardio rows in workouts, campaign days, today's plan and running workouts (minutes, optional distance and calories; budget the minutes; in efficiency, never volume), one cardio list, cardio records, the intake's cardio question, and the coach reading and proposing all of it (`docs/TECHNICAL_DESIGN.md` Section 2, "Cardio", and Section 12). Screens only patched so nothing breaks; the real cardio screens are 5D, and what 5D needs is in Section 12. Nate's part: step BE in `docs/SETUP.md` just before saying yes to the merge, BF after it; approve eval E20's wording. Next: a Sonnet 5.5 medium agent pass on E3, E4, E9, E15, E16, E18 and E20 before the phase review.
- **Rule 1 kept (Nate, 27 Nov):** the app makes no calls to any AI. The coach is the user's own ChatGPT or Claude project; Chalk and Iron receives its cards. Reasons are in `docs/LOG.md`; revisit after real use.

## Waiting on Nate

- **Stage 5B:** approve the wording of the new cardio eval E20 (`docs/SPEC.md` Section 8; drafted 2 Dec), and the design's own choices listed under "Cardio" in `docs/TECHNICAL_DESIGN.md` Section 2.

- Nothing for Phase 5 planning: Nate answered the nine Phase 5 questions on 30 Nov (rules in `docs/SPEC.md`, stages in `docs/TECHNICAL_DESIGN.md` Section 12).
- **Screenshots for Coach setup** (not needed to merge): the ChatGPT and Claude steps show grey placeholders. Six screens to capture are listed at the end of step AO in `docs/SETUP.md`.

## Open items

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

- **Phase 5:** cardio as a row inside a workout, with a heart symbol on cardio exercises (Nate, 19 Nov); a daily workout reminder at a time the user picks (Nate, 19 Nov); the skin and accent picker stays in Phase 5 with the Settings screen (Nate, 20 Nov); a coach's card and its targets saved as one step, in stage 5A (Nate, 30 Nov).
- **Before the first friend is invited (Phase 6):** move Supabase to its paid plan or add a scheduled backup. Setup must tell users that a Focus mode can hold back rest alerts, and how to let Chalk and Iron through.
