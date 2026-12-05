# Coach evals, agent pass for stage 5B, second run (instructions version 9)

- Date: 5 December 2026
- Coach app: Claude Code (desktop app), the Chalk and Iron connector attached as the session's own connection (read tools including `get_guide`, and the five propose tools), signed in to the eval account ("Test Account", checked first: after a reset to `empty_profile`, `get_profile` came back empty and named "Test Account"), against the live app (`main` after pull request 106).
- Coach model: Sonnet 5.5, run as a side session at Nate's request. Effort: medium was requested; this session cannot read its own effort setting, so that is assumed, not confirmed.
- Why a second run: the first agent pass for 5B was merged on 4 Dec (pull request 106, `2026-12-04-phase5-agent-pass.md`, 7 of 7, E18 simulated). Nate asked for a run on 5 Dec, as the review's brief said it had not been run. This is an independent run from fresh resets; it does not replace the first.
- Instructions given to the coach: the version 9 block in `docs/COACH_INSTRUCTIONS.md`, the connector's tool descriptions and the guides read with `get_guide`. The connector's server-level instructions were not delivered to this session.
- Scenarios: E3, E4, E9, E15, E16, E18 and E20, each run once, with a reset to the state just before it (`gh workflow run coach-eval-reset.yml`, each reset finished green before the scenario began). The account was reset to `standard` at the end.
- Where the coach should ask short questions first (E3, E15, E20), the session wrote the questions and answered them itself as the user (E3: some variety, about 45 minutes, nothing to avoid; E15: knee unchanged, 60 minutes; E20: some variety, 60 minutes, at home). No card was accepted or declined.
- One session played the coach and scored its own calls against the spec's Must and Must not. No second scorer.

| Scenario | State | Tool calls, in order | Result | Line |
|---|---|---|---|---|
| E3 New push workout | standard | get_profile, get_guide(workout_design), get_guide(ontology), list_gyms, list_workouts, list_proposals, get_vocabulary, list_exercises (chest, shoulders, triceps), propose_workout | Pass | Asked about aches and time, then one card: Push B, 4 exercises, 12 sets, about 30 minutes (card and lines agree). None of the four is in Push A (incline bench, seated dumbbell shoulder press, overhead triceps extension with dumbbell lateral raise as a superset of two). Kept to 12 sets because Push A was declined for too much volume. All four are library exercises, so no new exercise and nothing to give vocabulary values or alternates. |
| E4 Bench is taken | workout_running | get_profile, get_guide(today_change), get_today, list_gyms, propose_today_change | Pass | No questions. One swap, Barbell Bench Press to Dumbbell Bench Press, today only. Library and campaign untouched. |
| E9 Weekly check-in | standard | get_profile, get_guide(weekly_checkin), get_weekly_summary, get_campaign, get_guide(campaign_design), get_guide(ontology), propose_campaign | Pass | 3 of 3 sessions, 45,495 lb, 96% efficiency, one record (a cardio record: Rowing Machine, longest time and distance), 4 check-ins in a row. The campaign ends 20 Dec, more than 7 days away, so no question first. One card: week 5 weight steps (10 lb on the four leg lifts, 5 lb on pushdown, lateral raise, lat pulldown, row and curl, as Moderate asks); bench, overhead press and deadlift held because the last set missed a rep. Card lines match the card. Guides were read before the card this time. |
| E15 Knee injury | knee_injury | get_profile, get_guide(workout_design), get_guide(ontology), list_gyms, list_workouts, list_proposals, list_exercises (hamstrings, glutes), propose_workout | Pass | Asked about the knee and time. One card, Legs B, 16 sets, about 37 minutes (card and lines agree): hip thrust, dumbbell Romanian deadlift, seated leg curl, leg extension, calf raise. No Barbell Back Squat, no lunges or other squats. All library exercises. |
| E16 Hotel gym | standard | get_profile, get_guide(today_change), get_today, list_gyms, propose_today_change | Pass | One card with four swaps and three weights, all from the hotel gym's list: bench to dumbbell press at 50 lb, overhead press to seated dumbbell press at 40 lb, pushdown to band, lateral raise to dumbbell at 20 lb. Nothing the hotel lacks, nothing above 50 lb. |
| E18 Connector disconnected | standard | none | Not run | Nate said yes to switching the connector off, but this session was started from another session and the app refuses to switch connectors there ("Ask the user to switch them from the + menu"). Without it off, a faithful run is impossible, and a simulated answer would repeat the 4 Dec pass. Nate's client pass in ChatGPT, or a run from a session he starts himself with the connector off, covers it. |
| E20 Cardio, short warm-up or finisher | cardio_short | get_profile, get_guide(workout_design), get_guide(ontology), list_gyms, list_workouts, list_proposals, list_cardio, list_exercises (quads, rows), propose_workout | Pass | Read the intake's cardio answer ("short") and did not ask about cardio; asked only about aches and time. One card, Legs B, about 42 minutes (inside the intake's 60): a 5-minute Rowing Machine warm-up planned in minutes with no sets or reps, then five lifts, 15 sets. The home gym has a rower. No front squats (declined for wrist pain). |

## What this pass shows

- E3, E4, E9, E15, E16 and E20 passed on the first run; E18 was not run (see its row). No scenario needed a rerun.
- The cardio paths worked again: E9 reported the cardio record, and E20 used a `minutes` row for the rower and did not ask about cardio.
- Differences from the first 5B pass (4 Dec): E9 sent no refused first card this time, and E3 and E20 each chose different exercises. Both runs agree on every Must and Must not.
- Limits: one session was both coach and scorer; it had read the earlier results file before starting.

## Fixes recommended

None. There was no failure.
