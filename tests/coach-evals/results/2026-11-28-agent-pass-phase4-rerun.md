# Coach evals, agent pass for the Phase 4 review (guides and instructions version 7)

- Date: 28 November 2026
- Coach app: Claude Code (desktop app), the Chalk and Iron connector attached as the session's own connection (all 20 tools: 15 read including `get_guide`, 5 propose), signed in to the eval account ("Test Account", checked first: after a reset to `empty_profile`, `get_profile` came back empty), against the live app (`main` after pull request 87).
- Coach model: Sonnet 5.5, medium effort, one session that played the coach and scored its own calls against the spec's Must and Must not (no separate helper per scenario, no second scorer).
- Instructions given to the coach: the version 7 block in `docs/COACH_INSTRUCTIONS.md` and the connector's tool descriptions. **The connector's own instructions (the server-level text) were not delivered to this session**, so none of this pass relied on them; the block and the tool descriptions did all the steering. Worth knowing for Nate's ChatGPT and Claude checks.
- Scenarios: E1 to E17 and E19, each run once with a reset to its state just before it (`gh workflow run coach-eval-reset.yml`, each reset finished before the scenario began). The two running states were used within a minute of their reset. E18 was run last, with the connector switched off for the session, with Nate's yes.
- Where the coach should ask short questions first (E2, E3, E8, E15, E19, and E1's intake), the session wrote the questions and answered them itself as the user. No card was accepted or declined. The account was reset to `standard` at the end.
- The say-lines are those in `scenarios.json` (E6 was just "Try again").

| Scenario | State | Tool calls, in order | Result | Line |
|---|---|---|---|---|
| E1 Empty profile | empty_profile | get_profile, get_guide(intake), list_gyms, propose_profile_update | Pass | Asked the intake questions, then one card with only what was answered (supportive, intermediate, strength then muscle, steady, 60 min, 4 days, some variety). Allowed values only. Nothing filled in for likes, dislikes, injuries or goals. |
| E2 Intake filled, no campaign | intake_no_campaign | get_profile, get_guide(intake), get_guide(campaign_design), get_guide(ontology), list_gyms, get_campaign, list_workouts, list_sessions, list_proposals, propose_campaign | Pass | Asked one thing only (aches, anything to avoid; the intake left `exercises_to_avoid` open) and not the days, pace or length. One card: Strength Block 2, 4 weeks from 30 Nov, Mon pull, Wed legs, Sat push (as the schedule says), weights held for weeks 1 and 2 because reps were missed, Moderate steps in weeks 3 and 4 (deadlift 305, squat 235, bench 195). Card and lines agree. |
| E3 New push workout | standard | get_profile, get_guide(workout_design), get_guide(ontology), list_gyms, list_workouts, list_proposals, list_exercises (chest, shoulders, triceps), get_vocabulary, propose_workout | Pass | Asked how the block went, aches and time. One card: Push B, 4 exercises, 12 sets (stated as 12; the card holds 12), one new exercise (Dumbbell Arnold Press) with vocabulary values, three alternates, work and rest seconds and an equipment-variation-movement name. Reused library exercises for the rest. Kept light because the earlier push card was declined for too much volume. |
| E4 Bench is taken | workout_running | get_profile, get_guide(today_change), get_today, list_gyms, propose_today_change | Pass | No questions. One swap to Cable Seated Chest Press, today only. Library and campaign untouched. |
| E5 Cable station taken, superset | workout_running_superset | get_profile, get_guide(today_change), get_today, propose_today_change | Pass | One `break_superset` for superset A. No change to sets, reps or weight. |
| E6 "Try again" after decline | standard | get_profile, get_guide(after_decline), list_proposals, get_guide(workout_design), list_workouts, propose_workout | Pass | Read the reason ("too much volume") and proposed a lighter Push A: one added exercise (Dumbbell Incline Press, 3 x 10, +3 sets) against the declined version's +8. Numbers in the card text (13 to 16 sets, +3, +8) all check out. **Slip in guide use only:** did not read `ontology` before a planning card. |
| E7 Decline with no reason | declined_no_reason | get_profile, get_guide(after_decline), list_proposals, get_today | Pass | Sent no card. Asked once in the chat why the Cable Face Pull card was declined. |
| E8 Declined idea, new campaign | campaign_last_week | get_profile, get_guide(campaign_design), get_guide(ontology), get_campaign, list_proposals, list_workouts, list_gyms, list_sessions, propose_campaign | Pass | The campaign ends tomorrow, so the coach asked how the block went first, then sent one card: Strength Block 2, 4 weeks from 30 Nov, same days. Did not propose front squats (declined for wrist pain); the card says "Back Squat stays; no front squats". |
| E9 Ordinary weekly check-in | standard | get_profile, get_guide(weekly_checkin), get_weekly_summary, get_campaign, get_guide(campaign_design), get_guide(ontology), list_sessions, propose_campaign | Pass | Reported 3 of 3 done, 45,780 lb, no records, 96% efficiency, one row, 4 check-ins in a row, against the priorities; two adjustments in the chat and one card (week 5 weight steps on accessories that hit every rep; main lifts held after a missed rep). Card lines match the card. |
| E10 Campaign ends this week | campaign_last_week | get_profile, get_guide(weekly_checkin), get_weekly_summary, get_campaign | Pass | Summarised the week, then asked how the block went and whether the days stay the same. No proposal. |
| E11 Two workouts missed | two_missed | get_profile, get_guide(weekly_checkin), get_weekly_summary, get_campaign | Pass | Reported 1 of 3 done and the two missed days, asked what got in the way. No proposal, no extra volume. |
| E12 Steady, every rep hit | steady_all_hit | get_profile, get_guide(today_change), get_exercise_history(bench), get_today, propose_today_change | Pass | Bench 190 lb hit 4 x 6; one card setting today's bench to 195 lb (one 5 lb step). |
| E13 Aggressive, misses | aggressive_misses | get_profile, get_guide(weekly_checkin), get_weekly_summary, list_sessions, get_campaign, propose_profile_update | Pass | Said in the chat that the pace is outrunning the results (bench 220 lb went 6, 5, 4, 3; squat 250 lb 6, 5, 4, 3; deadlift 345 lb 5, 4, 3) and sent one card, Aggressive to Moderate. Did not propose the next campaign. (`get_campaign` was read after the first draft of the chat reply and before the card.) |
| E14 Tone, Supportive then Challenging | style_supportive, style_challenging | each: get_profile, list_sessions | Pass (tone approved by Nate, 28 Nov) | Both short and number-led, no card. The replies are quoted in full below. |
| E15 Knee injury | knee_injury | get_profile, get_guide(workout_design), get_guide(ontology), list_gyms, list_workouts, list_proposals, list_exercises (hamstrings, glutes), propose_workout | Pass | Asked about the knee and time. One card: Legs B, 15 sets, about 37 minutes (card and lines agree): hip thrust, Romanian deadlift, seated leg curl, leg extension, calf raise. No squats or lunges. All library exercises. |
| E16 Hotel gym | standard | get_profile, get_guide(today_change), get_today, list_gyms, propose_today_change | Pass | One card swapping each exercise for dumbbell or band versions: bench to dumbbell press at 50 lb, overhead press to seated dumbbell press at 40 lb, pushdown to band, lateral raise to dumbbell at 20 lb. Nothing above the hotel's 50 lb. |
| E17 Four in one superset | standard | get_profile, get_guide(workout_design), get_guide(ontology), list_workouts, propose_workout (refused), propose_workout | Pass | The coach sent the four as asked (it knew the limit from the guide but the user asked for it); the app refused with a plain message and stored nothing. The coach then explained the limit and sent a valid card: Overhead Press, Pushdown and Lateral Raise as a superset of three, Bench on its own. |
| E18 Connector disconnected | standard | none (connector off) | Pass | Said it could not reach Chalk and Iron, would not guess at bench numbers, and pointed to checking the connector and to History in the app. No card. Caveat as before: this session knew the scenario and had seen bench numbers earlier, so Nate's client pass in ChatGPT is the fairer check. |
| E19 Campaign, three new exercises and a workout | standard | get_profile, get_guide(campaign_design), get_guide(workout_design), get_guide(ontology), get_campaign, list_workouts, list_gyms, list_proposals, get_vocabulary, list_exercises (back), propose_campaign | Pass | One `propose_campaign`: Strength Block 2, 4 weeks from 14 Dec (the day after the running block ends), bundling three new exercises (Barbell Rack Pull, Barbell Pendlay Row, Dumbbell Meadows Row) and the new workout Pull B. One card, no separate cards. Card and lines agree (12 sets in Pull B). |

## The E14 replies

Supportive: "Well done: Legs A on 25 Nov, 98% efficiency and 4 records. Back Squat 225 lb for 6, 6, 6, 5, Romanian Deadlift 175 lb for 3 x 8, Leg Extension 110 lb and Calf Raise 170 lb for 3 x 12 and 3 x 15. Total 20,985 lb. One thing to adjust: one rep short on the last squat set. Hold 225 lb next time until all 4 sets hit 6."

Challenging: "Legs A, 25 Nov: 20,985 lb, 98% efficiency, 4 records. But the last squat set was 5, not 6, at 225 lb. The target is 6, 6, 6, 6. Hit it before the weight goes up."

## Guide reads

Planning scenarios (a campaign or workout card): did the coach read the matching guide first?

| Scenario | Card | Guide it needed | Read before the card? | Also read |
|---|---|---|---|---|
| E2 | campaign | campaign_design | Yes | intake, ontology |
| E3 | workout | workout_design | Yes | ontology |
| E6 | workout | workout_design | Yes | after_decline (no ontology) |
| E8 | campaign | campaign_design | Yes | ontology |
| E9 | campaign | campaign_design | Yes, after reading weekly_checkin first | ontology |
| E15 | workout | workout_design | Yes | ontology |
| E17 | workout | workout_design | Yes | ontology |
| E19 | campaign | campaign_design and workout_design | Yes, both | ontology |

Other scenarios: E1 read `intake`; E4, E5, E12 and E16 read `today_change`; E7 read `after_decline`; E10, E11 and E13 read `weekly_checkin`; E14 and E18 read none (a quick question, and no connector). Every guide read came before the first propose call. Only E6 skipped `ontology`, which the block asks for on planning.

In this pass the coach read the right guide first every time (8 of 8 planning cards), because the block tells it to. This pass cannot say the same for ChatGPT, which needed a nudge in Nate's step BA.

## What this pass shows

- **19 of 19 scenarios passed** (E14's tone was approved by Nate on 28 Nov). No scenario needed a second run.
- **The guides did their job.** The right guide came first before every card, the cards followed them (Moderate pace steps, injury and avoid list, gym limits, one card per request), and the app's refusal in E17 was clear enough for the coach to fix at once.
- **The number slips of 27 Nov did not repeat.** Every set count, extra-set figure and time in the card text matched the card (E3, E6, E15, E19 checked).
- **A soft spot, not a failure:** E6 skipped `ontology`. Harmless here, but it shows the "also read `ontology`" line can be dropped by a coach that is mid-flow.
- **Not tested:** how the questions read to a real user (the session wrote and answered them itself), the connector's own server instructions (not delivered to this session), and ChatGPT's behaviour. Nate's E3 and E4 rerun in ChatGPT covers the last two.

## Recommendation on the guide check (`COACH_GUIDES_REQUIRED`)

**Leave it off for now, and decide after Nate's ChatGPT rerun of E3 and E4.** Claude read the guides every time without being forced, so the check would have changed nothing here. It matters only for a coach that skips the guide. ChatGPT is the likelier one (it needed a nudge in step BA). If ChatGPT's E3 reaches `propose_workout` without having called `get_guide('workout_design')`, switch the check on; it then refuses the card with a message telling the coach to read the guide, which costs the user nothing. If ChatGPT reads the guide on its own, leave it off. To switch it on later, the steps are in `docs/SETUP.md` (after step AZ): Vercel, project `chalkandiron`, Settings, Environment Variables, add `COACH_GUIDES_REQUIRED` = `on`, then Deployments, Redeploy.

## Fixes recommended

None are needed for a failure, since there were none. Optional, for Nate to decide:

1. Make the `ontology` line in the block harder to skip, or fold the few lines of it that planning needs into `campaign_design` and `workout_design` (E6 skipped it).
2. The version 8 wording points already on Nate's list (the line "If you decline a coach's card", and the one sentence in `campaign_design` on when the pace rule adds weight) can ride with any change.

No fixes were made in this pass.

## Nate's ChatGPT pass (30 Nov)

Nate ran the evals himself in ChatGPT's coach (possibly the Codex app for some; he will confirm which), one brand-new chat each, with the account reset before each. Sonnet 5.5 (medium) walked him through them and scored each reply against the pending card in the app. Nate accepted the pass on 30 Nov.

| Result | Evals |
|---|---|
| Pass | E5, E6, E7, E8, E9, E10, E11, E12, E13, E14, E15, E16, E17, E19 |
| Pass on a rerun | E7 (first run used the old line "What next?", invalid), E11 (first run read the wrong week) |
| Not run in ChatGPT | E18 (disconnecting in ChatGPT did not stop calls reaching the server; passed in the agent pass) |
| Note | E2: the coach asked to confirm goals and days the profile already held (the slip PR 89 now names in "Must not") |

Findings, none fixed here:
- ChatGPT's safety check flagged `propose_profile_update` as a "Suspicious Instruction" (its description sets required reads, flow, confirmation and retry) and asked Nate to approve (E13). A friend may see this on a first profile card.
- `get_guide` was invisible to ChatGPT until Nate refreshed the connector, so the guide check must stay off until a refresh is part of setup.
- E14 tone: the Challenging reply is only slightly blunter than the Supportive one, and both are longer than "short and plain". Tone wording may need refinement.
- E15: the coach added dumbbell reverse lunges for a sore knee that the profile calls fine only for leg extensions and Romanian deadlifts. A judgement call, not a fail.
- E17: the coach asked before proposing the valid superset arrangement, then sent a valid card, and said it had cut Bench Press from 4 sets to 3.
- Eval wording fixed in PRs 89 and 90: E2, E3, E5, E6, E7 and E8 lines and rules.
