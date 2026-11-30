# Next: Chalk and Iron

The current body of work, on one screen. Rewrite it as work moves and remove what is finished; the finished item gets a short entry in `docs/LOG.md`. Last updated 30 November 2026 (Phase 4 accepted; Phase 5 planned).

## Now

**Phase 4, the coach: accepted by Nate on 30 November 2026.** Phases 1 to 4 are accepted. The live app is https://chalkandiron.vercel.app, built from `main`. What Phase 4 built, stage by stage, is in `docs/LOG.md` (24 to 30 November).

- **Phase 5, reach, is planned** (`docs/SPEC.md` Section 7, item 6): notifications for coach cards, the daily workout reminder, cardio (with cardio rows inside a workout), export, the Arcade and Liquid Color skins, backgrounds and celebrations. Seven stages, one pull request each: `docs/TECHNICAL_DESIGN.md` Section 12. Models: `docs/MODEL_AND_EFFORT.md`, Phase 5. Nate agreed the outline on 30 Nov.
- **Next: stage 5A, Phase 4 carry-overs** (Opus 5.5, high). It needs none of the answers below, so it can start now:
  - save a coach's card and its targets as one step (Nate, 30 Nov: done now rather than before Phase 6);
  - Accept refuses an equipment item that is not text, an exercise archived since the card was made, and a campaign day put onto a workout archived since the card was made (found by the fresh check of pull request 84);
  - remove the whole-list gym `equipment` path from `app.accept_profile` and its lines in the design (pre-release rule, `AGENTS.md`); the connector's message telling a coach to use `add_equipment` and `remove_equipment` stays;
  - the coach instructions' line "If you decline a coach's card" becomes "If I decline one of your cards" (version 8);
  - one sentence in `campaign_design` saying the pace rule decides when to add weight.
  Nate's part: one SQL step, then paste the version 8 instructions into both coach projects.
- **Stage 5F, celebrations: built, in review** (Sonnet 5.5, medium; its own pull request, not merged). Dust on a logged set, the crack-and-shake record card in Arcade, the summary in Liquid Color, reduced-motion forms. Nate's part after the merge: `docs/SETUP.md` step BB on his iPhone.
- **Rule 1 kept (Nate, 27 Nov):** the app makes no calls to any AI. The coach is the user's own ChatGPT or Claude project; Chalk and Iron receives its cards. Reasons are in `docs/LOG.md`; revisit after real use.

## Waiting on Nate

- **Phase 5 decisions, each with a recommendation.** Stages 5B to 5E are written up from the answers (`docs/TECHNICAL_DESIGN.md` Section 12).
  1. **A cardio row's plan.** Recommended: a cardio row in a workout is planned as minutes (distance optional); its time budget is those minutes, and it counts toward efficiency like any exercise. Considered: no plan at all, logged only (dismissed: the dial and efficiency would have nothing to measure).
  2. **One cardio list.** Recommended: a cardio row logged inside a workout also shows in the cardio entries and in what the coach reads (`list_cardio`, the weekly summary), marked "in a workout". Considered: two separate lists (dismissed: the coach would see half the cardio).
  3. **Cardio records.** Recommended: none in Phase 5; revisit after real use. Considered: longest distance and fastest pace per cardio exercise (dismissed for now: pace depends on the machine and setting).
  4. **Starter cardio exercises.** Recommended: the agent drafts about twelve (treadmill run, outdoor run, incline walk, stationary bike, outdoor ride, rowing machine, elliptical, stair climber, swim, jump rope, ski erg, air bike) for Nate to review, as with the starter library.
  5. **The coach and cardio.** Recommended: the coach can put cardio rows in the workouts and campaigns it proposes, and propose cardio exercises; its guides and one new eval cover it. Considered: the coach reads cardio only (dismissed: a coach that cannot plan cardio cannot plan conditioning goals).
  6. **Notification switches.** Recommended: three switches in Settings (rest alerts, coach cards, daily reminder), saved on the account and applied to every phone that allowed notifications. Considered: per device, as rest alerts are now (dismissed: more to explain to friends, little gained with one phone each).
  7. **The daily reminder.** Recommended: off until turned on; the time starts at 7:00 am and can be changed; sent only on a day with a planned workout that has not been started; it reads "Today: Push A" and opens Home. Considered: on by default (dismissed: notifications nobody asked for).
  8. **Coach-card notifications.** Recommended: one notification per card, sent when the card arrives, on by default once notifications are allowed; it reads the card's title and opens the Coach screen. Considered: a single daily digest (dismissed: a card for today can expire at 3:00 am).
  9. **Where Settings lives.** Recommended: one Settings page, opened from the phone and from the planner's Menu. Considered: phone only (dismissed: the planner already has Account and Profile in its Menu).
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
