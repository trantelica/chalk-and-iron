# Chalk and Iron: technical design

16 November 2026 · Written for Nate's review · Status: **approved 17 November 2026** · Revised twice on 16 November after Nate's answers to the decisions table, and twice on 17 November after his answers to Section 10

**Approved by Nate on 17 November 2026.** Every row of the decisions table and every question in Section 10 is answered. The few details then still marked "awaiting Nate's confirmation" (questions 12, 14 and 39) and this design's own choices for question 41 stand as written unless Nate changes them later. They are now marked "accepted with the design's approval on 17 Nov" (wording brought up to date on 17 Nov, after the Phase 1 review). On approval Nate also narrowed one rule: only a proposal that replaces today's workout with a different one splits a running session (Section 5). Phase 1 may now begin.

This is the plan for how Chalk and Iron gets built. It follows `docs/SPEC.md`. Where Nate's answers change a product rule, the spec has been updated to match. Nate approved it on 17 November 2026, so Phase 1 may begin.

Written by Fable 5.2 on 16 November 2026, as `docs/MODEL_AND_EFFORT.md` sets out. Any later revision is done on Opus 5.5 at high effort.

Both revisions of 17 November 2026 were done on Opus 5.5 at high effort. Section 10E, added during Phase 1 on 17 November 2026, records what the Phase 1 sign-in research found. On 24 November 2026 (Opus 5.5) Nate's Phase 4 decisions were added: the coach intake on the coach profile, an optional decline reason, the campaign's last-week note on Home, and weekly check-in marks; with them, what the connector tells the coach (Section 3), the coach behaviour evals (Section 9) and the Phase 4 stages (Section 11). On 25 November 2026 (Opus 5.5, high) stage 4A settled how the coach eval data is loaded (Section 9) and how the call log is written (Section 2), and stage 4B recorded how the connector is built (Section 3).

**Status is not kept here.** What is being built now is in `docs/NEXT.md`, and what was done and decided, by date, is in `docs/LOG.md`. This document keeps the design, its findings and Nate's decisions about it.

**How to read it.** Each section opens with a short plain-language summary. The tables underneath are the detail the coding agent builds from. Nate does not need to check every field. The parts that need his attention are the summaries, the "Decisions for Nate" list just below, and Section 10.

**A caution about facts.** Several choices here rest on how Supabase, iPhones, ChatGPT and Claude behave today. I wrote those parts from what I know, and did not open and check each product's current documentation in this sitting. Each such point is marked "to confirm" and collected in Section 10C, with a fallback. None of them should be treated as proven until a small test in Phase 1 says so.

## Decisions for Nate

These are the choices in this design that cost money, add an account, or change something the spec says. Everything else is engineering detail.

| # | Decision | What this design proposes | Nate's answer (16 Nov unless marked) |
|---|---|---|---|
| A | Stack and hosting | One web app on Vercel, with Supabase for the database and sign-in. This is the spec's starting suggestion. Section 1 | **Approved** |
| B | An email-sending service and a domain name | First draft: needed for sign-in emails and the weekly summary | **Changed.** The weekly summary is read by the coach through the connector and is not emailed. The emailed summary and the accountability partner are deferred to a later version. Invites are ready-to-paste text that the admin sends from their own email. That leaves sign-in as the only thing that might need email: see row H |
| C | Paid plans | First draft: paid Supabase plan before friends join | **Start on the free plan.** Nate uses the app 4 to 6 times a week, so a pause is not a real risk. Backups were settled separately on 17 Nov (question 36): before friends join, move to the paid plan or add a scheduled backup |
| D | Sign-in on the iPhone home-screen app | An emailed link opens in Safari, which the iPhone treats as a different app from the home-screen app, so the link alone would not sign the app in. The email would carry a link **and** a six-digit code to type into the app. Section 4 | **Agreed**, as the fallback route. Row H makes passkey sign-in the first choice, which avoids the issue |
| E | Who can register | An invite link | **Decided.** Single-use invite links. Only an admin can make them, on an admin page. A person who was invited cannot invite others unless made an admin. Admins can create, delete, deactivate, reactivate and reset accounts. Section 4 |
| F | Rest alerts in the background | Sent by the server at the moment rest ends, using a scheduler inside Supabase. No third account. Section 7 | **Approved.** It is still confirmed on a real iPhone in Phase 1, as Section 10C lists |
| G | The open questions | Section 10 lists places where the spec is unclear or disagrees with itself. Each has a stated assumption so the build can proceed, but they are yours to settle | **Answered 17 Nov**, every question, and recorded in Section 10. The small details of questions 12 and 14 and the skip rule in question 39 were accepted with the design's approval on 17 Nov. Your request to break a superset is decided (question 41), and the details that are this design's own choices were accepted with the design's approval on 17 Nov too |
| H | New: should the app send any email at all? | Sign-in is now the only reason for an email service. Two routes. **Email code:** the well-trodden route, self-service recovery, needs an email service and a domain. **Passkey only** (Face ID or Touch ID, no email): no email service, and the Safari problem in row D disappears, but recovery goes through the admin and it depends on facts not yet confirmed. Recommended: try passkey-only in the early sign-in proof (question 31, approved). Use it if it passes, fall back to email code if it does not. Section 4 | **Decided.** Passkey sign-in first, and the app sends no email. A lost sign-in is reset by an admin, who gets ready-to-paste reset instructions to send from their own email. If the passkey test fails, fall back to the emailed link and code, with a passkey still offered |

---

## 1. Stack and hosting

**In short:** one codebase, hosted on Vercel, holding the phone app, the planner and the connector. Supabase holds the data and handles sign-in. Two accounts Nate already has. An email-sending service is added only if sign-in by emailed code is kept (Decisions, row H).

### Recommended

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | One language for the phone app, planner, connector and rules. Catches a large class of mistakes before anything runs |
| Web framework | Next.js on Vercel | The most widely used pairing with Vercel and Supabase, so it is the best documented and the easiest for any future coding agent to pick up |
| Shape | One project with three doors: `/app` (phone), `/planner` (desktop), `/mcp` (connector) | One deployment, one set of rules, one place for sign-in. Nothing to keep in step |
| Database | Supabase Postgres | Nate has the account. A real relational database suits this data, which is all relationships (campaign, day, workout, item, override) |
| Sign-in | Supabase Auth | Email sign-in is built in. To confirm: passkeys and the connector sign-in (Section 4) |
| Per-user isolation | Postgres row-level security | The database itself refuses to hand one user's rows to another. See Section 4 |
| Scheduled work | Supabase's built-in scheduler (pg_cron) | Rest alerts, session auto-finish, proposal expiry, account deletion, and from stage 5C the coach-card notifications and the daily reminder (Section 7). Keeps everything inside the two accounts |
| Email | Only if sign-in by emailed code is kept: Resend (suggested), connected to Supabase Auth | Supabase's own email sender is rate-limited and meant for testing only. Needs a domain name to send from. The app sends no other email: the weekly summary goes through the coach, and invites are pasted into the admin's own email |
| Notifications | Standard Web Push, sent from the server | The only route to a home-screen web app on iPhone |
| Storage on the phone | The browser's built-in database (IndexedDB), through the small Dexie library. **As built in Phase 2 (18 Nov), this design's own choice:** the browser's simpler built-in storage (localStorage), with no extra library | Holds the active session and a queue of unsent changes. Section 6. localStorage writes the session and the outbox in the same instant as the tap, which is exactly "one step", and the amounts are small (one session, one queue). IndexedDB stays the fallback if the phone ever needs to hold more |
| Connector | The official MCP software kit for TypeScript, running at `/mcp` | Same protocol Phase 0 proved. Reuses the ideas of Phase 0, not its code (the test itself was removed in stage 4B) |
| Shared rules | One module of pure functions: units, time budget, efficiency, records, day rollover | The same code runs on the phone (instant, offline) and on the server (authoritative). The acceptance tests in Section 8 of the spec test this module directly |
| Styling | Plain CSS driven by CSS variables generated from theme token files | Makes "no hard-coded colors or fonts" checkable by a machine. Section 8 |
| Fonts | Bundled with the app, not loaded from Google at run time | Works offline and makes no outside calls. All five fonts are open-licensed |

### Considered and dismissed

| Option | Why not |
|---|---|
| A native iPhone app now | Out of scope. The spec places it after the web version |
| A separate always-on server (for example on Fly or Render) | It would make timers easy, but it is a third thing to run, pay for and watch. The scheduler inside Supabase covers the need |
| Firebase | Not a relational database, and Nate already has Supabase |
| SvelteKit or Remix in place of Next.js | Both would work. Next.js has the most guides and examples for Vercel with Supabase, which matters when an AI agent is the builder |
| A ready-made sync service (PowerSync, ElectricSQL, Replicache) | Powerful, but another service and another account. This app's offline need is narrow: one phone, one active session, a queue of sets. A small outbox does it (Section 6) |
| Supabase Edge Functions for the connector | A second runtime and a second place for code. Keeping the connector in the main app means one set of rules |
| Tailwind or a component library | They invite colors and sizes written straight into the page, which rule 7 forbids |
| A third-party sign-in company (WorkOS, Stytch, Clerk) | Kept as the fallback if Supabase cannot do the connector sign-in. Not the first choice because it is another account and splits sign-in across two places |

### Costs and accounts to expect

- Vercel: the free tier is likely enough to start.
- Supabase: start on the free tier (Nate's decision, 16 Nov). It pauses only a project left idle, which regular use rules out. As I understand it the free tier keeps no automatic backups. Decided 17 Nov (question 36): before the first friend joins, either move to the paid plan or add a scheduled backup. Chosen 5 Dec: a free nightly backup, encrypted, kept 30 nights in the private repository `trantelica/chalk-and-iron-backups`, with a practice restore every night (Section 13, stage 6A).
- Email service: only if sign-in by emailed code is kept. Usually free at this volume, and it needs a domain name, a small yearly cost.
- Web address: the app needs one permanent address either way. Vercel gives a free one. Decided 17 Nov (question 37): build and test on Vercel's free address, and choose the permanent address before the first friend is invited.
- No secrets go in the repository. Keys live in Vercel's and Supabase's own settings.

---

## 2. Database schema

**In short:** every record carries its owner, and the database enforces that only the owner can see it. Library records (exercises, workouts, campaigns) are separate from history records (sessions and sets). A session copies its plan when it starts, so later edits to the library can never rewrite the past.

### Rules that apply to every table

- `id`: a random unique id (uuid). The phone can create ids while offline, which is what makes "appears exactly once" possible (Section 6).
- `user_id`: the owner. Required on every table. Row-level security allows access only where `user_id` matches the signed-in user.
- `created_at`, `updated_at`: timestamps, stored in universal time.
- `version`: on library and profile tables, a counter that goes up by one on every edit. Used to spot out-of-date proposals (Section 5).
- Weights: always a pounds column (`…_lb`, up to 3 decimals, so 27.5 kg stores as 60.627). Where the user typed the value, the typed value and unit are stored beside it. A weight shown in the unit it was typed in shows exactly as typed. A converted weight shows to one decimal, so 60 lb shows as 27.2 kg (decided 17 Nov, question 2). If the user switches the entry box from lb to kg and logs the converted 27.2 kg without changing it, the set keeps the original 60 lb rather than 27.2 kg converted back, so a unit switch alone never changes a weight (confirmed by Nate, 17 Nov). The same holds for a seeded weight (question 12): logged untouched, it keeps the exact pounds value it was seeded from, whatever unit the box shows.
- Bodyweight sets: a bodyweight set is recorded as a weight of 1 bodyweight unit ("1 BW") and a rep count. It has no pounds value (question 14).
- Nothing in the library is deleted. Exercises and workouts are archived with an `archived_at` date.
- Deleting an account removes every row that carries its `user_id`.

### Account and profile

**profiles** (the spec's User). One row per account.

| Field | Type | Notes |
|---|---|---|
| id | uuid | Same id as the Supabase sign-in record |
| display_name | text | |
| totals_unit | 'lb' or 'kg' | Default 'lb' |
| time_zone | text | For example "America/Denver". Drives the 3:00 am day rollover |
| skin | 'chalk', 'arcade' or 'liquid' | Default 'chalk' |
| accent | text or empty | One of the seven accent names. Empty means the skin's own default |
| background | 'flat', 'steel', 'plates' or 'board' | Used by the Chalk and Iron skin only ('plates' added 11 Dec 2026) |
| skins_available | list of text | The per-user gate from Section 6 of the spec. Default: all three |
| coach_link | text | The link the Coach button opens |
| is_admin | yes/no | Default no. An admin can open the admin page. It gives no access to anyone else's training data |
| account_status | 'active' or 'inactive' | An inactive account cannot sign in and its coach connection is refused. Its data is kept |
| setup_done | list of text | Which walkthrough steps are finished |
| tips_on | yes/no | Default yes. Settings > Getting started > Tips > Show tips (Section 14) |
| delete_requested_at | timestamp or empty | Starts the 14-day grace period |
| is_eval_account | yes/no | Default no. At most one account, the coach eval account (Section 9), marked by hand in the SQL Editor. Nobody can set it from the app |
| notify_rest_alerts, notify_coach_cards | yes/no | Stage 5C (Section 7). Two of the three notification switches. Default on |
| reminder_on, reminder_time | yes/no, a time of day | Stage 5C. The daily reminder: default off, at 7:00 am in `time_zone`, to the whole minute |
| reminder_set_at | timestamp or empty | Stage 5C. When the reminder was last turned on or its time changed; a reminder is sent only for a time after this |

**coach_profiles**. One row per user: `goals`, `injuries_and_limits`, `weekly_schedule`, `notes`, `version`, and the coach intake (added 24 Nov; spec Section 4, "Coach intake"; every field may be empty):

| Field | Type |
|---|---|
| coach_style | 'supportive', 'challenging' or 'neutral' |
| experience | 'new', 'returning', 'intermediate', 'experienced' or 'all_in' |
| priorities | Up to three, in rank order. Each is one of 'strength', 'muscle', 'fat_loss', 'general_fitness', 'endurance', 'mobility', 'sport', 'habit', or 'other' with its own text (up to 100 characters). No value twice except 'other' (with different wording). Stored as a list such as `[{"value": "strength"}, {"value": "other", "text": "Rock climbing"}]`; the database refuses any other shape |
| progression_pace | 'steady', 'moderate' or 'aggressive' |
| workout_minutes | 10 to 240 |
| days_per_week | 1 to 7 |
| variety | 'familiar', 'some' or 'lots' |
| cardio_plan | 'none', 'short' or 'sessions' (stage 5B, Nate, 30 Nov): "How much cardio should your coach plan?" None, Short warm-ups or finishers, or Sessions of its own. Asked on Coach setup and Profile and gyms (stage 5E, `IntakeForm`); the coach reads and proposes it (stage 5B) |
| exercises_liked, exercises_to_avoid, how_to_coach_me | text, up to 2,000 characters each |

**gyms**: `name`, `equipment` (list of text), `notes`, `is_default`, `archived_at`, `version`, `contents_changed_at` (stamped by the database when the equipment or notes change after the gym is made; Section 14). The database allows only one default gym per user. The equipment list is free text, not picked from the equipment vocabulary, because gyms have things the vocabulary does not, such as a rower (decided 17 Nov, question 25).

**invites**. One row per single-use link, whether it invites a new person or resets an existing account's sign-in. Only an admin can create one.

| Field | Type | Notes |
|---|---|---|
| code_hash | text | The link's secret is stored scrambled, so reading the database does not reveal a usable link |
| purpose | 'invite' or 'reset' | |
| for_user | link or empty | The account a reset link belongs to |
| label | text | Who it is for, as the admin typed it |
| created_by | link to an admin | |
| expires_at | timestamp | Default 7 days after it is made |
| used_at, used_by | timestamp and link, or empty | Filled in the moment someone registers with it. A used link never works again |
| cancelled_at | timestamp or empty | |

The emailed weekly summary and the accountability partner are deferred, so they have no tables in this version.

**push_subscriptions**. One row per device that allowed notifications: `endpoint`, `keys`, `device_label`, `last_success_at`. Every kind of notification goes to every row; the switches on `profiles` decide which kinds are sent (stage 5C).

**vocabulary_terms**. One editable list per user, seeded from Section 4 of the spec.

| Field | Type | Notes |
|---|---|---|
| kind | 'muscle_group', 'focus' or 'equipment' | |
| name | text | Unique per user and kind, ignoring capitals |
| parent_id | link to a muscle group | Only for focus values |
| sort_order | number | |
| archived_at | timestamp or empty | A term in use is archived, never deleted |

Decided 17 Nov (question 26): exercises link to a term, so renaming it carries through to every exercise that uses it. Removing a term that is in use archives it: the exercises keep it, the pickers drop it, and it can be restored. The vocabulary is managed only in the browser planner. The phone shows terms but has no screen for editing them, to keep the phone uncluttered.

### Library

**exercises**

| Field | Type | Notes |
|---|---|---|
| name | text | Unique per user among live exercises, ignoring capitals. Renaming changes only this field, so all history stays attached |
| muscle_group_id | link to vocabulary | Required, except on an exercise made by a swap, where it may be empty (see below) |
| focus_id | link to vocabulary | Optional |
| equipment_id | link to vocabulary | Required, except on an exercise made by a swap, where it may be empty |
| default_unit | 'lb', 'kg' or 'bw' | 'bw' is bodyweight. A library field, changed only by a deliberate edit in the planner or by an accepted proposal. The phone's lb/kg switch does not change it (see `exercise_display_units`) |
| work_seconds | number, 5 to 600 | Default 45 |
| rest_seconds | number, 0 to 600 | Default 120 or 90 (decision 3 in the spec) |
| note | text | The persistent one-line note |
| assisted | yes/no | Added at the start of Phase 2 (decided 17 Nov, Section 10E point 9). Yes for an assisted machine: the logged number is assistance, so less is better. Not allowed on a bodyweight exercise |
| load_count | 1, 2 or 4 | Added at the start of Phase 2 (decided 17 Nov). How many times the logged weight is moved per rep: 2 for a pair of dumbbells or a one-sided lift logged per side, 4 for both. Used only for volume. Default 1 |
| created_via | 'starter', 'planner', 'swap' or 'proposal' | How the exercise joined the library. The database allows an empty muscle group or equipment only when this is 'swap' (or, for the muscle group, on a cardio exercise) |
| is_cardio | yes/no | Added in stage 5B (Nate, 30 Nov): a cardio exercise, which screens show with a heart symbol. Set when the exercise is made and never changed (the database refuses it; this design's own choice, since its rows and history have the shape of its kind). A cardio exercise has unit 'bw', is not assisted, has load count 1, needs no muscle group, and its alternates are optional. See "Cardio" below |
| archived_at, version | | |

**Exercises made by a swap** (decided 17 Nov, question 16). A swap to an alternate that is not yet in the library creates the new exercise at once, so the session never waits. The phone then shows a simple one-tap confirm of suggested details: muscle group, focus, work and rest seconds copied from the original; the unit is bodyweight for the bodyweight tier, otherwise the original's unit; equipment is suggested where it can be (bodyweight for the bodyweight tier, otherwise left for the user). If the user does not confirm, the exercise still joins the library with what is known from the original, and anything not known, usually equipment, stays empty. A swap-made exercise starts with no alternates, and that does not make it incomplete (confirmed by Nate, 17 Nov).

An exercise is **incomplete** when its equipment is empty, or its muscle group is empty and it is not a cardio exercise. This is worked out, not stored. The planner shows an "Incomplete" flag on it and highlights the empty fields, and `list_exercises` tells the coach. The flag never blocks anything: an incomplete exercise can be logged, swapped to, put in workouts and used in campaigns like any other. A coach's proposed new exercise is never incomplete, because `propose_exercise` requires every field, and so does a new exercise bundled into a workout or campaign proposal.

**exercise_display_units** (decided 17 Nov, question 3). The phone's lb/kg switch for each exercise, kept apart from the library.

| Field | Type | Notes |
|---|---|---|
| exercise_id | link | One row per user and exercise |
| unit | 'lb' or 'kg' | The unit the phone last showed for this exercise |

- With no row, the phone uses the exercise's `default_unit`.
- If the default unit is later changed in the planner, the phone's remembered choice stays as it is (confirmed by Nate, 17 Nov).
- A bodyweight exercise has no switch and no row.
- This is a remembered display choice, not a library edit. It has no `version`, does not raise the exercise's version, and never makes a proposal out of date.
- On the phone, only the exercise's entry (weight box and steps, "Last time", set rows) shows in this unit. Graphs, records, totals and the planner follow the account's `profiles.totals_unit` (Settings > Show weights in), not this switch. The connector reports weights in the exercise's `default_unit`, plus pounds.

**exercise_alternates**. Up to three rows per exercise, one for each tier. A new lift proposed by a coach must have all three (decided 17 Nov, question 23), including one bundled into a workout or campaign proposal (question 22). One added by hand or made by a swap need not, and neither does a cardio exercise, even one a coach proposes (Nate, 30 Nov).

| Field | Type | Notes |
|---|---|---|
| exercise_id | link | |
| tier | 'bodyweight', 'basic_gym' or 'full_gym' | At most one of each per exercise |
| name | text | What the user or coach typed |
| alternate_exercise_id | link or empty | Filled in once that alternate exists in the library |

**workouts**: `name`, `archived_at`, `version`.

**workout_items**. The rows of a workout.

| Field | Type | Notes |
|---|---|---|
| workout_id | link | |
| position | number | Order in the workout |
| exercise_id | link | |
| sets | number, 1 to 12 | |
| reps | number, 1 to 50 | |
| rest_seconds | number or empty | Empty means use the exercise's rest |
| superset_letter | one letter or empty | Used by two or three items. Every item sharing a letter has the same `sets` (see below) |
| minutes, distance, distance_unit, calories | numbers and 'mi', 'km' or 'm', or empty | Stage 5B: a cardio row. Minutes 1 to 240, distance above 0 with its unit, calories 1 to 10,000, the last two optional. A cardio row has minutes and no sets, reps, rest or superset letter; a lifting row the reverse. The database checks the shape, and that it matches the exercise's kind |

**Supersets are paired and equal** (decided 17 Nov, questions 10, 11 and 39).
- A superset has two or three exercises (Nate's rule, 17 Nov). A letter used by one item, or by four or more, is refused.
- Every member has the same number of sets. Reps can differ.
- The user's own changes keep members in step. In the planner, changing one member's sets changes them all, in a workout and in a day override. An exercise that joins a superset takes the superset's set count (confirmed by Nate, 17 Nov).
- The same checks run on every save. A coach's proposal must give every member the same sets itself; one that does not is returned to the coach as an error (Section 3), so the card always shows exactly what will change.
- During a session they stay equal too. See `session_exercises` below. The one exception is a superset the user breaks apart during a workout (question 41): from then on, for that session only, its members are individual exercises and (this design's own choice) these rules no longer bind them.

Each item has its own permanent id. Day overrides attach to that id, not to "row 3", so reordering a workout never moves an override to the wrong exercise. This closes the prototype gap named in Section 5 of the spec.

**campaigns**

| Field | Type | Notes |
|---|---|---|
| name | text | |
| start_date | date | Any date. Weeks run Monday to Sunday, and week 1 is the week holding the start date (decided 17 Nov, question 19) |
| week_count | number, 1 to 6 | |
| status | 'draft', 'active' or 'finished' | The database allows only one active campaign per user. A new campaign from an accepted proposal starts as a draft (question 21) |
| version | | |

**campaign_shifts**. One row each time a campaign is pushed forward a week: `campaign_id`, `blank_week_starts_on` (the calendar week left empty), `made_by` ('user' or a proposal id). Days after the blank week fall one week later. Shifts do not count toward the six-week limit because they are stored apart from `week_count`.

**campaign_days**. One row per day that has a workout. A day with no row is a rest day.

| Field | Type | Notes |
|---|---|---|
| campaign_id | link | |
| week | number, 1 to 6 | Not above the campaign's week count |
| weekday | number, 1 to 7 | 1 is Monday. One row per campaign, week and weekday |
| workout_id | link | |

**campaign_day_overrides**. This is how a per-day override attaches to a workout item.

| Field | Type | Notes |
|---|---|---|
| campaign_day_id | link | Which day |
| workout_item_id | link | Which row of that day's workout. One override row per day and item |
| exercise_id | link or empty | Empty means "not overridden" for each field below |
| sets, reps | number or empty | |
| weight_lb, weight_entered_value, weight_entered_unit | or empty | |
| rest_seconds | number or empty | |
| minutes, distance, distance_unit, calories | or empty | Stage 5B: a cardio row's day-level plan. Only on a cardio row, which takes none of the fields above but the exercise; a day swaps a cardio row only for another cardio exercise. Set, it is the day's whole cardio plan: minutes always, distance and calories empty for none that day (Nate, 3 Dec); empty minutes keep the workout's plan |

The database checks that the item belongs to the same workout the day uses, so an override can never point at a row from a different workout. Changing a day's workout removes that day's overrides, as the prototype does. In the planner, a sets override on one member of a superset is applied to every member of that superset on that day, so the day's superset stays even. **Saving a workout** (review at high effort, 23 Nov, migration `…20261123000100`): the Workouts screen saves its rows through one database step, `save_workout(p_workout, p_items, p_removed, p_day_sets)`, with the person's own access. It writes the rows, any day overrides needed so each campaign day's supersets stay even, and the removals together, so the superset checks run once everything is written and nothing is kept if one fails. An exercise joining a superset takes its set count on every day as in the workout: the count the members already there have on that day, or, for a new superset, that of the row that started it (`daySetsForSupersets`, `src/rules/planner.ts`). Before this, a day that overrode a row's sets made the save refused.

What a day actually plans is worked out when needed, never stored: the workout's current items, with that day's overrides on top. So an unperformed day always follows the current design, as Section 10 of the spec requires.

### History

**today_plans**. A prepared plan for one calendar day that is not the campaign's own. It exists for two cases: a day sent from the planner with "send to phone as today's workout", and a today-only proposal accepted before the session starts. Fields: `local_date`, `source` (campaign day or workout), `plan` (the full list of exercises as it should start), `made_by` ('user' or a proposal id). It is consumed when the session starts and never touches the library or the campaign. **The `plan` format** (this build's own choice, 19 Nov, since nothing writes one before the planner and the coach): a list of `{ exercise_id, sets, reps, rest_seconds?, superset_letter?, weight_lb? }`, or for a cardio row (stage 5B) `{ exercise_id, minutes, distance?, distance_unit?, calories? }`. A session started from it names it (`today_plan_id` with the session), and the account marks it used.

**Sending a day from the planner** (decided 17 Nov, question 20). If today already has a workout, the sent day does not replace it straight away. It arrives in Input from Coach as a proposal with source 'planner': a card saying what would replace what, with Accept and Dismiss. Accept makes it today's workout, for today only, through `today_plans`. It changes neither the library nor the campaign. Dismiss changes nothing. If a session is already running when it is accepted, the existing rule for accepting a today proposal mid-session applies unchanged (Section 5). When today has no workout planned, a sent day becomes today's workout straight away, with no card (confirmed by Nate, 17 Nov). After Accept, the campaign's own day for today is left as it was. If it is not done, it shows as Missed like any other day, and the user can remove it from the campaign if they do not mean to do it (accepted by Nate, 17 Nov).

**Deciding a sent day** (built 20 Nov, Phase 3, migration `supabase/migrations/20261120000100_decide_planner_proposal.sql`). The planner adds the card itself, under the person's own sign-in; a coach sign-in cannot add one with source 'planner'. The card is decided through one guarded database step, `decide_planner_proposal(p_proposal, p_accept)`, called from the planner as `supabase.rpc('decide_planner_proposal', { p_proposal, p_accept })`. It acts only for the person signed in with the app (a coach pass is refused), and only on their own card with source 'planner'. Its answer is `{ ok, status, code?, message, today_plan_id?, replaced_session_id? }`; a card that is not theirs, already decided, out of date, expired or that breaks a rule gets `ok: false` with a `code` (`not_found`, `not_planner`, `already_decided`, `out_of_date`, `expired`, `invalid`) and a plain message, and nothing is applied. A second decision on the same card is answered `already_decided` with its status and changes nothing. A card past its 3:00 am expiry is marked expired. Before Accept it checks the plan: every exercise is the person's own and not archived; 1 to 12 sets, 1 to 50 reps, 0 to 600 seconds of rest; every superset letter used by two or three exercises with the same sets. Accept adds a `today_plans` row for the card's day (`made_by` 'proposal:' and the card's id; `plan` is `{ items, name }`, which `src/rules/today.ts` reads, so a day with no library workout keeps the name sent), records it in the card's `result`, and changes no exercise, workout, campaign, campaign day or override. Dismiss marks the card rejected and changes nothing else. The card's shape (`payload`): `local_date`, `workout_name`, `workout_id`, `campaign_day_id`, `plan_items` (as the `plan` format above) and `replaces` (text for the card). This design's own choice: it runs as the database with every row named by owner, rather than with row-level security, because a person may not change a proposal directly (otherwise a card could be marked accepted without being applied).

**sessions**

| Field | Type | Notes |
|---|---|---|
| local_date | date | The day it belongs to, using the 3:00 am rollover in the time zone at the start |
| source_kind | 'campaign_day' or 'ad_hoc' | The value `ad_hoc` stays as it is in the database. On screen and in the documents the kind is an "ad-hoc workout" (formerly "Quick workout"), one kind of "off-plan workout" (Nate, 27 Nov); the data was not changed |
| campaign_day_id, workout_id | links or empty | Where the plan came from |
| workout_name | text | Copied at the start |
| gym_id | link or empty | |
| started_at, ended_at | timestamps | |
| status | 'active' or 'finished' | The database allows only one active session per user (decided 17 Nov, question 30) |
| finish_reason | 'user', 'auto' or 'replaced' or empty | |
| clock_banked_seconds | number | Workout clock time already counted |
| clock_running_since | timestamp or empty | Set while the clock is running. See Section 7 |
| rest_ends_at, rest_total_seconds | or empty | The rest timer |
| current_session_exercise_id | link | Where the user is |
| last_activity_at | timestamp | Drives the 30-minute auto-finish |
| split_from_session_id | link or empty | Set when a mid-session proposal splits a session |
| break_undo | structured data or empty | Added in Phase 2 (18 Nov): what "Undo break" restores, while it is still allowed (question 41) |
| plan_revision | whole number, from 0 | Added in stage 4D (26 Nov): how many accepted coach's changes to today the running workout's plan includes. A phone's copy with a lower number never overwrites the plan (Section 5, "Accepting a change to today") |

`clock_banked_seconds` is kept to the thousandth of a second, as the phone keeps it (changed in Phase 2, 18 Nov). The same holds for `session_blocks`.

**session_blocks**. A block is one standalone exercise or one whole superset. It exists because a superset shares one exercise clock and one time budget.

| Field | Type | Notes |
|---|---|---|
| session_id | link | |
| position | number | Order in the session. Reordering in the tray changes this |
| superset_letter | letter or empty | |
| time_budget_seconds | number | Worked out by the shared rules and kept current when sets are added or removed. For a superset it is the spec's formula: rounds × the sum of each member's work seconds + (rounds − 1) × the first member's rest. A warm-up switch in a superset adds a whole round, so the budget grows by one round: each member's work seconds plus one rest |
| clock_started_at | timestamp or empty | Empty until Start exercise |
| clock_banked_seconds, clock_running_since | | The exercise clock, same method as the workout clock. Paused while the user is on a different block, and resumed on return (Section 7) |
| clock_stopped_at | timestamp or empty | Set when the last set is logged, or when the superset is broken apart |
| broken_at | timestamp or empty | Set when the user breaks this superset into individual exercises (question 41) |
| broken_from_block_id | link or empty | On a block made by a break: the superset block it came from |
| members_at_break, sets_done_at_break, sets_planned_at_break | list of links, numbers, or empty | Added in Phase 2 (18 Nov), on a broken superset only: who was in it, and how many of its sets were done and planned at the break, which efficiency counts |

**Breaking a superset** (decided 17 Nov, question 41). During a workout the user can break a superset into individual exercises, and each keeps its sets, reps and weight as defined. Every member is split apart, including in a superset of three. How the data handles it (the points marked "own choice" are this design's, accepted with the design's approval on 17 Nov):
- Each member moves to a new single block of its own. Own choice: the new blocks take the superset's place in the order, one after another, in member order. The new blocks have empty superset letters and point back through `broken_from_block_id`.
- Each new block's budget is the single-exercise formula on the sets that member still has to do: sets left × work seconds + (sets left − 1) × that member's own planned rest. Its clock is fresh and starts at Start exercise.
- If the superset was not started yet, nothing else happens: each member simply has all its sets in its own block, and the old block is left with no time and no sets, and is neither shown nor counted.
- Own choice: if the superset was started, the old block is closed at the break. Its clock stops and keeps the time it ran. Each member's `sets_before_break` records how many sets it had logged. For efficiency the old block counts like any started exercise: its time allocated is its budget × the sets logged before the break ÷ all the sets it planned. Sets left are not marked Skipped, because they move to the new blocks.
- Undo restores the superset as it was, with its clock resuming from its banked time, as long as no set has been logged since the break. After a set is logged, the break stays for that session. Own choice: any time on the new blocks' clocks is added back to the superset's clock on undo. Undo changes back only that superset and the blocks its break made; every other exercise keeps what happened to it since, and one added since stays (Phase 2 review, 20 Nov).

**session_exercises**. The snapshot of the plan at session start.

| Field | Type | Notes |
|---|---|---|
| session_id, block_id | links | |
| exercise_id | link | History follows this link, so a renamed exercise shows its new name |
| exercise_name_then | text | The name at the time, kept for the record |
| position_in_block | number | Order within a superset |
| planned_set_types | list | For example warm-up, working, working, working. Holds the warm-up switch on sets not yet logged. In a superset, all members' lists are always the same length and the warm-up switch changes the same round for every member |
| planned_reps | number | Also what the reps box is pre-filled with |
| planned_weight_lb, planned_weight_entered_value, planned_weight_entered_unit | or empty | Set by a day override or an accepted proposal. When set, it fills the weight box for every set in place of the seeded weight (assumption (b) below) |
| seed_weights_lb | list, one per set, or empty | The seeded weight for each set, worked out at session start (question 12, see below) |
| planned_rest_seconds, work_seconds | numbers | Copied at the start. The planned rest is the day override's, else the workout row's, else the exercise's |
| state | 'open', 'done', 'skipped' or 'replaced' | |
| origin | 'plan', 'added', 'swap' or 'proposal' | |
| swapped_from_exercise_id | link or empty | |
| sets_before_break | number or empty | Set when the superset this exercise was in is broken apart: how many of its sets were logged before the break (question 41) |
| planned_minutes, planned_distance, planned_distance_unit, planned_calories | or empty | Stage 5B: a cardio row's plan. A cardio row has one planned "set" (its one log), no planned reps or weight, a work time of its minutes (so `work_seconds` goes up to 14,400) and no rest |

**The seeded weight** (decided 17 Nov, question 12). When the plan sets no weight, the weight box for set N is pre-filled with the weight of set N from the last session in which this exercise was done. If that session had no set N, it is pre-filled with the heaviest set from that session. Sets are counted in order, whatever their type. Tapping into the box clears it, ready for a new number. Logging without touching it commits the seeded value, keeping its exact pounds value. Accepted with the design's approval on 17 Nov: (a) "the heaviest previous set" means the heaviest set of that last session, not of today's; (b) a weight set by a campaign day override or an accepted proposal wins over the seed; (c) the very first time an exercise is done, the box is empty; (d) reps are pre-filled from the planned reps, as now. A bodyweight exercise has no weight box to seed: every set is 1 BW.

**set_logs**. One row per logged set.

| Field | Type | Notes |
|---|---|---|
| session_exercise_id | link | |
| set_number | number | |
| weight_lb | number, 3 decimals, or empty | Canonical. Empty for a bodyweight set, which has no pounds value |
| entered_value, entered_unit | number, 'lb', 'kg' or 'bw' | Exactly what was typed. A bodyweight set is always 1 and 'bw', shown as "1 BW" |
| reps | number, 1 or more | |
| set_type | 'warm_up', 'working' or 'drop' | Tapping a set row switches warm-up and working. In a superset that is a paired effect: the whole round switches for every member (question 39). A long press opens set details, where any of the three types and the RPE are set (decided 17 Nov, question 13). RPE is an effort rating: a 1 to 10 score for how hard a set felt |
| rpe | number 1 to 10 or empty | Optional |
| logged_at | timestamp | From the phone, at the moment of logging |
| record_types | list | Any of 'heaviest', '6_plus', '10_plus', '20_plus', 'most_reps' |
| deleted_at | timestamp or empty | A deleted set is kept as a marker so a late-arriving copy cannot bring it back |
| duration_seconds, distance, distance_unit, calories | or empty | Stage 5B: a cardio row's log, its one "set": the time (1 second to 24 hours), with distance and calories if given. It has no weight, entered value, entered unit or reps, and is always 'working'. `record_types` may then hold 'longest_time', 'longest_distance' and 'most_calories' |

Records are not a separate table. They are worked out from `set_logs` for an exercise, and worked out again whenever any set of that exercise is added, edited or deleted.

- **Ties** (decided 17 Nov, question 17). A record must strictly beat the best before that set, including earlier sets the same day. A tie is not a record and gets no celebration or badge. But when a set ties the best, the record moves to that most recent set: it shows that set's reps and date, so the weight, reps and date shown all come from one set (confirmed by Nate, 17 Nov).
- **Estimated one-rep max** (decided 17 Nov, question 18): the highest estimate from any working or drop set, over all history. None for an assisted exercise.
- **Assisted exercises** (decided 17 Nov, Section 10E point 9): each record is the least assistance for that many reps or more, and a new record must use strictly less. This design's own choice: when the seeded weight falls back to "the heaviest set" of last session, an assisted exercise uses the set with the least assistance instead.

**Volume.** Volume is weight × reps × the exercise's `load_count` over working and drop sets, so it is the total weight moved. Dumbbells are logged and recorded per single dumbbell; only volume uses the load count (decided 17 Nov). An assisted exercise's volume is its total reps, in BW units. Band exercises are bodyweight exercises (`default_unit` 'bw'), because band resistance is not standardized (decided 17 Nov). A bodyweight set counts as 1 BW, so its volume is 1 × reps, counted in BW units and kept apart from pounds totals (decided 17 Nov, question 14). For a bodyweight exercise, total reps plays the part that volume plays for a weighted one, everywhere: in the exercise's stats, in what the coach reads, and as the graph's volume line. Its graph bars are all the same height (1 BW), with the reps on top. Accepted with the design's approval on 17 Nov: a workout's summary shows bodyweight volume as its own figure beside the pounds total, for example "8,450 lb · 60 BW", rather than adding the two together.

**cardio_logs**: cardio logged on its own: `local_date`, `exercise_id` (its cardio exercise, which is its "type"), `duration_seconds`, `distance`, `distance_unit`, `calories` (stage 5B), `notes`, `record_types` (stage 5B). The text `type` column was replaced by `exercise_id` in stage 5B (pre-release rule): an entry made before was linked to the cardio exercise of the same name, one being made if there was none.

**Cardio (stage 5B, Nate's decisions of 30 Nov; migration `20261202000200_cardio.sql`).**
- **One list.** The view `cardio_entries` (read with the person's own access, so row-level security applies) lists cardio logged on its own and cardio rows logged inside a workout (their `set_logs` row), each with `from_workout`, and for a workout row its session and workout name. This design's own choice: a cardio row's log lives once, in `set_logs`, where the phone's sync, deletes and late copies already work, and the view makes the one list, rather than a second copy in `cardio_logs` kept in step.
- **A cardio row in a workout** is a block of its own with one member, one planned "set", work of its minutes and no rest, so its time budget is the minutes and efficiency counts it like any exercise (`src/rules/session.ts`, `logCardio`). It is never in a superset, takes no warm-up, + Set or set details, and swaps only to another cardio exercise (and a lift only to a lift). It never counts toward weight or BW volume. An alternate of a cardio exercise made by a swap is a cardio exercise too.
- **Cardio records** (`app.recalc_cardio_records`): per cardio exercise, over the one list in date order, longest time, longest distance (compared in metres) and most calories, each only from entries that have that number; a record must strictly beat every entry before it, and none is given on the first day the exercise was done, as for lifts. Each kind of entry keeps the records it set. They are worked out again when a phone sends a cardio log and when an entry logged on its own is added, changed or removed (a trigger on `cardio_logs`). `exercise_memory` gives the phone cardio logs and entries logged on their own, so its "last time" and record checks count the whole list.
- **The starter cardio exercises**: the thirteen Nate approved, in `data/starter-library.json` (version 3, marked `"cardio": true`), equipment "cardio machine" for the machines and "bodyweight" for the rest, no muscle group, no alternates. Names in the library's Title Case. Accounts made before were given them by the migration, except a name the account already had live.
- **Rules Nate agreed on 3 Dec:** whether an exercise is cardio is fixed once it is made; a cardio row is planned in whole minutes, 1 to 240 (the intake's workout length goes to 240), and an ad-hoc or swapped-in cardio exercise with no plan starts at 10 minutes; a cardio row is never in a superset and never swaps with a lift, but is skipped like any exercise (Skip in the tray of a running workout, `remove` in a coach's change to today; tested in `tests/rules/cardio.test.ts`, `tests/db/cardio.test.ts` and `tests/browser/cardio-rows.spec.ts`). A cardio exercise's work and rest seconds are kept but unused (this design's own choice).
- **A campaign day's cardio plan** (Nate, 3 Dec; migration `20261203000100_cardio_day_targets.sql`): a day's change to a cardio row holds that day's whole cardio plan, its minutes (always) with its own distance and calories, empty meaning none that day, so a day can set, change or clear the workout's distance and calorie targets. A day with no minutes changes nothing about the cardio (a swap alone keeps the workout's plan). The database refuses a day's distance or calories without its minutes. The planner writes the whole plan (`overrideChange`, the workout's own plan clearing it), and a coach's campaign card gives each field or leaves it out: a field left out keeps the workout's, `null` clears distance or calories, and the connector fills in the rest from the workout row (`propose_campaign`).

### Coach

**proposals**

| Field | Type | Notes |
|---|---|---|
| source | text | Which coach app sent it, for example "ChatGPT", or 'planner' for a day the user sent from their own planner when today already had a workout (question 20) |
| kind | 'exercise', 'workout', 'campaign', 'today_change' or 'profile_update' | A day sent from the planner is a 'today_change' |
| applies_to | 'today', 'library', 'campaign' or 'profile' | Shown on the card |
| summary_lines | list of text | What the user reads |
| payload | structured data | The exact changes, already validated. A workout proposal may carry new exercises, and a campaign proposal new exercises and new workouts, all in the same payload (question 22) |
| status | 'pending', 'accepted', 'rejected', 'out_of_date' or 'expired' | The five states, all visible to the coach (decided 17 Nov, question 4). See Section 5 |
| expires_at | timestamp or empty | Set for today proposals: the next 3:00 am day rollover in the user's time zone (decided 17 Nov, question 24). Set for a coach's `shift_forward_weeks` card on the active campaign: the 3:00 am rollover after the campaign's last day (`campaignEndDate`, with its shifts), from `rolloverAfterDay` in `src/rules/days.ts`, so the card cannot be accepted after the end (fresh check, 22 Dec; no database change: `add_coach_proposal` already stores the end it is given, and Accept already refuses a card past its end). A draft's shift card has none: starting the draft edits the campaign, which makes the card out of date |
| created_at, decided_at | timestamps | |
| decline_reason | text or empty | An optional line, up to 300 characters, the user may give when declining a coach's card (Nate, 24 Nov). The coach reads it through `get_proposal_status` and `list_proposals` |
| result | structured data or empty | What was created on Accept, including the ids of any bundled new exercises and workouts |

**proposal_targets**. One row per existing record a proposal would change: `proposal_id`, `record_kind`, `record_id`, `version_seen`. A coach's card and its targets are saved together in one guarded step, `add_coach_proposal` (stage 5A, Section 3), so a card is never left without them. When the user edits a record, any pending proposal that targets it is marked out of date. The phone's lb/kg switch is not an edit to the exercise, so it never does this.

**connector_calls**. A short log of connector use: `client_name`, `tool`, `ok`, `called_at`. No content is stored. It powers the "connection test" on the Coach setup page and a "last used" line in settings. From stage 4A it is written only through one guarded step, `record_connector_call`, which takes a coach's pass only, appends a row for the signed-in person stamped with the time now, and clears that person's rows older than 30 days.

**weekly_checkins** (added 24 Nov). One row per user and week: `week_start` (a Monday) and `first_read_at`. Added the first time a coach reads that week's summary through `get_weekly_summary`, at any time, through the guarded step `record_weekly_checkin` (Section 3), which takes a coach's pass only, any date in the week, and refuses a week that has not started. It is kept as long as the account, unlike the short call log. Home marks those weeks, and "check-ins in a row" counts back from the most recent full week, unbroken.

**intro_progress** (added 20 Dec, fix-order item 7a). One row per user and per tour part or tip (`item`): `shown_count`, `last_shown_at`, `done_at`, `used_at`, `replay_at`. Read by its owner only (not a coach pass); written only through `apply_changes` (kind `intro.mark`). What each column means, and what is worked out instead of kept, is Section 14.

### Housekeeping

- **admin_actions**: who did what to which account, and when. Written for every admin action. Holds no training data.
- **usage_days** (28 Dec 2026): the days a person used the app, for the Admin page. See Section 17.
- **rest_alerts**: `session_id`, `fire_at`, `status`, and from Phase 2 `handed_at`, `sent_at` and `result`. A person may schedule and cancel their own alerts; only the server marks one sent. See Section 7.
- **notifications** (stage 5C): one row per coach-card notification or daily reminder to send: `user_id`, `kind` ('coach_card' or 'reminder'), `ref` (the card's id, or the day as YYYY-MM-DD), `created_at`, `handed_at`, `sent_at`, `result`. One row per person, kind and ref, ever, which is what makes "once per card" and "at most one reminder a day" hold. Server only: nobody signed in can read or write it. Rows older than 30 days are cleared. See Section 7.
- **received_changes**: the ids of changes already received from phones, so a repeat is ignored, with the kind of change and whether it was applied or refused (and why). From Phase 2 an id is unique per person, not across everyone, and a person can read and add only their own. See Section 6.
- **starter library**: the starter exercises with their three alternates and starter work and rest seconds, and the starter vocabulary, live as a data file in the repository (`data/starter-library.json`) and are copied into each new account at registration. Drafting the list is a Phase 1 build task, and Nate reviews it (decided 17 Nov, question 28). **Version 2, approved 17 Nov:** 227 exercises from an outside coach's review. Accounts made with version 1 are brought up to version 2 by a migration (Section 10E, point 9). **Version 3 (stage 5B):** adds the thirteen starter cardio exercises (Nate, 30 Nov), given to existing accounts by migration `20261202000200_cardio.sql`.

---

## 3. Connector contracts

**In short:** the sixteen tool names the spec started with are kept as they are, and three read tools are added: `get_weekly_summary` (Nate's decision, 16 Nov), and `list_cardio` and `list_proposals` (17 Nov, question 29). Nineteen tools in all: fourteen read and five propose. On 28 Nov a twentieth, the read tool `get_guide`, was added for the coach guides (see "Coach guides" below). A propose tool can do exactly one thing: add a pending proposal. The database, not only the code, enforces that.

### Rules shared by every tool

- **Sign-in.** Every call must carry a valid sign-in for one user (Section 4). Without one, the connector answers "not signed in" and the coach app starts the sign-in.
- **Whose data.** The user comes from the sign-in, never from anything the coach sends. No tool accepts a user id.
- **Weights.** Returned as the value in the exercise's default unit from the library (not the phone's display choice), the unit, and pounds: `{ "value": 27.5, "unit": "kg", "lb": 60.627 }`. Accepted as a value with a unit. A bodyweight set comes back as `{ "value": 1, "unit": "bw", "lb": null }`.
- **Volume.** Returned in the user's totals unit. Bodyweight volume is returned separately, in BW units, and never added to the pounds or kilograms figure.
- **Naming an exercise or workout.** A tool accepts either the id or the exact name.
- **Dates.** Calendar dates in the user's time zone, written `2026-11-16`.
- **Size.** List tools return at most 50 items unless noted, with a `next` marker for more.
- **Annotations.** Read tools: read-only yes, destructive no, repeat-safe yes, closed world. Propose tools: read-only no, destructive no, repeat-safe no, closed world. These are the same labels the Phase 0 test used when ChatGPT Pro was allowed to propose.

### Errors, in one shape

A failed call returns a plain sentence the coach can act on, a code, and where useful a list of problems.

| Code | Meaning | What comes back with it |
|---|---|---|
| not_signed_in | No valid sign-in | The coach app re-runs sign-in |
| not_found | The named exercise, workout, campaign, session or proposal does not exist for this user, and is not defined in the same proposal | What was asked for |
| invalid_input | A field is missing, the wrong type or out of range, or a superset would have fewer than two or more than three members, or members with different set counts | Each problem with the field name |
| unknown_vocabulary | A muscle group, focus or equipment value is not in the user's vocabulary | The allowed values |
| near_duplicate_name | A new exercise name is too close to an existing one | The existing exercise |
| nothing_to_change | No active campaign, or no workout today, for a tool that needs one | A sentence saying so |
| too_many_requests | Called too often | When to try again |
| guide_not_read | Only when the guide check is switched on (it is, since 17 Dec 2026): a campaign or workout card whose guide this coach app has not read in the last 30 minutes | The guide to read (see "Coach guides") |
| server_problem | Something failed on the app's side | A sentence. No internal detail |

Validation errors are returned to the coach before anything reaches Input from Coach, as the spec requires.

### Read tools

| Tool | Inputs | Returns | Errors |
|---|---|---|---|
| get_profile | None | Display name, goals, injuries and limits, weekly schedule, notes, the coach intake (coach style, experience, priorities in rank order, progression pace, workout minutes, days per week, variety, the cardio answer (`cardio_plan`, stage 5B), exercises liked, exercises to avoid, how to coach me), totals unit, time zone, today's date, default gym (id and name) | not_signed_in |
| list_gyms | None | Each gym: id, name, equipment list, notes, default flag | not_signed_in |
| get_vocabulary | None | Muscle groups, each with its focus values. Equipment values. Allowed units and set types | not_signed_in |
| list_exercises | Optional: `muscle_group`, `equipment`, `search`, `include_archived`, `next` | Each exercise with every field: id, name, `cardio` (stage 5B), muscle group, focus, equipment, default unit, work seconds, rest seconds, note, the alternates, archived flag, and an incomplete flag naming any empty fields (question 16; a cardio exercise needs no muscle group) | invalid_input |
| get_exercise_history | `exercise` (required). Optional: `from`, `to` (default the last 12 weeks), `limit` (default 20 sessions, most 100) | The exercise and its unit. Per session: date, workout name, each set (number, weight, reps, type, RPE, records), session volume, Skipped mark. Estimated one-rep max. For a cardio exercise (stage 5B), its entries from the one cardio list instead: date, time, distance, calories, records, and the workout if it was in one | not_found, invalid_input |
| get_records | Optional: `exercise`. Without it, all exercises | Per exercise: the four records, each with weight, reps and date. For a bodyweight exercise, most reps. For a cardio exercise (stage 5B), longest time, longest distance and most calories, each with the entry's time, distance, calories and date. A tie moves the record to the newer set, so its reps and date are the latest | not_found |
| list_workouts | Optional: `include_archived` | Each workout: id, name, archived flag, items in order (item id, exercise, sets, reps, rest and whether it is the exercise default, superset letter, time budget; a cardio row has `cardio`, minutes, distance and calories instead, and its budget is the minutes) | invalid_input |
| get_campaign | Optional: `campaign_id`. Without it, the active campaign | Name, status, start date, week count, end date, any shifts. Each day: date, workout, state (upcoming, done, missed or rest), `done_on` (the date the workout was really done, which can be another day; null if not done), overrides per item. Also a short list of draft campaigns by id and name | not_found. No active campaign is not an error: it returns none, with a sentence |
| get_today | None | Today's date. What is planned, with overrides applied and each exercise's numbers from the last session it was logged in (an empty workout, or one where it was skipped, is passed over). Any missed workouts still available. The live session if one is running: elapsed time, efficiency, volume, current exercise, each exercise's logged sets and Skipped or Replaced marks. Pending today proposals | not_signed_in |
| list_sessions | Optional: `from`, `to`, `limit` (default 20), `next` | Per session: id, date, workout name, source, gym, duration, volume, efficiency, records set, and each exercise with its sets and Skipped marks | invalid_input |
| get_proposal_status | `proposal_id` | Status (pending, accepted, rejected, out of date or expired), kind, created and decided times, and the decline reason if the user gave one | not_found |
| list_proposals | Optional: `status` (any of the five), `kind`, `from`, `to`, `limit` (default 20, most 100), `next` | Newest first. Per proposal: id, source (which coach app, or the planner), kind, what it applies to, summary lines, status, created, decided and expiry times, decline reason | invalid_input |
| list_cardio | Optional: `from`, `to` (default the last 12 weeks), `limit` (default 20, most 100), `next` | Newest first, the one cardio list (stage 5B, `cardio_entries`): cardio logged on its own and cardio rows logged in a workout. Per entry: id, date, type (the cardio exercise's name) and its id, duration, distance and its unit, calories, notes, `in_workout` and the workout's name, records | invalid_input |
| get_guide | Optional: `topic` | With no topic, the index: each guide's topic, when to read it and its version. With a topic, that guide's text and version and a line to follow it. Reads no user data | not_found, with the list of topics |
| get_weekly_summary | Optional: `week_of` (any date in the week wanted). Without it, the most recent full week | The week's dates. Sessions done and planned days missed. For each session: the exercises with sets, reps and weights. Total volume, records set, efficiency (cardio rows count in efficiency, never volume). The week's cardio entries, one list (stage 5B), and their records. Check-ins in a row, counted before this read is recorded | invalid_input |

**The weekly summary goes through the coach.** The app cannot push anything to the user's LLM, because the app never calls an LLM (rule 1). So the summary is a read tool: the user asks their coach for the week, or sets their coach app to ask on a schedule, and the coach writes it up. For an accountability partner, the coach writes a version to share and the user sends it themselves. Whether a coach app's scheduled tasks can use a custom connector is not confirmed (Section 10C).

`get_campaign` gains one optional input the spec does not list, `campaign_id`, so a coach can read a draft it is asked to edit. With no input it behaves exactly as the spec describes.

`list_proposals` and `list_cardio` are read tools like the others: read-only yes, destructive no, repeat-safe yes, closed world. `list_proposals` lets a coach see what it proposed before and what the user decided, so it does not propose the same thing twice. `list_cardio` lets a coach see cardio outside the weekly summary.

### Propose tools

Every propose tool:

- requires `summary_lines`: 1 to 20 plain lines, each up to 300 characters, one per change;
- validates everything first and returns errors to the coach if anything fails;
- on success creates one pending proposal and nothing else;
- returns `proposal_id`, `status: "pending"`, what it applies to, an expiry time if it has one, and a sentence telling the coach to tell the user it is waiting in the app.

| Tool | Inputs besides summary_lines | Checks | Errors |
|---|---|---|---|
| propose_exercise | `exercise` (id or name) to edit one, or leave out for a new one. Fields: `cardio` (stage 5B), `name`, `muscle_group`, `focus`, `equipment`, `default_unit`, `work_seconds`, `rest_seconds`, `note`, `alternates` (bodyweight, basic gym, full gym). A new lift needs all of them except cardio, focus and note, including all three alternates (decided 17 Nov, question 23); a new cardio exercise (`cardio: true`) needs only a name and equipment, takes no unit or seconds, and its muscle group and alternates are optional (Nate, 30 Nov). `cardio` cannot change on an edit | Vocabulary values exist. Name is not a near-duplicate. Seconds are in range | not_found, invalid_input, unknown_vocabulary, near_duplicate_name |
| propose_workout | `workout` to edit, or leave out for new. `name`. `items` in order: `exercise`, `sets`, `reps`, optional `rest_seconds`, optional `superset` letter; or for a cardio exercise (stage 5B) `minutes` with optional `distance` (`{ value, unit }`) and `calories`, and none of the lift's fields. Optional `new_exercises`: brand-new exercises with the same fields as `propose_exercise`, which the items can name (question 22) | Every exercise exists and is not archived, or is defined in `new_exercises`. Each new exercise passes every `propose_exercise` check, including the three alternates, and its name is not a near-duplicate of the library or of another new exercise in the proposal. Numbers in range. A superset letter is used by two or three rows, and every row sharing it has the same sets | not_found, invalid_input, unknown_vocabulary, near_duplicate_name |
| propose_campaign | `campaign_id` to edit, or leave out for new. `name`, `start_date`, `week_count`. `days`: week, weekday (1 is Monday), a workout or rest, and optional overrides per item (exercise, sets, reps, weight, rest; for a cardio row, minutes, distance and calories, where `null` clears that day's distance or calories and a field left out keeps the workout's (Nate, 3 Dec), and a swap only to another cardio exercise). Or `shift_forward_weeks: 1` on its own (refused once the active campaign's last day has passed; the card expires at the 3:00 am rollover after that day). Optional `new_exercises` and `new_workouts` (each shaped as in `propose_workout`), which days and overrides can name (question 22) | 1 to 6 weeks. Every workout and exercise exists, or is defined in the same proposal. Bundled new exercises and workouts pass the same checks as in `propose_exercise` and `propose_workout`. Each override names an item of that day's workout. No day's overrides give superset members different set counts | not_found, invalid_input, unknown_vocabulary, near_duplicate_name |
| propose_today_change | `changes`, each with an `action` (swap, set_sets, set_reps, set_weight, set_rest, set_cardio, add, remove, reorder, break_superset; `set_cardio` takes minutes, distance and calories for a cardio row, `add` of a cardio exercise takes minutes instead of sets and reps, and a swap stays within its kind: stage 5B), the exercise it applies to, and the new value. `break_superset` names the superset by its letter, or by any one of its members, and needs no value (question 41) | There is a workout today or a live session. Exercises exist in the library. It does not touch a set already logged. A `set_sets` on a superset member must be matched by the same `set_sets` on every other member, unless the same proposal breaks that superset first. `break_superset` names a superset that exists today and is not already broken | nothing_to_change, not_found, invalid_input |
| propose_profile_update | Any of `goals`, `injuries_and_limits`, `weekly_schedule`, `notes`, and the intake fields (`coach_style`, `experience`, `priorities`, `progression_pace`, `workout_minutes`, `days_per_week`, `variety`, `cardio_plan`, `exercises_liked`, `exercises_to_avoid`, `how_to_coach_me`), each checked against its allowed values. And or a `gym`: id to edit or none for new, `name`, `add_equipment`, `remove_equipment` (single free-text items, not the whole list), `notes`, `make_default` | At least one change is present. Items: 1 to 60 characters, no repeats ignoring capitals, an add must not already be in the gym, a remove must be in it, the list stays within 500 | not_found, invalid_input |

**Bundled proposals** (decided 17 Nov, question 22). A workout or campaign proposal can bring its own new exercises (and, for a campaign, new workouts) in the same proposal, so a plan with new movements needs only one approval. One card lists everything, new exercises first, and one Accept applies all of it or none. "Unknown exercise" as an error now means not in the library and not defined in the same proposal. A today proposal cannot bundle new exercises; a swap or an add today names an exercise already in the library.

**Breaking a superset through the coach** (decided 17 Nov, question 41). A coach can propose `break_superset` as a today-only change, for example when the user says a machine is taken. How it is applied is this design's own choice: accepted during a live session, it breaks the superset inside that session, exactly as the phone's own Break superset does. It does not end the session or start a new one, unlike a today proposal that replaces the workout. Accepted before the session starts, it is held in today's prepared plan (`today_plans`), which simply lists the members as individual exercises. `get_today`, `list_sessions`, `get_weekly_summary` and History show the exercises as they were actually done, with a note that they were broken out of a superset.

A today proposal expires at the 3:00 am day rollover that ends its day (decided 17 Nov, question 24). A new campaign from an accepted proposal arrives as a draft, and the user starts it (question 21). A propose call repeated word for word within a minute returns the first proposal, so a coach app that retries does not fill the inbox with copies.

### What the connector tells the coach (24 Nov)

The coach behaviour brief (spec Section 4) reaches the coach in three places the connector controls, so every user's coach gets it without pasting anything:

- **The connector's own instructions:** the short text MCP lets a connector give a coach app when it connects. It carries the brief in a few lines: you can only propose and nothing changes until the user accepts in the app; read before proposing; one request, one proposal; say it is waiting in the app; ask when unsure; take the tone and pace from `get_profile`. Whether ChatGPT and Claude pass this text to their model is to be confirmed (Section 10C); the tool descriptions carry the same rules either way.
- **Each tool's description:** what it returns, plus the brief's rules that apply at that moment. `get_profile`: read it first, and the intake's coach style, pace and "how to coach me" set how to work. `get_weekly_summary`: the check-in (brief 3) and the pace check (brief 5). `list_proposals` and `get_proposal_status`: what to do after a decline (brief 4). Every propose tool: one line per change, bundle related changes, nothing changes until the user accepts, tell the user it is waiting. `propose_today_change`: propose straight away, today only. `propose_workout` and `propose_campaign`: ask first, bundle new exercises and workouts. `propose_profile_update`: what it takes and the one-line summaries (stage 6C moved the intake conversation and the pace check into the `intake` guide).
- **Error messages:** written to the coach, saying what is wrong and how to fix it, for example "A superset holds two or three exercises. Split these four into two supersets, or make one a single exercise."

The descriptions live in one file in the connector, beside a list of the brief items each tool must carry. A code check fails a pull request when a description leaves out an item assigned to it, as the existing check does for the coach instructions and the tool list.

### Coach guides (approved by Nate, 28 Nov 2026)

**Why.** The pasted coach instructions had grown to about 2,000 words, and in Nate's client pass ChatGPT still skipped steps they asked for (questions before building, using the app for short requests; `tests/coach-evals/results/2026-11-27-client-pass.md`). Nate asked for "an indexed model to point at context files … that explain procedurally how to handle different kinds of requests", so the project instructions are not overwhelmed on every interaction (27 Nov). Nothing told the coach how to think about designing a campaign or a workout either; Nate asked that this come from sources he can trust.

**The decision.**

1. **A short, always-on block** the user pastes (`docs/COACH_INSTRUCTIONS.md`, under 500 words, instructions version 9 since 4 Dec): who the coach is, always use Chalk and Iron (and stop if it cannot be read), read before proposing, ask before building, "go ahead" sends the card, one card per request, check the numbers, nothing changes until the user accepts, the coach styles, "check setup", and "for each kind of request, call `get_guide` with its topic first; call it with no topic for the list".
2. **Guides fetched on demand** with the read tool `get_guide(topic)`. Each guide is a short playbook (under 600 words) for one kind of request: the steps, the rules that matter for it, and why.
3. **Pointers, not content, everywhere else.** Each propose tool, `get_weekly_summary`, the decline tools and `get_campaign` name their guide in their description (for example `propose_campaign`: "Read get_guide('campaign_design') first and follow it"). `get_profile` adds "Guides: call get_guide with no topic for the list", so a coach that reads the profile first learns about them even if its app dropped the pasted block. The connector's own instructions carry the same line.
4. **The guides live in the repository**, as Markdown files beside the connector (`src/server/connector/guides/<topic>.md`), not in Supabase: they are the same for every user, every change goes through a pull request Nate can read, and they stay in step with the tools they describe. Supabase would make sense only if each user later needed their own playbooks.
5. **Enforcement is off to start, ready to switch on** (see below). The next eval pass measures whether coaches read the guides, and Nate decides then.

**Why a tool, not MCP "resources".** MCP has a separate feature for documents, but ChatGPT and the Claude apps do not reliably show resources to the model, while every coach app calls tools. `get_guide` reads no user data and writes nothing, so the coach lock is untouched, and the app still never calls an AI (rule 1): the server only answers.

**The guides (first set, 28 Nov).** In their first versions they hold only rules that already existed, moved out of the instruction block and the tool descriptions; no new advice.

| Topic | Read before | What it covers |
|---|---|---|
| `ontology` | Any planning request | What an exercise, a cardio exercise and its cardio row (version 3: Active, 4 Dec), a workout, a superset and a campaign are; the Library holds the design (which workout on which day of which week, and the workouts' exercises and default sets and reps) and Active runs it (this run's sets, reps, weight and rest are per-day overrides; a new run starts clean; Nate, 27 Nov); sessions, off-plan and ad-hoc workouts, missed days; the five kinds of card and what each changes, and the five states |
| `campaign_design` | `propose_campaign` | Read first, ask how the last campaign went if it ends within 7 days, two or three questions, "go ahead"; one to six weeks, reuse workouts, progression in per-day overrides, bundle new exercises and workouts, supersets, injuries, gym and weights, varied focus, the progression pace; the card. **Version 2:** the training principles (below). **Version 4 (stage 5B):** cardio from the intake's cardio answer, aiming for 150 to 300 moderate minutes a week when cardio is sessions of its own (PAG 2018). **Version 5 (28 Dec):** what each variety answer means (spec Section 4, "Coach intake"); before the card the coach says which lifts stay, which are new and why, and for Familiar or Some names those kept as familiar and reminds the user they can ask for changes; reuse only workouts that still fit the intake; numbers checked lift by lift |
| `workout_design` | `propose_workout`, `propose_exercise` | Read first, questions, "go ahead"; items, supersets, a change to a workout; new exercises (no duplicates, vocabulary, naming, three alternates, work and rest seconds, unit, bundling); equipment the gym may lack; the card. **Version 2:** the training principles (below). **Version 3 (stage 5B):** a cardio row's shape, a cardio exercise needs no alternates, and cardio by the intake's answer (none: only when asked; short: a 5 to 10 minute warm-up or finisher; sessions: 20 to 45 minute rows; judgement). **Version 4 (28 Dec):** the same variety, say-first and lift-by-lift rules as `campaign_design` version 5 |
| `today_change` | `propose_today_change` | What the user can already do in the app (swap, reorder, skip); read today, propose at once without questions; today only, never a logged set; the actions, breaking a superset, matched sets; the 3:00 am end. **Version 2 (stage 5B):** `set_cardio`, and a cardio row swaps only to cardio |
| `weekly_checkin` | `get_weekly_summary` | What to report, set against the priorities; one or two adjustments and at most one card; ask how a campaign went before proposing the next; after missed workouts ask what got in the way; the pace check; the accountability partner's version; the tone |
| `intake` | `propose_profile_update` | The intake as a short conversation (version 2, stage 5B: with the cardio question; **version 3, stage 6C:** also the retry after an error, moved from the tool's description), only the answers given, one card; a pace change only after a pace check; gym equipment one item at a time; the gym's "Weights:" line |
| `after_decline` | Any request touching a declined card | Read the reason and respond to it; do not resend; when to raise it again and how to say why now is different; ask once if there is no reason; out of date cards; which cards are waiting |

The guides follow the coach behaviour brief (spec Section 4), which stays the source of truth for *what* the coach must do; the guides add *how*.

**Where the training principles come from** (added to `campaign_design` and `workout_design` as their version 2, in the second pull request, reviewed by Nate line by line). Each principle names its source in brackets, or says "Judgement" when it is the app's own default; a code check fails if a principle has neither. Checked: the ACSM position stand against its published abstract, and the guidelines' headline numbers against health.gov; the NSCA book is cited from its well-known tables and was not re-checked word for word. Drafted in plain words from published, widely used guidance, with the source beside each principle: American College of Sports Medicine, "Progression models in resistance training for healthy adults" (position stand, 2009); National Strength and Conditioning Association, *Essentials of Strength Training and Conditioning*; Physical Activity Guidelines for Americans, 2nd edition (2018). Anything that is the agent's own judgement is marked as such. They are defaults: the intake ("how to coach me", priorities, experience, pace, injuries, equipment and weights) always outranks them. **`campaign_design` version 3** (stage 5A, 30 Nov, from the Phase 4 eval rerun) says in one sentence that the progression pace decides when to add weight; the ACSM and NSCA step-up rules beside it are for reference. **Version 5, and `workout_design` version 4** (28 Dec) add the variety principle (judgement). To stay under 600 words they drop those step-up reference numbers and the version 3 sentence that set them apart from the pace, the sources' full titles (kept here), some notes on where a principle comes from, an example (triceps heads), and a line on a workout row's fields that the tool's own inputs already give. No other advice changed.

**How it is built.**

- **Files.** `guides.ts` reads the guides; `tools-guide.ts` is the tool; each guide is `guides/<topic>.md`, starting with a small header between two `---` lines: `topic` (the file's name), `version` (a whole number, raised whenever the guide changes) and `when` (one line for the index).
- **Shipping them.** The server reads the files from the project folder at run time (`process.cwd()` and the folder, written out in full so the build traces only that folder). `next.config.ts` lists them under `outputFileTracingIncludes` for `/mcp`, which makes Vercel copy them beside the server, and `scripts/check-guides-traced.mjs` runs after the build on GitHub and fails if any guide is missing from the `/mcp` server's files. The files are read once per server and kept.
- **Answers.** No topic: `{ guides: [{ topic, when, version }], how }`. A topic: `{ topic, version, guide, follow }`, where `follow` says to follow it and that the user's intake, above all "how to coach me", outranks its defaults. An unknown topic: `not_found` with the list of topics. Annotations as every read tool. It reads nothing from the database (a test gives it a database that fails on any use).
- **The call log notes the topic** (migration `20261128000100_guide_topic_in_call_log.sql`, SQL step AZ in `docs/SETUP.md`). `connector_calls` gains `topic` (null, or lower-case letters and `_`), and `record_connector_call` takes an optional `p_topic`, accepted only for `get_guide`. The connector sends it only for a `get_guide` call that returned a guide, so an unknown topic's text is never stored, and no user content ever is. Other calls send the same three inputs as before.
- **Versions and "check setup".** The block's version (now 7) is in the "check setup" reply; when the block changes, Coach setup tells users to paste it again. Guides need no pasting: they are always fetched live, and each carries its own version.
- **The code checks** (`tests/connector/descriptions.test.ts`, `tests/connector/guides.test.ts`). Every guide named by a description, the connector's instructions, the block or a guide exists; each guide stays under 600 words and the block under 500; the guide files load the way the server reads them, and are listed for the build. **A brief rule may now live in a guide or in the pasted block as well as in a description or the connector's instructions:** `GUIDE_BRIEF` and `BLOCK_BRIEF` in `descriptions.ts` list the rules each carries, checked against its text, and `BRIEF_RULES` lists every rule of the brief the check carries; each must have at least one home. Moving a rule from a description to a guide moves its line; dropping one means removing it from `BRIEF_RULES` on purpose. The block names only real tools, and every tool is named by the block, a guide or the connector's instructions.

**Optional enforcement (built; on since 17 Dec 2026, Nate).** When on, `propose_campaign` and `propose_workout` check the call log for a `get_guide` call on their topic (`campaign_design`, `workout_design`) by the same coach app, that worked, within the last 30 minutes. If there is none, the card is not added and the coach gets `guide_not_read`: "Read get_guide('campaign_design') first, then send the card again." The check comes before the card's own checks; other tools are never held back; if the call log cannot be read, the card is let through (it is a nudge, not a lock). A coach that follows its instructions never sees the error. Trade-off: one extra call per planning request, and a refusal if a coach app retries after half an hour. **The single setting:** the Vercel setting `COACH_GUIDES_REQUIRED`; it is on only when set to `on`, and off when missing. It is set to `on` in Vercel since 17 Dec 2026. To switch it off, delete the variable in Vercel and redeploy (`docs/SETUP.md`, step AZ).

**Still to do.** An agent eval pass with new scenarios checking that a coach reads the guide before a campaign or workout card (from the call log) and follows it, and a rerun of the core set with the shorter block; then the Phase 4 review.

### How the connector is built (stage 4B, 25 Nov 2026)

- **The link** is `https://chalkandiron.vercel.app/mcp`, inside the app (`src/app/mcp/route.ts`, code in `src/server/connector/`). It uses the official MCP software kit without sessions: every request carries its own pass and gets a plain JSON answer, which suits Vercel's servers. Only POST is taken; there is no server-sent stream.
- **Sign-in on every call** (`auth.ts`, `token.ts`), carried from the Phase 1 proof. No pass: 401 with a pointer to `/.well-known/oauth-protected-resource`, which names Supabase's sign-in service. A pass is checked here (readable, issued by this project, not expired, a signed-in person, and its signature when the project signs with its public keys), then Supabase is asked whether the sign-in still exists, and the database whether the account is active. Supabase is asked at `/auth/v1/oauth/userinfo`, the endpoint it means coach passes to use: its sign-in update of November 2026 refuses coach passes on most of `/user` (the proof's check), and says `/user` will refuse them entirely soon. `/user` is asked only if `/oauth/userinfo` is missing. So a Disconnect, a reset or a deactivation stops the coach at once. **Only a coach's pass is accepted**: a pass from the app's own sign-in is refused at the connector, so every call is a coach's and is logged.
- **The approval page** is `/oauth/consent` in the app: sign in with the passkey if needed, then "Allow ChatGPT to read your training data and send you proposals?", Allow or Deny. It cannot be shown inside another page.
- **Errors.** A tool's error comes back as a tool result marked as an error, with the sentence in its text and `{ "error": { "code", "message", "problems"? , "retry_after_seconds"? } }` beside it, in the codes above. `not_signed_in` is the HTTP 401 itself, so the coach app re-runs sign-in. A tool name that does not exist is a protocol error. An input a tool does not take is `invalid_input`, so a coach cannot pass a user id.
- **Size limits.** A request of at most 256 KB and 20 messages. List tools return at most 50 items with a `next` marker; `list_gyms` takes an optional `next` for this, the one input it gains.
- **Too many requests.** At most 60 tool calls a minute and 600 an hour per person, across all their coach apps, counted from the call log. A refused call is not logged, so a coach app that keeps retrying gets through again as soon as its earlier calls age out.
- **The call log.** Every tool call is logged through `record_connector_call` with the coach app's name and whether it worked. The name is the one the app registered with Supabase ("ChatGPT", "Claude"). The same Supabase update stopped a coach's pass reading the person's list of connected apps, so a read-only database step, `my_coach_app()` (migration `…20261125000200`), answers a coach's pass with its own app's name and nothing else, and answers the app's own sign-in with nothing. "Coach app" if no name comes back, and never "planner". The same name becomes a proposal's `source` (stage 4E).
- **The one-minute repeat guard** (`repeat.ts`). A propose call's tool name and inputs, in a fixed order, make a fingerprint stored in `proposals.request_hash`. The same fingerprint from the same person within 60 seconds returns the first proposal and adds nothing. Stage 4E's propose tools add every proposal through `addProposal`. Since stage 5A the check and the adding happen in the database, in the same guarded step that saves the card with its targets (see "How the propose tools are built").
- **What the connector tells the coach** is in `descriptions.ts`: the instructions and each tool's description, each beside the brief items it must carry, checked by `tests/connector/descriptions.test.ts`. `get_profile` also returns `intake_unanswered`, the intake answers still empty, so a coach knows when to run the intake (brief 6).

### How the read tools are built (stage 4C, 25 Nov 2026)

- **Files.** `tools-library.ts` (exercises, workouts, campaign), `tools-history.ts` (exercise history, records, sessions, cardio), `tools-today.ts` (today, proposals, weekly summary), with shared pieces in `read.ts` and `sessions.ts`. Sessions are read through `loadSessionDetails` in the planner's History code and summed by `summarizeSession`, so numbers match History.
- **Whole lists.** The database stops at a thousand rows, so lists are read a thousand at a time, and lists of ids in pieces of 40.
- **Choices the build made within the design.** A pending proposal past its expiry reads as `expired`. A draft campaign has no missed days. `get_campaign` days run for every date of the campaign, rest days included. A superset's time budget is on its first member in `list_workouts`. `get_records` and `list_exercises` page with `next`. `get_weekly_summary`'s efficiency is the average of the week's sessions' own figures. If recording the check-in fails, the summary is still returned and says it was not recorded.
- **Check-ins in a row** (`src/rules/checkins.ts`) counts weeks back, unbroken, from the most recent full week; Home uses the same rule in stage 4H.

### How the propose tools are built (stage 4E, 27 Nov 2026)

- **Files.** `tools-propose.ts` holds the five tools; `propose.ts` the shared checks (vocabulary, near-duplicate names, new exercises, supersets, weights); `repeat.ts` adds the card (`addProposal`, through the guarded step `add_coach_proposal`); each tool's text is in `descriptions.ts`.
- **Order of checks.** The input shape first (unknown inputs, ranges, missing summary lines), then names turned into ids (`not_found`), vocabulary (`unknown_vocabulary`, with the allowed values), near-duplicate names (`near_duplicate_name`, with the existing exercise), then the rules. Problems found together come back together as one `invalid_input` so the coach fixes them in one go; nothing is added when any is found.
- **Names.** Exercises, workouts and gyms are named by id or exact name. A brand-new exercise or workout in the same proposal is named by its own name (its `ref` on the card); a name already in the library cannot also be new, since a near-duplicate is refused.
- **Weights** are given as `{ value, unit }` and stored in pounds, with what was typed kept when it was kilograms. Above 2000 lb is refused.
- **Targets.** An edit of an exercise, workout, campaign or gym, and any profile field, stores the record and its version seen. A person with no coach profile yet gets no profile target (Accept would read a missing one as out of date). A campaign card, new or edited, also targets each library workout whose rows a day's overrides change, since an override names its row by its place in the workout (`item`): editing or reordering that workout before Accept makes the card out of date rather than putting the change on another exercise (Phase 4 review, 28 Nov). A day that only names a workout, with no overrides, adds no workout target.
- **Today's change** is checked against the running workout if there is one, otherwise today's plan, working through the changes in order so a later one can rely on an earlier one. With neither, `nothing_to_change`. It refuses a change to an exercise already done, a `set_sets` below the sets already logged, and a superset's sets changed on one member only unless the same proposal breaks it first. Its end time is set by the database (the next 3:00 am), not by the connector.
- **This design's own choices in stage 4E** (for Nate to confirm): a campaign override names its row by the exercise it holds (with `row` when the workout holds it twice) and may carry `swap_to`; a new campaign must list at least one day; a gym's equipment was first sent as a whole list of vocabulary values (replaced on 27 Nov, see "A gym's equipment is changed one item at a time"); a coach can clear a profile choice by sending null.
- **A gym's equipment is changed one item at a time** (27 Nov, Nate's approval; migration `20261127000100_gym_equipment_add_remove.sql`). `propose_profile_update`'s `gym` takes `add_equipment` and `remove_equipment` (up to 500 free-text items each, trimmed, 1 to 60 characters, no repeats ignoring capitals) and no longer takes a whole `equipment` list: replacing a list could drop items, since a gym can hold 500 and the coach reads and writes in pieces. This design's own choices: the whole-list field is removed from the tool, and since stage 5A from Accept too (pre-release rule, `AGENTS.md`); equipment is free text, not vocabulary (question 25); the propose tool refuses an add that is already in the gym, a remove that is not, an item both added and removed, a repeat, and a list that would pass 500; a new gym is filled with `add_equipment`. Accept (`app.accept_profile`, with `app.gym_equipment_after`) applies the adds and removes to the gym's list **as it is at Accept**, so an item added since the card was made is kept; the result is tidied, A to Z (by letters, ignoring capitals) and checked again (an item that is not text, an empty or over-60 item, a list over 500, or a gym since removed refuses the whole card, nothing applied; the "not text" check was added in stage 5A). A card that only adds or removes equipment (or only makes the gym the default, which a stale view cannot get wrong) has no target on the gym, so editing the gym does not make it out of date; a card that also changes the gym's name or notes keeps the gym target. A card that touches none of the equipment fields leaves the list exactly as it is (follow-up migration `20261127000200_gym_equipment_tidy.sql`, which also closes `app.gym_equipment_after` to direct calls like the other Accept helpers). The database keeps the list in a plain A to Z; the gym screen and `list_gyms` show it in the app's own order (`sortEquipment`: numbers in order, accents with their letter). A coach that still sends the old whole `equipment` list is told to use `add_equipment` and `remove_equipment`. The summary lines are the coach's own, described in the tool as, for example, "Add Rower and Sandbag to Big Gym".
- **The card and its targets are one step** (stage 5A, 30 Nov; Nate decided it on 30 Nov; migration `20261130000100_card_and_targets_in_one_step.sql`). `addProposal` sends the card, its targets and the call's fingerprint to one guarded database step, `add_coach_proposal(card)`. It takes a coach's pass only, and in one go: checks the one-minute repeat guard (returning the earlier card, marked as a repeat, and adding nothing), adds the pending card for the signed-in person, and adds each target, refusing any target that is not one of that person's own records. Anything refused leaves no card behind, so a card is never left without its targets. A coach's pass can no longer add a card's rows directly; the person's own sign-in can add a card directly only from the planner (a day sent to the phone, which has no targets). This design's own choices: the step, not the connector, stamps the person's id and the pending status, and two identical calls at the same moment wait for each other, so the second is the repeat.

### How Coach setup, Profile and gyms are built (stage 4G, 27 Nov 2026)

- **No database change.** Every read and write uses the person's own access: the intake saves to their `coach_profiles` row (the database holds the allowed choices), the coach link to `profiles.coach_link`, gyms to `gyms` (archived, never deleted), and the connection test reads their own `connector_calls` rows (a call that worked and arrived after the test began). Connected coach apps are the person's own grants in Supabase's sign-in service (`auth.oauth.listGrants`, `revokeGrant`); revoking one cancels its pass at once, which the connector's per-call check honours.
- **Files.** Pages `src/app/planner/(shell)/coach-setup` and `.../profile`; components `coach-intake-form.tsx`, `coach-connection.tsx`, `gym-editor.tsx`, `copy-button.tsx`; rules `src/rules/coach-intake.ts` and `gym-equipment.ts`; the instructions text `src/lib/coach-instructions.ts` (a test fails if it differs from the block in `docs/COACH_INSTRUCTIONS.md`). The two pages open without waiting for the planner's library to load.
- **Gym equipment** stays free text, kept A to Z with no blanks or repeats (ignoring capitals), items up to 60 characters and up to 500 per gym. A "fully equipped" setting is not built (Nate, 27 Nov); it would be one more field on a gym beside the list, which would then hold the exceptions.
- **The coach link** is kept only if it is an https address, and the phone opens it only if it is one.
- **The guide, instead of copy-and-paste** (27 Nov, Nate: copying messages out of the app is unnecessary). `src/lib/coach-guide.ts` holds the one list of example phrases (five groups, each with its "what happens next" line), the instructions version and the fixed reply to "check setup". The component `src/components/coach-guide.tsx` (collapsible groups, then the Open my coach link) is shown on the phone's Coach screen and at the end of Coach setup; Home's last-week note uses its `OpenCoachLink`. The coach instructions carry the same examples. Coach setup is now seven steps: intake, connect, instructions (with two notes), check your setup, coach link, connection test, let's get started. Raise `COACH_INSTRUCTIONS_VERSION` whenever the instructions change. Ask my coach (the clipboard flow, 27 Nov earlier) is removed. No database change.
- **Screenshots** for the ChatGPT and Claude steps are marked placeholders until Nate supplies them (files go in `public/coach-setup/`).

### What each proposal carries, and how it is decided (stage 4D, 26 Nov 2026)

Stage 4E's propose tools check a coach's request and store it in this shape in `proposals.payload`, with exercises, workouts, vocabulary values and gyms named by id (the tools turn names into ids), weights in pounds, and the records it would change in `proposal_targets` with the version seen. Stage 4D applies it. Every field is optional unless said.

| Kind | Payload |
|---|---|
| exercise | `exercise_id` to edit one, or none for a new one. Then any of `is_cardio` (a new one only, stage 5B), `name`, `muscle_group_id`, `focus_id`, `equipment_id`, `default_unit`, `work_seconds`, `rest_seconds`, `note`, and `alternates` (`{ bodyweight, basic_gym, full_gym }`, each a name). An edit changes only the fields given; a new muscle group without a focus empties the focus |
| workout | `workout_id` to edit, or none for new (then `name` and `items` are needed). `items` in order: `exercise_id` or `new_exercise` (the `ref` of one in `new_exercises`), `sets`, `reps`, `rest_seconds`, `superset_letter`; a cardio row has `minutes`, `distance`, `distance_unit` and `calories` instead (stage 5B). `new_exercises`: each shaped as a new exercise above, plus a `ref`. An edit with `items` sets the whole list |
| campaign | `campaign_id` to edit, or none for new (then `name`, `start_date`, `week_count` and `days`). `days`: `week`, `weekday` (1 is Monday), then `workout_id`, `new_workout` (a `ref` in `new_workouts`) or `rest: true`, and `overrides`: `item` (the row's place in that day's workout, from 0), `exercise_id` or `new_exercise`, `sets`, `reps`, `weight_lb` (with `weight_entered_value` and `weight_entered_unit` if the coach gave kilograms), `rest_seconds`; on a cardio row `minutes`, `distance`, `distance_unit`, `calories`, always all four together, the day's whole cardio plan (`null` for no distance or calories that day; Nate, 3 Dec). Or `shift_forward_weeks: 1`. `new_exercises`, and `new_workouts` (`ref`, `name`, `items`) |
| today_change | `local_date`, and `changes` in order, each an `action`: `swap` (`exercise_id`, `to_exercise_id`), `set_sets` (`sets`), `set_reps` (`reps`), `set_weight` (`weight_lb`), `set_rest` (`rest_seconds`), `add` (`exercise_id`, `sets`, `reps`, optional `weight_lb`, `rest_seconds` and `position`; for a cardio exercise `minutes`, optional `distance`, `distance_unit`, `calories` and `position`), `set_cardio` (any of `minutes`, `distance` with `distance_unit`, `calories`; a null clears distance or calories, which the coach sends as `null` too), `remove`, `reorder` (`position`), `break_superset` (`superset_letter`, or `exercise_id` of a member). `exercise_id` names an exercise in today's workout. A `position` counts from 1 among today's exercises, a superset counting once |
| profile_update | `profile` with any of the coach profile and intake fields (an empty answer clears a choice), and or `gym`: `gym_id` to edit or none for new (then `name`), `name`, `add_equipment` and `remove_equipment` (lists of text items, applied to the gym's list at Accept), `notes`, `make_default`. There is no whole `equipment` list (removed from Accept in stage 5A) |

A day sent from the planner keeps its own shape (`plan_items`, Phase 3).

**Deciding.** One guarded step decides every card: `decide_proposal(card, accept, reason, today)`, with the person's own sign-in only (a coach's pass is refused). It answers rather than errors for every expected outcome: accepted, rejected, or refused with a code (`not_found`, `already_decided`, `out_of_date`, `expired`, `reason_too_long`, `invalid`, `try_again`) and a plain sentence for the card. A day sent from the planner is passed to `decide_planner_proposal`, as before. Decline takes an optional reason, folded to one line and refused over 300 characters. **Archived since the card was made** (stage 5A): a row of a workout card or a campaign override that names an exercise archived since, or a campaign day put onto a library workout archived since, makes the card `out_of_date` with a sentence naming it ("Barbell Shrug was archived after your coach sent this card."), and nothing is applied. The coach's tools only name live exercises and workouts, so one archived at Accept was archived since. This design's own choice: out of date rather than `invalid`, as when the person edits what a card changes.

**A card for today is worked out by the app first.** `proposal_context(card)` reads, with the person's own access, the running workout today (blocks, exercises, sets), today's plan (prepared plans, the active campaign's days, shifts and overrides, today's workouts), the library facts of the exercises involved, and what was lifted before. `src/rules/decide.ts` applies the change with the phone's own rules (`src/rules/today-change.ts`, built on `src/rules/session.ts`), and sends the result as `today`: the running workout's rows, or today's plan, or "out of date" with the reason. The database checks it against the account as it is now: if the workout or today's plan changed in between, it answers `try_again` and the app reads again (`src/lib/decide.ts`, which the inbox uses). The other four kinds are applied wholly inside the database.

### What the connector may not do

- It never calls out to any LLM or any other service. It only answers.
- A coach sign-in can read the user's rows, add a pending card with its targets through one guarded step (`add_coach_proposal`, stage 5A; until then it added the rows directly), and can record a weekly check-in through another (`record_weekly_checkin`, for the signed-in user only; added 24 Nov). It also notes each call in the call log through a third guarded step (`record_connector_call`, stage 4A), which stores no content. The database refuses every other write from a coach sign-in. Even a mistake in the connector's code cannot change a workout.
- How the database keeps this (stage 4A): every table's write rules need the app's own sign-in (since stage 5A with no exception: a coach adds a card only through `add_coach_proposal`). Every function in the API's schema is closed, then opened to signed-in people by name; each one either refuses a coach's pass, only reads, or is one of the coach's guarded steps. Signed-out people can call nothing. New functions and tables start closed, so a forgotten grant fails safe. Tests list these doors, so a new one cannot appear unnoticed, and try each with a coach's pass, comparing the whole database before and after (`tests/db/coach-lock.test.ts`, and through the real API on Supabase's own local version, `tests/supabase/coach-lock.test.ts`).
- Applying a proposal happens only when the signed-in user taps Accept in the app.

---

## 4. Sign-in

**In short:** you sign in to the app with a passkey (Face ID or Touch ID), no password, and the app sends no email. An emailed code is the fallback only if passkeys fail their test. Your coach app signs in to the connector by sending you to a Chalk and Iron page where you approve it once. Each person's data is fenced off by the database itself.

### Signing in to the app

Decided 16 November: passkey sign-in is the first choice (see "Sign-in without any email" below). The emailed link and code described here are the fallback, used only if the passkey test at the start of Phase 1 fails.

1. The user types their email. The app sends an email holding a sign-in link and a six-digit code.
2. In a desktop browser the link signs them in. In the iPhone home-screen app they type the code.
3. After the first sign-in the app offers a passkey (Face ID or Touch ID), so later sign-ins need no email.
4. The sign-in stays active on that device until the user signs out.

Why the code: on an iPhone, a link tapped in Mail opens in Safari. Safari and the home-screen app do not share sign-ins, so the link would sign in the wrong place. A typed code works inside the home-screen app. Nate agreed this on 16 November as the fallback route (Decisions, row D).

- **Recovery** is the same email flow. There is no password to forget.
- **Sign-out** ends the sign-in on that device and clears what the app stored on it, after sending anything still unsent.
- **Deleting an account** offers an export (a zip holding one spreadsheet file per kind of record, plus one complete file for moving to another tool: question 32), marks the account, and a daily job removes everything 14 days later. Signing in during those 14 days offers to cancel.
- **Passkeys** are to confirm: if Supabase's sign-in does not support them directly, they are added with a small standard library or moved to a later phase.
- **Registration** is by single-use invite link from an admin. See "Invites and the admin page" below.

### Invites and the admin page

Decided by Nate on 16 November.

- **Admins.** An account is either an ordinary user or an admin. Nate's account is made the first admin once, when the app is set up. An admin can make another user an admin. An ordinary user cannot invite anyone.
- **Invite links are single-use.** Each link registers one account and then stops working. It also stops after 7 days if unused, and an admin can cancel it at any time.
- **Ready-to-paste invite.** Making an invite shows a block of text holding the link and the setup steps (register, add to the home screen, allow notifications, connect a coach). The admin copies it into their own email or message. The app sends nothing.
- **The admin page** shows the list of accounts (name, email, date joined, active or inactive) and the list of links (waiting, used, expired, cancelled).
- **What an admin can do** (decided 16 November):
  - **Create.** Type a person's name and email and get their single-use invite, as ready-to-paste text.
  - **Deactivate.** Block an account at once. The person cannot sign in and their coach connection stops. Nothing is deleted.
  - **Reactivate.** Undo a deactivation. Everything is as it was.
  - **Reset.** For someone who is locked out, or whose sign-in may be in the wrong hands. The app makes a single-use reset link and ready-to-paste instructions for the admin to send. **Making the link cuts off the old sign-in at once** (changed by Nate, 17 Nov 2026, after testing a real reset): the person's passkeys are removed, sign-in is blocked in Supabase until the link is opened, their coach apps are disconnected, and the database refuses every pass issued before the reset. Opening the link is then the only way back in: it sets up a new passkey. They reconnect their coach afterward.
  - **Delete.** Remove an account and all its data, after the same 14-day grace period as a self-service delete. During those 14 days an admin can undo it (decided 17 Nov, question 38).
  - **Make or unmake an admin.**
- **Safeguards.** The last remaining admin cannot be deactivated, deleted or unmade. Every admin action is recorded with who did it and when.
- **What an admin cannot do.** An admin sees no one else's workouts, history, notes, coach profile or proposals. The rule that each user sees only their own data has no admin exception. The admin page reads account details and, since 28 Dec 2026, counts and dates of use (Section 17). One honest limit: whoever holds a reset link can get into that account, and an admin makes reset links. So a reset always signs the person out everywhere and shows them a notice the next time they sign in, which means a reset cannot happen quietly.

### Sign-in without any email (first choice, Decisions row H)

With the weekly email deferred and invites pasted by hand, sign-in is the only thing left that needs an email service. It could be dropped too:

1. A friend opens their invite link, types a name and email address (kept as a contact detail only), and creates a passkey with Face ID or Touch ID.
2. From then on, signing in is one Face ID or Touch ID check. Apple keeps the passkey in iCloud Keychain, so it is available in Safari and in the home-screen app alike, and on the person's other Apple devices. The Safari problem in row D does not arise.
3. On a computer without the passkey, the sign-in page shows a code to scan with the phone.
4. If someone is locked out, an admin resets their sign-in from the admin page and sends them the ready-to-paste reset instructions. The app sends no email.

What it depends on, none of it confirmed yet: that Supabase's sign-in can use a passkey as the only sign-in method, that passkeys work inside the iPhone home-screen app, and that they work on the page ChatGPT and Claude open when connecting a coach. The early sign-in proof tests all three. If any fails, the design falls back to the emailed link and code above, which needs an email service and a domain. A passkey is still offered in that case wherever it works.

### Signing the coach in to the connector

Both ChatGPT and Claude connect to a custom connector the same way, using the standard sign-in method the MCP protocol requires (OAuth 2.1).

1. The user pastes the connector link into their coach app.
2. The coach app calls the link, is told "sign in first", and is pointed to Chalk and Iron's sign-in.
3. The coach app opens a Chalk and Iron page in the browser. The user signs in if needed (by passkey, or by emailed code if the fallback is in use), and sees one plain question: "Allow ChatGPT to read your training data and send you proposals?"
4. On Allow, the coach app receives its own pass. The user never sees or copies a key.
5. The pass is short-lived and renews itself quietly. It is tied to one user and marked as a coach pass.
6. Settings lists connected coach apps with a Disconnect button. Disconnecting cancels the pass at once.

**Who issues the passes.** Recommended: Supabase's own sign-in service, which I understand now offers this (acting as an OAuth 2.1 server, with self-registration for apps such as ChatGPT and Claude). That keeps app sign-in and coach sign-in in one place. This is the most important item to confirm, because Phase 0 ran with no sign-in at all. Fallbacks, in order: a sign-in company built for this (WorkOS, Stytch), or a small sign-in server written inside the app. The second is the riskiest and the last resort.

**ChatGPT and Claude differences.** The mechanism is the same. The setup screens differ, so the Coach setup page has separate steps for each. Each app registers itself with the connector in its own way, and the design supports both common ways. Claude as a coach has never been tested (a carried open item). ChatGPT has been tested only without sign-in.

**Proving it early.** Connector sign-in is named a "hard spot" in `docs/MODEL_AND_EFFORT.md`. Phase 1 starts with a small proof: sign-in plus one read tool on real accounts, tested from ChatGPT and from Claude, on the web and on the iPhone. If it fails, the fallback is chosen before the data model is built on top of it. This moves a slice of Phase 4 work forward. Nate approved it on 16 November (question 31). The same proof tries passkey-only sign-in (Decisions, row H).

### Keeping one user's data from another's

Three layers, each enough by itself:

1. **The database refuses.** Every table carries `user_id`, and row-level security lets a signed-in user see and change only their own rows. This holds even if the app's code has a bug.
2. **The connector acts as the user.** It reads the database with the user's own pass, not with an all-powerful key. A coach pass is narrower still: read, and add proposals.
3. **Tests prove it.** For every table and every connector tool, an automated test signs in as user A and tries to read and write user B's data. Every attempt must fail.

The all-powerful database key is used only by background jobs (alerts, auto-finish, expiry, clean-up), kept in one small module, and never by anything that handles a user's request.

---

## 5. Lifecycles

**In short:** a session, a proposal and a campaign each move through a few named states. These tables say what is allowed in each, following Section 10 of the spec.

### Session

| State | How it starts | Allowed | Not allowed |
|---|---|---|---|
| Planned (no session yet) | A campaign day, a missed day, a sent day or any library workout | Start it. Pull it to another day. A today proposal, or a day sent from the planner and accepted, can change the plan | |
| Active | Start is tapped. The plan is copied into the session at that moment | Start exercise, log, undo, edit or delete sets, switch warm-up, set details (type and RPE), skip, reorder, add, swap, break a superset, navigate, finish (always available, confirms if sets remain) | Changing the library by any of the above. Starting a second session while this one is active |
| Finished, within 48 hours | Finish workout, or 30 minutes with no activity (end time is the last logged entry) | Reopen: clocks resume and the closed time is not counted. Edit or delete sets from History | |
| Finished, after 48 hours | Time passes | Edit or delete sets from History. Records are recalculated | Reopening. Restarting clocks |
| Deleted (26 Dec) | Delete workout in History, only when finished | Nothing: the row and everything under it is gone | Undo. Reopening from a phone's own copy: Reopen asks the account first |

Also:

- **Deleting a workout (26 Dec, `src/lib/delete-workout.ts`)** needs no database change: the person's own access already allows it. Its sets are deleted first through `apply_changes`, which works the records out again, then the session. A failure between the two leaves an empty workout that can be deleted again. A phone with nothing waiting to send drops any workout of its own that the account no longer has from "Last time".
- A session belongs to the day it started, by the 3:00 am rule. It keeps running across 3:00 am.
- Only one session can be active at a time, on any device. Starting another offers to resume or finish the first (decided 17 Nov, question 30).
- Navigating to another exercise pauses the exercise clock of the one left. Coming back resumes it by itself (Section 7).
- Three things on the phone reach beyond the session. A swap to an alternate not in the library adds that exercise to the library (Section 2). The lb/kg switch is a remembered display choice and is not a library edit (decided 17 Nov, question 3). The one-line note is a deliberate edit by the user to the exercise (confirmed by Nate, 17 Nov).
- **Supersets stay paired and equal during a session** (decided 17 Nov, questions 10, 11 and 39). Switching a set to a warm-up inside a superset applies to that round for every member: each member's set in that round becomes a warm-up, and each member gains one working set. Switching back undoes it for all members, if the added sets are not logged. One member can be swapped for another exercise, and the new one takes the same sets. Accepted with the design's approval on 17 Nov: Skip inside a superset skips the whole superset's remaining rounds, and one member cannot be skipped by itself. To drop one member, the user can break the superset first (below) and then skip that exercise.
- **Breaking a superset** (decided 17 Nov, question 41). When equipment for a superset is taken, the user can break it into individual exercises for this session. Each keeps its sets, reps and weight as defined.
  - A break splits every member apart, including in a superset of three. Pulling one member out while keeping the other two paired is not offered.
  - It is done on the phone during a session and changes only that session. The library workout and the campaign are not changed.
  - It can be done before the superset is started or part-way through. Sets already logged stay as logged. Only the sets left are done as individual exercises.
  - It can be undone until a set is logged after the break. After that the exercises stay individual for the rest of the session. **Built 20 Nov (Phase 3 opening), this design's own choices:** Undo gives each member back its set list as it was at the break, so a warm-up switch, + Set or a set to do deleted on one exercise since the break is undone with it and the superset comes back even; other changes since, such as rest, stay. Deleting a logged set of one of those exercises ends Undo, as logging one does. The set lists at the break are kept with the Undo copy (`sessions.break_undo`), so no database change is needed.
  - It is reached from the superset label on the active workout screen and from the superset's rows in the workout tray. New, not in the prototype.
  - This design's own choices, accepted with the design's approval on 17 Nov: the exercises keep the superset's place in the order, one after another, and can be reordered in the tray like any exercise; once broken, the paired warm-up rule and the equal-sets rule no longer apply to them.
- **A warm-up switch on a done exercise** (built 20 Nov, Phase 3 opening). Switching a set to a warm-up adds a set to do, so a done exercise or superset opens again and its clock runs on if it is the one on screen, as + Set does; switching it back stops it again. Records are worked out again for every member whose logged set changed, so a warm-up never keeps a record badge, on the phone or offline; the account's answer still wins once online.
- Finishing a workout part-way through a superset round can leave the members with different numbers of logged sets. That is a record of what happened, not a plan, and it is allowed.
- Sets left undone when a session finishes are marked Skipped and left out of efficiency. An exercise never started is Skipped.
- Only a proposal that replaces today's workout with a different one, such as a day sent from the planner, splits a running session (decided 17 Nov). If one is accepted mid-session, the session finishes with reason "replaced" and becomes an ad hoc session holding the work done. Its unreached sets are marked Replaced and left out of efficiency. A new session starts from the proposed workout.
- Every other today change accepted mid-session (swap, sets, reps, weight, rest, add, remove, reorder, break a superset) is applied inside the running session, to sets not yet logged. The session carries on.
- Editing a workout or exercise never changes any session, active or finished.
- **Built in Phase 2 (18 Nov). This design's own choices, for Nate to confirm:**
  - *Activity, for the 30-minute auto-finish,* is any step the person takes in the workout: starting, Start exercise, a logged, edited or deleted set, moving between exercises, a skip and the like. Rest running out by itself is not activity. The end time is the moment of that last step, and every clock is cut back to it.
  - *A second workout on another device.* When Start is tapped with a connection, the phone first asks the account whether a workout is already running. If one is, it offers **Carry on with it here** (the running workout is rebuilt on this phone from the account) or **Finish it, and start this one**. With no connection the new workout starts at once; when the phone is back online the account refuses it while the other is running, and the phone offers **Finish that one, keep this one** or **Finish this one, carry on with that one here**. Every set on both devices is kept whichever is chosen. "Finish it" ends the other workout at its last logged step, as the auto-finish does.
  - *Swap after sets are logged.* Until 19 Nov, Swap was offered only before a set was logged. **Built 19 Nov** (point 10): the sets logged stay with the exercise they were done on, and the sets left are done as the new exercise (spec Section 2, Quick-swap).
  - *Deleting a set* moves the sets after it up one. The set is removed and no fresh set is added; a set still to do can be deleted too, because the point of Delete is not having to do that work. In a superset, Delete removes that whole round from every member, including any of its sets already logged, and the confirmation says how many logged sets go with it (Nate, 19 Nov). This design's own choices: Undo after Log set takes back the log only and the set goes back to being one to do; an exercise is never left with no sets. Records are worked out again on the phone and by the server, and the server's answer wins.
  - *Reopening.* The phone offers Reopen on the finished screen, and on the start screen while the last workout is within 48 hours. The account refuses to reopen one finished more than 48 hours ago. Editing sets from History after 48 hours is built on the server side; the History screen itself comes with the planner (Phase 3).

### Proposal

| State | Meaning | What can happen next |
|---|---|---|
| Pending | Waiting in Input from Coach | Accept, Decline (or Dismiss, the same thing), become out of date, expire |
| Accepted | Applied in full | Final |
| Rejected | Declined or dismissed. Nothing changed. Decline and Dismiss are the same action (decided 17 Nov, question 5) | Final |
| Out of date | The user edited something it would change, or has since added an exercise with the name of one it bundles. Cannot be accepted | Dismiss. Final |
| Expired | A today proposal whose day ended at the 3:00 am rollover | Final |

The five states are decided (17 Nov, question 4), and the coach can see each one through `get_proposal_status` and `list_proposals`.

- **Accept** is one all-or-nothing step in the database. First it re-checks that every record the proposal targets is unchanged since it was made. If that fails, the proposal becomes out of date and nothing is applied.
- **A bundled proposal** (question 22) is accepted the same way. In that one step it creates the new exercises, then any new workouts, then applies the workout or campaign change. If any part fails, none of it is kept. Decline creates nothing. Before Accept, the names of the bundled new exercises are checked again against the library, so an exercise the user added in the meantime under the same name makes the proposal out of date rather than creating a duplicate.
- Accept and Decline need a connection, because the server applies them.
- A proposal never blocks anything. The user can edit freely while one is pending.
- What each kind applies to: exercise and workout proposals change the library. Campaign proposals change a campaign, and a new campaign arrives as a draft. Bundled new exercises and workouts join the library. Today proposals change only the live session or today's prepared plan. Profile proposals change the coach profile or a gym.
- A day sent from the planner when today already has a workout follows the same states as a coach's today proposal, with source 'planner' (question 20).
- **Accept in one step** (built 26 Nov, stage 4D, migration `…20261126000100`). The card is marked accepted first, so its own edits do not mark it out of date; then it is applied; then the superset checks run at once rather than at the end of the step, so a card that would leave a superset uneven is refused and nothing of it is kept. A refusal that means the card can never apply as it stands (a target edited, a bundled name taken since, a change to today that no longer fits) marks it out of date; one that means it is malformed leaves it pending, to be declined.
- **Accepting a change to today** (built 26 Nov, stage 4D). With a workout running today, the change is made inside it, by the same moves the phone makes by hand: a swap (part-way through, the sets logged stay with the exercise they were done on and the sets left are done as the new one; in a superset it waits for the end of a round, and the card says to accept again then), + Set or − Set to reach the sets asked for, reps, weight and rest for the sets not yet logged, add, remove, reorder and break a superset. It never starts a new session, unlike a sent day. The account checks that every logged set is still on the exercise it was done on, or refuses. The workout's `plan_revision` goes up by one and the card's result keeps the changes. With no workout running, a new prepared plan for today is made from today's workout with the change applied, which Home and the phone start from, as with a sent day. Neither changes the library or the campaign.
- **The phone holding the running workout** (built 26 Nov, stage 4D). A copy the phone made before the change (its `plan_revision` is lower) changes only the workout's header and adds blocks and exercises the account has never seen, so sets logged with no signal are kept, and is answered with the session in `stale`. The phone then reads the changes it missed (accepted today cards for that session, newer than its revision), applies them to its own copy with the same rules, passing over any that no longer fit it (say the exercise was finished there with no signal), and sends its copy at the new revision. New rows a change makes take ids worked out from the card's id, so the account's copy and the phone's name them the same way and meet cleanly. The phone also asks on open and on return to the screen. If a change names an exercise the phone's library does not have yet, it takes the account's copy instead. A current copy that no longer has an exercise nothing was ever logged on takes it out (a removed exercise).
- **This design's own choices in stage 4D, confirmed by Nate on 27 November 2026:**
  - *A workout card that changes a superset's sets* makes any campaign day's set override for that superset follow the workout again, so supersets stay even on every day; Accept's message says how many days.
  - *A campaign card's days* set only the days listed: a listed day's overrides are replaced when the card lists overrides for it, and dropped when the day's workout changes. A shorter campaign drops the days past its new end. A shift forward leaves the week holding today (or the start, if later) empty, as the planner's Shift does.
  - *A change to today when today's workout is already finished,* or that names an exercise not in today's workout or already done, is out of date rather than applied.
  - *Removing an exercise with sets logged* ends it with those sets; in a superset part-way through, the superset is broken apart first.
  - *A card for today* ends at the next 3:00 am rollover whoever adds it, so a coach cannot give one a later end; every five minutes a scheduled step marks cards past their end as expired (migration `…20261126000200`), and Accept checks it to the second.
- **Accepting a sent day mid-workout** (built 20 Nov, Phase 3; Section 2, "Deciding a sent day"). In the same step as Accept, a running session is finished with reason 'replaced', at its last step with every clock cut back (`app.cut_back_and_finish`, as the 30-minute auto-finish does), its rest alert cancelled, and it becomes ad hoc with no campaign day, so the campaign's own day shows as Missed if not done. An exercise with logged sets is Done; one with none is Replaced, not Skipped, and is left out of efficiency (`sessionFromRows` reads Replaced as skipped for efficiency, and writes it back as Replaced). The sent day is started later from Home, as a new session, which names the one it split from (`split_from_session_id`). Home's Today panel does not count a replaced workout as today's being done.
- **The phone that still holds the replaced workout** (built 20 Nov). The account never reopens or overwrites a session it ended as 'replaced': a late `session.put` leaves its header, blocks and exercises as they are, adds only blocks and exercises it has never seen (an exercise added offline), and is answered with the session in `replaced` (a new list in the answer of `apply_changes`). It does not count as another workout running, so it raises no conflict with the new one. Late sets are kept (the app owns the history), and an exercise marked Replaced that receives one becomes Done. **Changed 23 Nov (review at high effort, migration `…20261123000100`):** the header stays as the account set it, but the blocks and exercises take the phone's late copy, with every clock stopped (time a block's clock was still running is banked up to the account's end time, or up to the phone's last step in its copy if that came later, so work done with no signal after the Accept keeps its time; a block never shows less than the account had: migrations `…20261124000100` and `…20261124000200`, 24 Nov; the workout's own end stays as the account set it), so a swap, a break or a reorder made before the changes arrived is kept (a swap before the first set used to leave its sets under the old exercise); an exercise still to do keeps the state the account gave it. If the late copy says the phone had finished the workout before the day was accepted (no signal, so its "finished" had not arrived), nothing was running to replace: the workout is put back as the phone finished it, on its campaign day, and is not listed as replaced. The phone drops its copy when an answer lists it, and also asks the account on open and on return to the screen, so an idle phone learns it too. It asks only after sending what it has waiting, and never about a workout whose own copy is still waiting, so a workout it finished offline is not wrongly called replaced (`idsToAskReplaced`, 24 Nov); then it says "Your workout was saved and replaced by the day sent from the planner", with **Go to Home**, where the sent day waits. It does not offer Reopen for it. Sets still waiting in the outbox are sent as usual. On the phone, Accept sends whatever the phone has waiting first, and refuses with a plain message if it cannot (23 Nov). It reads who is signed in on the device, not over the network, and refuses if no one is (24 Nov), as the table in Section 6 says; Accept in the planner on a computer cannot reach the phone's waiting changes, which is why the account handles a late copy as above.
### Campaign

**Where it is run (Nate, 27 Nov).** `src/app/planner/(shell)/library/campaigns/page.tsx` is the design only, editable in every state (name, weeks, which workout on each day, New, Copy, a status line from `campaignStatusLine` in `src/rules/campaign-run.ts`). `src/app/planner/(shell)/plan/page.tsx` runs it: Start a campaign (`startQuestion`), Shift forward, Undo last shift, End campaign, then the week and day pane with the overrides. Starting a finished campaign deletes its days' `campaign_day_overrides` (the person's own access, as Clear this day's overrides does) before it is made active, then its shifts. No database change, and the coach's `accept_campaign` is untouched.

| State | Allowed | How it leaves |
|---|---|---|
| Draft | Made by the user, by copying, or by accepting a coach's new campaign. Edit everything. Copy. Any number can wait as drafts | The user starts it from Active (Start a campaign, with a start date). If another campaign is running, starting ends it after a confirmation (decided 17 Nov, question 21) |
| Active | Edit days in the Library and overrides in Active at any time. Shift forward a week, undo it or end the campaign, all in Active. Days become done or missed as time passes. Only one at a time | Its last day passes, or the user ends it |
| Finished | Edit the design in the Library like any other (Nate, 4 Dec; the database does not block it, and only Shift forward refuses a finished campaign). Copy into a new draft. Start again from Active on a new start date (Nate, 21 Nov; clean run 27 Nov): the same campaign becomes active, its **overrides** and shifts are cleared, and another active campaign ends after a confirmation. Its sessions stay in History | Start |

- Weeks run Monday to Sunday. A campaign may start on any date, and week 1 is the week holding its start date (decided 17 Nov, question 19).
- When the active campaign finishes, the app prompts the user to ask their coach for the next one. It does not repeat or extend. During its last week (the week holding its end date), Home shows a note to ask the coach for the next one, saying to ask the coach in ChatGPT or Claude for the next campaign, with the Open my coach link; nothing is copied (Nate, 24 Nov; 27 Nov). The coach is in ChatGPT or Claude, not in the app.
- A day is **missed** when its date has passed with no session from it. Nothing moves. A missed workout stays available to start on a later day.
- A day is **done** when a session that came from it exists, logged on or after the campaign's current start date and not before the Monday of that day's own week (so a campaign run again starts with no day done, and an earlier run's workouts on its day rows do not mark future days; changed 21 and 28 Nov). One rule, `countsForDay` in `src/rules/campaign-run.ts`, for every screen and the coach's tools. Inside that week the date does not matter.

---

## 6. Offline and sync

**In short:** during a workout the phone is the working copy and needs no connection. Everything logged is saved on the phone first and sent to the server when it can be. Each change carries its own id, so sending it twice does no harm.

### What is stored on the phone

- The app itself, so it opens with no connection, and within about 3 seconds on a weak one.
- Fonts, theme tokens and background images.
- The whole library: exercises with alternates, workouts, vocabulary.
- The phone's remembered lb/kg choice for each exercise.
- The active campaign and today's plan.
- The active session in full: plan, sets, clocks, rest timer, position.
- For each exercise: last session's numbers and current records, so "last time" and record celebrations work offline.
- The outbox: changes made but not yet confirmed by the server.

### How sets logged offline are sent later

1. Tapping Log set writes the set to the phone's storage and to the outbox in one step, then shows it. The screen never waits for the network.
2. Each outbox entry has a unique id, made on the phone.
3. When there is a connection the outbox is sent in order. The server records each entry's id as it applies it.
4. If the phone never hears the answer, it sends the entry again. The server sees an id it already has and simply answers "done".
5. An entry leaves the outbox only when the server confirms it.

That is what makes "a set logged with no connection appears exactly once after reconnecting" true. The outbox is sent when the connection returns, when the app opens and after each new change.

Closing the app mid-session loses nothing, because the session lives in the phone's storage, not in memory. Reopening reads it back and returns to the same exercise.

### What wins in a conflict

Conflicts are rare here, since one person owns the data and usually uses one device at a time. The rules:

| Case | What wins |
|---|---|
| A session is in progress and the library or campaign is edited in the planner | No conflict. The session uses the plan it copied at the start |
| The same set is edited on the phone and in History on the desktop | The last change to reach the server wins, for that set |
| A set is deleted in one place and edited in another | The delete wins |
| A session is started offline and today's plan was changed on the server meanwhile | The session keeps the plan it started with. The user is told the plan changed |
| The phone works out a record offline and the server disagrees | The server wins. The badge is corrected quietly on the next sync |
| A proposal is accepted while a session has unsent sets | Accept needs a connection, and the outbox is sent first |
| A note edited on the phone offline and the same exercise edited in the planner | The last change to reach the server wins, field by field |
| The phone's lb/kg switch changed offline | Saved and sent like any other change. It is not a library edit, so it never conflicts with the planner and never makes a proposal out of date |
| An exercise made by a swap while offline | It is created on the phone with its own id and sent with the outbox (`exercise.create`, put at the front of the queue so it arrives before any workout change that names it). If the user confirms its suggested details later, that is sent as an ordinary edit (`exercise.confirm`). Built 19 Nov |

Not available offline: sign-in, Accept and Decline, the planner, and anything the coach does.

### How it is built (Phase 2, 18 November 2026)

Built by an Opus 5.5 high-effort helper, as `docs/MODEL_AND_EFFORT.md` asks for this hard spot. Migration `supabase/migrations/20261117001100_saving_and_offline.sql`; the phone's side in `src/rules/sync.ts`, `src/lib/outbox.ts` and `src/lib/phone-store.ts`.

- **One door.** The phone sends its changes through one database function, `apply_changes`, with the person's own sign-in, so row-level security applies to every row it writes. A coach pass cannot use it. Each change is one of: the session with its blocks and plan snapshot (`session.put`, the whole thing each time, so it is safe to apply twice), one logged set (`set.put`), a deleted set (`set.delete`), finishing a workout left running elsewhere (`session.finish_other`), when rest ends (`rest.set`), the lb/kg switch (`display_unit.put`) and the note (`note.put`). Since stage 5B a cardio row travels the same way: `session.put` carries its plan (`planned_minutes` and the rest), `set.put` its log (`duration_seconds`, `distance`, `distance_unit`, `calories`, with no weight or reps), and `exercise.create` an `is_cardio` flag for an alternate of a cardio exercise made by a swap.
- **Exactly once.** Each change carries an id made on the phone. The function records it in `received_changes` in the same step as the change; a repeat answers "done" and does nothing. A change the database refuses (a number out of range, say) is answered "refused" with the reason, remembered, and taken out of the outbox; the phone shows "1 change could not be saved". Every id, block, exercise and set is a random id made on the phone, so the phone and the account name the same rows.
- **The phone works out the changes itself.** Every move in the workout produces the next state of the session; the phone compares it with the last one and queues what changed: deleted sets first, then the session, then new or edited sets lowest number first (so a set that moved up after a delete never meets the one it replaces), then the rest alert. A later copy of something not being sent right now replaces the earlier copy in its place, so a burst of taps sends one copy of the session.
- **When it is sent:** on app open, after each change, on reconnect, when the app returns to the screen, and every 20 seconds while something waits. The screen shows one quiet line: "Saved to your account", "Saving…", or "No connection. 2 changes saved on this phone, sent when you are back online."
- **Conflicts**, as the table above says: the last change to reach the server wins for a set; a deleted set stays deleted (the delete is kept as a marker, and a later edit of it is ignored); the server's records win (it works them out from the sets after every batch, with the same rules as the phone, and sends them back so the badges are corrected); the lb/kg switch and the note are sent like any other change, and the switch never raises the exercise's version.
- **History from the account.** `exercise_memory` gives the phone, for each exercise, the last 6 sessions in full and every record-holding set however old, leaving out the session running on that phone. "Last time", the seeded weights, the graph and record checks use it. A workout finished on the phone counts at once, before the account has it.
- **On the phone**, everything is kept per person (a second person signing in on the same phone sees nothing of the first), and sign-out sends anything unsent first, then clears it; with no connection it asks before losing anything. The service worker keeps a copy of the phone app so it opens with no connection or a weak one (below).
- **Before this**, Phase 2's first screens kept the workout on the phone only. That phone-only copy is not carried over: it is left behind on first open (nothing of it was ever in the account).

### Opening on a weak connection (fix-order item 4b, 18 Dec 2026)

Built by Opus 5.5, high, as `docs/MODEL_AND_EFFORT.md` asks for offline work. In `public/sw.js`; tests in `tests/service-worker.test.ts` (the worker itself, run in a stand-in browser with a controllable network and clock) and `tests/browser/slow-connection.spec.ts` (a real browser whose network for Home hangs).

Before this, a phone page (`/app` and `/app/...`) waited for the network with no limit and used the kept copy only when the network failed outright. In a gym with one bar of signal the network often neither fails nor answers, so the screen stayed blank for a minute or more though a good copy was on the phone.

| Connection | What a phone page does now |
|---|---|
| Good (answers within 2.5 seconds) | As before: the fresh page is shown and kept |
| Weak (no answer after 2.5 seconds), a kept copy exists | The kept copy is shown at once; the request carries on in the background and, when it lands, replaces the kept copy for next time |
| Weak, nothing kept yet | Waits for the network however long it takes, as before; a slow answer is never turned into an error |
| None (the request fails) | The kept copy at once, or the browser's own error when nothing is kept, as before |

- **The limit** is `PAGE_WAIT_MS`, 2,500 milliseconds. The decision is one small function, `pageWork`, given the network, the kept copy and the timer, so the tests drive it without a phone.
- **What is kept:** only a plain successful answer from this site (`ok`, not redirected, `basic`) that is also a page that finished for a signed-in person (since 20 Dec, below). The new worker replaces the old one on the next open, as before.
- **Never across a sign-out.** Sign-out already deletes every kept copy (`clearPhoneCopy` in `src/lib/phone-store.ts`). Two gaps closed here. A background refresh started before a sign-out could land after it and keep the first person's page: it now saves only if the copy it was started from is still the one kept (same `date` header, read afresh), so a cleared or newer copy is left alone. And a sign-in that ran out on the server (no Sign out tap) left the kept pages behind for whoever signed in next: any visit to `/signin` now drops every kept phone page (the code files stay; they hold no one's data). Since 20 Dec joining from an invite and a reset link do too (below).
- **A kept page older than the current release.** A page's code files (`/_next/static/...`) never change once published (their names carry a fingerprint), and every one the page used when it was kept was kept with it (code files are kept the first time they are fetched), so a kept page still runs. A part of the app the kept page never opened may not be kept and may be gone from the server after a new release; Next.js then loads that screen as a whole new page, which goes through the rule above. The phone app calls no server actions, so a kept page cannot call one that a release removed. The workout itself runs from the phone's own storage, never from the kept page.
- **What the kept copy can show out of date:** Home is drawn on the server, so a kept Home shows the plan, cards and week as they were when it was kept (for example yesterday's Today panel, if the connection is weak the next morning). That was already true with no connection; it now also happens on a weak one. The background refresh brings it up to date for the next open. The save line on the workout screen is not affected: it reports the phone's own outbox ("Saved to your account", "Saving…", or the offline line), which never comes from the kept page. A line saying "This is the copy saved on this phone" is not built (it would need a new piece on Home); see `docs/NEXT.md`.
- **Unchanged:** code files kept first, push notifications and notification taps.

### Home opens from its kept copy at once (23 Dec 2026)

Nate's yes, 23 Dec, after a speed review. In `public/sw.js`, `src/lib/home-copy.ts` and `src/components/home-update.tsx`. Only `/app` changes; every other phone page keeps the 2.5-second rule above.

**The problem.** The live server's first answer after a quiet spell was slow (2.5, 0.6 and 0.9 seconds, against about 0.3 once awake, measured on `/signin`, 23 Dec). That usually falls inside the 2.5-second wait, so the kept copy was on the phone and not used.

**What happens now.** When a copy of Home is kept, the worker shows it without waiting and fetches the fresh page as before. Home then asks the worker how that ended (a `ci-home-news` message, answered once it is known), and acts on it (`homeStep`):

| How the fresh page ended | What Home does |
|---|---|
| Finished, and saved as the new kept copy | Reads its data again in place (`router.refresh()`): only what changed moves |
| A jump elsewhere (the sign-in ran out) | The worker drops Home's kept copy, and Home loads again, which leads to sign-in |
| Something else (an error screen, a deactivated account) | Reads again in place, so the server's answer shows, as before |
| No usable answer (no connection, a server fault) | Nothing: the kept copy stands |
| The worker was put to sleep and no longer knows | Reads again in place |

- **No reload loop.** After a new release, a kept Home from the older one cannot update in place: Next.js loads the whole new page instead. That is counted in `sessionStorage` and cleared once an update finishes in place; after two in a row (`MOST_TRIES`) Home stops trying.
- **Acting on an older Home is safe.** Start opens the workout page, which works out today's workout itself. Start today works out the date when tapped and never restarts a running campaign. Cards are read by the browser, not from the kept page.
- **The tour and tips wait** until Home is up to date, 4 seconds at most (`homeSettled`), so they are not decided from old facts.
- **Cost:** one more server read of Home each time it opens from the kept copy.
- **The store is renamed `ci-app-v3`,** because a Home kept before this cannot update itself. Each screen is kept again the next time it is opened with a connection.
- **Tests:** `tests/service-worker.test.ts`; `tests/browser/slow-connection.spec.ts`.

### Only finished pages are kept, and every sign-in clears them (fresh check, 20 Dec 2026)

Built by Opus 5.5, high, from the fresh check of fix-order items 1 to 6 (PR #141). Tests: `tests/service-worker.test.ts` and `tests/browser/kept-pages.spec.ts`.

**The problem.** Since the loading screens (item 4a), a phone page is sent in pieces: the server answers "200 OK" and sends the loading screen before it knows whether the page will work. An error, or a sign-in that ran out, arrives inside that 200 answer (an error marker, or a `NEXT_REDIRECT` jump to `/signin`). The worker kept any 200 answer, so one server error while online could become the kept copy of the workout screen, shown the next time the gym had no signal.

**The approach: a marker the real page carries.** Each phone page (`src/app/app/**/page.tsx`) draws `<PageReady />` (`src/components/page-ready.tsx`) last, after its sign-in check: an empty hidden element with `data-ci-page="ready"`. Before keeping an answer, the worker reads a copy of its whole text in the background (`pageEnd` in `public/sw.js`) and keeps it only if the text holds `data-ci-page="ready"` and no `NEXT_REDIRECT`. Why this works and other ways do not:
- The marker sits inside the part of the page that the loading screen stands in for. React sends that part only once it has finished without an error; if the page throws (an error, or the jump to sign-in for a signed-out person), the error screen takes its place, which has no marker. So a page without the marker never finished, whatever its status.
- It is an allow-list, so it fails safe: a new kind of failure, or a future Next.js that words its error markers differently, simply is not kept. A page that forgets the marker is not kept either, which costs only its weak-signal copy; a unit test checks that every phone page draws it, after its sign-in check.
- The search is for the attribute as written in the page (`data-ci-page="ready"`). The copy of the page's data that Next.js also sends spells it differently (`\"data-ci-page\":\"ready\"`), so that copy alone does not count.
- A response header was the other idea, but headers go out with the "200 OK", before the page has rendered, so no header can say how it ended.

**The 2.5-second rule is untouched.** The check runs only on the copy being saved, in the background; what the screen gets, and when, is exactly as before. A page whose text cannot be read (a connection lost mid-page) is not kept.

**Old copies.** The store is renamed `ci-app-v2`; on the next open the new worker deletes every other store, so any error screen kept before this is gone. The code files are fetched again the first time they are needed.

**Every sign-in clears the kept pages.** Joining from an invite (`/register`) and a reset link (`/reset`) sign in without visiting `/signin`, then go straight to `/app`, so the kept pages of whoever used the browser before survived. Now:
- the worker drops every kept phone page on any visit to `/signin`, `/register` (and `/register/...`) or `/reset`, as it already did for `/signin`;
- and once signed in, those two pages call `forgetKeptPages` (`src/lib/phone-store.ts`), which deletes every kept store, before the person reaches `/app`. That catches a page of the first person saved while the join page was open.
What each person logged but has not sent is not touched: it is stored per person and sent when that person signs in again.

---

## 7. Timers and notifications

**In short:** no clock is a running counter. Each clock is a start time written down, and the screen works out the reading from the current time. Closing the app cannot stop a clock that way. A rest alert for a backgrounded iPhone is sent by the server.

### How the clocks survive a closed app

Each clock is stored as two numbers: seconds already banked, and the moment it last started running (empty when stopped).

- Reading now = banked seconds + (now − the moment it started running).
- Pausing a clock moves the running time into the bank and clears the start moment.

| Clock | Starts | Stops or pauses |
|---|---|---|
| Workout clock | Session start | Finish. Resumes on reopen with the closed time left out. Moving between exercises does not affect it |
| Exercise clock, one per block | Start exercise | Pauses when the user moves to a different exercise, by previous or next or from the tray. Resumes from where it stopped when the user comes back. Stops for good when the last set of the exercise or superset is logged, or when the superset is broken apart |
| Rest timer | After a set, or after the last member of a superset round. After a superset is broken, after every set of each exercise | Stored as the moment rest ends. The next set logged replaces it; a pause or the exercise's last set clears it. It has no buttons since 28 Dec 2026 |

**After a superset is broken** (decided 17 Nov, question 41). The superset's shared clock stops at the break. Where its time so far goes is this design's own choice: it stays with the superset and counts toward efficiency for the sets logged before the break (Section 2, `session_blocks`). Each exercise then has its own clock, which starts at its own Start exercise, and its own budget by the single-exercise formula for its sets left. Rest follows every set, using that exercise's own planned rest (the day override's, else the workout row's, else the exercise's), since the shared superset rest no longer applies. Own choice: a rest already running at the moment of the break carries on.

**Moving between exercises** (decided 17 Nov, question 9). Only the exercise on screen in the workout has a running clock. Moving to another exercise pauses the one left. The new exercise's clock starts when Start exercise is tapped there. Coming back to the first exercise resumes its clock from where it stopped. A superset's members share one clock, so moving between members does not pause it. "On screen" means the exercise the workout is showing: locking the phone or closing the app does not pause it, and it keeps counting past double the budget. This matches the prototype. The clock resumes by itself when the user returns to a started, unfinished exercise, with no extra tap. Nate confirmed both points on 17 November.

These values are saved on the phone with the session and synced. After a crash, a closed tab or a restart, the app reads them and shows the correct times at once. The dial is drawn from the same numbers by the shared rules, so the acceptance tests for half, empty, half red and full red test plain arithmetic.

Auto-finish: when 30 minutes pass with nothing logged, the phone finishes the session on next open, and a server job does the same for sessions it knows about. Either way the end time is the last logged entry and the clocks are cut back to it. **Built in Phase 2 (18 Nov):** on the phone at open and every 30 seconds while the app is open, and by the scheduler every minute (`app.auto_finish_idle_sessions()`, migration `…1200`). If the phone was offline and the server finished a workout the person was still doing, the phone's next change makes it active again, because the phone is the working copy.

### Rest end with the app on screen

A banner and a short sound, made by the app. The sound is set up so it mixes with music from other apps and does not interrupt it. The sound is unlocked by the user's own tap on Log set, which iPhones require. Confirmed on Nate's iPhone on 17 Nov, where a beep 20 seconds after a tap played over music. **The sound follows silent mode** (Nate, 17 Nov): an iPhone mutes a mixing sound on silent, and a web app's only way to play on silent stops the music, so on silent there is no sound and the banner carries the alert.

### Rest alert with the app in the background

An iPhone suspends a web app shortly after it leaves the screen, so the app cannot ring its own alarm. The server does it.

1. When rest starts, the phone tells the server the moment rest will end. A new rest updates it. A pause, the exercise's last set or finishing cancels it.
2. A scheduler inside Supabase looks every few seconds for alerts about to come due and hands them to the app's server, which waits out the last moments and sends a push notification on the second.
3. The phone shows "Rest over. Time for your next set." Tapping it opens the app at the current exercise.
4. If the app is on screen when rest ends, the app cancels the alert just before, so the user gets the banner and sound and not a notification as well.

**Built in Phase 2 (18 Nov)**, on the method the iPhone test page proved (0.0 seconds late). The rest timer itself tells the account when rest ends, through the outbox (`rest.set`), so every change to the rest follows by itself. The scheduler hands each alert due within 6 seconds to `/api/rest-due` every 5 seconds (migration `…1200`), which waits to the second, checks the alert is still wanted, marks it sent and sends "Rest over / Time for your next set." to every phone the person turned rest alerts on for (`push_subscriptions`). Tapping it opens `/app/workout`, which returns to the current exercise from the phone's storage. With the app on screen the phone cancels the alert 2.5 seconds before the end, and asks for it again if the app leaves the screen in those seconds. This design's own choice: if the app comes back more than 5 seconds after rest ended, it shows no banner and plays no sound, because the notification already said so. Finishing a workout cancels its alert. Each phone turns rest alerts on once, with **Turn on rest alerts** (on Home, in Settings, and on the workout Start screen; since 17 Dec not on the running workout screen, which has no room for it); the iPhone test page's permission does not carry over, because it kept its own throwaway address book.

Limits, stated plainly:

- It needs a connection at the moment rest starts and the moment it ends. With no signal there is no background alert. The spec accepts this.
- It works only after the app is on the home screen and notifications are allowed, so setup walks through both, in that order.
- It will not show on the lock screen as a live countdown. That waits for the native app.

**Screen stays awake:** the app asks for Screen Wake Lock when a session is active and asks again whenever the app returns to the screen.

### Notifications: the three switches, coach cards and the daily reminder (stage 5C, 2 Dec 2026)

Built from Nate's decisions of 30 Nov (spec Section 2, "Other"); migration `20261202000100_notifications.sql`.

**The switches.** Three on the account (`profiles`): rest alerts (on), coach cards (on), the daily reminder (off), and the reminder time (7:00 am, in the person's `time_zone`). They apply to every phone in `push_subscriptions`. A phone still allows notifications once, as the iPhone requires per device (with **Turn on rest alerts**, and from stage 5E also in Settings); the switches decide which kinds are sent. The app reads and changes them through two guarded database steps under the person's own sign-in, which refuse a coach's pass: `get_notification_settings()` answers `{ rest_alerts, coach_cards, daily_reminder, reminder_time: "HH:MM", time_zone }`, and `set_notification_settings(p_settings)` takes only what changes (for example `{ "daily_reminder": true, "reminder_time": "06:30" }`), refuses anything else with a plain message, and answers the same shape. `src/lib/notification-settings.ts` wraps both for stage 5E's Settings page; the profile columns themselves are not writable directly.

**Rest alerts** work exactly as before, with one check added: `/api/rest-due` sends nothing while the switch is off (the alert is marked "not sent: rest alerts are switched off"). With the switch off Home and the workout Start screen do not offer **Turn on rest alerts**.

**A coach's card.** When a connected coach adds a card (`add_coach_proposal`), a database trigger on `proposals` queues one `notifications` row for it, if the coach-card switch is on and a phone has allowed notifications. It fires only for a card a coach's pass added: not a day sent from the planner (Nate to confirm, default no), and not a card the server loads (the eval reset). A repeat inside the one-minute guard adds no card, so it queues nothing; the row is unique per card in any case. The connector's code is unchanged. The notification's title is the card's heading as the inbox shows it ("Coach · A workout"), its text the card's first line with "(+N more)", and tapping it opens the Coach screen (`/app/coach`). Each card has its own tag, so a second card does not replace the first on the lock screen. A phone that is off may still receive it for a day.

**The daily reminder.** A scheduled job every minute (`app.queue_due_reminders(now())`) queues a reminder row for each person whose reminder is due: on, account active and not being deleted, a phone allowed, and the moment at or after today's reminder time and less than an hour after (so a late job still sends it, and a job down for longer skips that day). "Today" is the training day (3:00 am rollover); a time before 3:00 am belongs to the end of that training day, early the next calendar morning. The time is the person's clock that day, so 7:00 am stays 7:00 am across a daylight-saving change (a night-time 2:30 am skipped by the change is sent at 3:30 am). The time must have come after `reminder_set_at`, so turning the reminder on at 7:30 for 7:00 sends nothing until tomorrow. One row per person and day, so it is sent at most once a day however often the job runs.

**The time zone (stage 6A, 5 Dec 2026).** The person can change `time_zone` in Settings (`set_notification_settings` takes `time_zone`; migration `20261205000100_time_zone.sql`). Only a real IANA name is kept: "Area/Place" or `UTC`, known to the database (`app.is_time_zone`, a check on `profiles`, so a direct write is refused too); joining with a phone zone the app does not know starts on America/Denver. Everything reads the zone when it runs, so a change takes effect at once: the training day (`app.training_day_now`, `trainingDay`), Home, Today and the reminder job. A change resets `reminder_set_at` (a trigger), as turning the reminder on does, so a reminder time that has already passed in the new zone is not sent late. The one row per person and training day still holds across a change: moving west can bring back a training day that already had its reminder (Tokyo to New York), and that day gets no second one. Home shows a notice when the phone's zone differs from the account's, with **Switch** and **Keep** (kept per phone, for that pair of zones).

**Sending.** A second job every 5 seconds (`app.hand_over_notifications()`) hands each waiting row from the last ten minutes to `/api/notify-due` (`src/server/notify.ts`), as rest alerts are handed to `/api/rest-due`. It needs no key for the same reason: it acts only on a row the database queued, claims it by marking it sent before anything goes out (so it is sent once even if called twice), and checks it is still wanted: the switch still on; for a card, the card still waiting; for a reminder, a planned workout that day by the rule Home uses for Today (`loadToday` and `src/rules/today.ts`: a sent day, else the active campaign's day with its overrides) and no workout begun that day, running or finished. Then it sends to every phone and records the result on the row. The reminder reads "Today: Push A" (title only) and opens Home (`/app`); a phone that is off may still receive it for an hour. The texts are in `src/rules/notifications.ts`.

Limits: like rest alerts, a notification needs a connection on the phone, and a Focus mode can hold it back. If the app's server cannot be reached when a row is handed over, that notification is not retried.

Timers that survive a closed app are a "hard spot" in `docs/MODEL_AND_EFFORT.md` and go to an Opus 5.5 high-effort helper during the build.

---

## 8. Theme tokens

**In short:** every color, font, corner and shadow lives in a small set of token files. The app's styles contain only references to tokens. A check in the build fails if a color or font appears anywhere else.

### Files

```
tokens/
  skins/chalk.json
  skins/arcade.json
  skins/liquid.json
  accents.json
  backgrounds.json
  fixed.json
  summary.json
```

### A skin file

Every skin defines the same token names. Values below are the prototype's.

```json
{
  "id": "chalk",
  "name": "Chalk and Iron",
  "tokens": {
    "background": "#0d0d0d",
    "text": "#f2efe6",
    "muted-text": "#b5b1a6",
    "line": "#33312d",
    "border": "#6b6860",
    "surface": "transparent",
    "sheet": "#1a1917",
    "accent": "#ff5a26",
    "on-accent": "#0d0d0d",
    "secondary-accent": "{accent}",
    "selected-fill": "#f2efe6",
    "display-font": "Anton",
    "body-font": "Inter",
    "radius": "0px",
    "radius-small": "0px",
    "shadow": "none",
    "heading-size": "34px",
    "numeral-size": "46px"
  },
  "extras": {
    "on-selected": "#0d0d0d",
    "display-weight": "400",
    "display-case": "uppercase"
  }
}
```

- `tokens` holds exactly the eighteen tokens Section 6 of the spec lists.
- `extras` holds three values the prototype uses that the spec's list does not name: text color on a selected button, display font weight, and whether headings are in capitals. Decided 17 Nov (question 27).
- A value in braces, such as `{accent}`, points at another token.

### Accents, backgrounds and the fixed color

`accents.json` holds the seven named accents from the spec, plus the text color on any accent:

```json
{
  "on-accent": "#0d0d0d",
  "accents": [
    { "id": "ember",   "name": "Ember",   "value": "#ff5a26" },
    { "id": "purple",  "name": "Purple",  "value": "#a855f7" },
    { "id": "pink",    "name": "Pink",    "value": "#ff4fa3" },
    { "id": "crimson", "name": "Crimson", "value": "#ff2d55" },
    { "id": "blue",    "name": "Blue",    "value": "#2d7dff" },
    { "id": "yellow",  "name": "Yellow",  "value": "#ffd60a" },
    { "id": "green",   "name": "Green",   "value": "#39e75f" }
  ]
}
```

- A chosen accent replaces the skin's `accent` and sets `on-accent` to near-black. No choice means the skin's own default.
- `backgrounds.json` lists flat, steel plate, plate stack and chalkboard for the Chalk and Iron skin. Each names a pre-rendered image file and the few tokens it adjusts (muted text, line, border, sheet), as the prototype does. As built (stage 5E, changed 10 and 11 Dec 2026): the picture is folded into the `background` token, behind the base color (`url(...) center / cover, #base`), so only the Chalk and Iron skin with that `data-bg` ever shows it. All three are photos Nate chose, in `public/backgrounds/` (WebP, re-encoded 19 Dec at quality 75 to 78 with the same crop and colors; the pictures in `public/` went from 5.1 MB to 1.7 MB): the chalkboard (10 Dec; 1179 by 2096 pixels, the most an iPhone's 393-point screen needs at 3x), and steel plate (diamond tread with chalk handprints) and plate stack (11 Dec; 1125 by 2000 pixels, darkened to 45 and 65 per cent brightness so text reads over them). Each one's tokens are matched to its overall tint. The picture is painted on one fixed, click-through `body::before` behind the page (z-index −1), so it fills the screen at its own size and stays still while the page scrolls; painted on the page itself it was stretched to the page's whole length. The body keeps the same background underneath, for the edges an iPhone shows when a page is pulled past its end. The chalkboard's frame (`body::after`, `--frame`) was removed on 11 Dec.
- `fixed.json` holds the single fixed color, the dial's overage red.
- `summary.json` holds the colors only the finished-workout summaries use (the boss, the runner, the prize machine, the iron, the poured layers), as `--sum-…`. A test fails if a summary asks for one that is not there.
- The record celebration's color cycle takes its colors from `accents.json`, so it adds no new colors.

### How tokens reach the screen

- A build step turns the token files into CSS variables, one block per skin.
- Switching skin sets one attribute on the page. It is instant and needs no reload.
- The planner uses the same tokens as the phone.
- The layout's positions and sizes are written once, apart from the tokens, and never refer to a skin. Text sits in boxes of fixed height, so a skin with a larger heading size cannot push anything else. Text sizes may differ by skin, boxes keep fixed sizes, and nothing moves (decided 17 Nov, question 7).
- The build fails if a color value or font name appears in any file outside `tokens/`.
- The record card always shows in the Arcade skin, whichever skin the user has chosen. The finished-workout summary shows in the user's own chosen skin (Nate, 2 Dec), and is the one screen whose layout differs by skin (Nate, 24 Dec; below). The per-user gate applies to what the user can select.

### The finished-workout summaries (24 Dec 2026)

- **What is worked out:** `src/rules/summary.ts` turns a finished session into totals, records with the number each beat, and the comparison with last time. It is pure and tested (`tests/rules/summary.test.ts`). The comparison is worked out once, at the finish, and kept on the phone, because the account's history soon holds this workout too.
- **Which one shows:** `pickScene` takes one of the skin's three at random, never the last one shown on that phone. The choice is kept on the phone (`keyFor(userId, 'summary')`) with the finish it belongs to. No database change.
- **How it is drawn:** each summary is one function in `src/app/app/workout/summary/`, given a small kit (`kit.ts`) with the numbers in the chosen unit, the skin's tokens, a frame loop that rests when hidden or scrolled away, and a clean stop. Names people typed are always escaped. The Stack uses three.js; The Steel, The Pour and The Drops use the phone's graphics chip directly; the rest are ordinary canvas or SVG.
- **Weight and signal:** each summary's code loads on its own, so the workout screen does not carry it. While a workout runs, the phone fetches all three of its skin's, and the service worker keeps them, so a finish with no signal still gets one. If one cannot load within 2.5 seconds, cannot be drawn, or fails when lb or kg is tapped, the plain summary stands in.
- **Reading it without seeing it:** the heading, the total, and the full lists below the first screen are ordinary text.

### The app icon

- One fixed icon for now: since 10 Dec 2026 (Nate), an iron C with a knurled dumbbell through it, ember glow and chalk dust on slate, with no words (it replaced the 25 Nov chalk handprint). The original, 1024 pixels square, is `docs/app-icon-source.jpg`: Nate's picture cropped to its square, with the corners outside its own rounded edge filled in its own colors, so the iPhone's rounding shows no dark slivers.
- The iPhone uses `src/app/apple-icon.png` (180 pixels); the browser tab uses `src/app/icon.png`; the web app manifest lists `public/icons/icon-192.png` and `icon-512.png` for other phones. All are made from the original. Sizes (19 Dec): `icon-192.png` and `icon-512.png` are cut to 256 colors with pngquant (about 1 of 255 off on average, no visible change); the two in `src/app/` are only repacked, pixel for pixel.
- The icon is a picture, not a style, so the token rule does not apply to it. The sign-in check lets these files through without signing in, since the iPhone fetches the icon before anyone is signed in.
- A home-screen web app cannot change its own icon: the iPhone keeps the copy it took at Add to Home Screen. An icon that follows the chosen skin would mean serving that skin's icon and the user adding the app to the home screen again. Not planned; Phase 5 at the earliest, with the skin picker.

---

## 9. Testing

**In short:** almost every acceptance test in Section 8 of the spec is arithmetic or a rule, so it is tested directly and fast. A smaller set is tested by driving the real app in a test browser. Four need a real iPhone, as the spec marks, and I suggest adding a few more device checks.

### Layers

| Layer | What it is | Tool |
|---|---|---|
| Rules | The shared rules module, tested with plain inputs and outputs | Vitest |
| Database | A local copy of the database with two test users | Vitest: quick tests on an in-memory stand-in for Supabase, and, from Phase 2, the account tests against Supabase's own local version in GitHub's test runs (`npm run test:supabase`) |
| Connector | Real MCP calls against a local server, signed in as test users | Vitest |
| App | The real app driven in a test browser, including the iPhone's browser engine and an offline switch. From Phase 2, the passkey steps run with the test browser's stand-in passkey (`npm run test:browser`) | Playwright |
| Code checks | Scans of the codebase run on every pull request | Small scripts |
| Device | Nate, by hand, on an iPhone | A written checklist per phase |

All automated tests run on every pull request. One of the code checks compares `docs/COACH_INSTRUCTIONS.md` with the connector's tool list and fails if the instructions name a tool that does not exist or leave one out, so the coach instructions cannot fall behind the connector. A phase is not offered for acceptance until they pass.

### Each acceptance test

| Spec group | Test | Layer |
|---|---|---|
| Units and entry | 27.5 kg stores 60.627 lb and shows 27.5 kg | Rules, App |
| | Switching lb to kg turns 60 lb into 27.2 kg, history then in kg, library default unit unchanged | Rules, App, and Database for the unchanged exercise |
| | Weight steps of 5, reps steps of 1 | Rules, App |
| | Weight not below 0, reps not below 1 | Rules, Database |
| | Seeded weight: sets 1 and 2 from last time's sets 1 and 2, set 3 from last time's heaviest. Tapping clears, logging untouched commits | Rules, App |
| Supersets and rest | First member moves to second with no rest | Rules, App |
| | A warm-up switch in a superset changes that round for every member and adds one working round | Rules, App |
| | Breaking a superset before it starts: each exercise keeps its sets, reps and weight, gets its own budget (9:00 and 7:10 in the spec's example), and the library workout is unchanged | Rules, App, and Database for the unchanged workout |
| | Breaking a superset after 2 of 4 rounds: the 4 logged sets stay, each exercise has 2 sets left, and the superset's time so far counts toward efficiency | Rules, App |
| | A `break_superset` today proposal accepted mid-session breaks the superset in the same session | Connector, Database |
| | Second member starts rest and returns to first | Rules, App |
| | The next set can be logged during a rest, and starts a new one | Rules, App |
| | Banner and sound at zero | App, with a controlled clock. The sound is checked as "asked to play" |
| | Background notification at rest end | **Device**. The server side (alert scheduled, moved, cancelled when the rest is cleared and on finish) is automated (`tests/db/sync.test.ts`) |
| Time budget, dial, efficiency | Superset budget 11:40. Single budget 7:30 | Rules |
| | Clock does not run before Start exercise | Rules, App |
| | Moving away pauses the clock, coming back resumes it, moving within a superset does not pause it | Rules, App |
| | Fill at half, full, one and a half, double and 3.2 times the budget | Rules |
| | 83% efficiency example | Rules |
| Records | All five record tests, including a tie earning no badge and moving the record's date | Rules, then Database for recalculation after an edit or delete |
| Graph | Three equal bars labeled 8, 8, 7. Volume point 1,380 lb | Rules for the numbers, App for the drawing |
| | Bodyweight: three equal bars labeled 20, 18, 15. Volume point 53 BW | Rules for the numbers, App for the drawing |
| Library never changed by use | Override on Monday week 3 leaves the rest at 8 | Database |
| | Swap leaves the library workout unchanged | Database, App |
| | Rename keeps history and records | Database |
| | Editing a workout does not change a past session | Database |
| Coach | A propose call creates one pending proposal and nothing else | Connector, comparing the whole database before and after |
| | Accept applies all, Decline none | Database |
| | A workout proposal bundling a new exercise: Accept adds both, Decline adds neither | Database, Connector |
| | Status readable after either | Connector, through `get_proposal_status` and `list_proposals` |
| | Today proposal leaves library, campaign and logged sets alone | Database |
| | Outside-vocabulary value is an error and never reaches Input from Coach | Connector |
| | A superset with members of different set counts, or with more than three members, is an error and never reaches Input from Coach | Connector, for workout, campaign and today proposals |
| | One user's connector cannot reach another's data | Connector and Database, every tool and every table |
| | No outgoing call to any LLM service | Code check: a scan for LLM libraries and addresses, plus a test that the server makes no outside calls beyond an allowed list (push notifications, and the email service if one is used) |
| | Intake answers outside their lists, or more than three priorities, refused | Database, Connector, App |
| | Decline with no reason, and with a reason up to 300 characters; longer refused | Database, App |
| | The Coach button's count goes down after Accept or Decline; the banner after Accept | App |
| | One check-in per week however often the summary is read; marks on Home; check-ins in a row | Database, Rules, App |
| | The last-week note shows only in the week holding the campaign's end date | Rules, App |
| | Tool descriptions, the guides and the pasted block carry their brief items, and every brief rule has a home; every guide named exists; the block stays under 500 words and each guide under 600; the block names only real tools and every tool is named by the block, a guide or the connector's instructions; the guides ship with the server | Code checks |
| | `get_guide`: the index, a guide, not_found for an unknown topic, no database use, the topic in the call log; the guide check refuses then accepts when on, and stays out of the way when off | Connector, Database |
| | Coach setup completed unaided | **Device**, in the Phase 6 friend test (Nate, 28 Nov) |
| Coach behaviour (evals) | Scenarios E1 to E21 (E20, cardio, approved by Nate on 3 Dec; E21, variety, 28 Dec) | Agent pass and Nate's client pass (below) |
| Theming | Switching skins moves and resizes nothing | App: record every element's position and size under each skin and compare |
| | No color or font outside the token files | Code check |
| | Reduced motion: no dust or shake | App, with reduced motion switched on |
| Resilience | Close mid-session and reopen, same exercise, sets and clocks correct | App: close the page, move the clock forward, reopen (`tests/browser/offline.spec.ts`). Also Rules (`tests/rules/sync.test.ts`) |
| | Offline set appears exactly once | App with the network off, then on (`tests/browser/offline.spec.ts`). Also Database: the same change sent twice, an answer lost, offline then online in order, delete wins, auto-finish, and each person's changes kept to their own rows (`tests/db/sync.test.ts`, and on Supabase's own local version `tests/supabase/sync.test.ts`) |
| | Screen stays awake for a full session | **Device** |
| Friends | A new user registers, installs and connects a coach unaided | **Device**, with a friend |

### Coach behaviour evals (24 Nov)

The spec's scenarios E1 to E21 (Section 8; E20, cardio, added in stage 5B and approved by Nate on 3 Dec; E21, variety, 28 Dec) test the coach, not the app's code, so they sit outside the automated tests. The app still never calls an LLM: in every eval a coach connects to the app exactly as a user's coach does.

- **The eval account.** A separate account, so evals never put cards in Nate's real inbox: Nate's Phase 1 test account, named "Test Account", is reused for it (Nate, 25 Nov). Each reset replaces what is in it. A fixed starting data set is loaded into it: two gyms (a full home gym, and a hotel gym with dumbbells to 50 lb, a bench and bands), an intake filled in, eight weeks of history, an active campaign, and past proposals (one declined with a reason, one with none, one declined four weeks ago). Each scenario names the state it needs (for example "empty profile" or "campaign ends in five days"), and a reset puts the account into that state. The scenario prompts and states live in `tests/coach-evals/` (`scenarios.json`, `states.mjs`).
- **How the data is loaded** (stage 4A). `states.mjs` builds each state with every date worked out from the moment of the reset, so "yesterday's proposal" or "the campaign ends this week" is true whenever it runs. One database step, `load_coach_eval_state`, clears the eval account's training data, seeds the starter library again and loads the state, all or nothing. Only the server's key can call it, and it refuses to run unless exactly one account is marked as the eval account, so it can reach no one else's data. The reset runs on GitHub (the "Reset the coach eval account" workflow, or `scripts/coach-eval-reset.mjs` anywhere with the two settings), with a secret key of its own kept in GitHub's secret store, never in the repository and separate from the live app's key. An agent runs a reset with `gh workflow run coach-eval-reset.yml -f state=<state>` and never sees the key. The spec's "campaign ends in five days" is loaded as a campaign whose last week is this week, since a campaign always ends on a Sunday.
- **The agent pass.** An agent session adds the connector as its own coach connection, signs in to the eval account, takes the coach instructions as its instructions, and runs every scenario. It records the tool calls made and the reply, and scores each against Must and Must not. It runs on Sonnet 5.5 at medium effort, close to the coaches people use (`docs/MODEL_AND_EFFORT.md`). An agent session can attach to the connector this way (confirmed 27 Nov, Section 10C).
- **Nate's client pass.** The core set (★) in ChatGPT on his iPhone, and E2 and E4 in Claude, on the eval account, from a short checklist in `docs/SETUP.md`. Only Nate judges E14, the tone.
- **When a scenario fails.** Change the tool description, the error message or the connector's instructions (or, with Nate's agreement, the coach instructions), then run the failed scenario again with every other scenario that uses the same tool.
- **When evals run.** The agent pass runs on the live app after a stage that changes tools merges (4C, 4E and 4H), and in full before the phase is offered for acceptance. From then on, the full agent pass runs again whenever a tool description, an error message, the connector's instructions or the coach instructions change. LLMs vary from run to run, so a scenario that passes only some of the time counts as a failure.
- **Results.** One file per run in `tests/coach-evals/results/` (date, coach app, model, and pass or fail per scenario, with a line on each failure). One line in `docs/LOG.md` per full pass.

### Device checks I suggest adding

These are not in the spec's list but cannot be trusted from a desktop test:

- The passkey signs in inside the home-screen app (or the emailed code, if the fallback is used).
- The rest sound plays without stopping music from another app. With the iPhone on silent it does not play.
- The notification permission prompt appears only after the app is on the home screen.
- The connector sign-in completes from the ChatGPT iPhone app and the Claude iPhone app.
- A session survives the phone being locked for ten minutes mid-rest.

The three platform facts in Section 7 of the spec (notifications from iOS 16.4, server-sent rest alerts, wake lock from iOS 18.4) are confirmed on a real iPhone in Phase 1, as the spec asks.

---

## 10. Open questions

These are places where the spec is unclear, silent or disagrees with itself. They are listed, not resolved. Each has the assumption this design makes so that work is not blocked. Nate's answer replaces the assumption.

Nate answered this whole list on 17 November, in two rounds. Every row is now decided, and the rest of this design and the spec follow it. Three rows carried a small detail then marked "awaiting Nate's confirmation": question 12 (four details of the seeded weight), question 14 (how bodyweight volume sits beside a workout's pounds total) and question 39 (Skip inside a superset). All three were accepted with the design's approval on 17 Nov. Question 40 records a new rule from Nate. Question 41 records his feature request to break a superset during a workout, decided on 17 November. A few details of how it works are this design's own choices, marked as such in that row.

### A. The spec disagrees with itself

| # | Question | Where | Assumed until decided |
|---|---|---|---|
| 1 | Who may register? "Nate and a small group of friends" on a public web address, with self-service registration and no stated way to keep strangers out | Sections 2 and 10 | **Decided 16 Nov:** single-use invite links, made only by an admin on an admin page. The spec is updated |
| 2 | Converted weights: Section 8 expects 60 lb to show as 27.22 kg (two decimals). Section 10 says converted weights show to one decimal (27.2). The prototype rounds to the nearest half | Sections 8 and 10 | **Decided 17 Nov:** one decimal. Converted weights show to one decimal, so the acceptance test now expects 27.2 kg. A typed value still shows exactly as typed, and storage stays at three decimals in pounds (27.5 kg still stores as 60.627 lb). The spec is updated |
| 3 | "The library is never changed by use", yet the phone's unit switch and note line change the exercise during a workout | Sections 1, 2 and 5 | **Decided 17 Nov:** the phone's lb/kg switch is a remembered display choice, kept apart from the exercise's library design. The exercise keeps its default unit as a library field, changed only by a deliberate edit in the planner or an accepted proposal. The switch is stored separately per exercise (`exercise_display_units`), does not raise the exercise's version and never makes a proposal out of date. On the phone, history, records and graphs show in the remembered unit. Bodyweight is not switchable. The spec is updated. Confirmed by Nate later on 17 Nov: the one-line note typed on the phone is a deliberate edit by the user to the exercise; and a later change to the default unit in the planner leaves the phone's remembered choice as it is |
| 4 | Proposal states: Section 3 lists pending, accepted, rejected. Section 10 adds out of date, and today proposals expire. Section 4 says `get_proposal_status` returns one of three | Sections 3, 4 and 10 | **Decided 17 Nov:** five states (pending, accepted, rejected, out of date, expired), all visible to the coach. The spec is updated |
| 5 | "Decline discards it" and "any proposal can be dismissed at any time". Are Decline and Dismiss the same thing? | Sections 4 and 10 | **Decided 17 Nov:** yes. Both end as rejected. The spec is updated |
| 6 | Sign-in by emailed link does not work inside the iPhone home-screen app | Section 9, decision 4 | **Decided 16 Nov:** agreed, as the fallback route. Passkey sign-in is the first choice (question 35) |
| 7 | Skins must not resize elements, yet heading size and numeral size are tokens that differ by skin | Sections 1 and 6 | **Decided 17 Nov:** text sizes may differ by skin. Boxes keep fixed sizes, so nothing moves. The spec is updated |
| 8 | Section 9 opens with "seven points are not yet decided" and "rows 4 and 6 to 10 are confirmed", but the table has fourteen rows | Section 9 | **Decided 17 Nov:** cleaned up. The opening of the spec's Section 9 now says which rows are answered, confirmed, changed or approved, and which are still open. Row 5 (hosting and stack) now says it is approved |

### B. The spec does not say

| # | Question | Assumed until decided |
|---|---|---|
| 9 | Does the exercise clock keep running when the user moves to another exercise and comes back? The spec says it never stops while the exercise is "open". The prototype pauses it when you leave | **Decided 17 Nov** (Nate said no to the earlier assumption): moving to another exercise pauses that exercise's clock. The other exercise's clock starts when Start exercise is tapped there. Coming back to the first exercise resumes its clock from where it stopped. This matches the prototype. Members of one superset share one clock, so moving between them does not pause it. The workout clock is unaffected. The spec is updated. Confirmed by Nate later on 17 Nov: the clock resumes by itself when the user returns to a started, unfinished exercise, with no extra tap; and locking the phone or closing the app does not pause it |
| 10 | Superset budget when members have different set counts. The spec's formula assumes equal rounds | **Decided 17 Nov:** supersets are always paired and equal, in the design and during a live session. Every member has the same number of sets; reps can differ. So the budget is the spec's own formula: rounds × the sum of each member's work seconds + (rounds − 1) × the first member's rest. Any change to sets in a superset applies to all members: in the planner and day overrides the app changes them together, and a coach's proposal or today change must change them together or is returned as an error. An exercise joining a superset takes its set count (confirmed by Nate). This reverses the spec's earlier rule on uneven supersets, and the spec is updated. For the live session, see question 39 |
| 11 | Which rest applies to the solo rounds at the end of an uneven superset: the remaining member's, or the first member's? | **Decided 17 Nov:** does not apply. Supersets are always equal, so there are no solo rounds (questions 10 and 39) |
| 12 | The "seeded" weight: the weight pre-filled in the weight box when a day sets no weight. A workout item has no weight field, so where does that first number come from? | **Decided 17 Nov:** the box for set N is pre-filled with the weight of set N from the last session in which the exercise was done. Nate's example: if set 1 was 80 lb and set 2 was 90 lb last time, today's set 1 seeds 80 and set 2 seeds 90. If that session had no set N, the box is pre-filled with the heaviest set from it. Tapping into the box clears it ready for a new number. Logging without touching it commits the seeded value, keeping its exact pounds value, as with a converted weight. The spec is updated. Accepted with the design's approval on 17 Nov: (a) "the heaviest previous set" means the heaviest set of that last session, not of today's; (b) a weight set by a campaign day override or an accepted proposal wins over the seed; (c) the very first time an exercise is done, the box is empty; (d) reps are pre-filled from the planned reps, as now |
| 13 | How is a drop set marked, and where is RPE (an effort rating: a 1 to 10 score for how hard a set felt) entered? Neither is in the prototype | **Decided 17 Nov:** a long press on a set row opens set details: type and RPE. The spec is updated |
| 14 | Bodyweight exercises: what counts as volume, and how are bars drawn? | **Decided 17 Nov:** a bodyweight set is recorded as a weight of 1 bodyweight unit ("1 BW") and a rep count. Nate's example: 20 push-ups is a weight of 1 BW and a count of 20. Its volume is 1 × reps, counted in BW units and kept apart from pounds totals. On the graph, the bars are all the same height (1 BW) with the reps on top, and total reps plays the part that volume plays for a weighted exercise, including the volume line. The spec is updated. Accepted with the design's approval on 17 Nov: a workout's summary shows bodyweight volume as its own figure beside the pounds total, for example "8,450 lb · 60 BW", rather than adding the two together |
| 15 | Can a bodyweight exercise carry added weight (a weighted pull-up)? | **Decided 17 Nov:** no. It would be a separate exercise with a weight unit |
| 16 | A swap to an alternate not yet in the library: what muscle group, equipment and unit does the new exercise get? Only a name is stored | **Decided 17 Nov:** the swap creates the new exercise straight away. The phone shows a simple one-tap confirm of suggested details: muscle group, focus, work and rest seconds copied from the original; unit bodyweight for the bodyweight tier, otherwise the original's unit; equipment suggested where it can be. If the user does not confirm, the exercise still enters the library with whatever is known, and missing fields stay empty. The planner flags exercises with missing fields as incomplete and never blocks their use. Those fields are optional only for this case, and stay required for a coach's proposed exercise (Section 2). The spec is updated. Confirmed by Nate later on 17 Nov: a swap-made exercise starts with no alternates, and that does not make it incomplete |
| 17 | Records and ties, and records within one session. Does a second set today that beats the first set today count? | **Decided 17 Nov:** a record must strictly beat the best before that set, including earlier sets today. A tie is not a record and gets no celebration or badge. Nate's addition: when a set ties the best, the date shown for that record moves to the most recent date it was achieved. The spec is updated. Confirmed by Nate later on 17 Nov: the record then also shows that latest set's reps, where they differ (for example 60 lb × 10 tying a 6+ record of 60 lb × 8) |
| 18 | Estimated one-rep max "taken from the best set". Best by what measure, and over what period? | **Decided 17 Nov:** the set with the highest estimate, over all history, working and drop sets only. The spec is updated |
| 19 | Must a campaign start on a Monday? Which day starts the week? | **Decided 17 Nov:** weeks run Monday to Sunday. A campaign may start on any date, and week 1 is the week holding that date. The spec is updated |
| 20 | "Send to phone as today's workout" when the campaign already has a workout today. Does it replace it or sit beside it? | **Decided 17 Nov:** it gets the proposal treatment. It arrives in the inbox as a card saying what would replace what, with Accept and Dismiss. Accept makes it today's workout for today only and changes neither the library nor the campaign. Dismiss changes nothing. It comes from the user's own planner, so its source is 'planner'. The existing rule for accepting a today proposal mid-session applies unchanged. The spec is updated. Confirmed by Nate later on 17 Nov: when today has no workout planned, a sent day becomes today's workout straight away, with no card. Also accepted: after Accept, the campaign's own day for today shows as Missed if not done, like any other day, and the user can remove it from the campaign if they do not mean to do it |
| 21 | When a proposed campaign is accepted, does it become active? What if another is active? | **Decided 17 Nov:** it arrives as a draft. The user activates it. Activating one ends the current one after a confirmation. The spec is updated |
| 22 | Can a workout or campaign proposal include brand-new exercises, or must each be proposed and accepted first? "Unknown exercises" are errors | **Decided 17 Nov:** bundled. A workout proposal may carry new exercises, and a campaign proposal may carry new exercises and new workouts, in the same proposal. One card lists everything and one Accept applies all of it or none. "Unknown exercise" as an error now means not in the library and not defined in the same proposal. Bundled new exercises pass every check a `propose_exercise` call would, including the three alternates. A today proposal does not bundle. The spec and the coach instructions are updated |
| 23 | Does the app require three alternates on a coach-proposed exercise, or is that only advice in the coach instructions? | **Decided 17 Nov:** required for a new exercise from a coach. Optional when the user adds one by hand. The spec is updated |
| 24 | When does a today proposal expire: midnight, or the 3:00 am rollover? | **Decided 17 Nov:** the 3:00 am rollover, to match how days work everywhere else. The spec is updated |
| 25 | Is gym equipment free text, or picked from the equipment vocabulary? | **Decided 17 Nov:** a free list. Gyms have things the vocabulary does not, such as a rower. The spec is updated |
| 26 | Removing or renaming a vocabulary value that exercises use | **Decided 17 Nov:** renaming carries through to every exercise, and a value in use is archived, not deleted. Example 1: renaming the equipment value "selectorized machine" to "pin machine" changes it on every exercise that uses it. Example 2: removing the focus value "brachialis" while an exercise uses it keeps it on that exercise but takes it out of the pickers, and it can be restored. Nate's addition: the vocabulary is managed only in the browser planner, never on the phone, so the phone stays uncluttered. The spec is updated |
| 27 | The prototype uses three style values the spec's token list does not name: text on a selected button, display font weight, and heading capitals | **Decided 17 Nov:** added as "extras" in each skin file. The spec is updated |
| 28 | Who writes the starter library of about 40 exercises with alternates, and the starter work and rest seconds? | **Decided 17 Nov:** a project task in the development work. The coding agent drafts the list in Phase 1 for Nate to review. The spec's roadmap is updated **Later, 17 Nov:** an outside coach reviewed the draft and expanded it to 227 exercises. Nate approved that for every account, with 14 rest times made consistent with the default rule and no change to the coach's muscle groups |
| 29 | The coach cannot see cardio, and cannot list its own past proposals. Neither has a tool | **Decided 17 Nov:** add both. Two new read tools, `list_cardio` and `list_proposals`, with contracts in Section 3. The connector now has nineteen tools: fourteen read and five propose. The spec and the coach instructions are updated |
| 30 | Can a user have two sessions active at once, for example on two devices? | **Decided 17 Nov:** no. Starting a second offers to resume or finish the first. The spec is updated |
| 31 | May a small sign-in proof for the connector be done at the start of Phase 1, ahead of the Phase 4 connector work? | **Decided 16 Nov:** yes, as a throwaway proof like Phase 0. The spec's roadmap is updated |
| 32 | Full data export: what format? | **Decided 17 Nov:** one file a spreadsheet can open per kind of record, in a zip, plus one complete file for moving to another tool. The spec is updated |
| 33 | Weekly email: is it sent in a week with no sessions? What does the partner see? | **No longer applies.** Decided 16 Nov: the summary is read by the coach through `get_weekly_summary`. The emailed summary and accountability partner are deferred |
| 34 | If someone loses access to their email, or every device holding their passkey, there is no self-service way back into the account | **Decided 16 Nov:** an admin resets the account and sends ready-to-paste reset instructions from their own email |
| 35 | Should the app send any email at all? Sign-in is the only remaining reason for an email service and domain (Decisions, row H) | **Decided 16 Nov:** passkey sign-in first, no email sent by the app. Tested in the early proof. If it fails, sign in by emailed link and code, with an email service |
| 36 | Backups on the free Supabase plan. As I understand it, the free plan keeps no automatic backups, so a mistake or a fault could lose history | **Decided 17 Nov:** start on the free plan. Before friends join, either move to the paid plan or add a scheduled backup. Each user's own export button is available from Phase 5. The spec's roadmap is updated. **5 Dec:** the scheduled backup, free (Section 13, stage 6A) |
| 37 | What is the app's permanent web address? Passkeys and each friend's coach connection are tied to the address, so changing it later means everyone sets up again | **Decided 17 Nov:** use Vercel's free address for building and testing. Choose the permanent address before the first friend is invited. The spec's roadmap is updated |
| 38 | May an admin remove another person's account, and does the 14-day grace period apply? | **Decided 16 and 17 Nov:** admins can create, delete, deactivate, reactivate and reset accounts (16 Nov). An admin's delete keeps the 14-day grace period, during which an admin can undo it (17 Nov). The spec is updated |
| 39 | New, 17 Nov. A superset's design is always even (question 10), but two things can still make it uneven during a live session: switching one member's set to a warm-up adds a set for that member only (spec Section 2), and the user can skip one member's remaining sets. What happens then? | **Decided 17 Nov: does not apply.** Nate: sets remain aligned with all exercises in a superset. Switching a set to a warm-up inside a superset is a paired effect: that round becomes a warm-up for every member, and each member gains one working set, so the budget grows by one round. Switching back undoes it for all members, if the added sets are not logged. The spec is updated. Accepted with the design's approval on 17 Nov: Skip inside a superset skips the whole superset's remaining rounds; one member can be swapped for another exercise but not skipped by itself. Finishing a workout part-way through a round can leave logged sets uneven. That is a record of what happened, not a plan |
| 40 | New rule from Nate, 17 Nov: the spec never said how many exercises a superset can hold | **Decided 17 Nov:** two or three. A superset letter used by one item, or by four or more, is refused in the planner and returned to the coach as an error. The spec and the coach instructions are updated |
| 41 | New feature request from Nate, 17 Nov: "sometimes equipment needed for a superset is blocked or utilized, need the ability to break a superset into individual exercises while preserving set / rep / weight as defined" | **Decided 17 Nov** (Nate: "break all three, assumptions accepted"): during a workout, the user can break a superset into individual exercises, and each keeps its sets, reps and weight as defined. A break splits every member apart, including in a superset of three; pulling one out and keeping a pair is not offered. It is done on the phone during a session and applies to that session only; the library workout and the campaign are not changed. After the break each exercise has its own clock and its own budget (the single-exercise formula on its sets left), and rest follows every set, using that exercise's own rest. It can be done part-way through: sets already logged stay, and only the sets left are done individually. It can be undone until a set is logged after the break. The coach can propose the same break as a today-only change, with a new `break_superset` action in `propose_today_change`. It is reached from the superset label on the active workout screen and from the superset's rows in the tray, and is new, not in the prototype. **This design's own choices, accepted with the design's approval on 17 Nov:** (a) the shared clock's time so far stays with the superset and counts toward efficiency for the sets logged before the break; (b) the exercises keep the superset's place in the order, one after another, and can be reordered in the tray; (c) once broken, the paired warm-up and equal-sets rules no longer apply to them; (d) a coach's break accepted mid-session is applied inside that session without starting a new one, and one accepted before the session starts is held in today's prepared plan; (e) on undo, any time on the new exercises' clocks goes back to the superset's clock. The spec and the coach instructions are updated |

### C. Facts to confirm with a small test

I did not check these against current documentation in this sitting. Each is confirmed in Phase 1 before anything is built on it.

| Fact relied on | If it turns out false |
|---|---|
| Supabase's sign-in can act as the sign-in for the connector, and ChatGPT and Claude accept it | Use a sign-in company (WorkOS or Stytch), or a small sign-in server in the app |
| A coach pass can be told apart from an app sign-in inside the database, so the database can refuse coach writes | Enforce the same limit in one guarded module of the connector, with tests |
| Supabase's sign-in supports passkeys | Add them with a small standard library, or move passkeys to Phase 5 |
| Supabase's scheduler can run every few seconds | Use a delayed-message service (one more account), or accept alerts up to a minute late. **Confirmed 17 Nov 2026:** a rest alert reached Nate's iPhone 0.0 seconds late |
| Web Push reaches an iPhone home-screen app from iOS 16.4 | No fallback on the web. Rest alerts would be foreground only until the native app. **Confirmed on Nate's iPhone, 17 Nov 2026** (10E, point 10) |
| Screen Wake Lock works in a home-screen app from iOS 18.4 | A known workaround, a silent looping video. Tested before use. **Confirmed on Nate's iPhone, 17 Nov 2026** |
| A web app's sound can mix with music without interrupting it | The rest sound becomes optional and off by default. **Confirmed on Nate's iPhone, 17 Nov 2026, with the iPhone off silent.** On silent it is muted; playing on silent stops the music (10E, point 10) |
| The home-screen app keeps its stored data indefinitely | The app warns when unsent sets exist and syncs more eagerly |
| The Vercel and Supabase free tiers fit this use | Paid tiers |
| A coach app's scheduled tasks can call a custom connector, so the weekly summary can arrive without being asked for | The user asks their coach for the week's summary by hand. Nate plans a scheduled task on the LLM side, or his Dot agent, which he has shown can call the connector. A ChatGPT scheduled task is not tested yet; Nate expects it to work (20 Nov) |
| A passkey can be the only sign-in method with Supabase, and works in the iPhone home-screen app and on the coach-connection page | Sign in by emailed code, which needs an email service and a domain |
| ChatGPT and Claude give their model the connector's own instructions (added 24 Nov, Section 3) | The tool descriptions and the pasted coach instructions carry the brief, as they do anyway. **Claude Code: confirmed 27 Nov 2026** (the coach eval agent pass). ChatGPT and the Claude app not yet checked |
| An agent session can add the connector as a coach connection, for the agent pass of the coach evals (added 24 Nov, Section 9) | The agent pass runs in Claude on the web with Nate signed in, or Nate runs more of the scenarios himself. **Confirmed 27 Nov 2026:** a Claude Code session in the desktop app, with the connector signed in to the eval account, ran E9, E15, E16 and E18 (`tests/coach-evals/results/`) |

### E. Phase 1 findings (17 November 2026)

Added during Phase 1 on Opus 5.5 at high effort. The sign-in proof's research was done by an Opus 5.5 high-effort helper, as `docs/MODEL_AND_EFFORT.md` asks for hard spots. Sources are listed in the proof's README, removed with the proof in stage 4B and kept in the repository's history: [`proofs/connector-signin/README.md`](https://github.com/trantelica/chalk-and-iron/blob/0852e08/proofs/connector-signin/README.md).

**Proof result, 17 November 2026.** Nate ran the proof. Passkey-only sign-in worked on the iPhone, in Safari and in the home-screen app, with no email sent. ChatGPT (web, a project, the iPhone app, the Codex and Dot agents) and Claude (web, a Project, the iPhone app) both connected through Supabase's OAuth server and read as coach passes. Disconnect stopped both at once. On 20 Nov a ChatGPT coach pass had renewed itself, days after connecting, with no new sign-in (proof check 16). The design's first choices stand: Supabase for app sign-in and coach sign-in, and passkeys with no email. The fallbacks in 10C are not needed. Details are in [the proof's README](https://github.com/trantelica/chalk-and-iron/blob/0852e08/proofs/connector-signin/README.md) (in the repository's history).

What the research found, against the facts in 10C:

| Fact from 10C | What Phase 1 found |
|---|---|
| Supabase's sign-in can act as the sign-in for the connector | Yes, in beta: an OAuth 2.1 server with PKCE and dynamic client registration, and a consent page we host at `/oauth/consent`. Confirmed by the proof on 17 Nov, for ChatGPT and Claude |
| A coach pass can be told apart inside the database | Yes: a coach pass carries a `client_id` claim. The database rules use it in one function, `app.is_coach()` |
| Supabase's sign-in supports passkeys | Yes, natively, in beta. The app uses them, so it has no passkey table of its own and no extra passkey library |
| A passkey can be the only sign-in method | Yes, with one server step: a passkey can be added only to an existing, signed-in person, so opening an invite or reset link creates the sign-in record, signs the person in once with a one-time token that is never emailed, and then creates the passkey. Confirmed by the proof on 17 Nov, on the iPhone in Safari and in the home-screen app |

Points that differ from or add to this design. Each is recorded here for Nate, not decided by the build:

1. Section 4 says the connector supports "both common ways" for a coach app to register itself. Supabase supports only one (dynamic client registration). Claude's connector setting must be "Register automatically".
2. Supabase does not name the connector in a coach pass's audience, as MCP asks. The connector makes up for it by accepting passes only from this Supabase project and checking each with Supabase on every call. Phase 4 keeps both checks.
3. "Disconnecting cancels the pass at once" holds only because of that per-call check. A pass checked locally would stay valid until it expires, about an hour. Confirmed by the proof on 17 Nov: with the per-call check, Disconnect stopped ChatGPT and Claude at once. Phase 4 keeps the per-call check.
4. The Supabase project needs the newer signing keys (ECC P-256), so the connector can check passes. This is a setup step in `docs/SETUP.md`.
5. A reset also removes the person's old passkeys, through Supabase's admin tools (`src/server/accounts.ts`). **Changed by Nate on 17 Nov, after testing on his real account:** all of this happens when the admin makes the reset link, not when the link is opened, because a reset means the old sign-in can no longer be trusted. As a second lock, each profile records when its sign-ins were cut off, and the database refuses any pass issued before that moment, from the app or a coach (`supabase/migrations/20261117000400_reset_cuts_off_at_once.sql`). Nate's retest found that the database cannot delete Supabase's long-lived renewal tokens, so a signed-in device fetched a fresh pass after the reset and got past that date check. So the server also blocks the account in Supabase's sign-in service from the moment the reset is made, the same block deactivation uses, and lifts it when the link is opened. While blocked, no device can fetch a fresh pass or sign in. A second retest found that an Admin page still running older app code could ask the database for a reset directly, skipping the server's steps. So a reset can now only be made through the app's server: the database refuses one asked for from a page (`supabase/migrations/20261117000500_reset_only_through_server.sql`). The server checks that the person asking is an admin, then always blocks sign-in, removes the old passkeys, checks both worked, and logs a line, reporting any failure to the admin.
6. **For Nate:** a passkey belongs to one web address. Question 37 chose the permanent address "before the first friend is invited". It needs choosing before Nate makes his own real passkey, or his passkey and coach connection must be redone after the change. **Decided 17 Nov:** Nate chose `https://chalkandiron.vercel.app` as the permanent address. He first picked `https://chalkandiron-trantelica.vercel.app`, because the short one looked taken, but it turned out to be his own project's address. Both accounts moved to new passkeys on the short address the same day, and the long one forwards to it.
7. Vercel's preview Deployment Protection blocks ChatGPT, Claude and passkeys, so it is off for the proof project.
8. Both Supabase features are in beta, and the passkey interface may change without notice. The fallbacks in 10C stand: a passkey library (SimpleWebAuthn) with the same one-time-token step, or a sign-in company.

9. **Starter library version 2 (17 Nov).** An outside coach reviewed the 42-exercise draft and returned 227, with every swap itself a starter exercise. Nate approved it for every account. The coding agent made 14 rest times consistent with the default rule and, at Nate's direction, changed no muscle group or focus. Accounts made with version 1 are updated by `supabase/migrations/20261117000600_starter_library_v2.sql`. It applies the coach's edits to the first 42 only where a detail is still as the app first set it, adds the new exercises except any name the account already has (archived ones included), and links each swap to the exercise of that name. It deletes nothing and is safe to run more than once. Each edit raises the exercise's version, as any edit does. **For Nate, before Phase 2 builds records and totals:** the coach's notes set four logging conventions that the weight-and-reps rules do not yet allow for. (a) Assisted machines log the assistance, so a lower number is the better set, and records, the seeded weight and volume would read the wrong way round. (b) Sleds count one fixed-distance trip as one rep, with distance only in the note. (c) Bands log a nominal resistance in pounds. (d) Dumbbell lifts log pounds per dumbbell and one-sided lifts log reps per side, so volume counts one dumbbell and one side. **Decided by Nate on 17 Nov:** (a) assisted machines get an assisted flag: less assistance is better, records are the least assistance for that many reps or more, there is no estimated one-rep max, and volume is total reps. (b) Sleds need no special rule: a sled is a lift over a longer distance, one trip is one rep. (c) Bands are bodyweight exercises, because band resistance is not standardized or labeled. (d) Dumbbells are logged and recorded per single dumbbell; records, the seeded weight and the graph's bars use that number. Each exercise carries a load count (1, 2 or 4) so that volume is the total weight moved. Nate confirmed later on 17 Nov that the per-side rule applies to every single-side exercise, not only dumbbells. **Bands done in Phase 1** (17 Nov): the 14 band exercises are bodyweight in `data/starter-library.json`, and `supabase/migrations/20261117000700_bands_are_bodyweight.sql` switches them in existing accounts. It leaves alone any band exercise that already has a logged set. **Built at the start of Phase 2 (17 Nov):** the `assisted` and `load_count` fields (Section 2), set for the two assisted machines and for each dumbbell or single-side exercise, in every account and in the data file (point 10). The coding agent proposed each starter exercise's load count, and Nate approved them all on 17 Nov.

10. **Phase 1 review (17 Nov), on Opus 5.5 at high effort, and what Phase 2 found and decided.** This point keeps the findings and decisions only. Who did what, and when, is in `docs/LOG.md`. All 109 tests passed at the review, and the type check and build were clean. The review found:
    - **A reset may not stay shut after its link is opened.** The database cannot remove Supabase's renewal tokens (point 5), and opening the link lifts the sign-in block. An old device, or a connected coach, still holding a renewal token could then get back in without a passkey.
    - **The 14-day account clean-up had never run on real Supabase.** It deletes from Supabase's own sign-in table, which might be refused for the same reason as the renewal tokens.
    - **Decided by Nate on 17 Nov:** these two affect access only, so they did not block Phase 1. They were the first task of Phase 2, and must be in and tested before the first friend is invited (spec Section 7, Phase 6). Both are now done (below).
    - **The testing gap.** Both slipped through because the database tests run on a stand-in for Supabase whose sign-in tables allow what real Supabase refuses. Approved by Nate on 17 Nov: run the database and account tests against Supabase's own local version, in GitHub's test runs too; add account tests that hold a renewal token through a reset and that run the clean-up; and test passkey steps with the test browser's built-in stand-in passkey. What only an iPhone can show stays on Nate's checklist in `docs/SETUP.md`. If a beta feature is missing from Supabase's local version, those tests run against a separate test project.
    - **The three iPhone checks** in spec Section 7 (notifications, server-sent rest alerts, screen wake) each needed later screens. Approved by Nate on 17 Nov: a small throwaway test page at the start of Phase 2, before the timers were built on them.
    - **Safe area.** The header sat partly behind the iPhone's camera cut-out, because the app asks the iPhone to draw to the screen's edges (`viewportFit: 'cover'` and a see-through status bar in `src/app/layout.tsx`) and the page left no room for them. Every page now leaves room for the clock, the camera cut-out and the home bar (`src/styles/globals.css`).
    - **What the Phase 2 opening built and found.**
      - **Tests against Supabase's own local version** run in GitHub's test runs, as jobs beside the quick tests (Nate chose GitHub only: nothing is installed on his Mac; since 31 Dec 2026 the browser tests run in four groups side by side). They hold real renewal tokens, from a second device and from a coach app connected the way ChatGPT and Claude connect. The passkey steps run in a test browser with its stand-in passkey: register, sign in, and a reset that refuses the old passkey and makes a new one.
      - **What the local version showed.** A device blocked during a reset renewed its sign-in as soon as the block was lifted, as the review feared. Supabase's own "sign out everywhere" ended every device and coach app for good. A renewed pass keeps the moment its sign-in began (the `amr` claim), and so does a coach pass. One difference from the live project: the local version lets the database change Supabase's sign-in tables, which the live project was thought to refuse (point 5). So the local tests cannot settle the clean-up on the live project; a one-line check in `docs/SETUP.md` does.
      - **A reset stays shut.** The server signs the person out everywhere, through Supabase's own sign-out, when the link is made and again when it is opened, just after lifting the block (`src/server/accounts.ts`). That needs a sign-in of the person's own, so the server makes a one-time one, which sends no email and ends with the rest. As a second lock, the database refuses any pass whose sign-in began before the reset, however recently it was renewed (`supabase/migrations/20261117000900_reset_stays_shut.sql`). Passes record times to the whole second, so the cut-off is the start of the next whole second after the reset, and opening the link no longer moves it later (sign-in is blocked until then, so nothing new can appear in between). The review's suggested fix, "sign out others" from the browser after the new passkey is made, was not used: it would rest on the browser running current code, the weakness point 5 already closed for making a reset. A deactivated account cannot be given the one-time sign-in, so for it the database lock does the work.
      - **The 14-day clean-up** works on the local version, run as the scheduler runs it. **On the live project, Nate's check on 17 Nov showed the database is allowed to remove rows from `auth.users`, `auth.sessions` and `auth.refresh_tokens`**, as the scheduler's job needs. So the clean-up stays in the database, as designed. The first real clean-up of a deleted account is its final proof.
      - **Point 5 needs a second look.** It says the live database cannot delete Supabase's renewal tokens. The check shows it has that permission, so the Phase 1 retest failure probably had another cause (most likely the older Admin page that skipped the server's steps, the cause point 5 found next). The reset no longer depends on it either way: Supabase's own sign-out and the database's sign-in-time lock do the work.
      - **Assisted machines and load counts** (point 9) are in the database and the data file (`supabase/migrations/20261117000800_assisted_and_load_count.sql`). **Nate approved every starter exercise's load count on 17 Nov** (`docs/STARTER_LIBRARY.md`), including the one beyond his rule: two cable handles on two weight stacks count 2, like a pair of dumbbells.
      - **The throwaway iPhone test page** (`/app/lab`, `supabase/migrations/20261117001000_iphone_test_page.sql`) tested notifications, the rest alert sent by the server while the app is in the background, screen wake, and the rest sound with music. It added the web app manifest, which an iPhone needs before a home-screen app may get notifications. It was removed on 19 Nov once the real rest alert worked, with its tables, helper and 5-second job (`supabase/migrations/20261119000200_swap_new_exercise_and_remove_test_page.sql`). The web app manifest and pg_net stay, because the real app uses them.
      - **iPhone results (17 Nov).** Notifications work, but a Focus mode holds them back: setup should tell the user how to let Chalk and Iron through. The server-sent rest alert arrived 0.0 seconds late; with a paired Apple Watch worn, a locked phone sends it to the watch, and with another app on screen it shows as a banner on the phone, as an iPhone does for every notification. The screen stays awake, so the silent-video fallback in 10C is not needed. The rest sound: "mix with music" plays over music with the iPhone off silent, including 20 seconds after the tap (so the tap on Log set is enough to unlock the real rest sound), and is muted on silent. Every way a web app can play on silent stops the music, and does not bring it back afterwards. A native app can do better (it asks the iPhone to mix in a way the web cannot).
      - **Decided by Nate on 17 Nov:** the rest sound uses "mix with music" only. It follows silent mode: on silent there is no sound and the banner carries the alert. It never stops music.
    - **Saving, offline sending and crash-safe sessions (18 Nov, an Opus 5.5 high-effort helper).** Workouts and every set are saved to the account through an outbox that survives closing the app and losing the connection, and a set sent twice is saved once (Section 6, "How it is built"). Records are worked out by the database from the sets and again on every edit or delete. "Last time", seeded weights, the graph and record checks come from the account's history. The lb/kg switch and the note are saved to the account, offline too. The real rest alert follows the rest timer (Section 7). A workout finishes itself after 30 minutes with nothing done, on the phone and on the server, and a finished one reopens within 48 hours. Migrations: `…1100_saving_and_offline.sql` and `…1200_rest_alert_and_auto_finish_schedules.sql`. The design's own choices made on the way are listed in Section 5 ("Built in Phase 2"), Section 1 (storage) and Section 7 (late banner).
    - **Fixes from Nate's first iPhone look (19 Nov).** Boxes use 16 px text and the page sets a maximum zoom of 1, so the iPhone no longer zooms in when a box is tapped. The home screen's button reads **Resume** and the workout's name while one is running, otherwise **Start a workout**. Each set row has a visible "⋯" button that opens set details (press and hold still works). The graph labels both scales with their units, and its volume is shown in the exercise's own unit (since 18 Dec in the account's Show weights in unit; spec Rule 4 reworded on 20 Dec).
    - **Nate's decisions (19 Nov).** (1) **+ Set** beside Skip rest, and the keyboard layout of sketch 3: while a weight or reps box has the keyboard, only the exercise name, a slim clock-and-rest line, the current set, the boxes and Log set show, and the boxes move up under the current set so the keyboard never covers Log set. An iPhone scrolls down to the tapped box before the screen shrinks, so the page is held at the top while the keyboard is up. Nate's rule: if this does not work on the iPhone, the typing layout is removed and the screen goes back to how it was. (2) **Pause**, in the tray: it stops the workout clock and the open exercise's clock and ends any rest and its alert; Resume carries on and paused time is never counted; a paused workout finishes itself after 2 hours paused, not 30 minutes. In the account a paused workout is an active session whose workout clock is stopped (`clock_running_since` empty), so no new column is needed; `supabase/migrations/20261119000100_paused_workouts.sql` gives the server's auto-finish the 2-hour rule. (3) **Sets and rest in the tray**, for today's session only: add a set, remove a set not yet logged (never below one or below what is logged), rest in 15-second steps from 0 to 10 minutes; in a superset they change every member. They change only the session snapshot (`session_exercises.planned_set_types` and `planned_rest_seconds`), never the library, the campaign or other days; a database test checks this. Own choice: on an exercise made by breaking a superset, the budget is worked out again by the one-exercise formula, which is what the break used. (4) **Cardio inside a workout, option A**, with a heart symbol on cardio exercises, and (5) **the daily workout reminder** are recorded in the spec for Phase 5. (6) **Deleting a set does not add a fresh one**, and in a superset it deletes the whole round for every member (Section 6's note on deleting a set). (7) Taking a superset apart from the tray is Break superset (question 41). (8) The "screen colors" Nate expected are the alternate skins and accent colors, in Phase 5 with the Settings screen. Close in the tray, Swap and Stats reads "Return to workout".
    - **Superset box and bracket (Nate, 19 Nov).** While a superset is in play, the exercise panel at the top of the workout (superset label, name, partner and Break superset) sits in a box drawn in the accent color (`.superset-box`, theme tokens only). Its height is unchanged, so nothing below moves. A bracket in the accent color on the left (`.ss-pair`) joins the exercise name to the partner line; it is hidden while typing, when the partner line is hidden too.
    - **The rest of Phase 2 (19 Nov).** One migration, `supabase/migrations/20261119000200_swap_new_exercise_and_remove_test_page.sql`, which must run **before** the app code that uses it (`docs/SETUP.md` step O), because the new app sends a kind of change the account must already know. (1) **The throwaway iPhone test page is removed** (above). (2) **A swap part-way through an exercise.** The rule follows spec Section 10: a change to a running workout applies to sets not yet logged, so the sets logged stay with the exercise they were done on and only the sets left move to the new one. This design's own choices: the new exercise comes right after the original and waits for **Start exercise**, since setting up the new equipment is not counted; it uses its own rest, except in a superset, where the round's rest stays; in a superset the swap waits for the end of a round, and is stored the way a break is stored (the superset as it was keeps its time and budget for the rounds done, the exercise swapped out stays in the workout as done, and the superset carries on with the new member in its place, each member remembering the sets it had before, `session_exercises.sets_before_break`); a swap ends Undo break; it can still be broken apart afterwards; a done or skipped exercise has nothing to swap. (3) **A swap to an alternate not yet in the library.** It joins the library at once with the details question 16 sets out, then the one-tap confirm shows them, with an equipment picker, and **Confirm details** (or **Not now**). Own choices: the new exercise is not assisted and has a load count of 1; if two phones made it at once, the second keeps its own id under the name with " (2)" added, so no set is lost; the original's stored alternate is not linked to it, so a swap never edits the original exercise or makes a proposal about it out of date, and the phone finds the alternate by name; an archived exercise of the same name is not brought back (the phone does not see archived exercises; merging is a later enhancement). (4) **The Home screen's Today panel** (spec Section 5, `src/rules/today.ts`): today's workout from a plan sent to the phone for today, otherwise the active campaign's day with its overrides; its Start button opens the workout screen, which starts it once; **Resume** while a workout runs; **Done today** once it is finished; **Start another workout**; the campaign week Monday to Sunday with Done, Missed, Today, upcoming and Rest; and the number of coach proposals waiting (the inbox itself comes with the coach, Phase 4). A workout started from it is saved as that campaign day (`sessions.source_kind` 'campaign_day'), and a sent plan is marked used. Own choices: missed days are not offered on Home (the coach sees them through `get_today`); with no campaign the panel says so. Until the planner and the coach exist, nothing fills it, so it shows "No workout planned for today".
    - **Swap from the whole library (Nate, 19 Nov).** Under the three alternates, the Swap sheet searches the library, and any exercise found can be picked, with the same rules as an alternate (before or part-way through, in a superset at the end of a round). No database change.
    - **Phase 2 review (20 Nov), a fresh Opus 5.5 session at high effort.** Solid: the part-way swap in a superset (per-member `Block.bases`, saved in `session_exercises.sets_before_break`) and its round trip through the account, the copy of `app.apply_one_change` in migration `…19000200` (faithful: only the today-plan line and the two new kinds were added), per-person isolation on every new path, and the outbox's exactly-once sending. **Found, and fixed at Nate's choice** (tests in `tests/rules/phase2-review.test.ts` and `tests/db/swap.test.ts`; no database change): (1) Skip on an exercise part-way through left its done sets out of "sets done" and efficiency. Now they count as normal, and only the sets left are left out; the exercise still shows Skipped, with its sets (spec Section 10; Nate, 20 Nov). (2) Undo break added the clock time of any superset broken or swapped earlier in the workout to that superset, and counted the time between the break and the undo twice; it also undid what had happened to other exercises since the break and dropped an exercise added since. Now it changes back only the superset it broke and the blocks that break made. (3) Moving an exercise in the tray after a break or a superset swap could trade places with a hidden block, so the first tap did nothing; with no connection, two swaps or breaks in a row and a move up could put a block ahead of the one it was made from, which the account refused, and later sets were not saved. Now a move passes over hidden blocks, and each hidden block is kept just before the first block made from it. (4) A warm-up switch did not grow the budget of an exercise made by a break, or of any broken-out or swapped block after resuming on another device. Now only a closed block keeps a fixed budget; every other block's budget follows its sets. (5) A workout that finished itself while paused reopened looking paused with its clock running. Finishing now clears the pause. (6) + Set and the warm-up switch had no limit, but the account keeps at most 24 sets an exercise and refused the whole workout past that. Both stop at 24. (7) After a part-way swap in a superset, the Delete confirmation for a set from before the swap said the round would be removed from every exercise, though only that exercise's set is removed. It now says so.
    - **Warm-up in the set details sheet (Nate, 20 Nov; no database change).** Choosing Warm-up in the sheet only changed the label on one exercise, while tapping the row added a working set and grew the budget. Nate decided the two must be the same. `setDetails` in `src/rules/session.ts` sends any move into or out of warm-up through `toggleSet`, so the rule lives in one place: it adds or removes the set, switches the whole round in a superset, keeps the break and part-way-swap rules and the 24-set limit, and grows or shrinks the budget. If the change is refused (at 24 sets), the set keeps its type. Drop set and RPE stay label-only; warm-up to drop set first undoes the warm-up, then sets the label. The **⋯** button stays. Tests: `tests/rules/warmup-sheet.test.ts`.

Choices the build made within the design:

- Deactivating an account blocks it twice: the database shows it nothing (including its coach), and the server also blocks sign-in in Supabase.
- An invite or reset link carries its secret after "#", so opening the link never sends the secret to the server or its logs.
- The first admin is made by a one-time invite (`scripts/bootstrap-admin.mjs`) that works only while the app has no accounts.
- The tests run on a local in-memory Postgres with a small stand-in for Supabase's sign-in schema (`tests/db/`), because there was no Supabase project when Phase 1 began. The same migrations then run on the real project. The Phase 1 review found this stand-in too lenient (point 10).

### D. Carried from the kickoff brief

The items still open (the Coach button opening a ChatGPT project, default work and rest seconds with no researched source, the parked coach instructions) are kept in `docs/NEXT.md`, under Open items. Answered: Claude works as a coach through the same connector (17 Nov, the sign-in proof), on the web, in a Project and in the iPhone app.

---

## 11. Phase 4: stages of work (24 Nov 2026)

**In short:** Phase 4 is built in eight stages, one pull request each, in this order. Each ends with its tests passing and, where it says so, a check by Nate on the live app (steps added to `docs/SETUP.md` as each stage is built). Stages 4C and 4D touch different files and can run side by side. The model for each follows `docs/MODEL_AND_EFFORT.md`, Phase 4.

| Stage | Model | What it builds | Done when | Nate's part |
|---|---|---|---|---|
| 4A. Data and the lock | Opus 5.5, high | The new fields and table: the coach intake, `decline_reason`, `weekly_checkins` with `record_weekly_checkin`. The database refuses every coach write except adding proposals and their targets and recording a check-in. How the eval data is loaded | The database and isolation tests pass for every new field and table, on Supabase's own local version too | Runs the SQL step on the live project |
| 4B. Connector core | Opus 5.5, high | The real connector at its permanent link, with the proof's sign-in kept (a per-call check, passes only from this project). The error shape, size limits, too-many-requests, the one-minute repeat guard, the call log. The connector's instructions. The first read tools: `get_profile`, `list_gyms`, `get_vocabulary`. Deletes `phase0/` and `proofs/connector-signin/` | Connector, isolation and sign-in tests pass | Connects ChatGPT and Claude to the real link and asks each "who am I?" |
| 4C. The other read tools | Sonnet 5.5, medium | The other eleven read tools, including the weekly summary with check-in recording, `list_proposals` with decline reasons, and `list_cardio` | Contract and isolation tests pass for every read tool; agent pass on E9, E15, E16 and E18 | None |
| 4D. Accept and Decline | Opus 5.5, high | The payload for each kind of proposal. Accept for all five kinds, all or nothing: targets and out of date, bundled new exercises and workouts, a change to today inside a running workout or in today's plan (including breaking a superset), a new campaign as a draft, profile and gym. Decline with its reason. The 3:00 am expiry | Database tests pass for every Accept and Decline test in spec Section 8, including a phone that was offline | Runs the SQL step (AM) |
| 4E. Propose tools | Sonnet 5.5, medium | The five propose tools: every check, errors written to the coach, tool descriptions from the brief, and the description code check | Every validation test passes; agent pass on E3, E4, E5, E17 and E19 | None |
| 4F. The inbox | Sonnet 5.5, medium | The coach's cards on the phone and on the planner's new Proposals screen (with room for a full campaign), the Coach button's count, the banner after Accept, Decline with its optional reason, out-of-date and expired cards shown | Browser tests pass | Accepts and declines a coach card on the iPhone and in the planner |
| 4G. Coach setup, Profile and gyms | Sonnet 5.5, medium | Coach setup in order: intake, ChatGPT and Claude steps with screenshots, the instructions to copy, the connection test, "let's get started". The coach link and connected coach apps with Disconnect. Profile and gyms with the intake's answers | Browser tests pass | Completes Coach setup on the eval account using only the page |
| 4H. Home and the full eval | Sonnet 5.5, medium | Home's last-week note and check-in marks with the count. The coach instructions brought in line with the brief and the final tool names (Nate's own revision of the wording still waits for real use). The full agent pass | Every Phase 4 acceptance test passes; the agent pass passes E1 to E19 | Runs the client pass |
| Review | Opus 5.5, high, fresh | The phase review, as for every phase. Fixes after it are checked by a fresh Opus 5.5 high session unless Nate waives it | The review's points are settled | Accepts Phase 4 |

## 12. Phase 5: stages of work (30 Nov 2026)

**In short:** Phase 5 ("reach", spec Section 7) is built in seven stages, one pull request each. Nate agreed the outline on 30 Nov: an Opus opening session that clears what Phase 4 left and lays the data for cardio and notifications, then Sonnet for the screens. Nate answered the nine Phase 5 product questions the same day; the rules are in `docs/SPEC.md` (Section 2, "Records, stats and graph" and "Other"; Section 4, "Coach intake"; Section 5, Settings), and the rows below follow them. The model for each follows `docs/MODEL_AND_EFFORT.md`, Phase 5.

What already exists, so is not rebuilt: rest alerts in the background (Phase 2, Section 7), the `push_subscriptions` table and the push route, `cardio_logs` and `list_cardio`, the three skin files with accents and backgrounds in `tokens/`, the `skin`, `accent`, `background` and `skins_available` fields on `profiles`, and the workout summary, shown in the user's own skin.

| Stage | Model | What it builds | Done when | Nate's part |
|---|---|---|---|---|
| 5A. Phase 4 carry-overs | Opus 5.5, high | A coach's card and its targets saved in one guarded database step (closes "the card and its targets are two steps", Section 3; Nate, 30 Nov: fold it in here rather than wait for Phase 6). Accept refuses an equipment item that is not text, an exercise archived since the card was made, and a campaign day put onto a workout archived since the card was made. The whole-list gym `equipment` path removed from `app.accept_profile` (pre-release rule). The two wording points: the instructions' line "If I decline one of your cards" (version 8) and one sentence in `campaign_design` saying the pace rule decides when to add weight | Database and connector tests pass, including a card that can never be left without its targets | Runs one SQL step; pastes the version 8 instructions into both coach projects |
| 5B. Cardio data (**built 2 Dec**, migration `20261202000200_cardio.sql`; see Section 2, "Cardio") | Opus 5.5, high | How a cardio exercise is marked (heart symbol), the thirteen starter cardio exercises added to every account, alternates optional for cardio. A cardio row inside a workout: planned minutes with optional distance and calories, logged the same way, its time budget the minutes, counted in efficiency, kept out of weight volume. Calories on `cardio_logs`; a cardio row logged in a workout is also a cardio entry, marked as from a workout. Cardio records: longest time, distance and calories per exercise. The intake's new cardio question on `coach_profiles`. The coach: reads cardio rows and records (`list_cardio`, `get_weekly_summary`, `get_exercise_history`, `get_records`), proposes cardio rows and cardio exercises, guides updated, one new eval drafted for Nate | Database, isolation and connector tests pass | Approves the new eval's wording; runs one SQL step |
| 5C. Notifications, the server side | Opus 5.5, high (a hard spot) | Three switches saved on the account (rest alerts, coach cards, daily reminder), applied to every phone with a push subscription; rest alerts keep working as now. A coach-card notification when a card is added (its title; opens the Coach screen), through the existing push route. The daily reminder: off by default, time starting at 7:00 am, a scheduled job that sends "Today: <workout>" in the user's own time zone, only on a day with a planned workout not yet started; opens Home. **As built (2 Dec):** Section 7, "Notifications"; the settings API for 5E is `get_notification_settings` and `set_notification_settings` (`src/lib/notification-settings.ts`) | Tests pass for the reminder's timing across time zones, none on a rest day or a started day, and each switch | Runs one SQL step |
| 5D. Cardio screens | Sonnet 5.5, medium | The phone's Cardio entry screen (type, duration, distance, notes, recent entries); cardio rows in the workout screen and the tray; the heart symbol wherever exercises are listed; cardio exercises in the planner's Library and History | Browser tests pass | Logs a cardio entry and a workout with a cardio row on the iPhone |
| 5E. Settings, skins and backgrounds | Sonnet 5.5, medium | One Settings page (spec Section 5), opened from the phone and the planner's Menu: skin, accent and background, totals unit, the three notification switches and the reminder time, coach link, sign out. Arcade and Liquid Color usable everywhere; Steel plate and Chalkboard as pre-rendered images. The intake's cardio question on Coach setup and Profile | Browser tests pass, including the Theming acceptance test that switching skins moves nothing on the active workout screen | Switches skins and notifications on the iPhone, and receives a reminder |
| 5F. Celebrations | Sonnet 5.5, medium | The chalk-smoke cloud on a logged set, the crack-and-shake record card in Arcade with six distinct looks, the finished-workout summary in the user's own skin, never the same twice in a row, never blocking input, and the reduced-motion forms (spec Section 6) | Browser tests pass, including the reduced-motion acceptance test | Logs sets and a record on the iPhone |
| 5G. Export | Sonnet 5.5, medium | The export on Account and when deleting an account: a zip with one spreadsheet file per kind of record, plus one complete file (question 32), cardio included | A test exports an account and reads every file back | Downloads his export on the Mac |
| Review | Opus 5.5, high, fresh | The phase review, as for every phase. Fixes after it are checked by a fresh Opus 5.5 high session unless Nate waives it | The review's points are settled | Accepts Phase 5 |

**Order.** 5A first. 5B and 5C touch different tables and can run side by side after it. 5D follows 5B; 5E follows 5C (its switches need 5C's settings). 5F needs nothing new and can run any time after 5A. 5G goes last among the builds, so the export holds cardio and every new field.

**Stage 5B as built (2 Dec).** `exercises.is_cardio`; cardio columns on `workout_items`, `campaign_day_overrides`, `session_exercises` and `set_logs`; `cardio_logs` with `exercise_id`, `calories` and `record_types`; the view `cardio_entries` (one list); cardio records; `coach_profiles.cardio_plan`; the starter library version 3. The rules are in `src/rules/cardio.ts` and the cardio parts of `session.ts`, `sync.ts`, `today.ts`, `today-change.ts` and `planner.ts`. The coach's read and propose tools, descriptions and guides (`ontology` 2, `workout_design` 3, `campaign_design` 4, `today_change` 2, `intake` 2) cover cardio; eval E20 is drafted for Nate. Screens were changed only so nothing breaks: the phone logs a cardio row in a plain box (minutes, distance, calories, with the record celebration), the tray, set list and "last time" show a cardio row's text, and the planner's Workouts and Active screen show and edit a cardio row's minutes, History and the exercise panel show cardio logs and records. Tests: `tests/db/cardio.test.ts`, `tests/rules/cardio.test.ts`, `tests/browser/cardio-rows.spec.ts`, and cardio in the connector and Supabase-local tests.

**Stage 5B follow-up (3 Dec).** Nate's answers: E20 reworded and approved (any short cardio warm-up or finisher on equipment the gym has); the design's rules agreed, with Skip confirmed for a cardio row (it worked; tests added); a campaign day may now set, change or clear a cardio row's distance and calories, minutes always (migration `20261203000100_cardio_day_targets.sql`, `docs/SETUP.md` step BJ; Section 2, "Cardio"). A coach's `set_cardio` may send `null` too. For stage 5D: the Active screen's cardio row should let a day edit and clear its distance and calories (today it edits the minutes; `overrideChange` already writes the whole plan).

**Stage 5E as built (3 Dec).** No database change: `skin`, `accent`, `background`, `totals_unit` and `coach_link` were already the person's own to update, and `cardio_plan` is written like the rest of the intake. The page is `src/components/settings-panel.tsx`, opened at `/app/settings` (Home's **Settings** button) and `/planner/settings` (the Menu); sections Look, Totals, Notifications, Coach link, Account (Sign out, now `src/components/sign-out.tsx`, shared with Home). A skin, accent or background is put on `<html>` at once (`applyLook` in `src/lib/look.ts`: `data-skin`, `data-accent`, `data-bg`) and then saved; if the account refuses it, it goes back and says so. Only the skins in `skins_available` are offered; backgrounds are greyed out unless the skin is Chalk and Iron; no accent means the skin's own. Totals unit and the coach link save the same way (the link is checked by `checkCoachLink`). The three switches and the reminder time use `loadNotificationSettings` and `saveNotificationSettings` (stage 5C's two guarded steps); the time box is on only while the reminder is on, and **Allow on this phone** asks the iPhone's permission (`turnOnRestAlerts`) when this phone has not allowed notifications. The choices are in `src/rules/look.ts`. Arcade and Liquid Color are usable everywhere because every screen's styles use tokens only; their fonts (Bungee, Space Grotesk, Outfit) are bundled with the app. The cardio question is `CARDIO_PLANS` in the intake form, the thirteenth question in the progress count. (Since 18 Dec the totals unit is the one "Show weights in" setting for the whole app; the planner's own "Weights in" switch was removed.) Tests: `tests/rules/look.test.ts`, `tests/theme.test.ts`, `tests/browser/settings.spec.ts` (each setting saving and applying, the switches and reminder time round-trip, the skin gate, the cardio question) and `tests/browser/theming.spec.ts` (every skin, accent and background measured against Chalk and Iron's on a running workout: a box that holds boxes must keep its exact place and size, a box that holds only text its exact top and height, since its width follows its words).
**Stage 5D as built (3 Dec).** No database change. **Phone:** a Cardio screen at `/app/cardio` (a "Log cardio" button on Home): type, minutes, optional distance with unit, calories, notes; recent entries read from `cardio_entries`; an entry logged on its own is added, edited and deleted through `cardio_logs` with the person's own access, and the database works out the records; an entry logged in a workout is listed as "In a workout" with no buttons (it is changed in the workout). The boxes are one shared piece (`src/components/cardio-fields.tsx`) used by the Cardio screen, the cardio row in the workout screen (it replaces the 5B plain box and keeps its text) and a new cardio details sheet (the dots beside a logged cardio row: edit minutes, distance and calories with `editCardio`, or delete). A cardio row's Stats show cardio records, not lift records. **Heart:** `src/components/heart.tsx` (a symbol in the text color; `heartText` for a drop-down choice) on the workout heading, tray, swap, add and ad-hoc lists, and in the planner on the Exercises table, the exercise panel, History and every exercise choice. **Planner:** `src/app/planner/cardio-cells.tsx` edits a cardio row's minutes, distance, unit and calories on Workouts and, as a whole plan, on the Active screen's day changes (clearing a box clears it for that day); Add exercise has a "Cardio exercise" box (equipment required, muscle group optional, bodyweight unit, no work or rest seconds); a cardio exercise's unit and count are fixed in its row. Tests: `tests/browser/cardio-screens.spec.ts`. **Not built:** editing a cardio row's log from the planner's History (it is shown and can be deleted); the person's preferred distance unit is still not stored (the box starts from the plan's unit, else km).

**Stage 5G as built (4 Dec).** No database change. The export is built in the browser with the person's own sign-in (`src/lib/export.ts`, `src/lib/export-download.ts`): each table is read with `select *` through row-level security, a page of 1,000 rows at a time, so only their own rows can come back and the service key is never used. One zip, written by hand (stored, no library): `README.txt`, one CSV per kind of record (settings, exercises, exercise alternates and display units, workouts and `workout_items` with cardio rows, campaigns, campaign days, `campaign_day_changes`, shifts, today's plans, sessions, blocks, session exercises, `sets`, `cardio_logs`, gyms, vocabulary, coach profile and intake, proposals and their targets, weekly check-ins), `records.csv` (records worked out from the sets' and cardio entries' `record_types`) and `everything.json` holding the same tables. Columns are the database's own, so every Phase 5 field is in; the lists `EXPORT_TABLES` and `NOT_EXPORTED` name every table, and a test fails when a new table is in neither. Left out on purpose: phone notification keys, sync and alert bookkeeping, the connector's call log. CSV: UTF-8 with a mark for spreadsheets, lists and nested values as JSON in one cell, an empty kind is an empty file. The **Download my data** button (`src/components/export-button.tsx`, fixed-height status line) is on the planner's Account and on Settings; deleting an account now shows the button first and asks a second time (replacing the old browser pop-up). Tests: `tests/db/export.test.ts` (every file read back, CSV columns and row counts, JSON round-trip, nothing of another person's) and `tests/browser/export.spec.ts` (runs in GitHub's checks; needs Supabase's local version).

**What 5D needs from 5B.** The phone's Cardio entry screen writes `cardio_logs` with the person's own access (`exercise_id` a cardio exercise, `local_date`, `duration_seconds`, optional `distance` with `distance_unit`, `calories`, `notes`); records are worked out by the database on insert, edit and delete. Recent entries read `cardio_entries` (`from_workout` marks a row logged in a workout; edit or delete such a row through the workout, not `cardio_logs`). A new cardio exercise is an `exercises` row with `is_cardio` true, unit 'bw', an equipment term, muscle group optional. The heart symbol goes wherever `is_cardio` is true (it is in `planner-data.tsx`, the phone's `LibExercise.isCardio`, and the connector's `cardio`). In the workout screen, replace `CardioEntry` in `workout-app.tsx` (it uses `logCardio`; `editCardio` exists for editing a logged row). In the planner, a cardio row's distance and calories are not editable yet on Workouts and Active (only its minutes; `overrideChange(..., 'cardio', plan)` takes the whole plan), and a cardio exercise cannot yet be made from the Exercises screen. The distance unit a person prefers is not stored (the box starts from the plan's unit, else km).

**Coach evals.** 5B changes what the coach reads and can propose, so a Sonnet 5.5 medium agent pass reruns the evals that touch it (at least E3, E4, E9, E15, E16 and E18) and the new cardio eval, before the review.

### Phase 5 review (5 Dec 2026)

A fresh Opus 5.5 high-effort session that built none of Phase 5 reviewed everything merged for it: pull requests #91 to #105 (stages 5A to 5G, their follow-ups and fixes), against `docs/SPEC.md` Sections 1, 7 and 8 and this section. Fixes are on one branch, `phase5-review`, in pull request 107.

**Headline: ready to accept once the review pull request has its fresh check** (must fix 1 below). The code is sound: the eight rules hold, each person's data stays their own everywhere Phase 5 added, and each stage's test is met and proved by tests. The coach eval rerun for stage 5B, which this review first found missing, had in fact run on 4 Dec and merged while the review was under way (pull request 106, 7 of 7, E18 simulated); it ran again on 5 Dec at Nate's request (pull request 108: E3, E4, E9, E15, E16 and E20 passed, E18 not run).

**Tests run.** Unit suite 756 of 756 locally and in GitHub's checks (plus one new test in the review pull request); type check clean; Supabase's local version 54 of 54 and the browser suite 53 of 53 in GitHub's checks on `main` (commit `df84c47`; this Mac has no Docker to run those two itself). The style check (rule 7) and the AI check (rule 1) pass.

**1. Section 1's eight rules.** All hold. Rule 1: no AI library or AI address anywhere in the app (the `openai_api_key` line in `supabase/config.toml` is Supabase's own local dashboard, not the app). Rule 2: a coach's card still only arrives as a pending card; 5A made card and targets one guarded step, and a coach's pass cannot write anything else. Rule 3: a campaign day's cardio change lives on the day (`campaign_day_overrides`); the workout is untouched. Rules 4 and 5: cardio has no weight, and every cardio entry stays in the app's database. Rules 6 and 7: skins change no position or size (browser test `theming.spec.ts`), and no color or font is outside the token files. Rule 8: no developer steps for a person. No secrets in the repository (the notification keys are read from Vercel's settings; the test makes its own throwaway pair).

**2. Each person's data stays their own.** Checked table by table:
- `notifications`: server only. Row-level security on, every right taken from signed-in people; only the server's key reads it. The coach-card trigger and the reminder job are database-only steps nobody signed in can call. `/api/notify-due` takes no key but acts only on a random id the database queued, claims it once, and reads each person's rows by their own id.
- `push_subscriptions`: unchanged since Phase 2 (own rows only); not in the export.
- `cardio_logs`: own rows only, read by a coach but never written by one; its exercise must be the person's own (a two-column link, `exercise_id` with `user_id`) and a cardio one.
- `cardio_entries`: a view that reads with the person's own access (`security_invoker`), so the rules of `cardio_logs`, `set_logs` and `sessions` apply through it; the connector's `list_cardio` reads it with the coach's pass for that person only.
- The new profile fields (three switches, reminder time): changed only through `set_notification_settings`, which takes the person's own sign-in and refuses a coach's pass; writing them directly is refused (the profile's column rights are unchanged).
- Every function 5A and 5B rewrote keeps its rights and its checks: the ones that run with raised rights (`add_coach_proposal`, `decide_planner_proposal`, `seed_account`, `load_coach_eval_state`) each fix the person first; the eval loader stays server only.
- The export reads every table in the browser with the person's own sign-in, so row-level security fences it; the server's key is never used, and the test shows one person's export holds nothing of another's. An admin's export is still only their own (the profiles rule is "own row", with no admin exception).

**3. Each stage's test.** Met, and the tests prove it: 5A (`tests/db/propose-tools.test.ts`, `accept-decline.test.ts`), 5B and its follow-up (`tests/db/cardio.test.ts`, `tests/rules/cardio.test.ts`, every cardio line in spec Section 8), 5C (`tests/db/notifications.test.ts` for time zones, daylight saving, the 3:00 am rollover, once a day, each switch; `tests/supabase/notifications.test.ts` end to end with the scheduler), 5D (`cardio-screens.spec.ts`, `bl-fixes.spec.ts`), 5E (`settings.spec.ts`, `theming.spec.ts`), 5F (`celebrations.spec.ts`, including reduced motion and never blocking a tap), 5G (`tests/db/export.test.ts`, `export.spec.ts`). Nate's iPhone and Mac steps BB to BP are all run and passed. The one device line still open in spec Section 8 (a cardio row logged in a workout on the iPhone) was in fact done in step BL item 2 (4 Dec) and is now ticked.

**4. Correctness.** Checked by reading the code and its tests: cardio records (longest time, distance in any unit, calories; strictly beating; none on the first day; worked out again on every add, edit and delete of either kind of entry); Skip on a cardio row (kept as Skipped, out of efficiency); campaign-day cardio changes (the day's whole plan, minutes always; empty clears; a coach's `null` clears); the daily reminder across time zones (the due moment is worked out in each person's own zone, so 7:00 stays 7:00 across daylight saving, a time before 3:00 am belongs to the end of that training day, at most one a day, up to an hour late, never for a time before it was turned on). One bug found and fixed:
- **Fixed in the review pull request:** in the export's `records.csv`, a cardio record set by a cardio row inside a workout was listed as a lift record, with empty weight and reps and no time, distance or calories; and neither kind of cardio record said which unit its distance was in. Now such a record is listed as cardio with its time, distance, distance unit and calories (`src/lib/export.ts`, `workOutRecords`; new test in `tests/db/export.test.ts`). The tables themselves (`sets.csv`, `cardio_logs.csv`, `everything.json`) were always complete.

**5. Documents.** SPEC, this section and SETUP match what was built, with small gaps now fixed: the stale line in `docs/NEXT.md` under stage 5B that listed step BJ item 2 as Nate's part (he did it on 3 Dec); the Phase 5 items under "Decided, not yet built" there, which are now built; spec Section 8's device line for a cardio row; step BL item 4 in SETUP (passed as step BN item 3).

**Must fix before acceptance.**
1. **A fresh check of the review pull request** (Opus 5.5, high), as AGENTS.md asks for fixes after a review, unless Nate waives it. The fix is small (one function in the export and its test, plus documents).

**Worth noting (not blocking).**
- **Resolved during the review: the stage 5B coach eval rerun.** At first found missing (no results file, no LOG line on the branch the review started from); pull request 106 had added both. Both runs pass every Must and Must not. **E18** (the connector switched off) has only been simulated: an agent session started from another session cannot switch its connector off. Nate's client pass in ChatGPT, or a session Nate starts himself with the connector off, would cover it for real.
- **Section 9 asks for the full agent pass (E1 to E20) before a phase is offered for acceptance**, and again after any change to a tool description or the coach instructions; 5B and 5D changed both. This section planned only the evals 5B touches. A question for Nate: run the other thirteen, or accept on the seven.
- **Home says "Finish or discard this workout to start another."** (decision 4a, step BN), but the app has no way to discard a workout: only Finish. **Nate (5 Dec): drop it.** Home now says "Finish this workout to start another."
- **The time zone cannot be changed.** It is taken from the browser when the account is made and shown beside the reminder time in Settings, but nothing lets a person change it, so after a move the reminder and the training day follow the old zone. Worth adding to Settings before friends join (Phase 6), or after real use.
- **A notification that cannot be handed over is not retried.** If the live app is unreachable at that moment, that card's notification or that day's reminder is lost (the card itself still arrives in the inbox). Fine for now.
- **The notification and rest-alert jobs post to the live address** (`https://chalkandiron.vercel.app`), written into the database steps, as rest alerts have since Phase 2. On Supabase's local version in GitHub's checks they post there too and are refused as unknown (harmless). Only matters if the address ever changes.
- **Already recorded, unchanged:** a cardio row's log cannot be edited from the planner's History (only deleted); a person's preferred distance unit is not stored; one reminder a day even after the time is changed (`docs/NEXT.md`, Open items); a planner card sends no notification (waiting on Nate).

**Fresh check (5 Dec).** A second fresh Opus 5.5 high-effort session checked pull request 107, as must fix 1 asks. The export fix is right: a record set by a cardio row inside a workout is listed as cardio with its time, distance, distance unit and calories; lift records are unchanged; a cardio entry's record now carries its distance unit. The database already rules out the edge cases: a cardio row's time is 1 to 86,400 seconds (never 0), its distance and unit are both given or both empty (an empty distance shows as an empty cell), and only cardio records are worked out for a cardio row. `records.csv` takes every column seen, so lift and cardio rows share one file with nothing lost. The new test fails without the fix; one more check now proves the cardio entry's unit. Unit suite 757 of 757 and the type check pass locally; Supabase's local version and the browser suite pass in GitHub's checks. The document claims match the code and the history (pull request 106 ran on 4 Dec; pull request 108 is open; Home's "or discard" has no Discard behind it; Settings shows the time zone but cannot change it; step BL item 2 passed on 4 Dec). One fix: the documents said the review's fixes were "not merged", which would turn false on merge; they now name pull request 107. Nothing else found: must fix 1 is met.

**Accepted by Nate (5 Dec 2026).** Home's "or discard" dropped. The full agent pass (E1 to E20) that Section 9 asks for after tool and instruction changes was waived: Nate accepted Phase 5 on the seven evals 5B touches (two runs, #106 and #108; E18 simulated only).

## 13. Phase 6: stages of work (planned 5 Dec 2026)

**In short:** Phase 6 ("friends", spec Section 7, item 7) gets the app ready for one friend to join and set everything up without help, then runs that test. Six stages, one pull request each, then the review. One Opus stage adds a free nightly backup, so other people's data is safe, and a time zone that can be changed; three Sonnet stages make the first visit plain (setup steps on the phone, a Coach setup a newcomer can follow, Nate's queued cleanups); then Nate rehearses the whole thing on a fresh account before the friend does it for real. Planned by Opus 5.5 at high effort on 5 Dec, in the pattern of Section 12.

**Nate's answers (5 Dec).** No paid Supabase plan for this project, not now: a free nightly backup to a private GitHub repository instead (stage 6A; agreed by Nate, 5 Dec). The time zone choice is in too (Nate, 5 Dec: "if it is just another pass of coding, no problem"). The rest of the outline agreed: the first-visit steps and the Add to Home Screen page (6B); Coach setup says plainly that it needs a computer, with very easy instructions; the privacy note on the Join page; he captures the six screenshots; one full eval pass after 6C, and he runs E18 himself; both queued cleanups in 6D; his dry run before the friend. **The friend is Nate's wife**, who has an iPhone, a computer and a coach app that fit (Nate, 5 Dec). Settled without a question (Nate, 5 Dec: these were not decisions for him): ChatGPT's warning is fixed in 6C by rewording the tool; a day sent from the planner sends no notification (as built); a notification that could not be handed over is not retried, and the jobs keep the written-in live address, both until after real use. Nate told the builds to start on 5 Dec. Nothing is left open.

**What Phase 6 inherits.** From spec Section 7: onboarding polish for non-technical users; the two Friends acceptance tests in spec Section 8 (register, add to the home screen and connect a coach using only the in-app instructions; complete the intake, connect ChatGPT or Claude and pass the connection test using only Coach setup); the paid plan or a scheduled backup before the first friend. From `docs/NEXT.md`: the Focus mode note in setup; the time zone that cannot be changed; the six Coach setup screenshots; ChatGPT's "Suspicious Instruction" warning on `propose_profile_update`; the "Sent from the planner" notification question; capitalization of entered names and the celebration smoke cleanup (both queued by Nate). From the Phase 5 review (Section 12): E18 simulated only, the full E1 to E20 pass waived, a notification that cannot be handed over is not retried, and the jobs post to the written-in live address.

**What already exists, so is not rebuilt.** Single-use invites with ready-to-paste text (`src/lib/link-text.ts`), the Join page with passkey (`src/app/register/page.tsx`), the admin page (create, deactivate, reset, delete), the home-screen manifest, notification permission asked after a tap (`turnOnRestAlerts`), Settings with the three switches and a line about Focus mode, Coach setup in order with the intake, the connection test and placeholders for screenshots (`src/app/planner/(shell)/coach-setup/page.tsx`), the export and account deletion. Spec Section 5 already lists "first-run setup steps" on the phone, and `profiles.setup_done` ("which walkthrough steps are finished", Section 2) exists but nothing uses it yet. `profiles.time_zone` can already be changed by its owner (the column right is granted); only a screen is missing, plus the checks below.

**Gaps a newcomer would hit today** (found while planning, by reading the code):
- After creating a passkey in Safari the Join page goes straight to Home, still in Safari. Nothing in the app says to add it to the home screen; only the invite text does. Notifications cannot work until it is added.
- Nothing asks for notifications until the first rest timer (or Settings). The invite says "allow notifications when it asks"; it does not ask on first opening.
- Coach setup lives only in the planner (the Menu), and its steps need ChatGPT or Claude on the web, so in practice a computer. Neither the invite nor the phone says so; a new person's Home says only "Planned days arrive with the planner and your coach."
- Coach setup shows six grey "Screenshot to come" boxes, and does not say which ChatGPT or Claude plan can add a connector, or that ChatGPT's Developer mode shows a warning when switched on.
- A first profile card from a ChatGPT coach can be stopped by ChatGPT's "Suspicious Instruction" safety prompt (Phase 4 eval rerun, E13), which would alarm a newcomer.

| Stage | Model | What it builds | Done when | Nate's part |
|---|---|---|---|---|
| 6A. A free nightly backup, and the time zone | Opus 5.5, high (a bad backup is found out only when it is needed; a time zone change moves the training day and the daily reminder) | A job on GitHub's free servers that runs every night: it copies the whole live database (`pg_dump` through Supabase's connection pooler, as GitHub's servers cannot reach the direct address), locks the copy with a password only Nate holds, and saves it to a new **private** GitHub repository that only Nate can see. The job, its secrets and its logs live in that private repository, never in this public one. It keeps the last 30 nights. A written restore procedure, and one practice restore into a throwaway database to prove the copy works. No paid plan (Nate, 5 Dec). Considered: a scheduled task on Nate's Mac (dismissed: it runs only while the Mac is awake and needs developer tools installed); each person's own export (dismissed: it cannot rebuild the database). **Time zone:** a time zone choice in Settings (the phone's zone offered first, then a searchable list), saved only if it is a real zone name; the phone notices when its own zone differs from the account's and offers to switch. A change takes effect at once: the training day (the 3:00 am rule), the daily reminder and Home follow the new zone, with never two reminders for one training day | The practice restore brings back every table with the same row counts as the live database; a failed night shows as a failed run, and GitHub emails Nate about it. Database tests pass for the time zone: a bad zone name refused, the reminder's timing and once-a-day rule across a change in both directions (including one that moves the training day back), the training day in the new zone; a browser test of the choice and the notice | Pastes two secrets into the private repository (the database connection string, and a backup password he keeps in his password manager) by exact steps; checks the time zone in Settings on the iPhone |
| 6B. First visit on the phone | Sonnet 5.5, medium | **Join page:** a short privacy note (what Nate as admin can see: name, email, date joined; never workouts or coach notes; export or delete any time). After the passkey, if the page is in Safari rather than the home-screen app, an **Add to Home Screen** page (Share, then Add to Home Screen, then open it from there) instead of Home. **Home's Get set up panel** for a new account, ticking itself from real state: 1 Add to Home Screen (the app knows when it runs from the home screen), 2 Allow notifications (a button, with how to let Chalk and Iron through a Focus mode), 3 Set up your coach on a computer (the address to open and how the passkey signs in there), 4 Ask your coach for your first plan. It hides when all four are done or when dismissed, and Settings can show it again; steps are kept in `setup_done`. A new person's empty Today points to step 3. The invite text matches (adds the computer step). The Focus mode note in Settings gets the same how-to | Browser tests pass for each step's state (Safari or home screen, notifications allowed or not, coach connected or not, a first plan or not), hiding and showing again, and the Join page's Add to Home Screen page | Opens **Settings, Show setup steps** on the iPhone and reads the panel |
| 6C. Coach setup a newcomer can follow | Sonnet 5.5, medium | Nate's six screenshots in place of the placeholders. Plain lines on what each coach app needs: which ChatGPT and Claude plans can add a connector (checked against their help pages in this stage, not assumed), that it is done on a computer, what ChatGPT's Developer mode warning means, and signing in on a computer with the iPhone's passkey (scan the code). `propose_profile_update`'s description reworded to say what the tool does, with its how-to rules moved into the `intake` guide, so ChatGPT stops flagging it; the description code check updated. Any warning ChatGPT still shows is explained on Coach setup | Browser tests pass; the description check passes; Nate's ChatGPT shows no "Suspicious Instruction" on a profile card (E13) | Captures the six screenshots (steps at the end of step AO in `docs/SETUP.md`); refreshes the ChatGPT connector; runs E13 in ChatGPT |
| 6C eval. Full coach eval pass | Sonnet 5.5, medium | 6C changes a tool description and a guide, so the full agent pass E1 to E20 runs once (design Section 9), the first full pass since Phase 4; Phase 5 ran seven. **E18 for real:** Nate runs it himself in ChatGPT with the connector switched off (an agent session cannot switch its connector off) | E1 to E20 pass in the agent pass; Nate's E18 passes | Runs E18 in ChatGPT with the connector off (about five minutes) |
| 6D. Nate's queued cleanups | Sonnet 5.5, medium | Names typed for Vocabulary terms, exercises, workouts and campaigns get normal capitalization when entered ("capitalize each word", on entry only; nothing already saved is changed). The Log set smoke: the larger round "balls" removed, the smoke much bigger and denser (Nate, 3 Dec) | Browser tests pass, including reduced motion and never blocking a tap | Logs a set and types a new exercise name on the iPhone |
| 6E. Nate's dry run | Nate, then Sonnet 5.5, medium for fixes | Nate makes an invite for a fresh account (a second email address of his) and follows only the invite text on his iPhone and a computer, as a stranger would, writing down each place he stalls. One pull request fixes what he finds. The test account is then deleted from the admin page | Nate gets from the invite to a coach card in the app without outside help; his stalls are fixed | Runs the dry run; deletes the test account |
| 6F. The friend test | Nate and his daughter (Nate, 6 Dec; his wife ran the first-visit test on 5 Dec), then Sonnet 5.5, medium for fixes | The acceptance test: Nate's daughter, with her own iPhone, a computer and her own coach app (6C says which ChatGPT or Claude plans work), joins from the invite text alone and completes the intake, connects their coach and passes the connection test. Nate watches without helping and notes every stall | Both Friends lines in spec Section 8 ticked; a fixes pull request if the friend stalled | Invites the friend and watches |
| Review | Opus 5.5, high, fresh | The phase review, as for every phase. Fixes after it are checked by a fresh Opus 5.5 high session unless Nate waives it | The review's points are settled | Accepts Phase 6 |

**Order.** 6A, 6B, 6C and 6D touch different files and can run side by side; 6A goes first if only one runs at a time, because no friend is invited before the backup. The eval pass follows 6C. 6E needs 6A to 6D merged; 6F follows 6E, and only after Nate's backup step in 6A.

**Not in Phase 6, unless Nate says otherwise:** retrying a notification that could not be handed over; moving the jobs' written-in live address into a setting (matters only if the address changes); a notification for a day sent from the planner (stays no); a phone-only Coach setup without a computer; anything listed under spec Section 10, Later enhancements.

**How the stages share documents** (so 6A to 6D can run side by side without stepping on each other):
- Each stage works in its own clone, on its own branch, with one pull request.
- A stage writes only in its own places: its "as built" paragraph below, its own section in `docs/SETUP.md` (already headed, with its step letters reserved), and the lines of `docs/SPEC.md` about what it changes.
- **`docs/NEXT.md` and `docs/LOG.md` are written only by the Phase 6 coordinating session**, which adds each stage's lines to its branch just before that pull request is merged (on Nate's yes).
- Shared screens are touched lightly: Home (`src/app/app/page.tsx`) and Settings (`src/components/settings-panel.tsx`) each get a new component in its own file, placed with one or two lines. 6A's time zone notice goes just under the reset notice on Home and its choice in Settings' Notifications section; 6B's Get set up panel goes just under the greeting on Home and its "Show setup steps" button in Settings' Account section.
- Whoever merges second brings their branch up to date with `main` first and runs the tests again.
- Reserved `docs/SETUP.md` steps: 6A section 44, steps BQ to BS; 6B section 45, steps BT and BU; 6C section 46, steps BV and BW; 6D section 47, steps BX and BY; the eval pass section 48, step BZ.

**Stage 6A as built.** Built by Opus 5.5 on 5 Dec; Nate's steps are `docs/SETUP.md` section 44 (BQ and BR before the merge, BS after).
- **The backup** lives in the new private repository `trantelica/chalk-and-iron-backups` (created 5 Dec with Nate's agreement); nothing of it is in this repository except these lines. Its workflow `nightly.yml` runs at 9:17 universal time. It copies the database the way Supabase documents for a restore: `roles.sql`, `schema.sql` and `data.sql` from `supabase db dump`, which runs `pg_dump` inside Supabase's own Postgres image, set each night to the live server's major version, so `pg_dump` matches the server. It connects through the session pooler (GitHub's machines have no IPv6). It also saves the scheduled jobs (`cron.sql`), which those files leave out, counts every table's rows before and after the copy, and fails if any table of `public`, `app` or `auth` was left out (only Supabase's own `auth.schema_migrations` is). The folder is packed and encrypted with gpg (AES-256) using `BACKUP_PASSPHRASE`, and kept as a release (encrypted file and checksum). Then the **practice restore**: it unlocks the file, starts an empty Supabase local version on the same machine (its sign-in and storage services at their newest releases, as a new project gets them, so they are never older than live's: the first live run on 6 Dec failed on a sign-in column the tool's own older version lacked), restores with Supabase's documented `psql` command (the one in `RESTORE.md`), and checks each table's count lies between the before and after counts (equal when nothing changed). Old releases beyond the newest 30 are deleted only after a night whose practice restore passed, so failed nights never leave fewer than 30. A failed night is a failed run, and GitHub emails Nate (he checks the setting in step BQ). The repository's `README.md` says where things are; `RESTORE.md` is the plain restore procedure, including what a backup cannot hold (Supabase's sign-in settings, Vercel's keys, the coach connections). A `drill.yml` workflow runs the whole thing on a stand-in database built from this repository's migrations, with a throwaway password and no secrets: it passed on 5 Dec against `main` and against this stage's branch (65 tables, every count matched, a wrong password refused). Nate pasted the secrets on 6 Dec (the connection string is named `SUPA_DB_URL`), and the first live run passed: release `backup-2026-12-06-0042`, 62 tables and 4,443 rows, every table back with the live count.
- **The time zone** (design Section 7, "The time zone"; migration `20261205000100_time_zone.sql`): `app.is_time_zone` and the `time_zone_is_real` check; `set_notification_settings` takes `time_zone`; a trigger resets `reminder_set_at` on a change; joining falls back to America/Denver for an unknown phone zone. The choice is `src/components/time-zone-choice.tsx` in Settings' Notifications section, and the notice `src/components/time-zone-notice.tsx` under the reset notice on Home, each placed with one line; the rules are `src/rules/time-zone.ts`. Tests: `tests/db/time-zone.test.ts` (bad names refused by every path, the training day in the new zone, the reminder across changes east and west, including one that moves the training day back, and switching away and back), `tests/rules/time-zone.test.ts`, and the browser test `tests/browser/time-zone.spec.ts` (the choice, the notice's Switch and Keep, a refused save).

**Stage 6B as built (5 Dec 2026, Sonnet 5.5, medium; redesigned the same day by Opus 5.5, high, after Nate's wife's first test failed).** The test found three faults: sign-in on her Mac always opened the phone screens; the promised code to scan never appeared, because her Mac shares her Apple Account and already had the passkey through iCloud Keychain (it used Touch ID); and the Add to Home Screen page was a block of text she did not follow, after a Join page whose email box made her think she had to check her email.
- **Join page** (`src/app/register/page.tsx`): one line under the email box ("Just your account name. Nothing is emailed to you."; checked: joining creates the account with `email_confirm` and a one-time sign-in from `generateLink`, which sends nothing) and the three-line privacy note. **Right after Face ID**, before anything else, a big confirmation ("Your account is ready." "You're signed in." "No email needed") with one **Next** button. Next goes to `/register/add-to-home` on an iPhone or iPad **in Safari**, otherwise Home. If the passkey was not made, Next goes to Home (which offers to make one), since the home-screen app could not sign in without it.
- **Add to Home Screen** (`src/app/register/add-to-home/page.tsx`; its five pictures are WebP, 1179 pixels wide, since 19 Dec): one step per screen, each with one picture, one short line, a big **Next** and "Step n of 6": tap the three-line button at the left end of the address bar; tap Share; tap View More (the share sheet does not show Add to Home Screen until it is expanded); tap Add to Home Screen near the bottom of the list; keep Open as Web App on (on by default) and tap Add at the top right; find Chalk and Iron on the Home Screen and tap it, with "It asks for Face ID one last time. That's expected." The steps follow Nate's own iPhone on iOS 26 in Safari's default layout (his screenshots, 5 Dec), which differs from Apple's guide (it names a "Page Menu" button and a share list to scroll). Back and "Skip for now" are small. **Pictures:** Nate's five screenshots in `public/add-to-home/` (steps 1 to 5, with his red arrows on 3 and 4; contact suggestions blacked out); each step's `file` and `focus` are one line in `STEPS`. The picture box has one height on every step (it follows the screen height, 300 to 460 px), and a screenshot fills it showing the part that matters (`object-position` from `focus`), because a whole iPhone screenshot that small would be unreadable; the files are unchanged. Step 6 is a drawn stand-in made of theme tokens only. The line and tip keep fixed room too, so Next never moves. Home's Get set up step 1 links here ("Show me how").
- **The second Face ID.** A home-screen app keeps its own sign-in, apart from Safari's, so it asks once more. Opened from the home screen with no session, `/signin` begins "One last Face ID and you're in."
- **Sign-in returns where it was asked** (`src/lib/return-path.ts`). A page that needs a signed-in person sends them to `/signin?next=<its own path>`: each `/app` page names itself, and the planner's layout reads the path the proxy puts in an `x-chalk-path` request header (layouts cannot see the path; the proxy always sets the header itself). `safeNext` accepts only a path on this site: it starts with one `/`, not `//` or `/\`, has no backslash or control character anywhere, is at most 500 characters and is not `/signin` itself. With no `next`, a **computer** (`isComputer` in `src/lib/setup-steps.ts`: not an iPhone, iPad or Android, with a fine pointer and a screen at least 900 px wide) goes to Coach setup until a coach is connected (a kept `coach` tick or a grant), then the planner; a phone goes to Home.
- **One sign-in line for computers** (`COMPUTER_SIGN_IN`): "Sign in with your passkey. If a code appears, scan it with your iPhone." It is used on the sign-in page on a computer, in Coach setup's Before you start box, in Get set up step 3, and in the invite text, which all give `/planner/coach-setup` as the address (signed out, it signs in and comes back).
- **Get set up panel** (`src/components/setup-panel.tsx`, just under the greeting on Home), trimmed to the fewest words. Four steps tick from real state read in the browser: home-screen app; notifications allowed and this phone's address saved (as Settings reads it); a coach app connected (`auth.oauth.listGrants`); a first plan (an accepted `workout` or `campaign` card). Each step once seen done is written to `profiles.setup_done` (`home_screen`, `notifications`, `coach`, `plan`), so it stays ticked in Safari after the home-screen app saw it. **Hide** adds `dismissed`; the panel also disappears when all four are done. Settings > Getting started > **Show setup steps** (`ShowSetupSteps`, same file) removes `dismissed`. The Focus how-to (`FOCUS_HOWTO`) sits behind "Use a Focus mode?" in the panel and in full in Settings' Notifications section. No migration.
- **Empty Today** for an account with no campaign, no day sent and no `plan` kept says to see step 3 of Get set up.
- **Invite text** (`src/lib/link-text.ts`), trimmed: open the link in Safari on the iPhone; follow the steps on screen (passkey, nothing emailed, Add to Home Screen, notifications); later, on a computer, Coach setup on the invite's own site with the sign-in line.
- **Tests:** `tests/browser/first-visit.spec.ts` (the email line and privacy note; account ready, then the six steps one per screen in Safari with each screenshot loading, and not from the home screen; each step's state; kept ticks; Hide and Show setup steps; all done hides it), `tests/browser/signin-return.spec.ts` (each signed-out page passes its own path and sign-in returns there; `//evil.com` and its disguises refused; a computer with no path goes to Coach setup, then the planner; a phone goes to Home; the home-screen line), `tests/return-path.test.ts`, and the invite-text unit test. A coach connection is tested through its kept tick, not a real OAuth grant.

**6E fixes as built (6 Dec 2026, Opus 5.5, high; #117), after Nate's own dry run.**
- **iPhone and Safari.** The Add to Home Screen page says **iPhone, in Safari** under its title (`IPHONE_IN_SAFARI` in `src/lib/setup-steps.ts`), Get set up step 1 says it too, and the invite text now begins "iPhone, in Safari: open this link" and names it again at Add to Home Screen.
- **Coming back.** The page also says "Or bookmark this page and come back any time." It needs no sign-in and has its own address (`/register/add-to-home`), so "Skip for now", a bookmark or Get set up step 1 all return to it; a home-screen app opening it goes on to Home.
- **Coach setup.** The "Before you start" box lost its first two bullets (open this page on a computer; how to sign in on one): a person reading it is already on a computer and signed in. That how-to stays where it is read before signing in, in the phone's Get set up step 3 and the invite. Under 900 px wide a boxed line says to open the page on a computer (CSS only, `.phone-only`), a bold line says the coach is connected in step 2, and each coach app's steps with screenshots sit under a `Collapsible` heading (`ChatGPT, step by step`, `Claude, step by step`), **closed at first**, so the page is short and a person opens only the app they use. The old ChatGPT and Claude switch is gone.
- **No plan that works.** `src/components/no-coach.tsx` holds a collapsible "No ChatGPT or Claude plan that works?" on Coach setup and in Get set up step 3. It lists what a person goes without (plans written for them, coach cards, the weekly check-in) and what still works (their own exercises, workouts and campaigns in the planner; logging workouts and cardio on the phone with rest alerts; records, history and graphs), all checked against the built app; the words are `NO_COACH_LOSE` and `NO_COACH_KEEP`. **Go without a coach** keeps `no_coach` in `profiles.setup_done` (no migration), which makes steps 3 and 4 "not needed" so the panel can finish; an empty Today says to build a plan in the planner; sign-in on a computer goes to the planner, not Coach setup. **Set up a coach after all** (in the panel, or on Coach setup) removes it. No spec rule assumes a coach: rule 1 and Section 4 make the coach the user's own LLM project, and every screen above works without one.
- **Settings.** The "Account" section is now **Your data** (export, and the pointer to the planner's Account page for deleting) and **Getting started** (Show setup steps), so the word names only the planner's Account page.
- **Tests:** `tests/browser/first-visit.spec.ts` (iPhone and Safari lines, the bookmark line, the page opening signed out, Getting started, going without a coach and undoing it), `tests/browser/coach-setup.spec.ts` (the shorter box, the step 2 line, the folding steps, the phone-sized line, the no-coach choice and undo), and the invite-text unit test.

**Stage 6C as built.** (Sonnet 5.5, medium, 5 Dec 2026.)
- **Coach setup** (`src/app/planner/(shell)/coach-setup/page.tsx`) opens with a "Before you start" box: do it on a computer (ChatGPT and Claude add connectors only on their websites), signing in on the computer with the iPhone's passkey (a code to scan appears only if the computer has no passkey of its own), which plans can add a connector, and what ChatGPT's warning means. The plan lines were checked on 5 Dec 2026 against OpenAI's help article "Connecting custom MCP servers in ChatGPT" (help.openai.com/en/articles/12584461) and Anthropic's "Get started with custom connectors using remote MCP" (support.claude.com/en/articles/11175166): Claude, every plan (Free to Enterprise; on Team and Enterprise an owner adds it); ChatGPT, Business and Enterprise/Edu per OpenAI's page, Plus not stated, Free not; Pro works (read and propose), proven by Nate in Phase 0 and the Phase 4 evals, though OpenAI's page calls Pro read-only. The page names no vendor address, because the no-AI-service check (`scripts/check-no-llm.mjs`) refuses them.
- **ChatGPT has moved on.** OpenAI's article now adds a custom connector under **Plugins** (plus button, **Add custom MCP server**), says Developer mode is no longer needed first, and shows a risk checkbox ("I understand and want to continue"). The ChatGPT steps give the new path only; the Developer mode step is gone (Nate's Settings no longer shows it, 5 Dec). Nate's screenshots show whichever he sees.
- **Screenshots.** Six images in `public/coach-setup/` (steps BV and BW in `docs/SETUP.md`, section 46); each slot's `file` is one line in the page. All six are in place (5 Dec; WebP since 19 Dec, near-lossless or quality 90 at their own pixel size, so the text stays sharp), as Nate annotated them; the approval page shows for both apps. The steps and captions follow what they show: Claude's connector form is now Plugins, Add, Add custom connector with only a Server URL; ChatGPT's project shot shows Project settings, Instructions.
- **ChatGPT's "Suspicious Instruction" warning.** `propose_profile_update`'s description now says only what the tool does (what it takes, equipment one item at a time, the summary lines, that the card waits in the app); its how-to rules (the intake as a conversation, the pace check, the confirm and retry) moved into the `intake` guide, now version 3. Tool descriptions changed: `propose_profile_update` only. Guides changed: `intake` (version 2 to 3). The description code check's brief phrases moved with them (`GUIDE_BRIEF.intake`). Whether ChatGPT still flags it is Nate's E13 check (step BW); the full eval pass follows.

**Stage 6D as built.**
- **Capitalized names.** One rule, `capitalizeName` in `src/rules/capitalize.ts`: split on spaces; a word with any capital in it is left exactly as typed ("RDL", "EZ-bar", "iPhone"); any other word has its first letter raised, with a hyphen or slash starting a new piece ("push-up" becomes "Push-Up") and an apostrophe not ("farmer's" becomes "Farmer's"); a word that starts with a digit or symbol ("45°", "3/4") is left alone; the edges are trimmed. It runs only where a person types: the Vocabulary screen (add and rename), the "New…" choice in the pickers (`src/app/planner/new-term.ts`), the exercise form and rename, New workout and rename, New campaign and rename. Not on a name a coach sends (the connector is untouched), a copy made by "Copy this one", or an exercise alternate's name (it is a link to a name, matched ignoring capitals). The phone has no screen where a person types a name: a swap-made exercise takes its name from a planned alternate. The "already in this list" and near-duplicate checks compare lowercase, so they behave as before; the new name is capitalized before the check, so the message shows the saved form. Nothing already saved is changed (so "bench press" saved earlier still blocks a newly typed "Bench Press").
- **The Log set smoke.** The round blurred "balls" (`.dust-blob`, a disc with a rounded edge) are replaced by `.dust-wisp`: no rounded edge, a heavier fixed blur, and a gradient that fades to nothing at its edge, so wisps merge into one cloud. Sizes 70 to 200 px (before: 26 to 72), 10 / 14 / 18 wisps by cloud size (before: 4 / 5 / 6), fine specks 30 / 50 / 70 (before: 12 / 20 / 30), reach up to 250 px, peak opacity 0.4, 1.9 s. Still tokens only (`var(--text)`), still only transform and opacity animate, still off with reduced motion, and the layer still takes no taps. Wisps are capped at 20 per puff to stay cheap on the phone. Tests: `tests/rules/capitalize.test.ts`, `tests/rules/celebrations.test.ts`, `tests/browser/capitalized-names.spec.ts`, `tests/browser/celebrations.spec.ts`.

**Coach eval pass (after 6C).** Run 5 Dec 2026 by Sonnet 5.5 as the coach, against the live app on `main` after 6A, 6B, 6C and 6D (intake guide version 3), results in `tests/coach-evals/results/2026-12-05-agent-pass-phase6.md`. E1 to E17, E19 and E20 passed on the first run, so no rerun was needed; E14's tone is Nate's to judge. Two calls were refused by the app and fixed before the user was told (E9, and E17 as designed). E2 asked no questions although cardio and exercises to avoid were empty: it passes as written but a fuller coach would have asked. E18 was left to Nate, in ChatGPT with the connector switched off (`docs/SETUP.md` step BZ). Nate ran it on 6 Dec and it passed. Whether ChatGPT still flags `propose_profile_update` is Nate's E13 check (step BW). Limits: one session was coach and scorer, in one long conversation.

**Friend test (6F): passed** (6 Dec 2026, Nate's daughter, with ChatGPT; Nate watched). Part 1 (the phone: join, Add to Home Screen, the last Face ID, Home) and Part 2 (the computer: sign-in with the iPhone's passkey, Coach setup's seven steps, the connection test, the intake) passed without help, so both Friends tests in spec Section 8 are ticked. ChatGPT showed only its standard "Custom MCP servers introduce risk" box when adding the connector, which Coach setup's Before you start box already explains, and no "Suspicious Instruction" warning on the profile card (step BW passed). One note, not a blocker: ChatGPT's steps assumed she knew what a project is and how to make one. Fixed in the same change that records this test: ChatGPT's and Claude's steps each gain a "Make a project for your coach" step with where to click, and step 2 says in one line what a project is.

### Phase 6 review (6 Dec 2026)

A fresh Opus 5.5 high-effort session that built none of Phase 6 reviewed everything merged for it: pull requests #110 to #119 (the plan, stages 6A to 6D, the eval pass, the fixes after the first friend test and after Nate's dry run, and the records of 6E and 6F), against `docs/SPEC.md` Sections 1, 7 and 8 and this section. It also read the private backup repository, `trantelica/chalk-and-iron-backups`, which holds the backup job. This review changes documents only: it adds this part and fixes no code.

**Headline: ready to accept.** Nothing must be fixed first. The eight rules hold, each person's data stays their own, the sign-in return path cannot send anyone to another website, the backup keeps nothing readable anywhere public, and both friend tests passed. Two small wording points are worth fixing before the next friend joins (should fix 1 and 2).

**Tests run.** Unit suite 789 of 789 and the type check pass locally, on `main` at commit `cbbfeee` (pull request 119). The style check (rule 7) and the no-AI check (rule 1) pass. This Mac has no Docker, so the browser suite and Supabase's local version could not run here; GitHub's checks passed both on every Phase 6 merge from #115 to #119, the last on `main` at `cbbfeee`. The private repository's last runs are green: the drill on 6 Dec, the first live backup on 6 Dec (62 tables, 4,443 rows, every count back) and the first scheduled night on 6 Dec.

**1. Section 1's eight rules.** All hold.
- Rule 1, no AI in the app: no AI library or address was added. Coach setup names no vendor address, so the no-AI check passes.
- Rule 2, no silent coach changes: the connector changed only one tool description (`propose_profile_update`) and one guide (`intake`, version 3). A coach's card still waits for Accept.
- Rule 3, the library is never changed by use: capitalizing a name runs only when a person types one (`src/rules/capitalize.ts`). It never touches a coach's name, a copy or saved data.
- Rules 4 and 5: no unit or history change in this phase.
- Rules 6 and 7: every new style uses theme tokens only (`src/styles/globals.css`, the 6A, 6B and 6E blocks: `--line`, `--sheet`, `--accent` and the rest are all defined). The Add to Home Screen box, line and tip keep fixed room, so nothing moves between skins or steps. The smoke still animates only movement and fading, is off with reduced motion and takes no taps.
- Rule 8, built for non-technical people: a friend's setup is all in the browser. Only Nate has developer steps (the backup's two secrets, step BQ).
- No secrets in this public repository. The backup's connection string and password live only in the private repository's secrets; SETUP names them and shows where to paste them, and holds no value.

**2. Each person's data stays their own.** No new table, view or function lets one person read another's data.
- `profiles.setup_done` (the Get set up ticks and the `dismissed` and `no_coach` entries) is the owner's own column, already writable only by its owner since Phase 1. A wrong entry there changes only that person's own panel.
- The time zone: `set_notification_settings` takes the person's own sign-in and refuses a coach's pass, as before. The new check `time_zone_is_real` refuses a made-up zone however it is written. The trigger that restarts the reminder after a change touches only that person's row (`supabase/migrations/20261205000100_time_zone.sql`). Joining with an unknown phone zone falls back to America/Denver instead of failing.
- Sign-in on a computer reads only the person's own grants and own profile (`src/app/signin/page.tsx`, `landing`).

**3. The sign-in return path is safe** (`src/lib/return-path.ts`). `safeNext` accepts only a path on this site: one leading `/`, never `//` or `/\`, no backslash and no control character anywhere (which also rules out a tab or new line that browsers would quietly drop), at most 500 characters, and not `/signin` itself. Tried by reading: `//evil.com`, `/\evil.com`, `/%5Cevil.com` and `%2F%2Fevil.com` (decoded once, then refused), `https://…`, `javascript:…`. None gets through. A value encoded twice stays a path on this site. The planner's path comes from a header the proxy always sets itself (`src/proxy.ts`, line 20), never from the visitor, and it passes through the same check. The unit test and `tests/browser/signin-return.spec.ts` cover the disguises.

**4. The backup keeps nothing readable in public.** Nothing of the backup is in this public repository except the plan, SETUP's steps and these lines. In the private repository:
- The database is copied, packed and encrypted with AES-256 (`scripts/backup.sh`). The unencrypted folder is deleted before anything is kept.
- Only the encrypted file and its checksum are kept, as releases of the private repository.
- The password is handed to the encryption program through a private channel, not on its command line. Neither secret is ever printed (GitHub also hides secret values in logs).
- The logs and the run summary hold only table names and row counts.
- The practice restore works in a temporary folder that is removed at the end. The drill uses a throwaway password and stand-in accounts.
- Old copies are deleted only after a night whose practice restore passed.

**5. The `no_coach` entry behaves as described.**
- **Go without a coach** (in Get set up step 3 or on Coach setup) keeps `no_coach` in `setup_done`. Steps 3 and 4 then show "not needed", and the panel can finish.
- An empty Today says to build a plan in the planner.
- Sign-in on a computer opens the planner instead of Coach setup.
- **Set up a coach after all** removes it.
- If a coach is connected later anyway, step 3 ticks from the real grant, as it should.
- The words in `NO_COACH_LOSE` and `NO_COACH_KEEP` (`src/lib/setup-steps.ts`) match the built app: without a coach, nothing writes plans, sends cards or makes the weekly check-in, and everything listed under "Still works" works.

**6. Each stage's test.** Met, and the tests prove it:
- 6A: `tests/db/time-zone.test.ts`, `tests/rules/time-zone.test.ts` and `tests/browser/time-zone.spec.ts`; the backup's drill and live nights.
- 6B, with its fix and the 6E fixes: `tests/browser/first-visit.spec.ts`, `signin-return.spec.ts`, `tests/return-path.test.ts` and `tests/link-text.test.ts`.
- 6C: `coach-setup.spec.ts` and the description check.
- 6D: `capitalized-names.spec.ts`, `celebrations.spec.ts` and the rule tests.
- The full coach eval pass: 19 of 19 for the agent, and E18 run by Nate.
- 6E and 6F: Nate's dry run and his daughter's friend test, both passed, with both Friends lines in spec Section 8 ticked.

**7. Documents.** SPEC (Sections 5, 6, 7 and 8), this section, SETUP sections 44 to 48 and the README agree with what was built, apart from the points under "Should fix" and "Notes" below. The README points to `docs/NEXT.md` for status and repeats none of it.

**Must fix before acceptance.** None.

**Should fix (small; best done before the next friend joins).**
1. **Deleted accounts stay in the nightly backups for up to 30 more nights. A decision for Nate.** The planner's Account page promises "After the 14 days it cannot be brought back" (`src/app/planner/account/page.tsx`, line 40). Spec Section 10, Accounts, says "removed permanently after a 14-day grace period" (`docs/SPEC.md`, line 810). Since 6A, an encrypted copy of a deleted account stays in the private backups for up to 30 nights after it is removed from the app. Also, restoring an older backup would bring back accounts deleted since that night. The private repository's `RESTORE.md` does not say to delete them again. Two ways to settle it:
   - **Recommended: say so.** Add one line on the Account page and in the spec, for example "Nightly encrypted backups keep it up to 30 more days, then it is gone for good." Add a step to `RESTORE.md`: after a restore, delete again any account deleted since that backup.
   - **Or leave the wording as it is.** The promise stays slightly untrue for up to 30 days.

   On the same theme, the Join page's line "The admin sees only your name, email and the date you joined, never your workouts or coach notes" (`src/app/register/page.tsx`, line 70) is true of the admin page. But Nate, who runs the app, can also reach the database and holds the backup password. Nate may want a line saying so, for example "Nate keeps an encrypted nightly backup for 30 days and does not look at it", or he may keep the line as it is.
2. **A pointer on Coach setup leads nowhere.** ChatGPT's step 4 says "Sign in with your passkey if it asks (see the box above if you are on a computer)" (`src/app/planner/(shell)/coach-setup/page.tsx`, line 29). The 6E fix removed the computer sign-in line from the Before you start box, so the box above no longer says how. Drop the bracket, or add `COMPUTER_SIGN_IN` there in its place. Claude's step 3 has no such pointer.

**Notes (not blocking).**
- **A test is missing: sign-in on a computer with `no_coach`.** It should open the planner. The code does so (`src/app/signin/page.tsx`, line 19), and the design says so. But `signin-return.spec.ts` tests only the `coach` tick. One more case would cover it.
- **The Get set up panel says nothing when a save fails.** **Hide**, **Go without a coach** and the automatic ticks write `setup_done` without checking the result (`src/components/setup-panel.tsx`, line 56). On a failed save the panel looks changed but comes back on the next visit. Coach setup's own box does report a failed save.
- **If the grant lookup fails, the panel stays blank for that visit** (`src/components/setup-panel.tsx`, line 30). This happens when the lookup throws, for example with no connection. Sign-in already catches the same failure.
- **The panel's ticks can be undone from another device.** Each save writes the whole list as this screen last read it. For example: Coach setup is open on the computer, and the phone ticks a step meanwhile. Choosing "Go without a coach" on the computer would then drop the phone's tick. A real step ticks itself again on that device's next visit, so the only harm is a step shown undone for a while.
- **"This phone:" also shows on a computer.** The time zone choice's first button says "This phone: …" (`src/components/time-zone-choice.tsx`, line 40). Settings opens from the planner too, where "This computer" or "This device" would read better.
- **The backup job uses outside GitHub building blocks by version name** (`actions/checkout@v4`, `supabase/setup-cli@v1`). The job holds a connection string that reaches everyone's data. Pinning each block to its exact release (a commit id) would stop a changed release from seeing it. This is common hardening, and nothing suggests a problem.
- **A failed practice restore can print one row of data in the private run log.** The database tool shows the line it stopped on. The log is visible only to Nate, so this is fine as it is. Say so in `RESTORE.md` if it ever matters.
- **GitHub runs nightly jobs late when busy.** The first scheduled night started at 17:50 universal time instead of 9:17. The before and after counts allow for changes during the copy, so a late run is still checked correctly. A night GitHub skipped altogether would send no failure email; Nate would see it only as a gap in the releases.
- **Small slips in the records:**
  - `docs/SETUP.md` step BS's three boxes are unticked (lines 1070 to 1072), although `docs/NEXT.md` says BS passed on 5 Dec.
  - This section's "6E fixes as built" heading says "5 Dec 2026, Sonnet 5.5, medium" (line 1398). `docs/LOG.md` and `docs/NEXT.md` say #117 was merged on 6 Dec by Opus 5.5 at high effort.
  - SETUP section 24's old note about the screenshots (step AO) still describes grey placeholders and Developer mode. It is a historical record and was replaced by section 46.
- **Already recorded, unchanged:** a notification that cannot be handed over is not retried; the jobs post to the written-in live address; a day sent from the planner sends no notification (all agreed by Nate, 5 Dec).

**Accepted by Nate (6 Dec 2026).** On the review's "ready to accept", after its fixes (#121, the fresh check waived) and the re-delete step in the backups repository's `RESTORE.md`.

### Quick fixes as built (fix-order item 3, 18 Dec 2026)

No database change. Own choices, each with its file:
- **Scrolling names and notes** (`src/components/marquee.tsx`, styles in `globals.css`). One component, `Marquee`, wraps a name or a note in a clipped one-line box. It measures `scrollWidth - clientWidth` when its text or its width changes (a `ResizeObserver`) and, when text overflows, sets `--marquee-distance` and writes one `@keyframes` rule for that box into the page head (the rest at each end must stay two seconds whatever the distance, and keyframe percentages cannot come from a variable; the rule is in the head, not the box, so a screen reader never reads it as part of the name). The animation alternates, at 35 pixels a second. The boxes keep their fixed heights (38 and 40 points), so "It fits one screen" holds. With Reduce Motion the app's global rule stops every animation, and the inner text turns inline so the box's `text-overflow: ellipsis` shows "…". The note is a button holding the Marquee until tapped, then the same input as before (same saves), keyed to the exercise being edited (`editingNote`).
- **Back** (`src/components/back-link.tsx`): one ‹ Back link to Home, used at the top and bottom of Settings, Cardio and Coach. No `from` address is needed: the planner's Menu opens its own page (`/planner/settings`), not the phone's.
- **Done goes Home**: `dismissSummary` ends with `router.push('/app')`.
- **Volume in the totals unit**: the workout page reads `profiles.totals_unit` and passes it down; `totalText` (`src/rules/units.ts`) converts with `KG_PER_LB`.
- **One weights unit (18 Dec, no database change)**: `profiles.totals_unit` is shown in Settings as "Show weights in" and drives every displayed weight. On the phone `StatsBody` (records, graph, one-rep max) gets the account unit, and only the entry (weight box, "Last time", set rows, target) uses the exercise's own switch. In the planner `PlannerProvider` reads `totals_unit` with the profile on each `reload` and exposes it as `view` (read-only); the Menu's "Weights in" switch and the `planner-view` browser storage are gone, and Settings reloads the planner data after a change. The **Show: lb | kg** toggle (`src/components/show-unit-toggle.tsx`) sits on the phone's Stats and Workout complete screens and on planner History and the exercise panel; it writes `profiles.totals_unit` like Settings (needs a connection; reverts and says so on failure) and the surface updates at once (phone state in `WorkoutApp`; planner `applyUnit`). The exercise switch is labeled "Enter in". Tests: `tests/rules/one-unit.test.ts`, `tests/browser/one-unit.spec.ts`.
- **The planner types in the exercise's own unit (Nate, 20 Dec, decision B).** `PlannerProvider` also reads `exercise_display_units` (each exercise's Enter in choice from the phone) as `entryUnits`. The History set editor and the plan's weight boxes on Active use `boxUnit` and `boxValue` (`src/rules/units.ts`): the exercise's Enter in unit, else its own unit; each box shows its unit. `entryUnit`, the same rule, now also picks the phone's weight box unit. What the planner shows afterward stays on `view`.
- **Cardio offline**: `save()` checks `navigator.onLine` and catches a failed request (`isNetworkFailure`, `NO_CONNECTION` in `src/rules/cardio.ts`).
- **The planner's 1,000-row limit**: `readAllRows` (`src/lib/paged.ts`) reads a query a page at a time with `.range()` until a page is short; each of the planner's ten lists is ordered by its own order plus `id`, so no row is skipped or repeated between pages. Not changed: the workout page's own reads (`src/app/app/workout/page.tsx`) still read one page each; the biggest, the alternates, holds well under 1,000 for one account today.
- Tests: `tests/paged.test.ts`, `tests/rules/quick-fixes.test.ts`, `tests/browser/quick-fixes.spec.ts`.

### Fresh-check fixes as built (20 Dec 2026)

From the fresh check of items 1 to 6 (PR #141); Nate approved all as recommended (20 Dec). No database change. The kept-copy and sign-in fixes are in Section 6, "Only finished pages are kept".
- **Start today saves today.** Home no longer passes the date it was made with. `StartCampaign` (`src/components/start-campaign.tsx`) gets the account's time zone and works out `trainingDay(new Date(), timeZone)` when the button is tapped, so a Home left open overnight, or a kept copy shown the next morning, starts the campaign today. Tests: `tests/rules/campaign-run.test.ts`, `tests/browser/input-from-coach.spec.ts` (the browser's clock is set two days back; the saved date follows it).
- **A finished campaign no longer blocks Start today (decision A).** A campaign stays `active` after its last day until something ends it. `readyToStart` (`src/rules/campaign-run.ts`) now takes the training day and the account's shifts and marks the running campaign `over` with `campaignIsOver`; `canStartToday` offers the button when nothing runs or what runs is over. Starting then ends the old campaign through `startCampaignRun` (`src/lib/campaign-start.ts`), the routine the planner's Start now uses too: end the old one (only if still running), clear a finished campaign's overrides, set the new one running (only from draft or finished), then clear its old shifts. There is no single database request that changes two campaigns, and a new database function would have meant a live-database step for one rare tap, so the steps run in an order that is safe if the connection drops: if the new one cannot start, the old one is set running again; if even that is lost, the old one is finished and the new one still waits, and Home offers Start today again. Tests: `tests/campaign-start.test.ts`, `tests/rules/campaign-run.test.ts`, `tests/browser/input-from-coach.spec.ts`.
- **The Show toggle offline** says "Not saved: no connection. Try again when you have signal." (`unitNotSaved`, `src/rules/units.ts`, using `isNetworkFailure` from cardio); any other failure says "Not saved. Try again." and the detail goes to the console.

## 14. Feature introduction: the tour and tips (fix-order item 7, 20 Dec 2026)

What it must do is `docs/SPEC.md` Section 5, "Feature introduction: the tour and tips" (every word approved by Nate, 18 Dec), and its acceptance tests in Section 8. It is built in two pull requests: **7a** (this section's data, rules and data access; Opus 5.5, high, because it changes the database) and **7b** (the cards and screens; Sonnet 5.5, medium), which builds only on what is listed here.

### Data (migration `20261220000100_feature_introduction.sql`)

The rule: keep only what the account's records cannot already show.

| Kept | Where | Why it cannot be worked out |
| --- | --- | --- |
| A tour part finished or skipped, and when **Show the tour again** was last pressed | `intro_progress` rows `tour_home`, `tour_workout`: `done_at`, `replay_at` | Nothing else records seeing a card. A part plays again when `replay_at` is later than `done_at`. |
| Each tip: how many times it showed, when it last showed, **Got it** | `intro_progress` rows, one per tip: `shown_count`, `last_shown_at`, `done_at` | "Three times in all" and "one tip a day across the phone and the planner" need the count and the last time. |
| Each tip whose use no record shows: when its feature was first used | `intro_progress.used_at` | Opening set details, + Set, opening the tray, opening Stats, pausing, opening the planner, and changing the look and changing it back leave no trace in the account. |
| **Show tips** | `profiles.tips_on` (on to start) | A setting. |
| When a gym's equipment or notes (where its weights are kept, `src/rules/gym-weights.ts`) last changed after it was made | `gyms.contents_changed_at`, stamped by a trigger only | "Check your gym" needs "still as first made". `version` also rises when a gym is renamed or made the default, so it cannot tell. The trigger sees changes from the planner and from an accepted coach's card alike, and ignores any value written to it directly. |

Worked out, not kept (`public.intro_facts()`): finished workouts (finished with at least one set logged, not ended by a day sent from the planner; the latest twelve ids come along so a phone does not count twice one it finished offline), a gym saved, any gym's contents changed, a workout added (the starter library has none, so any workout), an exercise added (`created_via` planner or proposal; not one a swap made), an exercise swapped (`session_exercises.swapped_from_exercise_id`), a superset broken (`session_blocks.broken_at`), cardio logged (`cardio_logs`), a coach that has called the connector successfully (`connector_calls.ok`), the skin and accent, the Get set up marks (`profiles.setup_done`), the date joined and the time zone.

Security: `intro_progress` has row-level security; a person reads only their own rows, and a coach pass reads none (`app.can_write_uid()`). Nobody writes it directly. Every mark goes through `apply_changes` as a change of kind `intro.mark` (`{ item, event, at }`), handled by `app.intro_mark`, which checks the caller is the account it writes for. `intro_facts()` is security definer, filters every read by the caller, and refuses a coach pass. Both are in `CALLABLE_BY_SIGNED_IN` (`tests/db/fixtures.ts`). The table is exported with Your data as `tour_and_tips`, and goes with the account when it is deleted. The coach eval reset leaves it alone.

**Merging marks.** Events: a tour part takes `done` and `replay`; a tip takes `shown`, `done` and `used`. The latest `done` and `replay` win, the earliest `used` wins, and each `shown` adds one, so marks from two devices or from a phone that was offline give the same result in any order. `apply_changes` remembers each change's id, so a showing sent twice counts once. A time from a phone clock running ahead is taken as the server's now. `applyMark` in `src/rules/intro.ts` merges exactly the same way.

### Rules (`src/rules/intro.ts`)

One call decides: `introNow(facts, moment, now)` returns `{ tour, tip }`.
- **Part 1** plays on Home when it was never finished or skipped (or Show the tour again since) and Get set up is finished or hidden (`setupClosed`, the same test as the panel). Input from Coach's card is included only with a coach connected (`coachConnected`: a coach has called the connector, or Get set up saw one).
- **Part 2** plays on the workout screen in the first workout (no finished workout yet), or the next one after Show the tour again, while an exercise waits for Start exercise, before any set, with the keypad closed. A first workout left without it does not bring it back in the second (spec Section 8).
- **A tip** shows only with Show tips on; once two workouts are finished; if no tour part plays and nothing has shown in this visit; if no tip has shown on this training day (the day rolls over at 3:00 am in the account's time zone, as everywhere else), on the phone or the planner; on the workout screen only while an exercise waits for Start exercise or between sets, never with the keypad open or rest counting down; and only if it is not done (Got it, its feature used, or shown three times) and its moment has come. The first in the spec's table wins. The tour is not held back by any of the tips' limits.
- The words: `TOUR_CARDS`, `TIPS` (with each tip's screens and its button on Home and in the planner), `TIP_BUTTON_LABEL`, `PLANNER_ADDRESS`. Settings > Getting started > Tips lists `TIPS` in order.
- Tests: `tests/rules/intro.test.ts` (every tip's moment and "used", the limits, the tour, merging, offline), `tests/db/intro.test.ts` (security, merging, the facts, the gym stamp), `tests/supabase/intro.test.ts` (the same doors on Supabase's own local version).

### Offline

The phone records every mark through the outbox (`src/lib/outbox.ts`): kept in the phone's storage the moment it is made, sent with everything else when there is a connection. The phone also keeps its own copy of the facts (`ci2:<user>:intro`, `src/lib/intro-phone.ts`): the newest answer from the account plus every mark made on the phone since. `phoneFacts` picks the newer of the page's facts and that copy, so a page shown from the service worker's kept copy with no signal (older facts) never brings back a tip already dismissed; Show tips, once saved, goes into that copy too with the account's time of the save (`tipsOnPhone`, `withTipsOn`, `tipsSetAt`), and wins over any page's facts read before it, so a page kept with tips on shows no tip after they were turned off (fresh check, 22 Dec); with fresh facts it adds the marks still waiting; and it counts workouts finished on the phone but not yet sent (`pendingWorkouts`), so "from the third workout on" holds at a gym with no signal. With no facts at all (a phone that never loaded them), nothing shows.

### How 7b's screens use it

- **Load** (server, with the page): `readIntroFacts(supabase)` from `src/lib/intro.ts` on Home (`src/app/app/page.tsx`), the workout page (`src/app/app/workout/page.tsx`), Settings and the planner's layout. If the read fails, pass `null`: the phone falls back to its copy, the planner shows nothing.
- **Decide** (client): on the phone `introFactsOnPhone(userId, facts)` then `introNow(…)`; in the planner `introNow(facts, { screen: 'planner', shownThisVisit }, Date.now())`. Decide again when the moment changes (the workout screen builds a `WorkoutMoment` from its own state; each moment stays true while it lasts on screen: "just skipped" until the next exercise starts, "last planned set logged" until the exercise changes, "minutes away" from the last activity when the screen comes back into view).
- **Record** on the phone with `markOnPhone(userId, [{ item, event }])`, in the planner with `markNow(browserClient(), …)`:
  - a tip appears: `shown`; **Got it**: `done`; a tour part's **Done** or **Skip tour**: `done` (leaving mid-tour records nothing, so it plays again next visit);
  - a feature used (`MARKED_WHEN_USED`): opening set details `set_details`, **+ Set** `add_set`, opening the tray `tray`, opening Stats `stats`, **Pause workout** `pause`, any planner page opening `planner` (once a visit is enough), changing the skin or accent in Settings or the planner `look`;
  - **Show the tour again**: `TOUR_AGAIN`; **Show tips**: `setShowTips(sb, userId, on)` (a direct profile update, as the other settings are; it returns the account's time of the save, `profiles.updated_at`, for the phone's copy).
- **Show**: a small card beside its control, with an arrow, never pushing the layout (spec Section 5). `tipFor(id, screen)` gives the words and the button; buttons on the phone: Log cardio, Open Settings, Open my coach, Use it on a computer; in the planner: Set up my gym and Check my gym (Profile and gyms), Open the Library. **Use it on a computer** in Settings shows `PLANNER_ADDRESS` with Copy and Share (`navigator.share`, the iPhone's share sheet); the planner tip's and the coach tip's buttons do the same on Home (Nate, 20 Dec), the coach tip's with `COACH_SETUP_ADDRESS` (`computerAddress(id)`).

### Own choices in 7a (confirmed by Nate, 20 Dec)

- A **finished workout** for the counts is one finished with at least one set logged; a workout started and left (auto-finished with no set) and one ended by a day sent from the planner do not count.
- An exercise a **swap** added to the library does not count as "added an exercise".
- While a **tour part** plays, no tip shows in that visit.
- "A coach **connected**" is a coach that has called the connector successfully, or Get set up having seen one; disconnecting later does not undo it.

### As built in 7b (fix-order item 7b, 20 Dec 2026)

- **One card component**, `src/components/intro-card.tsx`: drawn into the page's end (a portal) at a fixed place beside the control it points at, found by the control's `data-intro` mark (below it if there is room, else above, else floating at the bottom with no arrow), and measured again on a timer, on scroll and on resize. It is out of the layout (no scrolling, nothing moves or shrinks); its body has `pointer-events: none`, so the controls behind it work, and only its buttons catch taps. Colors are the accent tokens (`.intro-card` in `globals.css`). `ComputerAddress` there shows the address with Copy and Share.
- **Home**: `src/components/intro-home.tsx`, with the facts read by the page (`src/app/app/page.tsx`). It decides once as the page opens: part 1 of the tour, or one tip (recorded `shown` at once). Home scrolls the control into view. **Workout**: `src/components/intro-workout.tsx`, given a `WorkoutNow` by `workout-app.tsx` (which also marks the features used there: set details, + Set, the tray, Stats, Pause). A chosen card stays until it is dismissed, until its moment ends (a tip: `tipMoment`; the tour: a set is logged) or the feature is used; it hides while the keypad is open, a rest counts down (tips) or a sheet or the tray covers the screen. One card a visit. **Planner**: `src/components/intro-planner.tsx` in the shell, marking `planner` used on every planner visit and showing one tip beside the Menu button or the Library tab (not on the page its button goes to). **Settings**: `src/components/getting-started.tsx`.
- Home and Settings send marks still waiting (made with no signal) now and whenever the connection returns (`sendWaitingMarks`), since neither has its own sync.
- No database change.

Later idea, not built: the coach connector knows nothing of the tour or tips. It could one day read which tips were shown, to avoid suggesting what the person already found.

## 15. Faster server pages (fix-order item 9, 21 Dec 2026)

- **Where the server runs.** `vercel.json` sets `"regions": ["cle1"]` (Cleveland) for every server function: the pages, `/api/*` and `/mcp`. The Supabase project `chalk-and-iron` is in us-east-2 (Ohio); Vercel's default, iad1 (Virginia), is further from it. The scheduled jobs are the database's own (pg_cron calling `/api/rest-due` and `/api/notify-due` over the web), and push sending calls the phone makers' push services over the web, so neither depends on where the function runs. To undo: delete `vercel.json` (or its `regions` line); the project goes back to its Vercel setting (iad1).
- **Reads side by side.** After the signed-in check (still `auth.getUser()`, still first, still a redirect to sign-in), a page starts every read that needs nothing from another read in one `Promise.all`. Home: profile, running session, campaigns, shifts and the intro facts together; then today's workout and the weekly check-ins together (they need the profile's time zone); then the exercise names (they need today's workout). The workout page reads the intro facts with its eight library reads. The planner layout reads the profile and the intro facts together. Coach, cardio and Settings read one thing after the check and had nothing to run beside it. `loadToday` keeps its three steps, each needing the one before. The proxy's own `getUser` (which keeps the sign-in fresh) is unchanged.
- Database round trips after the signed-in check: Home 7 to 5, the workout page 5 to 4, the planner layout 2 to 1.

## 17. Usage on the Admin page (28 Dec 2026)

Nate's yes, 28 Dec: he wants to see when each account was last used, and simple figures such as sign-ins and workouts. Migration `20261228000100_usage.sql`; it only adds.

- **What is kept.** `usage_days`: `user_id`, `day` (the training day), `signed_in_at`, `first_used_at`, `last_used_at`; one row per person, day and sign-in. It says when, never what. Each person can read their own, and it is in their export (`days_used`). It goes with the account.
- **Noting a use.** `record_use()` takes nothing from the phone: the person, day, moment and sign-in are all the database's own. It refuses a coach's pass and a deactivated account. `src/components/record-use.tsx`, in the root layout, calls it when a phone or planner page opens, when the app comes back on screen, and every ten minutes while it stays there, at most once in ten minutes for each page load (`src/rules/usage.ts`). With no connection the note is dropped, not kept for later. It is left out of "Saving…" (`isChange`, `src/lib/save-status.ts`).
- **A sign-in** is known by when it began (`app.signed_in_at()`), which renewing it keeps. A phone stays signed in, so this figure stays low; "last used" and "days used" say more.
- **The figures.** `admin_usage()`, for an admin only, gives one line per account: last used, days used in the last 30 training days, sign-ins, workouts (all, and last 30 days) and the last workout's date. A workout counts when it is finished and has a set or cardio row logged, as in the coach's weekly summary; the first part of one split by a coach's change does not. Cardio logged on the Cardio screen, outside a workout, is not counted.
- **Data made before this.** Workouts are counted from the ones already saved. Use and sign-ins start when each person first opens the new version; until then the page shows a dash.
- **Why a new function** and not more columns on `admin_list_accounts`: changing what a function returns means dropping it first, and the live app calls it.
- Tests: `tests/db/usage.test.ts`, `tests/rules/usage.test.ts`, `tests/browser/admin-usage.spec.ts`.

## 18. Show Me: the form demos (28 Dec 2026)

The plan, the review and the builder's guide are in `docs/FORM_DEMOS.md`; this is how the screen works. No database change.

- **Who sees it.** `src/form/lifts/index.ts` holds each lift's release: `draft` (nobody), `admin`, `everyone`. All the lifts drawn so far are open to everyone (52 on 1 Jan), so everyone has the button (`showMeOffered`); a new lift starts again at `draft`, then `admin`. The workout page reads `is_admin` on the server and it travels with the kept page, so it also works offline.
- **Which demo.** `demoFor` accepts only the very same name. An exercise with any other name asks for its own (Section 19); the app does not suggest lookalikes (Nate, 29 Dec).
- **The screen** (`src/components/show-me.tsx`) is a sheet over the workout or the planner, so the workout and its rest timer carry on, and the "Rest over" banner shows above it. The clock of the rep lives outside React; only a change of phase redraws the words. It stops drawing when the figure is scrolled out of view.
- **In the planner** (30 Dec) the button is in the exercise panel (`src/app/planner/exercise-panel.tsx`), so Details leads to it from every list of exercises. The panel stands beside the page from 900 px up. Below that, and in Library > Exercises (no column for it), `openPanel` in `planner-data.tsx` opens it as a sheet, which closes when the page changes. Escape closes Show Me first, then the panel.
- **One 3D stage for each opening.** The moving figure and the muscle map share it, and it is ended on closing, because a phone allows only a few.
- **Loading and offline.** The 3D code and the lift load on opening. They are ordinary app files, so the service worker keeps them (Section 6) and a demo opened once works with no signal. If they cannot load, the screen says so and offers Try again. If the browser cannot draw 3D, the written steps stay.
- **Colors.** The main muscles take the chosen accent and the helpers a paler mix of it; with a white accent (Liquid Color's own) the reviewed orange stays. The figure stands on the same dark ground in every skin, so it is always easy to see.
- **Lines and views a lift may add** (28 Dec, `src/form/lift.ts`): `note` under the name, `mapNote` under the muscle map, and close-up views, which bring the camera nearer. "Start easy. Stop if you feel pain." stands above the steps on every lift. The map grows so that no muscle's name is cut off, and two lines never cross. A machine part between the eye and the body turns to glass (`nearGlass` in `gear.ts`).
- **Reduce Motion:** it starts still. The person moves the slider, or presses Play.
- **The dial row it sits in** (Nate, 28 Dec). `DialView` in `workout-app.tsx` draws the exercise clock twice, in two colors, each copy clipped to one side of the fill's edge, and the rest in a tab on the ring. Budget and Last time sit beside the dial, which saves a row.
- **Step by step** (29 Dec): a second tab for a lift with a guided lesson: the squat, the bench press, the deadlift and the overhead press. `src/form/lessons/index.ts` holds each lesson's own release (`draft`, `admin`, `everyone`), and a test stops it from opening wider than its lift. The lesson file loads when Show Me opens, so it works with no signal afterwards.
  - The player fills the height that is left, so the lesson never scrolls. Its clock moves on by itself, waits while the person turns the figure, and fades instead of turning when two views are more than 80 degrees apart, the rack comes or goes, or the body, a foot, the bar or a dumbbell has to start somewhere else. Pointers are drawn over the figure from its real joints at every frame.
  - The step is kept on the phone with the workout's id (`lesson` in `src/lib/phone-store.ts`), so another workout starts afresh. It is never sent to the server. The last step clears it. In the planner nothing is kept.
  - Reduce Motion: each step stands still at its chosen moment; Next moves on; Play plays that step.
- Tests: `tests/form/show-me.test.ts`, `tests/form/lessons.test.ts`, `tests/browser/show-me.spec.ts`. `tests/form/lab/screen.html` shows the same screen outside the app, for recordings.

## 19. Ask for a demo (29 Dec 2026)

Nate, 29 Dec: "If a demo doesn't exist we should expose the request a demo button there." The plan is `docs/FORM_DEMOS.md` Section 5. Migration `20261229000100_demo_requests.sql`; it only adds.

- **What is kept.** `demo_requests`: who asked, the exercise, its name, muscle group and equipment as they were then, how the exercise was added, and the decision (`waiting`, `making`, `declined` with an optional reason). One row for each exercise. The person's name and email are read from the account when the card is shown, never copied. Each person can read their own rows, and they are in the export.
- **Asking.** `request_demo(exercise)` takes only the exercise; the database fills in the rest. It refuses a coach's pass, another person's exercise, one not yet saved to the account, and cardio. Asking again answers with the request already there. After a rename it is a new request, because it may be another lift.
- **Deciding.** `admin_demo_requests()` and `admin_decide_demo(requests, status, reason)`, for an admin only. One decision covers everyone on the card.
- **"Ready" is not stored.** The app knows which demos are open (`demoFor`). Once a lift's demo opens, the exercise plays it, and its card and its place on the to-make list go.
- **The notification** is a third kind in the `notifications` queue (`demo_request`), one for each admin whose phone allows them, never for the admin's own request. It is dropped if the request was decided first. It has no switch of its own.
- **No connection:** the button says so, and only when the phone itself has none (`askProblem` in `src/rules/demo-requests.ts`). Any other failure says what it is: no answer from the account (asked twice), or a fault on our side. Show Me's own files say the same way why they did not load (`src/lib/online.ts`). Nothing is kept on the phone to send later.
- **What went wrong on 29 Dec.** The first friends to ask were told they needed a connection. The live database did not have this migration's table, and the app called every failure "no connection". `npm run live-check` (`scripts/live-check.mjs`) now asks the live database, reading only and signed out, whether it knows every table the migration files create. Run it after Nate runs a migration and before the merge.
- **Data made before this:** nothing changes. Every exercise already saved can be asked about, including one a swap made with no muscle group or equipment.
- Tests: `tests/db/demo-requests.test.ts`, `tests/rules/demo-requests.test.ts`, `tests/supabase/notifications.test.ts`, `tests/browser/demo-requests.spec.ts`.

## What happens next

1. Nate answered every row of the decisions table on 16 November, and Section 10 on 17 November. Both sets of answers are recorded in this document, and the spec is updated wherever an answer changes a product rule.
2. Every question in Section 10 is answered. The few small details once marked "awaiting Nate's confirmation" were accepted with the design's approval on 17 Nov, and stand unless Nate changes them:
   - question 12: "the heaviest previous set" means last session's; a planned weight wins over the seed; the box is empty the first time; reps are pre-filled from the plan;
   - question 14: a workout's bodyweight volume shows as its own figure beside the pounds total;
   - question 39: Skip inside a superset skips the whole superset;
   - question 41, breaking a superset during a workout: the five details that are this design's own choices, listed in that row.
3. Nate approved this design on 17 November 2026. What is being built now is in `docs/NEXT.md`; what was done, by date, is in `docs/LOG.md`.

### Screen fixes (27 Nov, Sonnet 5.5, medium)

- **The workout's + and − buttons.** The Coach setup step boxes used the class `step`, which also matched the workout's `btn step` buttons and made each a column with its label at the top. The setup boxes are now `setup-step`. A browser test compares each button's centre with its number's centre on a phone and a desktop width.
- **Start another workout** (`/app/workout` with nothing running) shows two choices. **Pick a workout** is a search box over the saved workouts, with the eight most recently started first (from `sessions.workout_id` and `started_at`, newest 500 sessions read) and the rest A to Z; a search shows matches A to Z. **Ad-hoc workout** (formerly "Quick workout") is the exercise picker, with **Start workout** above the list. An ad-hoc session is still saved with source `ad_hoc`; the database is unchanged. "Off-plan workout" is the general term (spec Section 1).
- **The planner's Menu** (`src/app/planner/(shell)/shell.tsx`): four tabs (Active, Library, History, Input from Coach) that never wrap; a Menu button holds Vocabulary, Coach setup, Profile and gyms, Account, Admin (read from `profiles.is_admin` in the layout) and the lb/kg switch. A **Home** button beside the Menu goes to the phone's Home (Nate, 11 Dec; it replaced the Menu's "Phone home"). It closes on choosing, Escape or a click outside.

### The active workout screen fits one phone screen (17 Dec 2026)

Built from Nate's decisions of 17 Dec (`docs/SPEC.md`, "Phone: active workout"). All in the shared stylesheet, so every skin gets the same layout (rule 6). The room came from the top of the screen, not the set list: the save status moved under the pull tab in the top row (`.pull-wrap`, a compact `SyncLine`); the exercise box is 82 px (96 in a superset box), taller by 24 px only while it carries a Break superset or Undo break button, which now sits beside the superset label; the dial row is 100 px (the budget and the rest line share one line); Swap, Stats and the main button share one bottom row inside the entry (`.entry-actions`; when paused, with no entry, they stand alone); Undo last set sits beside the Reps label; the rest-alert prompt moved to Home (`src/components/rest-alerts-prompt.tsx`, shown by the Get set up panel's file once that panel is closed or finished) and Settings. On the phone every `.btn.small` is 44 px tall (`.phone .btn.small`); the planner's stay 36. Measured on a static copy of the markup with the built CSS: 393 × 759, in all three skins, the main button ends at 751 px (before: the page was about 1,035 px tall, with Log set at 806 to 860). The same layout on an iPhone SE (375 × 667) is about 748 px tall, so it scrolls.

### Loading and error screens (18 Dec 2026, fix-order item 4a)

Next.js shows a route's `loading.tsx` while its server work runs (the page's Supabase reads wait behind it, so the shell of the page arrives at once and the content streams in) and its `error.tsx` when that work throws. Both are built from two shared files, `src/components/loading-screens.tsx` (skeletons made of the existing `.page`, `.panel` and `.row` classes plus `.skel` blocks in `src/styles/globals.css`, colored only by `--line`, so every skin works; the global Reduce Motion rule stops the pulse) and `src/components/route-error.tsx` (a client component: plain message, **Try again** calls `reset()`, **Home** link; the error goes to `console.error`, never the screen).

- **Loading:** `src/app/app/loading.tsx` (Home shape, also the fallback for any phone page without its own), and one each in `app/coach`, `app/settings`, `app/cardio` and `app/workout`; `src/app/planner/loading.tsx` (heading, tabs, panels: it sits above `(shell)/layout.tsx`, whose own profile read it covers) and `planner/account`, `planner/admin`. No `(shell)` one: the planner pages are client pages that read through `PlannerProvider`, so they have no server wait of their own, and the shell already says "Loading your library…". Sign-in, register, reset and consent pages are client pages with no server wait: none. The workout page has one because without it Home's skeleton would flash there; it holds back nothing, since the running workout is read from `localStorage` once the page's code is in, and when the phone is offline the service worker hands back the kept page whole, with nothing left to wait for.
- **Error:** `src/app/error.tsx` (everything else; Home goes to `/`), `src/app/app/error.tsx` (Home goes to `/app`), `src/app/planner/error.tsx` (Home goes to `/planner`) and `src/app/global-error.tsx` (when the root layout itself fails; it carries its own `html` and `body` and imports the style files).
- **Test hook:** `src/server/e2e-fault.ts`, called at the top of the phone Settings page and the planner layout, slows (4 seconds) or throws for a request carrying the header `x-e2e-fault` — only when the server runs with `E2E_FAULTS=1`, which only `playwright.config.ts` sets. `tests/browser/loading-screens.spec.ts` adds the header with route interception.
- The service worker (`public/sw.js`) and the offline fallback are not touched here: that is item 4b.

## 16. Planner edits read only what changed (23 Dec 2026)

Nate's yes, 23 Dec, after the speed review. The planner holds the whole library in the browser (`src/app/planner/planner-data.tsx`), and used to read all of it again after every edit. No database change.

- **Each edit names its lists.** `reload(['items'])` reads only those, plus what the database itself changes with them (`ALSO_CHANGES` in `src/lib/planner-reads.ts`: workout rows and campaign days both take overrides with them). `tests/db/planner-reads.test.ts` makes each kind of edit the planner makes and fails if a list that would not be read has changed.
- **Everything is still read** when the planner opens, after a save the database refuses (the screen may be behind), after a card is decided in the planner (new: an accepted card used to show only after the next edit), and once more after an edit when the last full read is over a minute old. That last one runs behind the edit, so a change made on the phone still arrives.
- **Overlapping reads.** Each list shows only the newest read that covers it, so a slow full read never puts back an old value. A list whose read failed is read with the next edit, and the error stays until then.
- **Fewer rows redrawn.** A row that came back unchanged keeps its object (`keepSameRows`), and the Exercises table redraws only rows that changed (`ExerciseRow`).
- **Measured** in a test browser with the starter library, 12 workouts and a stand-in database answering in 60 ms. One changed number in a workout: 13 requests and 252 KB became 3 and 21 KB; Enter to the tick, 0.20 s became 0.13 s. One on Exercises: 13 and 252 KB became 2 and 100 KB; 0.24 s became 0.14 s, and on a computer slowed four times, 0.34 s became 0.18 s. Most of what is left is the two trips to the database (save, then read back).
- Tests: `tests/planner-reads.test.ts`, `tests/db/planner-reads.test.ts`, `tests/browser/planner-reads.spec.ts`.
