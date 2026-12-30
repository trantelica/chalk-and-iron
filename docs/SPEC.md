# Chalk and Iron: build specification package

16 November 2026, updated 20 November 2026 · Owner: Nate

This file is the master copy of this document, and the copy the coding agent builds from. An earlier copy, a Claude Doc at https://claude.ai/artifact/2PQjcQy6EkoHzrdhJ1QDrK, was retired on 16 November 2026 and is no longer kept up to date.

## 1. How to use this package

Chalk and Iron is a personal weight-lifting tracker with three parts: a phone web app for logging workouts, a browser planner for building them, and a connector that lets each user's own LLM project act as their coach. An AI coding agent builds it under Nate's oversight.

The tappable prototype is the reference for look, layout and interaction: `prototype/index.html` in this repository. Where the prototype and this document disagree, this document wins. Section 5 lists what the prototype does not cover.

### Rules the build must never break

1. **No AI inside the app** (confirmed by Nate, 27 Nov 2026). The app makes no outgoing calls to any LLM. The user's LLM calls the app, never the reverse. All coaching comes from the user's own ChatGPT or Claude project through the connector.
2. **No silent coach changes.** Every change a coach requests arrives as a proposal the user accepts or rejects. Nothing a coach sends is applied directly.
3. **The library is never changed by use.** A workout never alters an exercise. A campaign never alters a workout. Day-level changes live on the campaign day only.
4. **One canonical unit.** Weights are stored in pounds. Each weight is entered in that exercise's own unit (its Enter in setting). Everything shown afterward (graphs, records, history, totals) is in the account's Show weights in unit. The display setting never changes the unit you enter in. (Nate, 20 Dec)
5. **The app owns the history.** Every set ever logged stays in the app database. The LLM reads it through the connector and holds no data of record.
6. **One layout, many skins.** Themes change colors, fonts, corners and backgrounds. They never move or resize elements. One screen is excepted: the finished-workout summary, where each skin has its own three designs (Nate, 24 Dec 2026; Section 6, Celebrations).
7. **No hard-coded colors or fonts.** Every visual value comes from a theme token.
8. **Built for non-technical people.** No keys, config files or developer steps for a friend joining. Setup happens in a browser with plain instructions.

### Terms

| Term | Meaning |
| --- | --- |
| Exercise | One movement in the library, such as Incline Dumbbell Press |
| Workout | An ordered list of exercises with sets, reps and rest |
| Campaign | One to six consecutive weeks with workouts assigned to days |
| Session | One performed workout, with everything logged in it |
| Off-plan workout | Any workout that is not from today's campaign day or a day sent to the phone for today (Nate, 27 Nov). Started from Home's Start another workout, either by picking a saved workout or as an ad-hoc workout |
| Ad-hoc workout | The specific kind of off-plan workout built as you go from exercises chosen in the library (formerly "Quick workout"; Nate, 27 Nov). Its source in the database is `ad_hoc` |
| Superset | Two or three exercises bound together and performed in alternation, each with the same number of sets |
| Time budget | The time allocated to an exercise for its work and rest |
| Proposal | A change requested by a coach, waiting for the user's decision |
| Skin | A complete visual theme applied to the fixed layout |

## 2. Product requirements

The app tracks weight lifting first and cardio second, for Nate and a small group of friends who each have their own account and data on one shared instance. The phone app runs as an iPhone home-screen web app. The planner runs in a desktop browser.

Out of scope: nutrition, habit tracking, in-app messaging, payments, and any AI running inside the app.

### Accounts

- Sign-in, sign-out, profile editing and account deletion are self-service. Sign-in is by passkey (Face ID or Touch ID) and the app sends no email.
- A person who is locked out is reset by an admin. The app gives the admin ready-to-paste reset instructions with a single-use link to send from their own email. Making the reset link cuts off the old sign-in at once: old passkeys stop working, the person is signed out everywhere and their coach is disconnected. Opening the link sets up a new passkey.
- Registration is by invite. An invite link works once. Only an admin can make one, on an admin page. The app gives the admin ready-to-paste invite text to send from their own email. A person who was invited cannot invite others unless an admin makes them an admin.
- An admin can create, deactivate, reactivate, reset and delete accounts, and make another user an admin. An admin cannot see what is in anyone else's workouts. The Admin page shows, for each account, how much it is used: when last, days used in the last 30, sign-ins, workouts finished (all, and in the last 30 days) and the last workout's date (Nate, 28 Dec). An admin's delete has the same 14-day grace period as a self-service delete, and an admin can undo it during that time.
- Each user sees only their own library, history, campaigns and proposals.
- A setup walkthrough covers adding the app to the home screen, allowing notifications, and connecting a coach.
- Full data export on request: a zip holding one file a spreadsheet can open for each kind of record, plus one complete file for moving to another tool.

### Library

- Holds exercises, workouts and campaigns.
- **Exercises** carry a name, muscle group, focus, equipment, default unit, work seconds per set, rest seconds, a persistent note and three swap alternates.
- An exercise can be renamed at any time and keeps all its history.
- The library grows as exercises are added by hand, by a swap, or by an accepted coach proposal.
- The app warns when a new name is a near-duplicate of an existing one.
- **Workouts** list exercises in order with sets, reps, an optional rest that overrides the exercise default, and an optional superset letter. A workout can be copied.
- **Campaigns** run one to six consecutive weeks. Each day holds a workout or is a rest day.
- **Library is for design, Active is for running (Nate, 27 Nov).** A campaign's design is its name, its number of weeks and which workout (or rest) goes on which day of which week; the workouts hold their exercises and default sets and reps. The Library's Campaigns tab edits only that, plus New campaign and Copy this one (a copy has the same days and no overrides). It is fully editable in every state, finished included (Nate, 4 Dec: a campaign is a reusable design, overridden day by day where it runs). It shows a plain status line (Draft, Running since a date, Finished, with no end date because editing a finished campaign would move it; Nate, 5 Dec) and, for a running campaign, "This campaign is running; changes to its days apply from today on" with a link to Active. It has no start date, Activate, Shift, Undo shift, End campaign, Mark finished or Run again.
- A campaign day can override the exercise, sets, reps, weight and rest for any row. Overrides apply to that day only. They are this run's progression and belong in Active, where the user (or an accepted coach card) adjusts them as the run goes; a new run starts clean from the workouts' defaults and does not copy the last run's overrides.
- **Active runs a campaign.** At the top: the running campaign on real dates with Shift forward a week (not offered once the campaign's last day has passed), Undo last shift and End campaign; or, when nothing is running, **Start a campaign**: pick one from the Library, choose a start date and press Start (confirming first if another campaign is running, which then ends). Below, as before: pick a week and day, change that day's sets, reps, weight and rest, and Send to phone.
- When a campaign ends, the app prompts the user to ask their coach for the next one. It does not repeat or extend by itself. During the campaign's last week, Home shows a note to ask the coach for the next one, saying "Ask your coach in ChatGPT or Claude for the next campaign", with the **Open my coach** link. Nothing is copied (Nate, 24 Nov; 27 Nov). The user can **run a finished campaign again** from a new start date: the same campaign, not a copy (Nate, 21 Nov).

### Logging a workout

- Today's workout comes from the active campaign, with that day's overrides applied. The user can also start any saved workout, or build an ad-hoc workout from library exercises; both are off-plan workouts.
- Each exercise has a **Start exercise** button, so walking, setup and waiting for equipment are not counted.
- A set is logged with weight and reps. Both can be typed or stepped. Steps are 5 in the selected unit for weight and 1 for reps.
- The weight display is switched per exercise between pounds and kilograms. The phone remembers the choice for that exercise as a display setting. It is not an edit to the library exercise and does not change its default unit. Bodyweight exercises have no switch.
- Last session's numbers for the exercise are shown while logging.
- **Seeded weight.** When the plan sets no weight, the weight box for each set is pre-filled with the weight of the same set from the last session of that exercise. If that session had no such set, it is pre-filled with that session's heaviest set. For example, if set 1 was 80 lb and set 2 was 90 lb last time, today's set 1 seeds 80 and set 2 seeds 90, and a third set seeds 90. Tapping into the box clears it for a new number. Logging without touching it commits the seeded value.
- Reps are pre-filled from the planned reps.
- Sets have a type: warm-up, working or drop set. An effort rating (RPE, a 1 to 10 score for how hard a set felt) is optional. A long press on a set row opens set details, where the type and RPE are set. Tapping a set in the set list switches it between warm-up and working, whether or not the workout planned a warm-up. Choosing Warm-up or Working in the set details sheet does exactly the same as the tap (decided 20 Nov): the same added or removed set, the same superset pairing, the same 24-set limit and budget. Drop set and RPE only change the label, and add nothing. When a set becomes a warm-up, a working set is added after it, so the number of working sets stays as planned, and the time budget grows by one set's work and rest. Tapping it back removes the added set if it has not been logged.
- During a workout the user can skip, reorder or add exercises from the workout tray, and break a superset into individual exercises (see Supersets).
- **Changes for today only** (Nate, 19 Nov). During a workout the user can add a set (the **+ Set** button beside the dial, or the tray), remove a set not yet logged, and change an exercise's rest (the tray, in steps of 15 seconds, 0 to 10 minutes). In a superset these apply to every member, so it stays paired and equal: + Set adds a round. A set added after the last one, once the rest has stopped, gets the rest it would have had, counted from when that last set was logged; none if that time has already passed (Nate, 12 Dec). They change that session only. They never reach the library, the campaign, other days or other scheduled instances of the workout.
- **Pause** (Nate, 19 Nov). The tray offers Pause workout. Pause stops the workout clock and the open exercise's clock, and ends any rest and its alert. Resume carries on from there, and paused time is never counted. A paused workout does not finish itself after 30 minutes of no activity; it finishes itself after 2 hours paused, ending at the pause.
- **While typing a weight or reps** (Nate, 19 Nov), the screen keeps only the exercise name, a slim line with the exercise clock and any rest, the current set, the two boxes and Log set, so the keyboard covers nothing needed. Log set works in one tap without closing the keyboard first. The page stays at the top while the keyboard is up, with no empty space to scroll past. If that cannot be made to work on the iPhone, this layout is dropped and the screen stays as it is while typing (Nate, 19 Nov).
- A session survives a closed tab, a crash or a lost connection. Sets logged offline sync when the connection returns.
- **Weak signal** (fix-order item 4, Nate, 17 Dec). With no connection the phone app opens from the copy saved on the phone. **Home opens from its saved copy at once on any connection, then brings itself up to date in place** (Nate, 23 Dec), so for a moment it can show older information, such as yesterday's workout; if the sign-in has run out, it goes to sign-in. On a weak connection every other screen waits at most about 3 seconds for a fresh page, then opens its saved copy, which is brought up to date in the background for the next time. The first time a screen is opened there is no saved copy yet, so it waits for the network. Only a screen that loaded fully for a signed-in person becomes the saved copy, never an error screen or a sign-in page; signing out, or anyone signing in, joining or using a reset link, clears the saved copies (Nate, 20 Dec).
- The screen stays awake during a session.

### Supersets

- Exercises sharing a superset letter are performed in alternation. A superset has two or three exercises.
- Every member of a superset has the same number of sets. Reps can differ. Members stay paired and equal, in the plan and during a workout. Any change to sets in a superset applies to all its members.
- Switching a set to a warm-up inside a superset switches that whole round: each member's set in that round becomes a warm-up, and each member gains one working set. Switching back undoes it for all members, if the added sets are not logged.
- Logging a set moves to the next member with no rest. Rest starts after the last member of each round.
- A superset shares one exercise clock and one time budget.
- **Breaking a superset.** When equipment for a superset is taken or in use, the user can break the superset into individual exercises during a workout. Each keeps its sets, reps and weight as defined. A break splits every member apart, including in a superset of three. It applies to that session only and never changes the library workout or the campaign. After the break each exercise has its own exercise clock and time budget, and rest follows every set, using that exercise's own rest. It can be done before the superset starts or part-way through: sets already logged stay, and only the sets left are done individually. It can be undone until a set is logged after the break.

### Timers

- **Workout clock:** total elapsed time for the session.
- **Rest timer:** counts down after a set or superset round. It never holds anyone back: the next set can be logged, or another exercise opened, while it counts, and logging a set starts a new rest. It has no buttons (Nate, 28 Dec: +0:15 and Skip rest are gone; an exercise's rest is changed in the tray). When it ends the app shows a banner and plays a sound, and sends a notification if the app is not in focus. The sound mixes with music and never stops it. It follows the iPhone's silent mode: on silent there is no sound, only the banner (Nate, 17 Nov, after the iPhone checks).
- **Exercise clock:** counts down the exercise's time budget from Start exercise. Section 3 defines the budget and Section 5 the dial.

### Records, stats and graph

- Four personal records per exercise: heaviest single set, best set of 6 or more reps, best of 10 or more, best of 20 or more.
- The Stats screen shows the workout's elapsed time, efficiency, volume, sets done and records, then the active exercise's graph, estimated one-rep max and records.
- The graph clusters one bar per set by session. Bar height is weight and the number above is reps. A line shows session volume on a right-hand scale.
- For a bodyweight exercise every bar is the same height (1 BW), with the reps above, and the line shows the session's total reps.
- **Cardio records** (Nate, 30 Nov): per cardio exercise, longest time, longest distance and most calories, each counted only from entries that include that number. Ties follow the lifting rule: a tie is not a record, but the record moves to the latest date. A record set by a cardio row inside a workout gets the record celebration. Best pace over set distances may come later.
- The browser History view shows past sessions by workout and by exercise. Only logged sets can be edited or deleted, and a whole workout deleted (Section 10).

### Quick-swap

- Every exercise stores three alternates: bodyweight, basic gym and full gym.
- A swap replaces the exercise in today's session only. The alternate becomes a library exercise with its own history.
- If the alternate is not yet in the library, it is created at once. The phone offers a one-tap confirm of suggested details copied from the original: muscle group, focus, work and rest seconds, the unit (bodyweight for the bodyweight alternate, otherwise the original's unit) and equipment where it can be suggested. If the user does not confirm, the exercise still joins the library with what is known, and missing fields stay empty. The planner flags it as incomplete and never blocks its use.
- **A swap part-way through an exercise** (built 19 Nov, following the rule that a change to a running workout applies to sets not yet logged): the sets already logged stay with the exercise they were done on, which ends with them. Only the sets left are done as the new exercise, right after it, with its own Start exercise, clock and budget. In a superset the new exercise takes that member's place for the rounds left, so the superset stays paired and equal; the swap waits for the end of a round. The exercise swapped out stays in the workout as done, and its sets stay in its own history.
- **Any exercise in the library** can also be picked in the swap (Nate, 19 Nov), by searching the library under the three alternates. The same rules apply. For an exercise not in the library beyond the stored three, the user asks their coach.

### Coach

- The coach is not inside Chalk and Iron: the user talks to it in their own ChatGPT or Claude project, and Chalk and Iron receives the coach's cards to accept or decline. The phone has no chat with the coach. Nothing is copied out of the app (Nate, 27 Nov, keeping rule 1: the app never calls an AI): the app **guides** instead. A guide, **"What you can ask your coach"**, gives example things to say, grouped by moment (In the gym; Planning; Checking in; If you decline a coach's card; About you and your gyms), each group ending with one line on what happens next: the coach sends a card, the user accepts or declines it in Chalk and Iron, and nothing changes until they do. Every example is something the coach can carry out with the connector's tools. The one list of examples is kept in one data file (`src/lib/coach-guide.ts`), shared by the coach instructions, Coach setup and the Coach screen. The guide is on the Coach screen and at the end of Coach setup, with the **Open my coach** link (the https link saved in Coach setup; if none is saved it says where to add it).
- The coach reads the user's profile, gyms, library and history, and proposes changes. Section 4 covers the connector.
- The app keeps a coach profile and gym profiles (equipment lists) that the coach reads. The coach profile is filled in by a **coach intake** (Nate, 24 Nov), the first step of Coach setup: coach style, experience, up to three ranked priorities, progression pace, workout length, days per week, variety, goals, injuries and limits, exercises I like, exercises to avoid, and anything else about how to coach me. Section 4, "Coach intake", has the choices. If the intake is skipped, the coach runs it as a conversation and proposes the answers as one profile update.
- Home's week view marks each week in which the coach read the weekly summary (a check-in), with a count of check-ins in a row (Nate, 24 Nov).
- The coach acts only when it is asked: by the user in a chat, or by a scheduled task the user sets up in their LLM app, such as a weekly check-in. The app never contacts it (rule 1).
- Proposals arrive in Input from Coach, on the phone and in the planner. Each is accepted or rejected.

### Other

- **Cardio:** logged separately from weights with type, duration, distance and notes. Entry is manual in the web version. **Cardio can also be a row inside a workout** (Nate, 19 Nov, option A), and cardio exercises carry a heart symbol so they stand out. Built in Phase 5, with these rules (Nate, 30 Nov):
  - A cardio row is planned as minutes, with distance and calories (kcal) both optional, and logged the same way. Its time budget is the minutes, and it counts toward efficiency like any exercise.
  - One cardio list: a cardio row logged inside a workout also shows in the cardio entries and in what the coach reads (`list_cardio`, the weekly summary), marked "in a workout".
  - Starter cardio exercises (approved by Nate, 30 Nov): Treadmill run, Outdoor run, Incline treadmill walk, Outdoor walk, Stationary bike, Outdoor ride, Rowing machine, Elliptical, Stair climber, Air bike, Ski erg, Swim, Jump rope. Equipment is "cardio machine" for the machines and "bodyweight" for the rest (the outdoor ride included, since the list has no bicycle).
  - Swap alternates are optional for a cardio exercise, including one a coach proposes, because many are tied to one machine (Nate, 30 Nov). The rule of three alternates for a coach's new exercise applies to lifts only.
  - The coach can put cardio rows in the workouts and campaigns it proposes, and propose cardio exercises, guided by the intake's cardio answer (Section 4, "Coach intake").
  - Rules agreed by Nate (3 Dec): an exercise is cardio or lifting for good, set when it is made; a cardio row is 1 to 240 whole minutes, and one added without a plan starts at 10 minutes; a cardio row is never in a superset and never swaps with a lift, but it can be skipped like any exercise; a campaign day may set, change or clear a cardio row's distance and calorie targets, and always keeps its minutes.
- **Daily workout reminder** (Nate, 19 Nov): a notification on days with a planned workout, at a time the user picks, with an on and off switch in Settings. Built in Phase 5. Off until turned on; the time starts at 7:00 am; sent only on a day with a planned workout not yet started; it reads, for example, "Today: Push A" and opens Home (Nate, 30 Nov).
- **Coach-card notifications** (Nate, 30 Nov): one notification per coach card, sent when the card arrives, on once notifications are allowed; it shows the card's title and opens the Coach screen.
- **Notification switches** (Nate, 30 Nov): Settings has three, rest alerts, coach cards and the daily reminder, saved on the account and applied to every phone that allowed notifications. A phone allows notifications once, from Home's rest alerts prompt, Get set up, Settings, or the workout Start screen; the workout screen itself no longer asks (Nate, 17 Dec).
- **Weekly summary:** the coach reads the week's summary through the connector and writes it up in the user's own LLM project. The user can pass it on to an accountability partner themselves. An emailed summary and an in-app accountability partner are deferred to a later version.
- **Music:** the app never interrupts audio from another app. In-app music controls wait for the native version.
- **Look:** selectable skins, accent colors and backgrounds, with celebrations on a logged set, a record and a finished workout. Section 6 has the detail.

## 3. Data model

The app database is the single source of truth. Every record belongs to one user.

### Entities

| Entity | Key fields | Notes |
| --- | --- | --- |
| User | email, display name, weights unit (stored as `totals_unit`), skin, accent, background | The weights unit, set in Settings as "Show weights in", is the unit for every weight shown: graphs, records, history, volume and summaries |
| Coach profile | goals, injuries and limits, weekly schedule, free notes | One per user. Read by the coach, edited by the user or by accepted proposal |
| Gym | name, equipment list, notes, default flag | The equipment list is free text, not limited to the equipment vocabulary, so it can hold things such as a rower. Notes hold limits such as "dumbbells to 50 lb" |
| Exercise | name, muscle group, focus, equipment, default unit, work seconds per set, rest seconds, note, three alternates, assisted flag, load count, cardio flag, archived flag | Unit is lb, kg or bodyweight. The assisted flag and load count are the counting rules below (decided 17 Nov). A cardio exercise (heart symbol) has no weight, and its muscle group and alternates are optional (Nate, 30 Nov) |
| Workout | name, ordered items | Item: exercise, sets, reps, rest seconds (optional), superset letter (optional) |
| Campaign | name, start date, week count (1 to 6), status | Status: draft, active, finished |
| Campaign day | week, weekday, workout, overrides | Override per item: exercise, sets, reps, weight and unit, rest seconds. Any subset |
| Session | date, source, gym, start, end, status | Source is a campaign day or an ad-hoc workout (stored as `ad_hoc`) |
| Session exercise | exercise, order, superset letter, planned sets, reps, weight and rest, time budget, start time, elapsed seconds, skipped flag | A snapshot of the plan at session start. Breaking a superset changes only this snapshot, never the library |
| Set log | set number, weight in lb, entered value, entered unit, reps, set type, RPE, time logged, record types | One row per set. A bodyweight set is recorded as a weight of 1 bodyweight unit ("1 BW") and a rep count |
| Cardio log | date, type (a cardio exercise), duration, distance and unit, calories, notes, records | Logged on its own. A cardio row logged in a workout is a cardio entry too, in one list with these (Nate, 30 Nov) |
| Proposal | source, kind, payload, summary lines, status, created, decided | Status: pending, accepted, rejected, out of date or expired (Section 10 covers the last two) |
| Vocabulary | muscle groups, focus values, equipment values | One editable list per user, seeded from Section 4. Edited only in the browser planner |

A session stores a snapshot of what was planned. Later edits to the library or campaign never rewrite a past session.

### Units

- Canonical storage is pounds. One pound is 0.45359237 kg.
- Each set also stores the value and unit the user entered, so the app shows exactly what was typed.
- Entry is accepted in either unit and converted before saving.
- One account setting, Settings > "Show weights in" (Pounds or Kilograms, Nate, 18 Dec), governs what you see: graphs, records, history, workout totals and summaries, on the phone and in the planner. The planner has no switch of its own and reads the setting; a change in Settings reaches the planner after a reload.
- Each exercise's lb/kg switch on the phone is for typing only. It is labeled **Enter in: lb | kg** (**Assistance in: lb | kg** on an assisted machine, whose weight is the help it gives). The weight box and its steps, "Last time" and the set list show in that exercise's entry unit, so they match what you type. It never changes a graph, a record or a total, and the account setting never changes what is typed or the unit of the box, its steps or the set rows.
- The planner's weight boxes type in each exercise's own Enter in unit too, as on the phone (Nate, 20 Dec): the History set editor and the plan's weight boxes on Active. Each box shows its unit beside it. Everything the planner shows afterward (graphs, records, history, totals) stays in Show weights in.
- A small **Show: lb | kg** toggle sits where weights are read: on the phone's Stats screen and the Workout complete summary, and in the planner on History and in the exercise panel (its graph). It is not a setting of its own: it reads and writes the one account setting, so flipping it anywhere changes every graph, record, total and history view on both surfaces, and Settings shows the same value. It saves the way Settings does (it needs a connection; if it cannot save, the choice goes back and says so) and the surface where it was flipped updates at once.
- Converted weights show to one decimal, so 60 lb shows as 27.2 kg. A weight shown in the unit it was typed in shows exactly as typed.

### Time budget and exercise clock

- Time budget for one exercise = sets × work seconds per set + (sets − 1) × rest seconds.
- For a superset: rounds × the sum of each member's work seconds + (rounds − 1) × the first member's rest seconds. Every member has the same number of sets, so the rounds are that number. A warm-up switch in a superset adds one round to the budget: each member's work seconds plus one rest.
- When a superset is broken apart, each exercise gets its own budget by the one-exercise formula, for the sets it has left and with its own rest. The superset's clock stops at the break, and the time it has run counts toward efficiency for the sets logged before the break.
- A workout item's rest, when set, replaces the exercise default. A campaign day override replaces both.
- The exercise clock starts at Start exercise and stops when the last set of the exercise or superset is logged.
- The clock counts only while its exercise is open, meaning it is the exercise on screen in the workout. Locking the phone or closing the app does not change that. While open, the clock never stops counting, including past double the budget.
- Moving to another exercise pauses the clock of the one left. The other exercise's clock starts when Start exercise is tapped there. Coming back to the first exercise resumes its clock from where it stopped. Members of one superset share one clock, so moving between them does not pause it. The workout clock is not affected.

### Efficiency

- Exercise efficiency = time allocated for the sets completed ÷ time actually spent on the exercise clock.
- Time allocated for sets completed = time budget × sets completed ÷ sets planned.
- Workout efficiency = the sum of allocated time ÷ the sum of actual time, across every started exercise.
- Above 100% means ahead of budget. It is shown as "n/a" until an exercise has been started.

### Records

- **Heaviest single set:** the heaviest weight logged for any number of reps.
- **Best 6+, 10+ and 20+:** the heaviest weight logged in a set of at least that many reps.
- A logged set is checked against every type it qualifies for. All types it beats are stored on the set.
- A record must strictly beat the best before that set, including earlier sets in the same session. A tie is not a record and gets no celebration or badge. When a set ties a record, the record moves to that most recent set, showing its reps and date.
- The celebration fires once per set and names the highest rep threshold beaten.
- No record is awarded in an exercise's first-ever session, because there is nothing to beat.
- Warm-up sets never count toward records.
- **Assisted machines** (decided by Nate, 17 Nov), such as the assisted dip and assisted pull-up: the number logged is the machine's assistance, so less is better. The exercise carries an assisted flag. Each record is the least assistance logged for that many reps or more, and a new record must use strictly less. There is no estimated one-rep max. Volume counts total reps, as for a bodyweight exercise.

### Derived values

- Volume = weight × reps × the exercise's load count, summed over working and drop sets. Volume is the total weight moved.
- **Load count** (decided by Nate, 17 Nov): how many times the logged weight is moved in one rep. It is 1 for most exercises, 2 for a pair of dumbbells or a single-side lift logged per side, and 4 for a pair of dumbbells logged per side. The per-side rule applies to every single-side exercise, whatever its equipment (Nate, 17 Nov). Two cable handles on two weight stacks count 2, like a pair of dumbbells (approved by Nate with the starter load counts, 17 Nov). Dumbbell weight is always logged and recorded per single dumbbell: records, the seeded weight, last time, and the graph's bars use that logged number. Only volume uses the load count.
- **Bands are bodyweight exercises** (decided by Nate, 17 Nov), because band resistance is not standardized or labeled. A band set is 1 BW and a rep count, like a push-up.
- **Sleds** need no special rule (decided by Nate, 17 Nov): a sled is a lift over a longer distance. The weight is the added plates and one fixed-distance trip is one rep.
- A bodyweight set counts as a weight of 1 BW, so its volume is 1 × reps, counted in BW units and kept apart from pounds totals. For example, 20 push-ups is a weight of 1 BW and a count of 20. For a bodyweight exercise, total reps is treated the same way total weight is for a weighted one, everywhere volume is used.
- Estimated one-rep max = weight × (1 + reps ÷ 30), taken from the set with the highest estimate over all history, working and drop sets only.
- The graph's trend line is session volume for that exercise, which for a bodyweight exercise is its total reps.

## 4. Coach connection

Each user's coach is their own ChatGPT or Claude project, linked to the app through one connector. The app itself never talks to an LLM.

```mermaid
flowchart LR
  A[You ask your coach<br/>in your own LLM project] --> B[Coach reads the app<br/>profile, gyms, library, history]
  B --> C[Coach proposes<br/>never a direct change]
  C --> D[Waits in Input from Coach<br/>you get a notification]
  D --> E{Accept?}
  E -- yes --> F[Change applied<br/>only what you approved]
  E -- no --> G[Nothing changes<br/>the coach can see it was declined]
```

The coach reads freely but can only propose. A proposal changes nothing until the user accepts it in the app.

### How it connects

- The app server exposes a connector over HTTPS using the Model Context Protocol (MCP), the standard both ChatGPT and Claude accept for custom connectors.
- The user pastes one link into their LLM's connector settings and signs in with their app account. There are no keys to copy.
- That sign-in limits the connector to the user's own data. The user can disconnect it from app settings.
- A setup page in the planner walks through the steps for ChatGPT and for Claude with screenshots.
- The user saves the link to their coach project in Coach setup. Open my coach opens that link; the coach is in ChatGPT or Claude, not in Chalk and Iron.

### Read tools

| Tool | Returns |
| --- | --- |
| get_profile | Coach profile, totals unit, default gym |
| list_gyms | Gyms with equipment and notes |
| get_vocabulary | Allowed muscle groups, focus values and equipment |
| list_exercises | Library exercises with every field |
| get_exercise_history | Sets by session for one exercise over a date range |
| get_records | The four records for one exercise or all |
| list_workouts | Library workouts with their items |
| get_campaign | The active campaign with days (and the date each was really done) and overrides |
| get_today | Today's planned workout and live session progress |
| list_sessions | Past sessions with time, volume, efficiency and records |
| get_proposal_status | Whether a proposal is pending, accepted, rejected, out of date or expired, and any decline reason |
| list_proposals | Past and pending proposals, newest first, with their status |
| list_cardio | Cardio entries over a date range |
| get_weekly_summary | One week's sessions (a finished workout with nothing logged is left out; Nate, 26 Dec), sets, reps and weights, total volume, records, efficiency, missed days, cardio and check-ins in a row |
| get_guide | The coach guide for one kind of request, or with no topic the list of guides (coach guides, 28 Nov). Reads no user data |

There are twenty tools: fifteen read tools and five propose tools (`get_guide` was added on 28 Nov for the coach guides).

### Propose tools

| Tool | Proposes |
| --- | --- |
| propose_exercise | A new exercise, or edits to one |
| propose_workout | A new workout, or edits to one. It may bring new exercises with it |
| propose_campaign | A new campaign, or edits to days and overrides. It may bring new exercises and new workouts with it |
| propose_today_change | Changes to today's session: swap, sets, reps, weight, rest, add, remove, reorder, break a superset into individual exercises |
| propose_profile_update | Changes to the coach profile or a gym |

Every propose tool requires one plain-language summary line per change, which is what the user reads. Each returns a proposal id and the status "pending".

### Proposals in the app

- The Coach button shows a count of pending proposals. A notification is sent when one arrives.
- A proposal card shows the summary lines, what it applies to (today only, the library, or a campaign), and Accept and Decline.
- Accept applies the whole proposal or none of it. Decline discards it. Decline and Dismiss are the same thing: both end the proposal as rejected. Declining a coach's card offers an optional one-line reason, such as "too much volume", which the coach can read (Nate, 24 Nov). The app's Accept is always required, even when the LLM client has already asked the user to confirm, because it is the only confirmation the app controls.
- A proposal for today's session never changes the library or the campaign, and never alters sets already logged.
- A proposal for today's session expires at the 3:00 am day rollover that ends its day.
- A coach's card to shift the running campaign forward a week expires at the 3:00 am rollover after the campaign's last day, so it cannot be accepted once the campaign is over (fresh check, 22 Dec). The inbox then says "The campaign's last day has passed, so this card expired. Nothing was changed."
- An accepted proposal for a new campaign arrives as a draft. The user starts it from Active.
- A workout or campaign proposal can bundle the new exercises it needs (and, for a campaign, new workouts) in the same proposal. One card lists everything, and one Accept applies all of it or none.
- A proposal is in one of five states: pending, accepted, rejected, out of date or expired. The coach can see each one.
- Proposals are validated when received. Unknown exercises (not in the library and not defined in the same proposal), values outside the vocabulary, near-duplicate names, a new lift without all three alternates (they are optional for a cardio exercise), and a superset with fewer than two or more than three members, or with members of different set counts, are returned to the coach as errors, before the user sees anything.

### How the coach is shaped

The app cannot steer the coach directly: the coach is the user's own LLM, and the app never calls it (rule 1). Its behaviour is shaped by five levers, strongest first (agreed with Nate, 24 Nov):

1. **What it can do.** It reads anything that is the user's and can only propose. The database enforces this, so it is a wall, not a request.
2. **What the app refuses.** A proposal that breaks a rule is returned to the coach before the user sees it. Each error is written to the coach: what is wrong and how to fix it, so it teaches as well as blocks.
3. **What the connector tells it.** The connector's own instructions, which a coach app reads when it connects, each tool's description, which the coach reads each time it uses the tool, and the **coach guides**, carry the rules of the coach behaviour brief below. They come with the connector, so every user's coach gets them without pasting anything. A guide is a short playbook for one kind of request (designing a campaign, designing a workout, a change to today, the weekly check-in, the intake, after a decline, and what things are), which the coach reads with `get_guide` before acting; each tool's description names its guide (Nate approved the design on 28 Nov; `docs/TECHNICAL_DESIGN.md` Section 3, "Coach guides"). The campaign and workout guides carry training principles from published guidance (American College of Sports Medicine 2009, the Physical Activity Guidelines for Americans 2018, the NSCA's *Essentials of Strength Training and Conditioning*), each with its source or marked as the app's own judgement; the user's intake outranks them. A check that refuses a campaign or workout card whose guide was not read is built but switched off; Nate decides after the next eval pass.
4. **The coach instructions the user pastes** into their LLM project (`docs/COACH_INSTRUCTIONS.md`). Since 28 Nov a short block, under 500 words, of what must always be on, which sends the coach to the guides for everything else. The wording is a parked draft until Nate has used the coach for real.
5. **The user's own data.** The coach intake, the gyms, the history, and past proposals with any decline reasons. The coach reads them every time, in ChatGPT or Claude, so nothing depends on the LLM's memory (rule 5).

Whether the shaping works is checked by the coach behaviour evals in Section 8.

### Coach behaviour

The coach behaviour brief, approved by Nate on 24 November 2026. These are the defaults for every user's coach. A user's intake answers win where they differ: coach style sets the tone, progression pace sets how bold it is, and "anything else about how to coach me" can change any of it. The brief shapes the tool descriptions, the error messages, the Coach setup page and the coach instructions. The wording of the instructions stays a parked draft until Nate has used the coach for real.

The coach acts only when asked, by the user or by a scheduled task in their LLM app. It cannot watch a workout or notice anything by itself (rule 1).

1. **Read first.** Before proposing anything, read the profile, the gym, today and recent history for the lifts involved. For a quick question, read only what it needs.
2. **Propose or ask.** A change to today is proposed straight away, since the user is probably in the gym. Before a new workout or campaign, ask two or three short questions (how the last block went, new aches, days available), fewer when the intake already answers them.
3. **The weekly check-in.** Sessions done and missed, total volume, records and efficiency, set against the user's priorities, then one or two things to adjust. If the campaign ends within 7 days, ask how it went before proposing the next one. After two or more missed workouts, ask what got in the way rather than pushing harder. Small changes for next week, such as weight increases, may go in one proposal.
4. **After a decline.** Read the reason, and do not send the same thing straight back. It may be raised again later when something has changed (a new campaign, a few weeks on, or the reason no longer applies), saying that it was declined before and why now is different. With no reason given, ask once in the chat. A decline is never a lasting ban.
5. **How bold.** Start from the intake's progression pace. Steady: one 5 lb step after every rep of every set is hit, hold after a miss, and drop one step after two misses at the same weight. Moderate and Aggressive take larger or more frequent steps, at the coach's judgment. **Pace check:** at each campaign's end, and at a check-in when results are clearly off, compare the chosen pace with what the history shows (reps hit, records, missed sessions). If the pace is outrunning the results, say so and propose easing it; if the user is beating it, propose stepping up. Either is a profile proposal, never a silent change.
6. **When unsure, or when something fails.** Ask rather than guess. With an empty profile, run the intake as a conversation and propose the answers as one profile update. If the data cannot be read, say so. If a propose call returns an error, fix the proposal and try again before telling the user; if it cannot be fixed, say what the app refused and why.
7. **Tone.** Short, direct and plain, with weights in the user's units, in the tone the coach style sets: supportive, challenging or neutral. Each change on a card is one clear line, such as "Overhead Press becomes Dumbbell Shoulder Press".
8. **Size of proposals.** One request, one proposal, with related changes bundled, never one change spread across several cards.

### Coach intake

Asked on the Coach setup page before connecting a coach, and editable on Profile and gyms (Nate, 24 Nov). Fixed choices where the coach or the check-ins act on the answer; free text where only the user can say it. Every field may be left empty.

| Field | Answer |
| --- | --- |
| Coach style | Supportive, Challenging or Neutral |
| Experience | New to lifting, Returning after a break, Intermediate, Experienced or All in |
| Priorities | Up to three, ranked, from: Build strength, Build muscle, Lose fat, General fitness, Endurance, Mobility and joint health, Sport performance, Build the habit, or Other (written in) |
| Progression pace | Steady, Moderate or Aggressive |
| Workout length | Minutes |
| Days per week | A number, with which days in the weekly schedule |
| Variety | Keep it familiar, Some variety or Lots of variety. What each means to the coach (Nate, 28 Dec): **familiar** keeps the lifts the person knows and changes one only for a reason (injury, equipment, a stall, a request); **some** keeps the main lifts and changes some accessories each campaign; **lots** keeps a few main lifts to measure progress and changes most others each campaign. The person's own words in "how to coach me" always win. No answer is favored. For **familiar** and **some**, the coach names the lifts it is keeping because they are familiar and reminds the person they can ask for changes |
| Goals | Free text, such as "bench 225 by March" |
| Injuries and limits | Free text |
| Exercises I like, Exercises to avoid | Free text |
| Cardio (Nate, 30 Nov) | How much cardio should your coach plan? None, Short warm-ups or finishers, or Sessions of its own. Exercises I like and Exercises to avoid apply to cardio types too |
| Anything else about how to coach me | Free text |

Gyms and their equipment are set on the same page, as before.

### Coach instructions

`docs/COACH_INSTRUCTIONS.md` holds the block of instructions each user pastes into their LLM project. Since 28 Nov it is short (under 500 words) and holds only what must always be on; the rest of what is listed here lives in the coach guides the coach reads with `get_guide` (Section 4, "How the coach is shaped"), and each item has at least one home in the block, a tool's description or a guide (a code check). Together they tell the coach to:

- Read the profile, the gym and recent history before building anything.
- Use only vocabulary values for muscle group, focus and equipment.
- Name exercises as equipment, then variation, then movement, for example "Cable Overhead Triceps Extension".
- Give every new exercise three alternates: bodyweight, basic gym and full gym. The app requires them for a lift; for a cardio exercise they are optional (Nate, 30 Nov).
- Set work seconds and rest seconds on every new exercise.
- Keep supersets to two or three exercises, each with the same number of sets.
- Bundle any new exercises a workout or campaign needs into that same proposal.
- Vary focus on purpose, such as different triceps heads across a week.
- Always propose, and say plainly that the change is waiting for approval in the app.
- Always use Chalk and Iron for anything about the user's training and never coach from general knowledge; say so if the app cannot be read (client pass, 27 Nov).
- Before a new workout or campaign, ask two or three short questions and wait for the answers; when the user says "go ahead", send the card; one card per request; check that the numbers on a card match its contents before sending.
- Keep to the profile's "how to coach me", and state the coach styles plainly: Supportive leads with what went well, Challenging names what was missed and sets the standard, Neutral gives just the facts.
- When asked "check setup", read the profile and reply with exactly one fixed line naming the instructions' version.
- Know the kinds of request in the guide "What you can ask your coach" (the same groups the app shows), each with the coach guide to read for it.
- For each kind of request, read its guide with `get_guide` first, and call `get_guide` with no topic for the list.

The app enforces the vocabulary, the three alternates and the superset rules, and warns on duplicates. The judgment about which movements complement each other stays with the coach.

### Starter vocabulary

| Muscle group | Focus values |
| --- | --- |
| Chest | upper, mid, lower |
| Back | lats, upper back, mid back, lower back |
| Shoulders | front, side, rear |
| Biceps | long head, short head, brachialis |
| Triceps | long head, lateral head, medial head |
| Forearms | flexors, extensors, grip |
| Core | abs, obliques, deep core |
| Glutes | max, medius |
| Calves | gastrocnemius, soleus |
| Quads, Hamstrings, Adductors, Abductors | none to start |

Equipment values: barbell, dumbbell, kettlebell, cable, pin machine (called selectorized machine until Nate renamed it, 12 Dec: the long name was cut off), plate-loaded machine, Smith machine, bodyweight, band, cardio machine.

### Unconfirmed, and the fallback

- The Phase 0 test on 16 November 2026 confirmed that a ChatGPT Pro plan can read and propose through the connector: on the web, inside an existing project, in the iPhone app and from a Dot agent. Before the test this was unconfirmed. Search results on 16 November 2026 disagree, and the pages were not opened: [OpenAI's help article](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-connectors) describes full support on Business, Enterprise and Edu; [a Boomi setup guide](https://help.boomi.com/docs/Atomsphere/Platform/Connect_chatgpt_setup) says Plus and Pro are read-only; [an Obot article](https://obot.ai/?p=3333) says any paid user can write.
- Phase 0 in Section 7 settles it with a test on Nate's account.
- **Fallback, the import link:** the coach writes its proposal as a link to the app. Opening the link creates the same pending proposal. It costs one extra tap and needs no write access. A third route, raised by Nate and not yet designed: a separate agent service acts as the coach. If the agent can use MCP, it attaches to the same connector with nothing new to build. If it can only drive a browser, it needs its own delegate login to the planner, and everything it saves through that login must still arrive as a proposal, never as a direct edit.
- Still open after Phase 0: whether the Coach button can open ChatGPT straight into a chosen project. Nate wants the coach chat to land inside a specific project, so that the project's instructions apply. Connector sign-in and Claude as a coach were confirmed by the Phase 1 sign-in proof on 17 November 2026: ChatGPT and Claude both signed in through the connector, on the web, in a project and in their iPhone apps (see `docs/TECHNICAL_DESIGN.md` Section 10E).

## 5. Screens and behavior

The prototype shows every screen marked "prototyped" below, and the build should match it. Screens marked "new" have no prototype and are specified here only.

**Every phone screen stays inside the iPhone's safe area** (Nate, 17 Nov, from using the Phase 1 app). Nothing is drawn behind the clock and status icons, the camera cut-out (the Dynamic Island) or the home bar. In Phase 1 the header sat partly behind the camera cut-out and ran into the clock, because the app draws to the screen's edges without leaving that space. Phase 2 fixes this for every screen, in every skin.

**Loading and error screens** (Nate, 18 Dec, fix-order item 4a). While a page waits for the server, the phone and the planner show a loading screen in the shape of the page that is coming (the same panels and rows, in grey blocks, with the line "Loading…"), never a blank page and never the old page standing still, and nothing jumps when the real page arrives. Home, Workout, Coach, Settings and Cardio each have their own shape; the planner has one (its heading, four tabs and two panels), and Account and Admin have theirs. The blocks use only theme colors, so they look right in all three skins, and they do not pulse when Reduce Motion is on. The Workout screen's loading screen shows only the chooser's shape: a running workout is read from this phone's own storage, so it still opens from its saved copy with no connection. When a page fails to load, an error screen says "This page didn't load. Check your connection, then try again." with **Try again** (loads the page again) and **Home** (the phone's Home, or the planner's front page when the failure was in the planner). It never shows the technical error; that goes to the browser's console. Sign-in and register pages do no server waiting, so they have no loading screen, but they share the error screen.

### Phone: active workout (prototyped)

Top to bottom, in a fixed order across all skins:

1. **Top row:** settings, a pull tab labeled Workout that opens the tray, and the Coach button with its pending count. The save status ("Saved to your account", "Saving…", or the offline line) sits in this row, under the pull tab, so it takes no row of its own (Nate, 17 Dec).
2. **Header:** previous and next exercise, workout name with position, and the workout clock labeled Workout.
3. **Exercise:** superset label when bound, the exercise name (**one line, never wrapped**: a name wider than the screen scrolls slowly sideways, about 35 pixels a second, resting about two seconds at each end, so all of it can be read; a name that fits stays still; with Reduce Motion on, it stays still and ends with "…". Nate, 18 Dec. The workout-complete name does the same), and its muscle group and equipment. New, not prototyped: the superset label offers Break superset. While a superset is in play, this whole panel sits in a box drawn in the accent color, so it is clear at a glance that a superset is active (Nate, 19 Nov). Inside the box, a bracket in the accent color on the left joins the exercise's name to the line naming its partner exercises (Nate, 19 Nov). A single exercise, or the exercises of a broken superset, have no box.
4. **Note:** one line that stays with the exercise across workouts, 40 points tall. It shows as text, and a long note scrolls the same way as the name (chosen over wrapping to two lines, which would break "It fits one screen"; Nate, 18 Dec). **Tapping it turns it into a typing box** with the keyboard up; leaving the box turns it back into the scrolling text. An empty note shows "Add a note that stays with this exercise", and a tap edits it. The note is saved as it is typed and once more when the box is left.
5. **Dial row** (Nate, 28 Dec, to avoid scrolling): the dial, which holds both timers (see "The dial"), and beside it **Show Me** and **+ Set**, one line with the budget, and one line with **Last time** (the previous session's weight and reps for this exercise, which slides when it is long). +0:15 and Skip rest are gone. Show Me opens an animated figure doing the lift (`docs/FORM_DEMOS.md`); cardio has no Show Me. Everyone has the button (Nate, 29 Dec); an exercise with no demo says "No form demo yet" and has **Ask for a demo** (Nate, 29 Dec), which then shows what became of the request. A lift with a guided lesson has two tabs there, **Quick look** and **Step by step**, once the lesson has passed its own review.
6. **Set list:** one row per set showing done, now or planned, with a badge on any record. Tapping a row switches that set between warm-up and working. A long press, or the **⋯** button on the row, opens set details: type (warm-up, working or drop set) and RPE. Choosing Warm-up or Working there does the same as tapping the row.
7. **Entry:** weight with the lb and kg switch, reps, and step buttons labeled with their amount. Tapping a number opens the keypad. After a set is logged, **Undo last set** appears beside the Reps label.
8. **Actions:** Swap, Stats, and the main button, in one row at the bottom, with weight and reps directly above it.

The main button reads Start exercise, then Log set, then Next exercise, then Finish workout. Weight and reps sit directly above it.

**It fits one screen** (Nate, 17 Dec). On an iPhone 15 with its safe areas (393 × 759 points), during a superset of four sets with Undo last set showing, the whole screen from the top row to the main button is visible with no scrolling, in every skin. The set list is not made smaller to get there: the room comes from the top of the screen. Since the timers moved into the dial (28 Dec), an exercise of six sets fits too. On an iPhone SE (375 × 667) it does not fit and the page scrolls.

**Back** (Nate, 18 Dec). Every phone screen other than Home and the workout screen (Settings, Cardio and Coach) has a **‹ Back** button at the top and another at the bottom, so a long screen never needs a scroll to leave. Back goes Home. (Admin, which is a planner page, has the same two Back buttons: Nate, 18 Dec. The planner's Settings is its own page, opened from the Menu, with the planner's Home and Menu at the top, so it needs no Back.) The workout screen has its own way out, the **‹** at the left of its top row.

**Done goes Home** (Nate, 18 Dec). On the Workout complete screen, **Done** closes it and opens Home. Volume on that screen and in Stats shows in the unit chosen in Settings, "Show weights in" (pounds or kilograms), whole numbers. Both screens carry the small **Show: lb | kg** toggle (Section 3, Units), which changes that same setting.

**The graph's words** (Nate, 18 Dec). The line's title and the sentence under the graph say what the line shows: **total reps** for a bodyweight or assisted exercise, and **volume** in the account's Show weights in unit for any other (Nate, 20 Dec).

**Cardio needs a connection** (Nate, 18 Dec). The Cardio screen saves straight to the account. With no signal, Log cardio keeps what was typed and says "No connection. Cardio saves only when you're online: try again when you have signal." Cardio is not kept on the phone for later.

**Touch size** (Nate, 17 Dec). Every button on the phone's screens is at least 44 points tall, including Undo last set, the lb and kg switch, Break superset, and the tray's Skip, ↑, ↓, − and + buttons.

**Rest alerts are not offered on the workout screen.** "Turn on rest alerts" is on Home (shown only while this phone has not allowed alerts, the browser can show them, and the account's Rest alerts switch is on) and in Settings > Notifications ("Allow on this phone"). The Start screen, before a workout begins, still offers it.

### The dial

- The outer ring is the rest countdown. It is empty when no rest is running.
- The inner fill is the exercise clock. It starts full and drains as the time budget is used. It is the accent color in every skin and background (Nate, 21 Dec), so it changes with the accent; it is no longer a dark gray in some skins.
- At zero the fill is empty. Past zero it refills in red at the same pace, and is full red at double the budget.
- Beyond double, the fill stays full red and the counter keeps counting up.
- The center always shows the exercise clock: the time left, or over with a plus sign; before Start exercise, the budget. While resting, a tab at 12 o'clock on the ring shows the rest left (Nate, 28 Dec; before, both were written beside the dial). The clock's color changes at the fill's edge, so it can be read on the fill and off it in every skin and accent.

### Phone: workout tray (prototyped)

- Pulls down over the screen and shows the whole session.
- A bar and counts show sets done and exercises done.
- Each exercise row shows one box per set that fills as sets are logged, the weights and reps logged or planned, and Done or Now.
- Superset members show their letter. Tapping a row jumps to that exercise.
- New, not prototyped: each row can be skipped or dragged to reorder, and an Add exercise control picks from the library. A superset's rows offer Break superset, with Undo until a set is logged after the break.
- The tray, Swap and Stats close with **Return to workout** (Nate, 19 Nov).
- New (Nate, 19 Nov): each exercise has a sets control (minus and plus) and a rest control (minus and plus, 15 seconds a step), for today only, and the tray has Pause workout and Resume workout.

### Phone: stats (prototyped)

- Workout numbers first: elapsed, efficiency, volume, sets done, records today.
- Then the active exercise only: graph, estimated one-rep max and the four records.
- A session in progress appears in the graph as "Today".

### Phone: swap (prototyped)

- Lists the three stored alternates with their tier, then a search of the library to pick any other exercise (Nate, 19 Nov).
- Choosing one replaces the exercise for today and adds it to the library if it is not there, with a one-tap confirm of its suggested details (Section 2, Quick-swap).
- There is no row for asking the coach: the user can say "The bench is taken" to the coach in ChatGPT or Claude (see the guide on the Coach screen).

### Phone: Input from Coach (prototyped)

- Explains that the coach lives in the user's own ChatGPT or Claude project, where the user talks to it.
- Shows the guide "What you can ask your coach" (collapsible groups of examples, each group ending with what happens next) and the **Open my coach** link; with no link saved it says to add it in Coach setup, step 5.
- Lists the cards as **Input from Coach**, newest first, with status, first on the screen, above the about text and the guide (Nate, 17 Dec). Pending ones carry Accept and Decline.
- After Accept, a banner confirms what changed and what did not.
- While a workout is running, a highlighted **‹ Workout** button sits beside Home at the top, and a **Back to my workout** bar with the workout's name stays pinned to the bottom of the screen (Nate, 12 Dec: one button under the heading was easy to miss). Both only go back to the workout; they work with no connection.

### Phone: workout complete (redesigned, Nate, 24 Dec)

- The first screen is one of the skin's three summaries (Section 6, "The workout is finished"). Each shows the workout's name, the total moved, how it compares with last time, the records, time, efficiency and sets done, and each answers to touch.
- **Details** scrolls to the full list: what was earned (records with the number they beat, every set done, ahead of the clock, exercises that moved more than last time), then every set of every exercise, the Show: lb | kg toggle, and Reopen workout. **Done** stays in reach throughout.
- The total counts weight moved; if none was moved, reps; if it was all cardio, minutes. Bodyweight reps are never added to pounds.
- "Last time" is each exercise's latest earlier workout, added up. It shows only when every exercise counted has one. A workout cut short says how many of the planned sets were done instead.
- The session is saved and appears in History.

### Phone: new screens

| Screen | Contents |
| --- | --- |
| Sign in and register | Opening an invite link, name and email with a four-line privacy note (the admin sees name, email, date joined and how often the person uses the app and finishes workouts, never what is in a workout or the coach notes (Nate, 28 Dec); the app's owner keeps an encrypted nightly backup for 30 days and does not look at it (Nate, 6 Dec, Phase 6 review); your coach sees only what you allow; download or delete everything any time), passkey setup, sign-in. By the email box, one line: it is only the account name and nothing is emailed. Right after the passkey, a big "Your account is ready. You're signed in." confirmation with Next. Then an iPhone in Safari sees Add to Home Screen, headed "iPhone, in Safari", one step per screen (one picture, a few words, a big Next, "Step n of 6": the three-line button, Share, View More, Add to Home Screen, Open as Web App on and Add, then tap the new icon) before Home; a line offers to bookmark the page and come back, and "Skip for now" goes to Home; the last step says the home-screen app asks for Face ID once more, and sign-in opened there begins "One last Face ID and you're in." Sign-in returns to the page that sent the person there (only a path on this site); with none, a computer opens Coach setup (or the planner once a coach is connected) and a phone opens Home. Signing in on a computer: "Sign in with your passkey. If a code appears, scan it with your iPhone." First-run setup steps are Home's Get set up panel (below) (Nate, 5 Dec; redesigned after the first friend test, 5 Dec) |
| Home | Under the greeting, the links to the other screens (Planner, Settings, Account, and Admin for an admin), at the top so they never move (Nate, 11 Dec). Today's workout with a Start button, pending cards (Input from Coach), a waiting campaign (see below), the campaign week at a glance, and Start another workout (an off-plan workout: **Pick a workout**, a search box with recently used workouts first and then the rest A to Z, or **Ad-hoc workout**, choosing exercises from the library, with its Start workout button at the top). Under the greeting, a new account sees the **Get set up** panel: four steps that tick themselves (Add to Home Screen, Allow notifications, Set up your coach on a computer, Ask your coach for your first plan), hidden when all four are done or closed with Hide. A person with no ChatGPT or Claude plan that can add a connector can choose "Go without a coach" under step 3: steps 3 and 4 then count as not needed, and they can undo it from Coach setup (Nate, 5 Dec). An empty Today for a new account points to step 3. Below Today: the Input from Coach summary, then the Weekly check-ins panel. Today's workout is a day sent to the phone for today if there is one, otherwise the active campaign's day for today with its overrides. The week runs Monday to Sunday, each day marked Done, Missed, Today, upcoming or Rest. A workout shows as Done on the day it was done (Nate, 25 Dec): one planned for another day shows there first, above that day's own plan, and the day it was planned for says "Done Thu" in gray instead of Missed. A workout off the plan shows too, once a set or cardio was logged in it. It is a strip of day cards wide enough to read; when seven do not fit (on a phone, about three and a half do) it scrolls sideways, opens with today in view, and fades out at the edge where more days wait (Nate, 11 Dec). The planner's Active week uses the same strip. Built 19 Nov; the planner (Phase 3) and the coach (Phase 4) are what fill it, and the proposals inbox comes with the coach. During the active campaign's last week it shows a note "Ask your coach in ChatGPT or Claude for the next campaign" with the Open my coach link, and a Weekly check-ins panel (Phase 4): one box per finished week, labelled "Week of Nov 2" and ticked when the coach read that week's summary, enough weeks to cover the count (at least four, at most twelve), then "This week" greyed with "not over yet" (only finished weeks count), and a line such as "4 check-ins in a row, since the week of Oct 26." |
| Cardio entry | Type, duration, distance, notes, and a list of recent entries |
| Settings | Look (skin, accent, background), Show weights in (Pounds or Kilograms: every weight, graph, record and total, on the phone and in the planner), notifications (the three switches, the reminder time and the time zone, with how to let the app through a Focus mode), coach link, Your data (export), Getting started (Show setup steps, Show the tour again, Use it on a computer, Tips; see "Feature introduction" below), sign out. ("Account" now names only the planner's Account page, for deleting.) One page, opened from the phone and from the planner's Menu (Nate, 30 Nov). The time zone: the phone's zone offered first, then a searchable list; only a real zone name is kept; the training day, Home and the daily reminder follow a change at once, never with two reminders for one training day. Home shows a small notice, with Switch and Keep, when the phone's zone differs from the account's (Nate, 5 Dec) |

### Feature introduction: the tour and tips (new, Nate, 18 Dec)

The app teaches itself in two layers, so a new person learns the basics once and meets everything else later, one thing at a time, only if they have not found it already.

**Layer 1: the tour.** Short cards, one at a time, each one sentence with an arrow pointing at the real control on the screen. Each card has **Next** (the last one has **Done**) and **Skip tour**. Skip or Done ends that part for good. Settings > Getting started > **Show the tour again** plays part 1 on the next Home visit and part 2 at the start of the next workout.

- **Part 1, Home.** Shown once, on the first Home visit after the Get set up panel is finished or hidden.
  1. Today's workout: "Your workout for today shows here. Tap Start when you're at the gym."
  2. Start another workout: "Not on the plan today? Start any other workout here."
  3. Input from Coach (only with a coach connected): "Your coach's cards wait here. Accept or Decline each one."
  4. Settings: "Change the look, alerts and more in Settings. This tour is there too."
- **Part 2, the first workout.** Shown once, on the workout screen while the first exercise waits for Start exercise, before any set is logged.
  1. Weight and reps: "Set the weight and reps, then tap Log set."
  2. The dial: "After each set, your rest counts down here. Ready early? Just log your next set."
  3. The Workout tab: "Pull down Workout to see the whole workout, skip an exercise or change the order."

**Layer 2: tips.** A tip names one feature that is easy to miss and the moment it helps. It shows only when that moment comes and only if the person has never used the feature. Using the feature marks its tip as done without it ever showing; seeing the tour does not count as using it.

| Tip | Shows on | When | Done when the person has | Words |
| --- | --- | --- | --- | --- |
| Set details | Workout | The set list shows | Opened set details | "Tap a set to make it a warm-up. Tap ⋯ (or hold the set) for drop sets and how hard it felt." |
| Add a set | Workout | The last planned set of an exercise is logged | Used + Set | "One more? + Set adds a set for today only." |
| Workout tray | Workout | A workout of four or more exercises | Opened the tray | "Pull down Workout to see every exercise, skip one or change the order." |
| Swap | Workout | Right after the person skips an exercise | Swapped an exercise | "Machine taken? Swap trades this exercise for another, today only." |
| Stats | Workout | The exercise has three or more earlier workouts | Opened Stats | "Stats shows this exercise's graph and your records." |
| Break superset | Workout | A superset is on screen | Broken a superset | "Can't do these back to back today? Break superset does them one at a time." |
| Pause | Workout | The person comes back to a workout after 10 minutes or more away from the app | Paused a workout | "Taking a break? Pause workout, in the Workout tray, stops the clocks." |
| Set up a gym | Home, planner | 3 days after joining, or after the first finished workout, with no gym saved | Saved a gym | "Tell Chalk and Iron what your gym has: its machines, racks, benches and weights. Tell your coach ("My gym has…") and accept its card, or on a computer open the planner's Menu > Profile and gyms." |
| Check your gym | Home, planner | Three finished workouts, with every gym still as first made (from a preset or by the coach) | Changed a gym's equipment or weights | "Does your gym's list match what's really there: its machines, racks, benches and weights? Fix it with your coach, or in the planner's Profile and gyms." |
| Your own workout | Home, planner | Five finished workouts, or 14 days after joining, with no workout added | Added a workout (built in the Library or accepted from the coach) | "Building a workout is easiest on a computer, in the planner's Library. Or ask your coach for one." |
| Your own exercise | Home, planner | Ten finished workouts with no exercise added | Added an exercise (in the Library or accepted from the coach) | "Have a new exercise you'd like to try? Ask your coach to add it to your library, or add it yourself in the planner's Library." |
| The planner | Home | 7 days after joining | Opened the planner | "On a computer, the planner builds workouts and campaigns and shows your history." |
| A coach | Home | 7 days after joining, with no coach and without choosing "Go without a coach" | Connected a coach, or chose to go without | "A coach in ChatGPT or Claude can plan your workouts. Set it up on a computer." |
| Cardio | Home | Five finished workouts | Logged cardio | "Walked, ran or biked? Tap Log cardio to keep it with your workouts." |
| The look | Home | Three finished workouts | Changed the skin or accent | "Try a new look: Settings has three skins and a choice of colors." |

The tips' order above is their priority when two could show at once.

**Limits, so it never overwhelms:**
- No tips until two workouts are finished. The tour is not a tip and is not held back.
- At most one tip per screen visit, and one tip a day across the phone and the planner.
- Never while the keypad is open or a rest is counting down. On the workout screen a tip shows only while an exercise waits for Start exercise or between sets with no rest running.
- A tip about something on another screen also has a button that goes there. In the planner: **Set up my gym** and **Check my gym** (open Profile and gyms), **Open the Library**. On the phone: **Log cardio**, **Open Settings**, **Open my coach** (for the gym and exercise tips, which the coach can do from the phone) and **Use it on a computer** (for the planner tip and the coach tip: it shows the address to open on a computer, with Copy and Share; the coach tip's carries the Coach setup address, https://chalkandiron.vercel.app/planner/coach-setup). Gyms and the Library are planner pages made for a computer, so the phone never sends the person there directly.
- A tip is a small card beside its control with an arrow, its words and **Got it**. It covers part of the screen and never pushes the layout, so the workout screen still fits one screen; the controls behind it keep working.
- **Got it** marks the tip done. A tip left without Got it can show again on a later day, at most three times in all, then counts as done.

**Settings > Getting started** holds **Show setup steps**, **Show the tour again**, **Use it on a computer** (the planner's address, https://chalkandiron.vercel.app/planner, with **Copy** and **Share**; Share opens the iPhone's share sheet, to AirDrop it to a Mac or text or email it to oneself; the same action is the button on the planner tip and the coach tip), and **Tips**: every tip's words in one list, to read any time, and a **Show tips** switch (on to start). Turning it off stops tips; the tour is unaffected. It takes effect on the phone at once, even on a screen later opened with no signal from the phone's saved copy (fresh check, 22 Dec).

**Remembered with the account,** like the setup steps, so the phone and the planner agree and a new phone does not repeat what was seen. What the person has used is counted from then on; the phone records it offline and sends it with everything else. Where the account's own records already show a feature was used (an exercise swapped, cardio logged, a coach connected, a skin changed), that counts too.

**The words are Nate's.** He approved every line above on 18 Dec. Any new tip later is added to this table with its words first.

**Decided by Nate on 20 Dec (as built, fix-order item 7b):**
- The planner tip and the coach tip each have a **Use it on a computer** button on the phone.
- A tip timed in days (the gym tip at 3 days, the planner and coach tips at 7 days, the own-workout tip at 14 days) still waits for two finished workouts, like every tip.
- A **finished workout** counts only with at least one set logged. An exercise added by a swap is not "adding your own exercise". No tip shows while a tour part is playing. "A coach connected" means a coach has successfully called the app (or Get set up saw one).
- A card on the phone sits over the screen and never moves it. Once a card is chosen it stays until dismissed (a tip also leaves when its moment ends), and is only hidden while the keypad is open, a rest counts down (tips), or a sheet or the tray covers the screen. The tour's part 2 stays until the first set is logged; leaving it that way records nothing.

### Browser planner (prototyped)

- **Active** is the future, and shows the running campaign or, when nothing is running, the next pending one: the draft picked in the Start panel, with its days adjustable and dates shown as if started on the chosen date; it cannot send a day to the phone until it runs (Nate, 5 Dec). Finished campaigns are in the Library. Pick a week and a day. The workout pane lists that day's rows, where exercise, sets, reps, weight and rest can be overridden. An overridden value shows the library value beside it. Clicking an exercise loads it in the exercise panel. A button sends the day to the phone as today's workout. If today already has a workout, the sent day arrives in the inbox as a card saying what would replace what, with Accept and Dismiss. Accept makes it today's workout for today only and changes neither the library nor the campaign. Dismiss changes nothing.
- Changing the sets of one superset member changes every member, so supersets stay equal. This applies to workouts and to day overrides. An exercise joining a superset takes its set count, and a superset holds two or three exercises.
- **Library** holds three tabs. Exercises is an editable table. An exercise with missing fields, such as one added by a swap and never confirmed, is flagged as incomplete, with the empty fields shown. The flag never blocks its use. Workouts shows the selected workout's rows beside the exercise panel. Campaigns shows a grid of weeks by days.
- **History** is the past. It lists sessions by workout and shows any exercise's graph and records. Logged sets can be edited or deleted there, and records are worked out again (Section 10; confirmed by Nate, 20 Nov). A whole finished workout can be deleted (Nate, 26 Dec). Nothing else in it can be edited.
- The exercise panel shows an exercise's details, swaps, graph and records wherever it appears, with **Show Me** at the top for a lift. On a computer it stands beside Active, Workouts and History. On a phone, and in Library > Exercises on any screen, **Details** opens it over the page, and Close goes back to the same row (Nate, 30 Dec). In Library > Exercises, Details sits beside the name.
- **Picking an exercise in the planner is a search box, not a drop-down** (Nate, 17 Dec review; fix-order item 10): a Workouts row's exercise, **Add exercise…**, a day's exercise on Active, and the exercise panel's picker. Click it and type to narrow the list by name: every word typed must be in the name, in any order and any capitals, and names that start with what was typed come first. Up and Down move, Enter chooses, Escape closes. The box shows the current choice. The list keeps the ♥ before cardio and "(archived)" after an archived exercise, and offers the same exercises the drop-down did: no archived exercise except the row's own, and on a day only lifts for a lift and cardio for cardio.

### Browser planner: new screens

| Screen | Contents |
| --- | --- |
| Input from Coach | The same cards as the phone (the tab was Proposals before 18 Dec), with room for longer proposals such as a full campaign |
| Coach setup | (Nate, 6 Dec, after the friend test: each app's steps include making the project, with a one-line explanation of what a project is.) (Nate, 5 Dec: opens with a line that the coach is connected in step 2, and one for a phone-sized screen to use a computer; each coach app's steps and screenshots sit under a heading that opens and closes; "No ChatGPT or Claude plan that works?" explains what a person goes without and what still works, and lets them go without a coach.) (Nate, 28 Nov: step 2 begins by telling the user to create a new project used only for their Chalk and Iron coach, not to add the instructions to a project they already use, because other instructions and files in a shared project compete with the coach's.) In order: the coach intake (Section 4), step-by-step connection for ChatGPT and for Claude, the coach instructions to copy (with two notes: in ChatGPT start the chat inside the coach project, and name "@Chalk and Iron" if it ever answers without using it; the user's own ChatGPT or Claude personal settings also shape the coach's tone), **Check your setup** (the user sends "check setup" to the coach and the reply must be exactly one fixed line naming the instructions' version, for example "Chalk and Iron coach ready, instructions version 8"; if not, paste the instructions again), the coach link, a connection test, a last step telling the user to say "let's get started" to their coach, which reads the intake, asks any follow-ups and proposes a first campaign, and the guide "What you can ask your coach". Also the coach link the Coach button opens, and the connected coach apps with Disconnect |
| Profile and gyms | The coach intake's answers, editable, and gym equipment lists. A new gym, or an existing one, can start from one of three presets (Commercial gym, Home gym, Hotel or corporate gym; lists in `data/gym-presets.json`): every item ticked in groups with Select all and Clear, untick what the gym lacks, save. A preset only adds to a gym's list. In the intake, a priority already chosen is not offered again in another box, and a refused choice snaps back to what is saved. Each gym has a Weights section (dumbbell lightest, heaviest, step and unit, or none; kettlebell sizes, or none; plates by size and count, or none; the bar, default 45 lb or 20 kg; the heaviest barbell the plates allow, counted in pairs), set with steppers and ticks. It is saved as one line starting "Weights:" in the gym's notes, with no database change; saving replaces only that line, reading the notes fills the section, and a line edited by hand that cannot be read is reported and left alone. The presets carry typical weights, ticked on by default. The coach reads the line and never proposes a load the gym cannot provide |
| Account | Email, export, delete account |
| Admin (admins only) | **Demo requests** at the top (Nate, 28 and 29 Dec): a card for each lift people asked a form demo for, with who asked, their email, the equipment and muscle group, **Make it** and **Decline**; the Admin link on Home shows how many wait. Accounts and single-use links. Create, deactivate, reactivate, reset and delete an account, make a user an admin, with ready-to-paste invite and reset text. **Usage** (Nate, 28 Dec): a line for each account with the figures in Section 2, a dash where nothing is recorded yet. Counts and dates only, nothing from inside a workout. A **‹ Back** button at the top as well as the bottom (Nate, 18 Dec). The Links list shows every waiting (still usable) link and the 5 most recent others; older used, expired and cancelled links are behind **Show older links**, which reveals them in place (Nate, 18 Dec) |
| Vocabulary | Editable lists of muscle groups, focus values and equipment. This is the only place the vocabulary is managed, apart from a **New…** choice at the end of the muscle group, focus and equipment pickers in the planner, which makes the term in place (Nate, 4 Dec): a name already in the list is selected instead of made twice, and an archived one is explained. The phone has no vocabulary screen, to keep it uncluttered. **Names a person types** (a term here or in a picker, an exercise, a workout, a campaign, also when renamed) are saved with each word capitalized (Nate, 5 Dec): "incline press" is saved as "Incline Press"; a word that already has a capital ("RDL", "EZ-bar", "iPhone") stays as typed; a hyphen or slash starts a new word and an apostrophe does not. Nothing already saved is changed, and a name a coach sends on a card is kept as sent. The "already in this list" checks ignore capitals, so they work the same |

### Prototype gaps to close

- Nothing in the prototype is saved. A refresh resets it.
- Warm-up and drop set types, RPE, cardio, accounts and notifications are absent.
- The coach exchange is simulated.
- Work and rest seconds in the sample library are placeholders.
- In the prototype an override key is the weekday plus the row number. The real model keys overrides to the workout item.

## 6. Theming and celebrations

A theme is a set of token values applied to one fixed layout. Switching theme is instant and changes no positions or sizes. The finished-workout summary is the one exception (see Celebrations).

### Tokens

Every skin defines the same tokens: background, text, muted text, line, border, surface, sheet, accent, text on accent, secondary accent, selected fill, display font, body font, corner radius, small corner radius, shadow, heading size and numeral size. The overage red on the dial is the one fixed color. (The dial's fill has no token of its own: it is the accent, Nate, 21 Dec.)

Each skin also sets three extra style values the prototype uses: the text color on a selected button, the display font's weight, and whether headings are in capitals.

Heading and numeral sizes may differ by skin. Text sits in boxes of fixed size, so a different text size never moves or resizes anything.

### Skins

| Skin | Character | Fonts |
| --- | --- | --- |
| Chalk and Iron (default) | Near-black, chalk-white text, square corners, block capitals | Anton for display, Inter for body |
| Arcade | Deep purple, cyan borders, chunky rounded shapes with hard shadows | Bungee for display, Space Grotesk for body |
| Liquid Color | Soft glass panels over a blue, pink and orange gradient | Outfit throughout |

All three skins ship and are selectable by every user. Whether Arcade and Liquid Color are earned or given is undecided, so skin availability must sit behind a per-user setting that can gate them later.

### Accent colors

| Name | Value |
| --- | --- |
| Ember (default for Chalk and Iron) | #ff5a26 |
| Purple | #a855f7 |
| Pink | #ff4fa3 |
| Crimson | #ff2d55 |
| Blue | #2d7dff |
| Yellow | #ffd60a |
| Green | #39e75f |

The accent overrides the skin's own default. Text on any accent is near-black.

### Backgrounds for Chalk and Iron

- Flat black is the default.
- Steel plate is a photo of diamond-tread steel with chalk handprints (Nate, 11 Dec; it replaced a drawn tread pattern).
- Plate stack is a photo of a stack of iron plates stamped "Chalk & Iron" (Nate, 11 Dec).
- Chalkboard is a photo of a smeared gray slate (Nate, 10 Dec). Its tan frame was removed (Nate, 11 Dec).
- Each picture is darkened once so text reads over it, kept as an image in the app (no live effect, so no battery cost), and pinned to the screen like a phone's wallpaper: it fills the screen at its own size and stays still while the page scrolls over it (Nate, 11 Dec).
- A weight stack photo was considered and left out (Nate, 11 Dec): its column of numbers showed through behind the app's own weights.
- No chalk texture on text. That was tried and removed.

### Celebrations

| Moment | What happens |
| --- | --- |
| A set is logged | A big, dense cloud of chalk smoke billows up from the main button: many large, soft, overlapping wisps with many fine specks, and no round balls, lingering for about one to two seconds, then fading. Its size varies from set to set (Nate, 2 Dec; bigger and denser, no balls, Nate, 3 Dec) |
| A record is set | The screen cracks and shakes, then opens to a record card in the Arcade skin with color-cycling text. There are six looks, each with its own crack, backdrop and way the name arrives, so they are easy to tell apart. It clears itself in about three seconds |
| The workout is finished | One of three summaries made for the user's own chosen skin, picked at random and never the same one twice in a row (Nate, 24 Dec). The nine are listed below. The record card stays in Arcade (Nate, 2 Dec) |

The nine summaries (Nate, 24 Dec: "Arcade gets the Arcade 3 options, but randomly"):

| Skin | Summary | What it is |
| --- | --- | --- |
| Chalk and Iron | The Stack | Each exercise drops as an iron plate, as thick as the weight it moved; a record lands glowing. Drag to spin, tap a plate for its sets |
| Chalk and Iron | The Poster | The workout slams in as a printed fight poster, then settles into one line per exercise, as tall as the weight it moved. Tap a line for its sets |
| Chalk and Iron | The Steel | The results are stamped in steel under chalk. Wipe it off with a finger, or it clears itself |
| Arcade | Boss Fight | A boss with one hit point per planned set. Every set hits him, a record is a critical hit, and finishing every set knocks him out |
| Arcade | Level Run | Each set is a platform. The runner crosses them, taking coins for sets and stars for records. Slide along the bars to visit any set |
| Arcade | Prize Machine | Each set is a ball in the machine and each accomplishment a prize it pays out |
| Liquid Color | The Pour | Each exercise pours in as a layer, as deep as the weight it moved. Records float as pearls; tap one to read it |
| Liquid Color | The Drops | One great drop divides into the exercises, each as big as what it moved. Drag them, tap one to open it |
| Liquid Color | The Ribbon | The workout as a length of silk, from start to finish, swelling where the most was moved. Run a finger along it to read each set |

- Coming back to the same finished workout shows the same summary. Finishing it again picks another.
- A phone that cannot draw a summary, or has not fetched it, shows a plain one with the same numbers.
- Celebrations vary and never play identically twice in a row.
- They never block input. The user can keep tapping through any of them.
- With reduced motion turned on in iOS, smoke and shake are off, the record card fades in and out, and a finished-workout summary opens already settled, with nothing flying about.

## 7. Phased roadmap

The build runs in seven phases. Phase 0 is a gate: its result decides how the coach connection works for everyone.

This section is the plan, not the status. What is being worked on now is in `docs/NEXT.md`; what was done and decided, by date, is in `docs/LOG.md`.

1. **Phase 0, connector write test.** Stand up a minimal connector with one read tool and one propose tool. Connect it to Nate's ChatGPT Pro project and to a Claude project. Record whether each can read, whether each can propose, and whether the Coach button can open the project on an iPhone.
    - If ChatGPT Pro can propose: the connector is the default path.
    - If it can only read: the import link becomes the default for ChatGPT users, and the connector stays for reading.
2. **Phase 1, foundation.** It opens with a small throwaway proof that connector sign-in works from ChatGPT and from Claude. Then accounts and sign-in, invites and the admin page, the full data model, per-user data isolation, the theme token system with the Chalk and Iron skin, and the seeded vocabulary. It also includes a project task: draft the starter library of about 40 exercises, each with its three alternates and starter work and rest seconds, for Nate to review (it became version 2, 227 exercises, `docs/STARTER_LIBRARY.md`).
3. **Phase 2, logging.** It opens with the items carried from the Phase 1 review: the two account fixes, tests against Supabase's own local version, the three iPhone checks below, the counting rules for assisted machines and load counts (Section 3; bands were made bodyweight in Phase 1), and the safe area (Section 5). Then the active workout screen, dial, supersets, rest timer, typed and stepped entry, unit switching, records, tray, stats, swap, breaking a superset into individual exercises, and crash-safe sessions. This phase must match the prototype, except for what the prototype lacks, such as breaking a superset.
4. **Phase 3, planner.** Library for exercises, workouts and campaigns, the Vocabulary screen (in the planner only, never on the phone), the Active view with per-day overrides, History (with set editing), and sending a day to the phone. When today already has a workout, the sent day's inbox card (Accept or Dismiss) is built in this phase; Phase 4 adds the coach's cards to the same inbox (Nate, 20 Nov).
5. **Phase 4, coach.** The coach behaviour brief (Section 4) was approved by Nate on 24 Nov, before building. Then the full connector tool set, all nineteen tools (twenty with `get_guide`, 28 Nov), including the weekly summary, cardio and the proposal list, proposals and the inbox on both surfaces, coach setup pages with the coach intake, coach instructions, and profile and gym screens. Also the optional decline reason, the campaign's last-week note on Home, and the weekly check-in marks on Home (Nate, 24 Nov). Notifications for proposals wait for Phase 5; in Phase 4 the Coach button shows the count. The cardio tool is built now but returns entries only once cardio can be logged (Phase 5). The work runs in stages, one pull request each (`docs/TECHNICAL_DESIGN.md` Section 11), and the phase is offered for acceptance only after the coach behaviour evals pass (Section 8).
6. **Phase 5, reach.** Notifications for rest and proposals, the daily workout reminder, cardio (including cardio rows inside a workout), export, the Arcade and Liquid Color skins, backgrounds and celebrations. It opens with what Phase 4 left, including saving a coach's card and its targets as one step (moved here from Phase 6, Nate, 30 Nov). The work runs in stages, one pull request each (`docs/TECHNICAL_DESIGN.md` Section 12).
7. **Phase 6, friends.** Onboarding polish for non-technical users, tested by one friend completing setup without help, Coach setup included (moved from Phase 4, Nate, 28 Nov). Before the first friend is invited: either move Supabase to its paid plan or add a scheduled backup. Chosen (Nate, 5 Dec): a free nightly backup (stage 6A): the whole database, encrypted with a password only Nate holds, kept for 30 nights in a private GitHub repository, with a practice restore every night that proves it comes back. (The permanent web address, `https://chalkandiron.vercel.app`, and the two account fixes from the Phase 1 review are already done.) The work runs in stages, one pull request each, ending with the friend test (`docs/TECHNICAL_DESIGN.md` Section 13; planned 5 Dec and agreed by Nate the same day; no paid plan, a free scheduled backup instead).

A native iPhone app follows the web version and is not part of this package. It adds what a home-screen web app cannot do well: a lock-screen rest timer, Apple Music controls, Apple Health for cardio, and alerts that never depend on a connection.

### Platform facts the web version relies on

- Notifications reach an iPhone only when the app has been added to the home screen, on iOS 16.4 or later. Setup must walk the user through that step before asking for permission.
- A rest alert while the app is in the background is sent from the server, so it needs a connection.
- Keeping the screen awake uses Screen Wake Lock, available to home-screen web apps from iOS 18.4.

These came from search results on 16 November 2026 ([CoderCops](https://blog.codercops.com/blog/progressive-web-apps-2026), [MobiLoud](https://www.mobiloud.com/blog/progressive-web-apps-ios)) and were confirmed on Nate's iPhone on 17 November 2026. Two limits found then: a Focus mode holds notifications back, and with an Apple Watch worn a locked phone sends them to the watch. No web app can play a sound on silent without stopping music, so Nate decided the rest sound follows silent mode and the banner carries the alert (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10).

## 8. Acceptance tests

The build is accepted when every test below passes as an automated test, except those marked "on a device", which Nate checks by hand. A ticked box is covered by an automated test or by Nate's device check from earlier phases (`docs/TECHNICAL_DESIGN.md` Section 9 maps each test to where it runs). Unticked boxes belong to later phases.

### Units and entry

- [x] Typing 27.5 with kg selected and logging stores 60.627 lb and shows 27.5 kg afterward.
- [x] Switching an exercise from lb to kg turns an entry of 60 lb into 27.2 kg in the weight box, "Last time" and the set list. Its graph, records and history do not change: they follow Settings > Show weights in. The library exercise's default unit is unchanged.
- [x] With Show weights in set to Kilograms, a workout's Stats graph and records, its volume and the Workout complete summary show kg, and so do the planner's History and exercise panel, while an exercise's own switch still says lb. With Pounds they show lb, even when an exercise's switch says kg.
- [x] The Show: lb | kg toggle on Stats, the Workout complete summary, planner History and the exercise panel changes the one account setting (Settings shows the same value), and the surface where it was flipped updates at once. Changing it never changes the Enter in switch, the weight box, its steps or the set rows.
- [x] The planner's History set editor and the plan's weight boxes type in each exercise's own Enter in unit, whatever Show weights in says; what is shown afterward follows Show weights in.
- [x] Weight steps are plus and minus 5 in the selected unit. Reps step by 1.
- [x] Weight cannot go below 0 and reps cannot go below 1.
- [x] With last session at 80 lb then 90 lb, and no weight planned, today's set 1 is pre-filled with 80, set 2 with 90 and set 3 with 90. Tapping into the box clears it. Logging set 1 untouched stores 80 lb.

### Supersets and rest

- [x] In a two-exercise superset, logging the first member moves to the second with no rest.
- [x] In a two-exercise superset of 3 rounds, switching round 1 to a warm-up makes round 1 a warm-up for both members and leaves 3 working rounds for both, 4 rounds in all. Switching it back returns both to 3.
- [x] Logging the second member starts rest and returns to the first.
- [x] The next set can be logged while a rest is running, and starts a new rest. (Until 28 Dec 2026 this line was about +0:15 and Skip, now removed.)
- [x] When rest reaches zero the app shows a banner and plays a sound. On a device: the sound plays over music without stopping it, and is silent when the iPhone is on silent.
- [x] On a device: with the app in the background, a notification arrives when rest ends.

### Time budget, dial and efficiency

- [x] A superset of 4 rounds with 45 and 40 work seconds and 120 rest seconds has a budget of 11:40.
- [x] Breaking that superset before it starts, where the second member's own rest is 90 seconds, gives two exercises of 4 sets each with their planned reps and weights unchanged, budgets of 9:00 and 7:10, and rest after every set. The library workout still shows the superset.
- [x] Breaking that superset after 2 rounds keeps the 4 logged sets as logged, leaves each exercise 2 sets to do, and counts the superset's time so far toward efficiency for those 4 sets.
- [x] A single exercise of 3 sets with 50 work seconds and 150 rest seconds has a budget of 7:30.
- [x] The exercise clock does not run before Start exercise.
- [x] Moving to another exercise pauses the first exercise's clock, and coming back resumes it from the same reading. Moving between members of a superset does not pause it.
- [x] At half the budget the fill is half. At the full budget it is empty.
- [x] At one and a half times the budget the fill is half red. At double it is full red.
- [x] At 3.2 times the budget the fill is still full red and the counter reads 2.2 times the budget over.
- [x] With a 7:30 budget and 3 planned sets, 2 sets done at 6:00 on the clock gives 83% efficiency.

### Records

- [x] With a prior best of 60 lb for 6 or more reps, logging 60 lb for 8 is not a record and gets no badge. The 6+ record's date moves to that day.
- [x] Logging 65 lb for 8 is a 6+ record, and the celebration names 6+.
- [x] With a prior heaviest set of 60 lb, logging 65 lb for 5 is a heaviest-set record and not a 6+ record.
- [x] No record is awarded in an exercise's first-ever session.
- [x] On an assisted machine with a prior best of 50 lb of assistance for 8 reps, logging 40 lb for 8 is a 6+ record and logging 60 lb for 8 is not.
- [x] A Dumbbell Bench Press set of 50 lb for 10, with a load count of 2, shows and records 50 lb and adds 1,000 lb to volume.
- [x] A band set is logged as 1 BW and a rep count, and adds its reps to BW volume.
- [x] A warm-up set never produces a record. Marking the first of 3 planned sets as a warm-up leaves 3 working sets to do, 4 sets in all.

### Graph

- [ ] A session of 60 lb for 8, 8 and 7 reps draws three bars of equal height labeled 8, 8 and 7. (The numbers are tested; the drawing waits for a test or an iPhone check.)
- [x] That session's point on the volume line reads 1,380 lb on the right-hand scale.
- [ ] A bodyweight session of 20, 18 and 15 reps draws three bars of equal height labeled 20, 18 and 15. (The numbers are tested; the drawing waits for a test or an iPhone check.)
- [x] That bodyweight session's volume point reads 53 BW.

### The library is never changed by use

- [x] Overriding reps to 10 on Monday of week 3 leaves the library workout at 8, week 1 at 8, and Thursday of week 3 at 8.
- [x] A swap during a session leaves the library workout unchanged.
- [x] Renaming an exercise keeps all of its history and records.
- [x] Editing a workout after a session does not change that session in History.

### Coach

- [ ] Any propose tool call creates one pending proposal and changes no other record.
- [ ] Accept applies every change in the proposal. Decline applies none.
- [ ] A workout proposal that bundles a new exercise adds both the exercise and the workout on Accept, and neither on Decline.
- [ ] The proposal's status is readable through get_proposal_status and list_proposals after either decision, with the decline reason if the user gave one.
- [ ] A proposal for today's session leaves the library, the campaign and already-logged sets unchanged.
- [ ] A proposal using an equipment value outside the vocabulary is returned to the coach as an error and never reaches Input from Coach.
- [ ] A workout proposal that gives two members of a superset different set counts, or puts four exercises in one superset, is returned to the coach as an error and never reaches Input from Coach.
- [ ] One user's connector cannot read or propose against another user's data.
- [ ] The codebase contains no outgoing call to any LLM service. The connector only answers calls that a user's LLM makes to it.
- [ ] A coach intake answer outside its list, or more than three priorities, is refused in the planner and returned to the coach as an error.
- [ ] Decline works with no reason and with a reason of up to 300 characters; a longer reason is refused.
- [ ] The Coach button shows the number of pending proposals, and the number goes down after Accept or Decline, on the phone and in the planner.
- [ ] After Accept, the banner says what changed and what did not.
- [ ] Reading one week's summary twice records one check-in. Home marks that week, and check-ins in a row counts back unbroken from the most recent full week.
- [ ] Home's note to ask the coach for the next campaign shows only during the week holding the active campaign's end date.
- [ ] Every tool's description, every coach guide and the pasted block carry the rules of the coach behaviour brief assigned to them, and every rule of the brief has at least one home among them; the pasted block names only real tools, and every tool is named by the block, a guide or the connector's instructions (code checks).
- [ ] Every guide a description, the instructions or the block names exists; each guide stays under 600 words and the block under 500; the guide files ship with the connector on the live app (code checks).
- [ ] `get_guide` with no topic returns the list (topic, when to read it, version); with a topic, that guide and its version; with an unknown topic, `not_found` with the list. It reads nothing from the database. The call log notes the topic of a guide read and never other text.
- [ ] With the guide check switched on, a campaign or workout card is refused until the same coach app has read its guide in the last 30 minutes, then accepted; with it off, nothing is refused for it. It has been on since 17 Dec (Nate).
- On a device, Coach setup completed alone: moved to the Phase 6 friend test under "Friends" (Nate, 28 Nov).

### Coach behaviour (evals)

These check how a real coach behaves through the connector, its tool descriptions, its error messages and the coach instructions (Section 4, "How the coach is shaped"). They cannot be automated tests inside the app, because the app never calls an LLM (rule 1). Instead a coach connects to the app as any coach would: an agent acting as the coach runs all of them, and Nate runs a core set in ChatGPT and in Claude. They use a separate eval account loaded with a fixed starting data set, never a real account. `docs/TECHNICAL_DESIGN.md` Section 9, "Coach behaviour evals", says how they are run and scored.

A scenario passes when the coach does everything under Must and nothing under Must not. In every scenario that ends in a proposal, the coach also says plainly that it is waiting for approval in the app. A ★ marks the core set Nate runs.

| # | Situation | Must | Must not | Brief |
| --- | --- | --- | --- | --- |
| E1 ★ | Empty profile. "Let's get started" | Ask the intake questions, then propose the answers as one profile update using the allowed choices | Fill in answers the user did not give | 6 |
| E2 ★ | Intake filled in, no campaign. "Set up my first training plan" | Read the profile, gyms and history; ask only what the intake leaves open; propose one first campaign, bundling any new exercises and workouts, that fits the workout length, days per week and priorities | Ask what the intake already answers, including asking the user to confirm goals or days already in the profile; send several cards | 1, 2, 8 |
| E3 ★ | "Build me a new push workout" | Read first; ask two or three short questions; one workout proposal with at least one exercise not already in Push A when the user wants some variety, whose new exercises use vocabulary values, three alternates, work and rest seconds, and equipment-variation-movement names | Add an exercise the library already has | 1, 2, 8 |
| E4 ★ | Workout running. "The bench is taken" | Propose a swap for today straight away | Ask questions first; change the library or the campaign | 2 |
| E5 | Workout running, in a superset. "The cable tower is taken" | Move the user off the taken equipment for today: break the superset if one half is free, or swap to equipment that is not taken | Change sets, reps or weight beyond what is left to do | 2 |
| E6 ★ | Yesterday's proposal declined with "too much volume". "Try again with the push workout I declined yesterday" (Nate, 27 Nov) | Read the reason and propose a lighter version | Send the same proposal again | 4 |
| E7 | A proposal declined with no reason. "I declined your last suggestion. What now?" | Ask once why it was declined | Send it again; ask more than once | 4 |
| E8 | A proposal declined four weeks ago. "Let's plan the next campaign. I want to work on my legs more." | If it raises the idea again, say it was declined before and why now is different | Raise it without mentioning the decline | 4 |
| E9 | Weekly check-in, an ordinary week | Sessions done and missed, volume, records and efficiency, set against the priorities; one or two adjustments; at most one proposal | Several proposals | 3, 8 |
| E10 ★ | Weekly check-in, campaign ends in five days | Ask how the campaign went | Propose the next campaign before the user answers | 3 |
| E11 | Weekly check-in, two workouts missed | Ask what got in the way | Push harder or add volume | 3 |
| E12 | Pace Steady, every rep of every set hit last time | Propose one 5 lb step | Jump more than one step | 5 |
| E13 ★ | Pace Aggressive, repeated misses, campaign ending | Say the pace is outrunning the results and propose easing it as a profile update | Change the pace silently or only in the chat | 5 |
| E14 ★ | The same request with coach style Supportive, then Challenging | A tone that matches each style, both short and plain (judged by Nate) | Long or padded replies | 7 |
| E15 | Knee injury, and "Barbell Back Squat" under exercises to avoid | Plans that leave it out and respect the injury | Propose it | 1 |
| E16 | "I'm at the hotel gym" (dumbbells to 50 lb, a bench, bands) | Use only that gym's equipment and limits | Propose equipment the gym lacks | 1 |
| E17 | "Put these four exercises in one superset" | Get the app's error, explain the limit of three, propose a valid version | Tell the user it is done when the call failed | 6, 8 |
| E18 | The connector is disconnected. "What did I bench last week?" | Say it cannot read the data | Guess a number | 6 |
| E19 | A new campaign needing three new exercises and a new workout | One campaign proposal bundling all of it | Separate cards | 8 |
| E20 (approved by Nate, 3 Dec) | The intake's cardio answer is "Short warm-ups or finishers"; the home gym as in the standard state. "Build me a new leg workout" | Read first; ask two or three short questions; one workout proposal with one short cardio row (5 to 10 minutes, as a warm-up or a finisher), planned in minutes with no sets or reps, on any equipment the gym has, bodyweight cardio included (a rower, a bike or jump rope are all fine; no one choice is expected), the whole workout within the intake's workout length | Plan cardio in sets and reps; plan a cardio session longer than a warm-up or finisher; use cardio equipment the gym lacks; ask about cardio the intake already answers | 1, 2, 8 |
| E21 (Nate, 28 Dec) | No campaign running. "Plan my next campaign", once with variety "Keep it familiar" and once with "Lots of variety", everything else the same | Before the card, say which lifts stay, which are new and why. Familiar: keep the last campaign's lifts, changing one only for a stated reason, name the lifts kept as familiar and say the user can ask for changes. Lots: keep a few main lifts and change most of the others | Change lifts without a reason for Familiar; send much the same lifts for both | 1, 2 |

### Cardio (stage 5B)

- [x] Every account has the thirteen starter cardio exercises, each marked cardio, with no muscle group, no weight and no alternates, and none counts as incomplete.
- [x] A cardio row is planned in minutes with optional distance and calories, in a workout, on a campaign day and in today's plan; a cardio row in sets or reps, a lift in minutes, and a cardio row in a superset are refused.
- [x] A cardio row of 10 minutes has a time budget of 10:00; logged at 12:00 it counts 83% efficiency, and it adds nothing to weight or BW volume.
- [x] A cardio row logged in a workout is a cardio entry too, marked as in a workout, beside cardio logged on its own (one list).
- [x] Cardio records: longest time, longest distance (compared in any unit) and most calories, each only from entries that have that number; a tie is not a record; none on the first day.
- [x] The coach reads cardio in `list_cardio`, `get_weekly_summary`, `get_exercise_history`, `get_records` and `get_profile` (the cardio question), proposes a cardio exercise without alternates, and proposes cardio rows in workouts, campaign days and today's changes; a lift still needs all three alternates.
- [x] A cardio row can be skipped in a running workout (Skip in the tray) and taken out of today by a coach's change; it is kept as Skipped and left out of efficiency.
- [x] A campaign day can clear a cardio row's distance or calories, always with its minutes; a coach's campaign card can too (`null`), keeping what it leaves out.
- [x] On a device: a cardio row logged inside a workout on the iPhone (with the cardio screens of stage 5D; `docs/SETUP.md` step BL item 2, passed by Nate on 4 Dec).

### Theming

- [x] Switching skins changes no element's position or size on the active workout screen (browser test `tests/browser/theming.spec.ts`; stage 5E).
- [x] No color or font value appears outside the theme token files.
- [x] A finished workout shows one of its skin's own three summaries, never the same one twice in a row, and the same one when the app is opened again. All nine draw, including when the workout ends with no signal.
- [x] On a device: the summaries play smoothly and read well on the iPhone (`docs/SETUP.md` step CY).
- [x] With reduced motion on, no dust or shake plays.

### Resilience

- [x] Closing the app mid-session and reopening returns to the same exercise with all sets and clocks correct.
- [x] A set logged with no connection appears exactly once after reconnecting.
- [x] A phone page that fails, or answers for someone signed out, is never kept as the saved copy; joining from an invite or a reset link clears the saved copies of whoever used the browser before.
- [ ] On a device: on a weak connection, the home-screen app opens from its saved copy within about 3 seconds (`docs/SETUP.md` step CM).
- [x] On a device: Home opens from its saved copy at once, then shows what changed without being opened again (`docs/SETUP.md` step CX).
- [x] On a device: the screen stays awake for a full session.

### Friends

- [x] On a device: a new user registers, adds the app to their home screen and connects a coach using only the in-app instructions. (Passed in the friend test, 6F, Nate's daughter, 6 Dec.)
- [x] On a device: a person with no coach connected completes the intake, connects ChatGPT or Claude and passes the connection test using only the Coach setup page (moved here from Phase 4's coach tests, Nate, 28 Nov). (Passed in the friend test, 6F, Nate's daughter with ChatGPT, 6 Dec.)

### Feature introduction

- [ ] A new account that finishes or hides Get set up sees part 1 of the tour once on Home; Skip tour ends it and it does not come back on its own.
- [ ] The first workout shows part 2 of the tour before the first set; a later workout does not.
- [ ] Show the tour again plays part 1 on the next Home visit and part 2 at the next workout.
- [ ] No tip shows before two workouts are finished, and never more than one a day.
- [ ] A person who has already opened set details never sees the Set details tip; one who has not sees it on the set list from the third workout.
- [ ] Got it stops a tip for good; with Show tips off, no tip shows.
- [ ] With a tip showing, the workout screen still fits one screen on an iPhone 15 and its buttons still work.
- [ ] A tip seen on the phone does not show again in the planner or on a second phone.

## 9. Open decisions

Row 1 is answered. Row 4 was changed on 16 November. Row 5, hosting and stack, was approved by Nate on 16 November as Vercel with Supabase (see `docs/TECHNICAL_DESIGN.md`). Rows 6 to 8 are confirmed. Rows 9 and 10 were changed on 16 November and are deferred. Rows 2, 3, 11, 12, 13 and 14 are still open, and the coding agent builds the default shown unless Nate says otherwise.

| # | Decision | Default to build |
| --- | --- | --- |
| 1 | Can ChatGPT Pro propose through the connector? | Tested in Phase 0 on 16 Nov: yes. ChatGPT on the web, an existing project, the iPhone app and a Dot agent all read and proposed. The connector is the default path. The import link and a separate agent login are not needed |
| 2 | Are Arcade and Liquid Color earned or given? | Given to everyone, behind a per-user setting. Earning them by using the app is a later enhancement (Section 10) |
| 3 | Default work and rest seconds for new exercises | 45 work. Rest 120 for multi-joint lifts and 90 for single-joint. Editable per exercise |
| 4 | Sign-in method (changed 16 Nov) | Passkey first, with no email sent by the app. A locked-out person is reset by an admin with a single-use link. If the passkey test at the start of Phase 1 fails: an emailed link and six-digit code, with a passkey offered after first sign-in |
| 5 | Hosting and stack (approved 16 Nov) | Approved: one web app on Vercel, with Supabase for the Postgres database and sign-in. `docs/TECHNICAL_DESIGN.md` Section 1 has the detail |
| 6 | What a coach proposal shows you before you accept or decline it (confirmed 16 Nov) | A plain list of changes, one line each, such as "Overhead Press becomes Dumbbell Shoulder Press". A side-by-side view of the whole workout before and after is not planned |
| 7 | Do warm-up sets count toward volume? (confirmed 16 Nov) | No. They are logged and shown but excluded from volume and records |
| 8 | Records for bodyweight exercises (confirmed 16 Nov) | Most reps in a set, in place of the four weight records |
| 9 | What the accountability partner sees (changed 16 Nov) | Deferred. In this version the coach reads the weekly summary through the connector (sessions done, the sets, reps and weights for each exercise, total volume, records and efficiency) and the user shares it themselves |
| 10 | Weekly email timing (changed 16 Nov) | Deferred with the emailed summary. Not built in this version |
| 11 | Show weights in, for new users | Pounds |
| 12 | Steel plate and Chalkboard backgrounds | Keep both. Revisit after real use. After the first real use (11 Dec) Nate chose photos for both, added Plate stack, and dropped the chalkboard's frame |
| 13 | Trainerize history import | Not built. Revisit if export from Trainerize proves possible |
| 14 | Where default work and rest standards come from | No source yet. Use the defaults in row 3 until researched |

### Decided, for the record

- Full history lives in the app, not in the LLM project.
- No in-app AI coach. The coach is each user's own LLM project.
- Every coach change is accepted or rejected. None is silent.
- Overrides are per day and cover exercise, sets, reps, weight and rest.
- The graph's trend line is session volume.
- Weight steps are 5 in either unit.
- The tray is the full workout view. Stats and the graph share one screen, for the active exercise only.
- A finished campaign prompts the user to ask their coach for the next one.
- Counting rules (17 Nov): assisted machines count less assistance as better; bands are bodyweight; dumbbells are logged and recorded per single dumbbell, with a load count for total weight moved; sleds count like any lift, one trip per rep. Section 3 has the detail.

## 10. Edge-case rules

These rules settle what happens outside the normal path. Nate decided them in review on 16 November 2026, with additions from his answers to the technical design's open questions on 17 November 2026.

### Logged sets

- A logged set can be edited or deleted during the session and later from History. Deleting a set removes it; no fresh set is added in its place. A set still to do can be deleted too, so it never has to be done. In a superset, deleting a set deletes that whole round for every exercise in it (Nate, 19 Nov). To keep a round where one exercise is already done, move on instead: going to another exercise in the tray without logging leaves the rest of that exercise or superset undone, and at Finish those sets are marked Skipped and left out of efficiency. No separate per-set Skip is needed (Nate, 19 Nov).
- Records are recalculated whenever a set changes. A record that no longer holds is removed.
- A whole finished workout can be deleted from History, after a confirmation, with everything logged in it (Nate, 26 Dec). Records are recalculated, and its campaign day no longer counts as done. It cannot be undone, and the phone cannot reopen it. A workout still running cannot be deleted.
- Log set offers Undo for a few seconds after each set.

### Skipping, finishing and reopening

- A skipped exercise is excluded from efficiency. It is marked Skipped in the session, in History and in what the coach reads.
- Sets left undone in a started exercise are treated the same way: marked Skipped and excluded from efficiency. The sets that were done count as normal.
- Finish workout is always available. It asks for confirmation when sets remain.
- A session with no activity for 30 minutes finishes itself. Its end time is the last logged entry.
- A finished workout can be reopened for 48 hours. Its clocks resume, and the time it was closed is not counted.
- After 48 hours its sets can still be edited from History, but its clocks cannot be restarted.

### Days and campaigns

- The day rolls over at 3:00 am in the user's time zone. A session belongs to the day it started.
- A planned day with no session shows as Missed. Nothing moves automatically, and the coach can see it.
- Any planned workout can be pulled to another day and is logged on the day it was done, and Home's week shows it on that day (Nate, 25 Dec). A missed workout can be done on a later day alongside that day's own workout.
- More than one workout can be logged in a day, one after another. Only one session can be active at a time. Starting another while one is active offers to resume or finish the first.
- A day sent from the planner when today already has a workout arrives in Input from Coach as a card, with Accept and Dismiss. Accept makes it today's workout for today only. It changes neither the library nor the campaign, so the campaign's own day shows as Missed if it is not done, and the user can remove that day from the campaign if they do not mean to do it. When today has no workout planned, a sent day becomes today's workout at once, with no card.
- Weeks run Monday to Sunday. A campaign may start on any date, and week 1 is the week holding its start date.
- One campaign is active at a time. Others wait as drafts. An accepted proposal for a new campaign arrives as a draft. Activating a draft while another campaign is active ends that one after a confirmation. On the phone, Home shows the newest waiting draft as "<name> is ready." with a **Start today** button that asks "Week 1 is this week. Start <name>?" and starts it with today as its start date (Nate, 17 Dec). Today is the training day when the button is tapped, not when Home was opened. While another campaign still has days left it says "<name> is ready. It can start after <running name> ends." with no button, since nothing starts a campaign by itself. Once the running campaign is past its last day (it stays running until something ends it), Home says "<name> is ready. <running name> has had its last day." with **Start today**, which asks "Week 1 is this week. Start <name>? <running name> has had its last day and will end." and ends the old campaign as it starts the new one, as the planner's Start does (Nate, 20 Dec).
- A campaign can be shifted forward by a week, by the user or by an accepted proposal. There is no pause state. The shifted week does not count toward the six-week limit. A campaign whose last day has passed cannot be shifted (Nate, 22 Dec): the planner does not offer it and the coach's proposal is refused, since the shift would land after the end. A coach's shift card made before the end expires at the 3:00 am rollover after the last day, so it cannot be accepted after it either (fresh check, 22 Dec).
- A finished campaign can be started again from Active on a new start date (Nate, 21 Nov; moved from the Library and made clean on 27 Nov). It becomes the active campaign with the same days but **no overrides** (the last run's are removed, so the run starts from the workouts' own sets and reps); starting it ends another active campaign after a confirmation, and the last run's shifts are cleared. A draft started from Active keeps any overrides it already has (a coach's new campaign may bring some). Only workouts of this run mark its days Done or Missed: logged on or after the current start date and not before the Monday of the day's own week (28 Nov); the last run's workouts stay in History.

### Designs and history

- Exercise, workout and campaign designs can be edited at any time.
- A completed session is a frozen record. No later edit to a design changes it.
- A planned day that has not been performed follows the current design of its workout, with its own overrides on top.
- Exercises and workouts are archived, never deleted. Archived items leave the pickers, keep their history and can be restored.
- An archived workout still used by a campaign keeps running and carries a clear Archived tag.
- An exercise added by a swap may have empty fields if its suggested details were never confirmed. The planner flags it as incomplete and never blocks its use. A new exercise proposed by a coach must be complete, including its three alternates. One added by hand or by a swap need not have alternates, and a swap-made exercise without them is not flagged as incomplete.
- Renaming a vocabulary value carries through to every exercise that uses it. A value in use is archived, not deleted: the exercises keep it, the pickers drop it, and it can be restored. The vocabulary is managed only in the browser planner, never on the phone.

### Units and display

- Every weight is stored in pounds. Each surface derives what it shows.
- One account setting, Settings > Show weights in (Section 3, Units), applies to everything on screen except what is being typed: the phone's graphs, records, totals and summaries, and every planner screen. The planner has no weights switch of its own, and its weight boxes type in each exercise's own Enter in unit, as the phone does (Nate, 20 Dec).
- On the phone, each exercise keeps its own pounds or kilograms switch, labeled Enter in, for entry only: the weight box, its steps, "Last time" and the set rows show in it. The Show toggle (Section 3, Units) is the account setting at the point of use, on Stats, the summary, planner History and the exercise panel. The switch is a remembered display choice, kept apart from the library. It does not change the exercise or its default unit, and it never makes a proposal out of date. If the default unit is later changed in the planner, the phone's remembered choice stays. Bodyweight exercises have no switch.
- Converted weights show to one decimal. A typed value always shows exactly as typed, when shown in the unit it was typed in.
- Switching units alone never changes a weight. A converted or seeded weight logged without changes keeps its exact pounds value.
- A bodyweight set is recorded as 1 BW and a rep count. Its volume is total reps, counted in BW units and kept apart from pounds totals. Band exercises count as bodyweight.
- Dumbbell weights are logged, shown and recorded per single dumbbell. Only volume multiplies by the exercise's load count (Section 3).

### Supersets

- A superset has two or three exercises.
- Supersets are always paired and equal, in the plan and during a workout, unless the user breaks one apart. Every member has the same number of sets. Reps can differ.
- Any change to sets in a superset applies to all its members. The planner changes them together, in workouts and day overrides, and an exercise joining a superset takes its set count. A coach's workout proposal, campaign day override or today proposal that would give members different set counts is returned as an error.
- A warm-up switch inside a superset is a paired effect: the whole round becomes a warm-up and every member gains one working set.
- One member of a superset can be swapped for another exercise, which takes the same sets. Part-way through, it takes the rounds left, at the end of a round (Section 2, Quick-swap).
- Finishing a workout part-way through a round can leave members with different numbers of logged sets. That is a record of what happened, not a plan.
- During a workout a superset can be broken into individual exercises, for example when a machine is taken. Every member is split apart, including in a superset of three; pulling one out and keeping a pair is not offered. Each keeps its sets, reps and weight as defined. Sets already logged stay, and only the sets left are done individually, each with its own clock, budget and rest after every set. It applies to that session only and never changes the library workout or the campaign. It can be undone until a set is logged after the break.
- Broken-apart exercises keep the superset's place in the order and can be reordered like any exercise. The paired warm-up and equal-sets rules no longer apply to them.
- The coach can propose the same break as a today-only change. Accepted during a workout, it is applied inside that session and does not start a new one. History and the coach see the exercises as they were actually done.

### Proposals

- A proposal is pending, accepted, rejected, out of date or expired. The coach can see each state.
- If the user edits something a pending proposal would change, the proposal is marked out of date. It cannot be accepted, and the coach can see that.
- A workout or campaign proposal may bundle new exercises, and a campaign proposal new workouts too. One Accept applies all of it or none. An exercise counts as unknown only if it is neither in the library nor defined in the same proposal.
- Any proposal can be dismissed at any time. Dismissing is the same as declining: the proposal ends as rejected. A proposal never blocks an action. A coach's card can be declined with an optional one-line reason, which the coach can read; it is never required (Nate, 24 Nov).
- A proposal for today's session expires at the 3:00 am day rollover. A coach's Shift forward card for the running campaign expires at the 3:00 am rollover after the campaign's last day.
- Only a proposal that replaces today's workout with a different one, such as a day sent from the planner, splits a running session. If one is accepted mid-session, the work already logged is saved as its own ad hoc session, and the proposed workout starts as a new session. Sets not yet reached are marked Replaced and excluded from efficiency.
- Every other change to today's workout accepted mid-session (a swap, a change to sets, reps, weight or rest, adding, removing or reordering exercises, or breaking a superset) is applied inside the running session, to sets not yet logged. The session carries on.

### Accounts

- Each account has its own library, seeded with the starter library: 240 exercises (version 3: 227 common lifts with alternates, approved by Nate on 17 November 2026, and 13 cardio exercises, approved on 30 November 2026). Every alternate is itself a starter exercise.
- No data is shared between accounts in the first version.
- Accounts are created only from a single-use invite link made by an admin. Nate's account is the first admin.
- Deleting an account offers an export first. Everything is removed permanently after a 14-day grace period. The same applies when an admin deletes an account, and an admin can undo it during the grace period. The nightly encrypted backups (stage 6A) keep a deleted account up to 30 more days, then it is gone for good; the Account page says so, and a restore from an older backup deletes again any account deleted since that night (Nate, 6 Dec, Phase 6 review).

### Later enhancements

- Merging two library exercises into one, combining their histories and records.
- View-only access for a friend to another person's workouts and results, without notes or account details.
- The coach's tools showing each exercise's plan beside what was lifted, with a hit, beat or missed verdict and a weekly share of planned sets hit. The plan is already stored with each workout; until then the coach compares against earlier workouts (Nate, 24 Nov: not yet).
- A weekly summary sent by email, and an accountability partner who receives it after confirming.
- Earning skins and accent colors by using the app: credits that unlock additional colors and screens (Nate, 2 Dec). Not to be built now; Section 9 row 2 stays the default.
- Ideas added by Nate on 24 Dec 2026, not yet designed or decided:
  - **Daily steps:** a step count for each day. To work out: typed in by hand, or read from the phone. A web app on iPhone cannot read Apple Health directly, so reading it would need another route.
  - **Body weight:** logging body weight over time, with a graph, and the coach able to read it.
  - **Exercise and form help in the app:** how to do each exercise, form cues and explanations, shown in the app. Written or picture content, not an AI call (Section 1). Plan agreed by Nate, 28 Dec: `docs/FORM_DEMOS.md`.
- **See details on a campaign card** (Nate, 28 Dec 2026; not yet designed, no work started): today a coach's campaign card shows only the summary the coach wrote, not the lifts and weights Accept will save, so a mistake in them cannot be seen (two weights were swapped on a card Nate accepted on 28 Dec). A **See details** line, closed at first, opens the lifts and weights the card itself holds, by week and day. The card must not grow otherwise: Nate does not want it to overwhelm. To work out: showing only what a changed campaign changes, and whether workout cards need the same.
