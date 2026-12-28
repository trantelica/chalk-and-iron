# Model and effort guide

Which AI model and how much thinking effort to use at Chalk and Iron. This is a standing instruction: switch according to these tables and tell Nate what you switched to and why, in plain language. Pause and ask only when the work leaves its row (see "When work leaves its row").

## By kind of work (the one to use now)

| Kind of work | Model | Effort |
|---|---|---|
| Screens and ordinary features | Sonnet 5.5 | Medium |
| Hard spots: offline sync, the service worker, timers, connector sign-in, database changes and row-level security (who may see which rows) | Opus 5.5 | High |
| Reviews, and the fresh check after fixes | Opus 5.5 | High |
| Form demos: the figure and its checks, drawing a lift, running its review (`docs/FORM_DEMOS.md`) | Opus 5.5 or later | High |
| Documents and mechanical changes | Sonnet 5.5 | Medium |

A piece of work that mixes kinds goes to the higher row, or is split so each part gets its own (for example item 4 of the 17 Dec fix order: the loading screens on Sonnet, the service worker on Opus).

## By phase

The same rules, by stage. The history of how each phase was divided follows.

| Stage | Model | Effort | Why |
|---|---|---|---|
| Technical design | Fable 5.2 (16 Nov 2026 only), then Opus 5.5 | High or xhigh | Schema, sync and sign-in decisions are expensive to undo |
| Phase 1, foundation | Opus 5.5 | High | The data model and per-user isolation get built here |
| Phases 2 to 5, most features | Sonnet 5.5 | Medium | Screens and features against a settled design and a prototype |
| Hard spots in any phase | Opus 5.5 | High | Offline sync, timers that survive a closed app, connector sign-in |
| Reviewing each phase | Opus 5.5 | High | A fresh, stronger pass before Nate accepts the work |

## Phase 2: how the work divides (17 Nov 2026)

Phase 2 holds more Opus work than any other phase. The tables above already decide it; this writes the split down. Nate agreed it on 17 November 2026.

1. **Opening session: Opus 5.5, high.** The items carried from the Phase 1 review (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10):
   - the two account fixes (a reset that stays shut after its link is opened, and the 14-day clean-up on real Supabase), because they are sign-in and access work;
   - the `assisted` and `load_count` fields, because they change the data model;
   - running the database and account tests against Supabase's own local version;
   - the throwaway iPhone test page for notifications, server-sent rest alerts and screen wake (removed 19 November 2026, once the real rest alert worked).
2. **Then Sonnet 5.5, medium,** for the screens and features: the active workout screen, the dial, the tray, supersets, typed and stepped entry, unit switching, records, stats, swap, breaking a superset into individual exercises, and the safe area.
3. **Hard spots to an Opus 5.5 high-effort helper** when the build reaches them: the rest timer and clocks that survive a closed app, and crash-safe sessions with sets logged offline and sent later.
4. **Review: a fresh Opus 5.5 high-effort session,** as for every phase.

## Phase 3: how the work divides (20 Nov 2026)

Agreed by Nate on 20 November 2026, on the same pattern as Phase 2.

1. **Opening session: Opus 5.5, high.** The three workout fixes carried from the fresh check after the Phase 2 review (Undo break leaving a superset uneven, a finished exercise's clock after a warm-up switch, a record badge left on a warm-up), because they touch the exercise clock and records worked out offline, which are hard spots. Also the document points carried with them.
2. **Then Sonnet 5.5, medium,** for the planner: the Library (exercises, workouts, campaigns), the Vocabulary screen, the Plan view with per-day overrides, the exercise panel, History, and sending a day to the phone with its inbox card.
3. **Hard spots to an Opus 5.5 high-effort helper** if the build reaches them, for example anything that changes the data model or per-user isolation (see "When work leaves its row").
4. **Review: a fresh Opus 5.5 high-effort session,** as for every phase.

## Phase 4: how the work divides (24 Nov 2026)

Agreed by Nate on 24 November 2026, on the same pattern as Phases 2 and 3, and set out by stage when the plan was filled out the same day.

1. **Opus 5.5, high: stages 4A, 4B and 4D,** the hard spots and the data model.
   - 4A: the new fields and table (the coach intake, the decline reason, the weekly check-in marks), the database rule that a coach pass can only add proposals and record a check-in, and the tests that one user's coach cannot reach another's data.
   - 4B: the connector itself, with the sign-in carried from the Phase 1 proof.
   - 4D: Accept for every kind of proposal, all or nothing, with out of date and bundled exercises and workouts, and a change to today applied inside a running workout.
   - The coach behaviour brief, which decides how every tool is worded, was done in the planning session and approved by Nate on 24 Nov (`docs/SPEC.md` Section 4).
2. **Sonnet 5.5, medium: stages 4C, 4E, 4F, 4G and 4H,** the read tools, the propose tools' checks and errors, the tool descriptions written from the brief, the inbox on both surfaces, Coach setup with the intake, Profile and gyms, the coach link and connected coach apps, Home's last-week note and check-in marks, and the full eval.
3. **Hard spots to an Opus 5.5 high-effort helper** if the build reaches them.
4. **Coach behaviour evals, agent pass: Sonnet 5.5, medium,** acting as the coach, because it is close to the coaches people use. It records and scores each scenario; Nate reviews any failure. (`docs/TECHNICAL_DESIGN.md` Section 9.)
5. **Review: a fresh Opus 5.5 high-effort session,** as for every phase.

The stages and their order are in `docs/TECHNICAL_DESIGN.md` Section 11.

## Phase 5: how the work divides (30 Nov 2026)

Outline agreed by Nate on 30 November 2026, on the same pattern as Phases 2 to 4. The stages are in `docs/TECHNICAL_DESIGN.md` Section 12.

1. **Opus 5.5, high: stages 5A, 5B and 5C,** the database work and the hard spot.
   - 5A: what Phase 4 left: a coach's card and its targets saved in one step (folded in from Phase 6, Nate, 30 Nov), the three Accept refusals, the old whole-list gym path removed, and two wording points.
   - 5B: cardio in the data model: cardio exercises, cardio rows inside a workout, and what the coach reads.
   - 5C: notifications on the server: coach cards and the daily reminder, a scheduled job in each user's time zone.
2. **Sonnet 5.5, medium: stages 5D, 5E, 5F and 5G,** the cardio screens, Settings with skins and backgrounds, celebrations, and export.
3. **Coach behaviour evals, agent pass: Sonnet 5.5, medium,** for the evals that 5B touches.
4. **Review: a fresh Opus 5.5 high-effort session,** as for every phase.

## Phase 6: how the work divides (5 Dec 2026)

Outline agreed by Nate on 5 December 2026, on the same pattern as Phases 2 to 5, with no paid Supabase plan. The stages are in `docs/TECHNICAL_DESIGN.md` Section 13.

1. **Opus 5.5, high: stage 6A,** the free nightly backup and the time zone, because the backup handles the live database's password (and a backup that does not restore is found out only when it is needed), and a time zone change moves the training day and the daily reminder (the notification job is a hard spot).
2. **Sonnet 5.5, medium: stages 6B, 6C and 6D,** the first visit on the phone, Coach setup for a newcomer (including one tool description and the `intake` guide), and Nate's queued cleanups; and the fixes after Nate's dry run (6E) and the friend test (6F). (In the event, those fixes were done by Opus 5.5, high: #116 after the first friend test, #117 after the dry run, and #119 and #121 by the coordinating session.)
3. **Coach behaviour evals, agent pass: Sonnet 5.5, medium,** the full E1 to E20 once after 6C; Nate runs E18 himself with the connector off.
4. **Review: a fresh Opus 5.5 high-effort session,** as for every phase.

## The Fable 5.2 date rule

Fable 5.2 is used on **16 November 2026 only**. Any work that carries over into 17 November 2026 or later is done on **Opus 5.5**. Where this guide says Fable 5.2 on any later date, read it as Opus 5.5.

If the technical design is still in progress at midnight on 16 November:
1. Save the work so far to `docs/TECHNICAL_DESIGN.md` on its branch and commit it.
2. Add a short "where I stopped" note at the top of the file.
3. Continue in a new session on Opus 5.5 at high effort, starting from that file.

## How to run it

- **One session per stage.** Choose the model and effort when the session starts.
- **Check your own model at the start.** Every session confirms its own model and effort against the table at the start, and says so if it is wrong.
- **Choose a helper's model on purpose.** Any agent that starts another session, helper or subagent chooses its model and effort from the table explicitly (never by default inheritance) and tells Nate in one line what it chose and why.
- **Hard spots go to a helper.** The hard spots in the first table (offline sync, the service worker, timers that survive a closed app, connector sign-in, database changes and row-level security) are handed to an Opus 5.5 high-effort helper with a short brief. It reports back, then the phase carries on. Tell Nate when this happens.
- **Reviews are fresh.** Each phase ends with a new Opus 5.5 high-effort session that did not do the building. It checks the pull request against the spec and acceptance tests and reports to Nate in plain language before he accepts the phase.
- **Review fixes are checked fresh too.** Fixes made after a phase's review are checked by a fresh Opus 5.5 high-effort session before Nate accepts the phase, unless Nate waives it.

## When work leaves its row

Stop and tell Nate, in plain terms, when:
- A Sonnet phase fails the same test twice in a row, or hits a design question the spec does not answer. Propose moving that piece to Opus 5.5.
- A Phase 2 to 5 task touches the data model or per-user isolation. That is Phase 1 kind of work and moves up to Opus 5.5.

## Keeping this current

If the table changes, update this file and the pointer in `AGENTS.md` in the same sitting.
