# Setting up the real app

17 November 2026, updated 19 November 2026 · Phase 1 and Phase 2 · For Nate

The Phase 1 foundation was accepted by Nate and merged on 17 November 2026. It runs at https://chalkandiron.vercel.app on the real Supabase project `chalk-and-iron`, built from `main`. Your account and a test account are set up. This page records how it was set up, in order, and the checks still to tick.

## 1. Run the sign-in proof first (done 17 November 2026)

Followed the proof's own steps ([`proofs/connector-signin/README.md`](https://github.com/trantelica/chalk-and-iron/blob/0852e08/proofs/connector-signin/README.md), removed in stage 4B and kept in the repository's history). It used **throwaway** Supabase and Vercel projects, separate from the real ones. It settles whether ChatGPT and Claude can sign in to the connector, and whether a passkey alone works on your iPhone, in Safari and as a home-screen app. Record the results in its checklist and tell the coding agent.

**Result:** it passed on 17 November 2026 (design Section 10E). The last check, that a coach pass renews itself without a new sign-in, passed on 20 November 2026. Nate deleted the throwaway Supabase and Vercel projects, and removed the proof's connector from ChatGPT and Claude, on 25 November 2026.

## 2. Then set up the real app

The proof has passed, and the permanent address is chosen (below). The Vercel project `chalkandiron` was created on 17 November 2026 with Vercel Authentication off.

### The permanent address (decided 17 November 2026)

The app's permanent address is **https://chalkandiron.vercel.app**, chosen by Nate on 17 November 2026. A passkey is tied to one web address. If the address changes later, every passkey made before the change stops working, and every coach connection has to be redone. So this address stays.

It was chosen in two steps on the same day. Nate first picked `https://chalkandiron-trantelica.vercel.app`, because the short address looked taken: it showed "not found", and Vercel refused to add it a second time. In fact it already belonged to his own project and had simply not been built yet. Nate then switched to the short address. Both accounts made new passkeys through reset links, and the long address now forwards to the short one (`REDIRECT_FROM_HOSTS`). Invite and reset links always use `NEXT_PUBLIC_APP_ORIGIN`.

### A. Supabase (about 15 minutes)

1. Create a new Supabase project on the free plan, named `chalk-and-iron`.
2. **Settings > JWT Keys.** Make sure the key is the newer ECC (P-256) kind, as in the proof (step A2 there).
3. **Authentication > URL Configuration.** Set the Site URL to `https://chalkandiron.vercel.app`.
4. **Authentication > Passkeys** (or Sign In / Providers). Turn passkeys on. Relying Party Display Name: `Chalk and Iron`. Relying Party ID: `chalkandiron.vercel.app`. Relying Party Origins: `https://chalkandiron.vercel.app`.
5. **Authentication > Sign In / Providers > Email.** Turn off "Allow new users to sign up". Accounts are made only from invite links, by the app's server.
6. **SQL Editor.** Paste and run each file in `supabase/migrations/`, in name order: `…0100_foundation.sql`, `…0200_accounts.sql`, `…0300_schedules.sql`, `…0400_reset_cuts_off_at_once.sql`, `…0500_reset_only_through_server.sql`, `…0600_starter_library_v2.sql`, then `…0700_bands_are_bodyweight.sql`. If the third says the scheduler extension is missing, turn on **pg_cron** under Database > Extensions and run it again.
   **If your project is already set up** (as `chalk-and-iron` is): run only the new file, `…0600_starter_library_v2.sql`. It brings accounts made with the first 42 exercises up to the 227 of starter library version 2. Run it after the app has been rebuilt with version 2, so no account is made with the old 42 in between. If one is, run it again: a second run changes only what is still missing. It ends with a table showing, for each account, how many details were updated, exercises added and swaps linked. A first run on an account untouched since registration shows 185 exercises added.
   **Then run `…0700_bands_are_bodyweight.sql`** (added 17 November 2026). It makes the 14 band exercises bodyweight in every existing account, because band resistance is not standardized. It ends with a table: each account should show 14 switched and 0 left alone. Run it after the app has been rebuilt from this branch, so no new account is made with bands in pounds. If one is, run it again: a second run changes nothing else.
   **Every later database change works the same way** (it is how steps AZ, CI and the others went). A change to the live database is a migration file in `supabase/migrations/`, and nothing else; agents never change the live database directly. Nate runs it in the Supabase SQL Editor **before** the pull request merges, because the app builds from `main` and its code must not reach the live app before the database change it needs. The agent gives him the exact steps as a numbered step in this file: where to click (**SQL Editor**, **New query**), which file to copy and paste, **Run**, and what it should say (usually "Success. No rows returned"). Section 53 is the model.
7. **Settings > API Keys.** Keep the project URL, the publishable key and the secret key ready for step B3. The project URL is the bare address, like `https://abcd1234.supabase.co`, with no `/rest/v1` on the end. The secret key starts `sb_secret_`. A public key in its place gives the error "This endpoint requires a valid Bearer token".

The OAuth server for the coach connection is switched on in Phase 4, when the real connector is built (step AJ).

### B. Vercel (about 10 minutes)

1. Done: the project `chalkandiron` exists, linked to the repository, framework Next.js, Vercel Authentication off. It was built from the `phase-1-foundation` branch until Phase 1 was merged on 17 November 2026, and is built from `main` since.
2. Done: its address is the permanent one above.
3. **Settings > Environment Variables**, names only here, values from Supabase:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`, which is never pasted anywhere else
   - `NEXT_PUBLIC_APP_ORIGIN`: `https://chalkandiron.vercel.app`
   - `REDIRECT_FROM_HOSTS`: `chalkandiron-trantelica.vercel.app`
4. Deploy.

### C. Your admin account

1. The first admin invite is made once with `scripts/bootstrap-admin.mjs`. This needs a terminal with the secret key, so it is easiest to ask the coding agent to run it with you. It prints a link that works once.
2. Open the link on your iPhone in Safari, type your name and email, and create your passkey.
3. Add the app to your home screen, open it from there, and sign in with Face ID.

### D. Checks on your iPhone

Tick each one and tell the coding agent. **All ticked by Nate on 17 November 2026**, after running `…0700_bands_are_bodyweight.sql`. Phase 1 has no screen that lists exercises, only the count on the home screen ("Your library holds 227 exercises"). So the two library checks below rest on that count and on the reports the two updates print in the SQL Editor, not on seeing the exercises themselves. Browsing the library, with each exercise's details, arrives with the planner in Phase 3 (`docs/SPEC.md` Section 7). The Phase 1 review added two account checks that come with the Phase 2 fixes (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10).

- [x] The invite link registers you, and the passkey is created.
- [x] Signing out and back in with Face ID works in Safari.
- [x] The same works in the home-screen app.
- [x] The admin page lists your account and makes an invite with ready-to-paste text.
- [x] A second test account (a second email of yours) registers from that invite and sees its own 227 exercises, and the admin page shows it.
- [x] After running `…0600_starter_library_v2.sql`, your own account shows 227 exercises, and "Plate-Loaded Machine Leg Press" is now "Plate-Loaded Machine Angled Leg Press" (one leg press, not two).
- [x] After running `…0700_bands_are_bodyweight.sql`, a band exercise such as Band Curl shows as bodyweight (BW).
- [x] Deactivating the test account stops it signing in. Reactivating lets it back in.
- [x] Making a reset link for the test account signs it out at once, and its old passkey stops working, before the link is opened.
- [x] Opening the reset link makes a new passkey and shows the reset notice.

## 3. The start of Phase 2 (17 November 2026)

The opening items of Phase 2 are on pull request #7 (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10). These steps follow once it is merged into `main`, which rebuilds the live app.

### E. The load counts (approved 17 November 2026)

Nate approved the proposed load count for every starter exercise ("Load counts" in `docs/STARTER_LIBRARY.md`). Nothing to do here.

### F. Supabase SQL Editor, in this order

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. For each file below: open its link (they work once pull request #7 is merged), click the **Copy raw file** button (two overlapping squares, top right of the file), paste into the empty query, and click **Run**.

1. [`20261117000800_assisted_and_load_count.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261117000800_assisted_and_load_count.sql). It adds the assisted flag and the load count to every exercise and sets them for the starter exercises in every account. It ends with a table: an account untouched since registration shows 83 exercises set. A second run sets nothing.
2. [`20261117000900_reset_stays_shut.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261117000900_reset_stays_shut.sql). The database lock that keeps a reset shut after its link is opened.
3. [`20261117001000_iphone_test_page.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261117001000_iphone_test_page.sql). Throwaway: the iPhone test page's two tables and a job that runs every 5 seconds. It turns on pg_net. If it says pg_net or pg_cron is missing, turn it on (left-hand menu **Database**, then **Extensions**, search for it and switch it on) and run the file again.
4. **The clean-up check.** In a **New query**, paste and run this one line. It changes nothing; it only asks whether the database may remove a deleted account's sign-in record, as the daily clean-up must:

   `select t as "table", has_table_privilege(t, 'DELETE') as allowed from unnest(array['auth.users', 'auth.sessions', 'auth.refresh_tokens']) t;`

   Tell the coding agent what the "allowed" column shows. If `auth.users` says false, the clean-up moves to the app's server before the first friend is invited.

   **Done 17 November 2026:** merged, all three files run (the iPhone test page file shows the scheduler's job number, 2), and the check showed **true** for all three, so the clean-up stays as it is.

### G. Vercel: the notification keys

Notifications need a pair of keys. The public one goes in the app; the private one stays in Vercel. **Where:** https://vercel.com, the project `chalkandiron`, then **Settings**, then **Environment Variables**. Two environment variables, values from the coding agent (never pasted anywhere else): `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Then redeploy: **Deployments** tab, the top deployment's **⋯** menu, **Redeploy**.

**Done 17 November 2026** by the coding agent, at Nate's request: a new key pair was made, both were added for Production and Preview (the private one marked Sensitive, so Vercel never shows it again), no copy was kept anywhere else, and the live app was rebuilt.

### H. On your iPhone

1. The app now tells the iPhone it is a full home-screen app, which notifications need. Delete the Chalk and Iron icon from your home screen, open https://chalkandiron.vercel.app in Safari, Share > Add to Home Screen, and open it from there. Your passkey and data are unaffected.
2. Check the safe area: the heading no longer sits behind the camera cut-out or runs into the clock, and nothing sits on the home bar. *(17 Nov: pass.)*
3. Tap **iPhone checks** on the home screen and work down the page. Tell the coding agent what happened at each step:
   - [x] **Notifications.** Allow, then "Send one now". A notification appears. *(17 Nov: pass, once Focus mode was off. A Focus mode holds them back.)*
   - [x] **Rest alert, phone locked.** Start a 30-second rest and lock the phone. "Rest over" arrives when the rest ends. Note how late it says it was. *(17 Nov: pass. With the Apple Watch on, a locked phone sends it to the watch. 0.0 seconds late.)*
   - [x] **Rest alert, another app open.** The same, with another app on screen instead. *(17 Nov: pass. A banner on the phone, not on the watch, as an unlocked iPhone does.)*
   - [x] **Screen stays awake.** With Keep awake on, the screen stays on past the Auto-Lock time. *(17 Nov: pass.)*
   - [x] Extra: **the rest sound with music.** *(17 Nov: "mix with music" plays over music off silent, including 20 seconds after the tap, and is muted on silent. Every way of playing on silent stops the music. Nate decided the sound follows silent mode and the banner carries the alert.)*
4. **Reset retest.** **All passed, 17 November 2026.** Your own account makes the link; your test account (the second email) is the one reset. Three windows:
   - **Mac, window 1, your own account:** in Chrome (or any browser where you are signed in as yourself), open https://chalkandiron.vercel.app/planner/admin.
   - **Mac, window 2, the test account:** in Safari, choose **File > New Private Window**, open https://chalkandiron.vercel.app/signin, tap **Sign in** and pick the test account's passkey. You land on the home screen.
   - **iPhone, the test account:** in **Safari** (not the home-screen icon, which is your own account), open https://chalkandiron.vercel.app/signin and sign in with the test account's passkey.
   - [x] In window 1, find the test account in the accounts table and click **Reset sign-in**, then **OK**. Copy the link from the text that appears and send it to yourself (for example in Messages to your own number).
   - [x] Within a few seconds, reload window 2 and the iPhone's Safari page. Both are sent to the sign-in page.
   - [x] On the iPhone, open the reset link in Safari and make the new passkey. You see the reset notice and the home screen.
   - [x] Reload window 2 on the Mac. It stays on the sign-in page. (Do not sign in again there: the new passkey may have copied itself to the Mac through iCloud, and would rightly work.)


## 4. Phase 2: saving workouts and sending them later (18 November 2026)

Built on the `phase-2-saving-and-offline` branch (`docs/TECHNICAL_DESIGN.md` Sections 6 and 7). These steps follow once its pull request is merged into `main`, which rebuilds the live app.

### I. Supabase SQL Editor, in this order

**Run these as soon as the pull request is merged.** Until the first one is run, the phone keeps every workout on the phone and its line reads "No connection"; nothing is lost, and everything is sent once the file is run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. For each file below: open its link (they work once the pull request is merged), click the **Copy raw file** button (two overlapping squares, top right of the file), paste into the empty query, and click **Run**.

1. [`20261117001100_saving_and_offline.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261117001100_saving_and_offline.sql). Saving workouts and sets to the account, the one door phones send changes through, records worked out by the database, history for the phone, and the 30-minute auto-finish. It adds a few columns and rules; it removes no table and deletes no data. It should end with "Success. No rows returned".
2. [`20261117001200_rest_alert_and_auto_finish_schedules.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261117001200_rest_alert_and_auto_finish_schedules.sql). Two scheduled jobs: the real rest alert (every 5 seconds) and the auto-finish (every minute). It ends with a small table showing the scheduler's job numbers. The iPhone test page's own job keeps running until that page is removed.

### J. On your iPhone

Open Chalk and Iron from its home-screen icon, and tap **Start a workout** (it reads **Resume** and the workout's name while one is running). Tell the coding agent what happened at each step.

1. [x] **Turn on rest alerts.** Tap **Turn on rest alerts**, then **Allow**. (The iPhone checks page's permission does not carry over: each phone turns on rest alerts once, here.) The line under it says "Rest alerts are on for this phone."
2. [x] **Start and save.** Under **Quick workout**, type `Barbell Curl` in the search box, tap **Barbell Curl**, then **Start workout**. Tap **Start exercise**, type a weight, and tap **Log set**. The line under the workout clock reads **Saved to your account**.
3. [x] **Rest alert, phone locked.** Log a second set, then lock the phone at once. When the 90-second rest ends, "Rest over / Time for your next set." arrives (on the Apple Watch if you wear it). Tap it: the app opens on Barbell Curl, with set 3 marked Now.
4. [x] **Rest end with the app open.** Log a set and keep the app on screen. When rest ends you see the "Rest over" banner and no notification.
5. [x] **+0:15 and Skip.** Log a set, tap **+0:15**, and lock the phone: the notification comes 15 seconds later than the rest would have ended. Log another, tap **Skip rest**, and lock the phone: no notification comes.
6. [x] **Offline.** Swipe down from the top-right corner and turn on **Airplane Mode**. Log two sets. The line reads "No connection. … saved on this phone, sent when you are back online." Turn Airplane Mode off. Within a few seconds the line reads **Saved to your account**.
7. [x] **Close and reopen.** Swipe up from the bottom of the screen and hold, then swipe Chalk and Iron away. Wait a minute and open it again. You are back on the same exercise, with the same sets done, and the workout clock kept counting while it was closed.
8. [x] **lb/kg and the note.** On the workout screen tap **kg**, and type something in the note line under the exercise name. Close and reopen the app as in step 7: kg and the note are still there.
9. [x] **Edit and delete a set.** Press and hold a done set. Change its reps and tap **Save**. Press and hold it again, tap **Delete this set**, then **Yes, delete set …**. It disappears, and the set after it moves up.
10. [x] **Finish and reopen.** Open the tray (**Workout** at the top), tap **Finish workout**, then **Finish workout** again. The finished screen says **Saved to your account.** Tap **Reopen workout**: the workout carries on, and the time it was closed is not counted. Finish it again and tap **Done**.
11. [x] **Last time.** Start another quick workout with Barbell Curl. "Last time" shows the sets you just logged, and the weight box is filled with them. Finish or leave it.
12. [x] Optional, **a second device.** On the Mac, sign in at https://chalkandiron.vercel.app/signin, tap **Start a workout**, and start a quick workout while one is running on the iPhone. It says "A workout is already running", with **Carry on with it here** and **Finish it, and start this one**.

**Nate's results, 19 November 2026:** all twelve passed. Notes: step 6 passed, but the offline line was cut off (fixed: it now wraps and is shorter). Step 9 passed, and deleting a set added a set to do at the end. Nate decided it should not: from the next merge, deleting a set removes it with no fresh set added, a set still to do can be deleted too, and in a superset Delete removes that whole round for every exercise in it. Step 10 passed, but the finished screen said "Saved to your account" twice (fixed).

Once step 3 passes, the throwaway iPhone checks page and its two tables can be removed. The coding agent does that with a new migration, and tells you first, since it deletes the test page's tables. **Done 19 November 2026** (section 6 below).

## 5. Phase 2: Add set, Pause, and sets and rest in the tray (19 November 2026)

Built on the `phase-2-add-set-pause-tray` branch (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10).

### K. Supabase SQL Editor

**Run this as soon as the pull request is merged.** Until it is run, everything works except that a workout left paused finishes itself after 30 minutes instead of 2 hours.

Open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [`20261119000100_paused_workouts.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261119000100_paused_workouts.sql). It should end with "Success. No rows returned". Safe to run more than once.

### L. On your iPhone

Open Chalk and Iron from its home-screen icon. If it looks unchanged, swipe it away and open it again.

1. [x] **+ Set.** Start a workout and tap **Start exercise**. Tap **+ Set** (beside Skip rest). A new set appears at the end of the list and the Budget grows. In a superset, both exercises gain a set.
2. [x] **Typing.** Tap the weight box. The screen shrinks to the exercise name, a clock line, the current set, the two boxes and **Log set**, all above the keyboard. Type a weight and tap **Log set** once: the set is logged and the full screen comes back.
3. [x] **Pause.** Open the tray (**Workout** at the top) and tap **Pause workout**. The workout clock reads **Paused** and stops. Close the tray: a **Workout paused** panel shows. Wait a minute and tap **Resume workout**: the clocks carry on from where they stopped.
4. [x] **Pause during rest.** Log a set so rest starts, then pause. Rest ends at once and no "Rest over" notification comes.
5. [x] **Sets and rest in the tray.** In the tray, tap **+** and **−** beside **Sets** (or **Rounds** for a superset), and beside **Rest**. The boxes for that exercise change, and the next rest uses the new time. Your library workout is not changed.

**Nate's results, 19 November 2026:** all five passed. Step 2: the screen shrank, but the empty space above stayed and he had to scroll up. Fixed the same day: while the keyboard is up the page is held at the top, so the boxes and Log set sit just under the exercise name. If it still leaves a gap on the iPhone, the typing layout is turned off and the screen goes back to how it was before (Nate, 19 Nov). Step 5: the library cannot be seen on the phone yet, so a database test now checks that adding and removing sets and changing rest leave the library workout and the exercise exactly as they were. Also changed: the tray, Swap and Stats close with **Return to workout**.

### M. On your iPhone, after the next merge

1. [x] **Typing, again.** Start a workout and scroll down so the weight box is near the bottom of the screen. Tap it. The screen shrinks with no empty space above: the exercise name is at the top and **Log set** is just above the keyboard, with no scrolling needed.
2. [x] **Return to workout.** Open the tray, Swap and Stats in turn. Each closes with **Return to workout**.
3. [x] **Delete a superset round.** In a superset, log one set, tap **⋯** on that round's row and **Delete round 1**. The round leaves both exercises and no round is added.

**Nate's results, 19 November 2026:** all three passed. An account cannot make a superset until the planner (Phase 3), so a "Superset test" workout was added to his account once through the SQL Editor for check 3. Nate then asked for a box around the superset header (step N).

### N. On your iPhone, after the next merge

1. [x] **Superset box.** Start **Superset test**. The panel with "Superset A1 of 2", the exercise name and **Break superset** sits inside a box in the accent color. Move to **Cable Lat Pulldown**: no box. Tap **Break superset** on a superset: the box goes away.
2. [x] **Superset bracket.** In the same box, a bracket in the accent color on the left joins the exercise name to the "Then …" or "With …" line below it. It goes away with the box.

**Nate's results, 19 November 2026:** both passed. He approved the box and bracket ("That looks really good. This is approved.").

## 6. Phase 2: the last items before the review (19 November 2026)

Built on the `phase-2-swap-today-cleanup` branch (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10): the iPhone checks page removed, a swap part-way through an exercise, a swap to an alternate not yet in your library, and the Home screen's Today panel.

### O. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged.** The new app sends the account a new kind of change when a swap adds an exercise. If the app arrived first, that change would be refused, and the workout changes after it with it. Run before merging, nothing changes for the app you have now, except that the old **iPhone checks** page stops working, which is the point.

**What it deletes:** the iPhone checks page's two tables (its notification addresses, and its test rest alerts), its helper and its 5-second scheduled job. Your workouts, sets, library, account and the real rest alerts are not touched.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261119000200_swap_new_exercise_and_remove_test_page.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261119000200_swap_new_exercise_and_remove_test_page.sql). It should end with "Success. No rows returned". Safe to run more than once.
2. [x] To check: in a new query, paste `select count(*) from cron.job where jobname = 'lab-rest-alerts';` and click **Run**. It shows **0**.

**Done 19 November 2026:** Nate ran the file before the merge. Pull request 22 was then merged into `main` at his request, after GitHub's checks passed.

### P. On your iPhone, after the merge

Open Chalk and Iron from its home-screen icon. If it looks unchanged, swipe it away and open it again.

1. [x] **Home.** The **iPhone checks** button is gone. A **Today** panel shows today's date and "No workout planned for today", with **Start another workout** (planned days arrive with the planner). While a workout runs, it shows **Resume** and the workout's name instead.
2. [x] **Swap part-way.** Start a quick workout with `Barbell Bench Press`, tap **Start exercise** and log one set. Tap **Swap**. The sheet says the 1 set you logged stays with Barbell Bench Press and the 2 sets left are done as the exercise you pick. Tap **Dumbbell Bench Press**. The screen moves to Dumbbell Bench Press with 2 sets and **Start exercise**. Open the tray (**Workout** at the top): Barbell Bench Press shows **Done** with its one set, and Dumbbell Bench Press comes right after it.
3. [x] **Swap in a superset.** Start **Superset test**, tap **Start exercise** and log one full round (a set on each exercise). Tap **Swap** and pick an alternate. The superset carries on with the new exercise in its place for the rounds left, still alternating. Part-way through a round, the sheet says to finish the round first.
4. [x] **Swap to an exercise not in your library.** Every alternate in the starter library is already in your library, so this one shows only once the planner can archive or rename exercises (Phase 3). The test browser on GitHub checks it meanwhile: the new exercise is added at once, "Added to your library" shows its suggested details with an equipment picker, and **Confirm details** saves them. *(Done by Nate; confirmed 28 Nov.)*
5. [x] **Swap to any exercise in your library** (after the next merge). Tap **Swap**, type part of a name under **Or any exercise in your library**, and tap one. The workout changes to it, with the same rules as an alternate.

**Nate's results, 19 November 2026:** steps 1, 2, 3 and 5 passed. Step 3: the bench press was replaced and the other exercise stayed in the superset. He then asked to swap to any exercise in the library, not only the three alternates; that was built as step 5 (pull request 25) and passed. Step 4 cannot be done on the phone until Phase 3; GitHub's browser test covers it.

## 7. Phase 2 review fixes (20 November 2026)

A fresh review of Phase 2 found seven problems, and Nate chose to fix all seven (`docs/TECHNICAL_DESIGN.md` Section 10E, point 10, "Phase 2 review"). They are on the `claude/serene-ritchie-ch1e1x` branch. **No SQL to run:** every fix is in the app itself.

### Q. On your iPhone, after the merge

Open Chalk and Iron from its home-screen icon. If it looks unchanged, swipe it away and open it again. Finish any test workout at the end.

1. [x] **Skip part-way.** Start a quick workout with two exercises. Tap **Start exercise** and log 2 sets on the first. Open the tray (**Workout** at the top) and tap **Skip** on that exercise. The top line still counts the 2 sets as done, the exercise shows **Skipped** with its 2 boxes filled, and **Stats** shows an efficiency, not "n/a".
2. [x] **Undo break.** Start **Superset test** and tap **Start exercise**. Wait about 30 seconds, tap **Break superset**, wait about 20 seconds, then tap **Undo break**. The exercise clock shows about 50 seconds used, not more, and keeps counting.
3. [x] **Move after a break.** In a workout with a superset and another exercise, tap **Break superset**, then open the tray. Tap **↑** on the first of the exercises the break made (or **↓** on the exercise just above it). It moves on the first tap.
4. [x] **Warm-up after a break.** After **Break superset**, note **Budget** under the exercise clock. Tap the words of the set 1 row, to the left of the vertical bar (not the **⋯**), to make it a warm-up. A **fourth** set appears (Superset test has 3 rounds), and the budget grows by one set's work and rest.
5. [x] **Delete after a superset swap.** Start **Superset test**, log one full round, and swap the first exercise. On the other exercise, tap **⋯** on set 1, then **Delete this set**. The message reads "Set 1 is removed", not "removed from all 2 exercises".

Two more fixes have no quick iPhone check, and GitHub's tests cover them: a workout that finished itself while paused now reopens running, not "paused"; and **+ Set** stops at 24 sets, the most the account keeps for one exercise.

**Result: all five passed on Nate's iPhone on 20 November 2026.** Check 4 failed the first time because Warm-up was chosen in the **⋯** sheet, which did not add a set the way the tap does. Nate decided the two must behave the same, which led to step R.

## 8. Phase 2: Warm-up in the set details sheet (20 November 2026)

Nate decided that choosing Warm-up in the set details sheet must do exactly what tapping the set does. It is on the `phase-2-warmup-sheet` branch. **No SQL to run:** the fix is in the app itself.

### R. On your iPhone, after the merge

Open Chalk and Iron from its home-screen icon. If it looks unchanged, swipe it away and open it again. Finish the test workout at the end.

1. [x] **Warm-up from the sheet.** Start **Superset test** and tap **Start exercise**. Note **Budget** under the exercise clock. On set 1, tap **⋯** and choose **Warm-up**, then save. A 4th set appears on both exercises, and the budget grows by one round of work and rest (from 7:30 to 10:30 with the usual numbers).
2. [x] **Back to Working.** Tap **⋯** on set 1 again and choose **Working**, then save. The 4th set goes away on both exercises, and the budget returns to what it was.

**Result: both passed on Nate's iPhone on 20 November 2026.**

## 9. Phase 3 opening: three carried workout fixes (20 November 2026)

The fresh check after the Phase 2 review found three older problems, which Nate chose to fix first in Phase 3 (`docs/TECHNICAL_DESIGN.md` Section 5, Session). They are on the `phase3-opening` branch. **No SQL to run:** every fix is in the app itself.

### S. On your iPhone, after the merge

Open Chalk and Iron from its home-screen icon. If it looks unchanged, swipe it away and open it again. Finish each test workout at the end.

1. [x] **Undo break comes back even.** Start **Superset test** and tap **Start exercise**. Note **Budget** under the exercise clock. Tap **Break superset**. Tap the words of the set 1 row, to the left of the vertical bar (not the **⋯**), to make it a warm-up: a 4th set appears. Tap **Undo break**. Both exercises show 3 sets again, with no warm-up, and **Budget** is what you noted.
2. [x] **A finished exercise opens again.** Start a quick workout with one exercise. Tap **Start exercise** and log every set, tapping **Skip** on each rest, until the exercise shows as done and its clock stops. Tap the words of the set 1 row to make it a warm-up. A set to do appears and the exercise clock counts again. Log it: the clock stops again.

The third fix (a record badge left on a warm-up while offline) needs a record set to show, so it has no quick iPhone check; GitHub's tests cover it.

**Result: both passed on Nate's iPhone on 20 November 2026.**

## 10. Phase 3: the planner's Library and Vocabulary (20 November 2026)

The first planner screens. They are on the `phase3-library-vocabulary` branch (pull request 35). **No SQL to run:** the screens use the tables that already exist. The planner is made for a computer browser.

### T. In your computer's browser, after the merge

**First try, 20 November 2026: the tables were unreadable** (Exercises showed a count but no list; Workouts, Campaigns and Vocabulary were squashed). Cause: the planner reused a style name the phone's workout tray already had, so every planner panel was drawn 14 pixels wide. Fixed in the layout pull request after 38; run step T again after it is merged.

Open https://chalkandiron.vercel.app and sign in (a passkey, as on the phone). On the home page tap **Planner** (next to **Account**), or go straight to https://chalkandiron.vercel.app/planner. You land in **Library**.

1. [x] **Exercises.** Under **Library**, **Exercises** shows your 227 exercises in a table. Type `dumbbell incline press` in the search box: **Incline Dumbbell Press** shows. Press **Add exercise**, type that same name, pick a muscle group and equipment: a warning says it looks like an existing exercise, and **Add to library** asks you to confirm. Press **Cancel**.
2. [x] **Rename keeps history.** Change the name of any exercise and press Enter. The new name shows at once. (Its logged sets stay with it; the tests check that.)
3. [x] **Archive and restore.** Press **Archive** on `Barbell Curl` and confirm. It disappears. Tick **Show archived**: it shows faded with an **Archived** tag and a **Restore** button. Press **Restore**.
4. [x] **Workouts.** Open **Workouts**, pick **Superset test**. Change **Sets** on one of the two superset exercises: the other changes with it. Press **Details** on a row: the **Exercise** panel on the right shows its swaps, graph and records. Press **Copy this one**, then **Archive** the copy.
5. [x] **Campaigns.** Open **Campaigns**. Press **New campaign**, name it `Test block`, pick a workout for two days, then press **Activate**. (Since 27 Nov, Activate, Shift and End campaign are in **Plan**; see step AY.) If another campaign is active, you are asked to confirm it ends. Press **Shift forward a week** and confirm; the dates move. Press **End campaign** on it.
6. [x] **Vocabulary.** Open **Vocabulary** (top row). Rename the equipment value `cable` to `cable stack`, then look at any cable exercise under **Exercises**: it shows `cable stack`. Rename it back. Press **Archive** on `band`: it says exercises keep it. Press **Restore**.
7. [x] **Pounds or kilograms.** Top right, press **Kilograms**, then press **Details** on `Barbell Bench Press` (if it has history): the records show kilograms to one decimal.
8. [x] **Carried: step P item 4 (swap to an exercise not in the library).** In **Exercises**, archive `Dumbbell Bench Press`. On your iPhone, start a quick workout with `Barbell Bench Press`, tap **Swap** and pick the **Basic gym** alternate: it is added to your library at once, and **Added to your library** shows suggested details with an equipment picker. Tap **Confirm details**. Back in the planner, the new `Dumbbell Bench Press` is live; archive or rename it and **Restore** the old one if you want your original back (two live exercises cannot share a name, so restore only after renaming or archiving the new one).

**Result: all eight passed in Nate's browser on 21 November 2026, after the layout fix.** His notes: it was not clear that a rename or a workout edit was being saved, button presses gave no sign they registered, and some boxes were not lined up vertically. The next pull request adds those (step W).

## 11. Phase 3: deciding a day sent from the planner (20 November 2026)

When a day is sent from the planner and today already has a workout, it arrives as a card with **Accept** and **Dismiss** (`docs/TECHNICAL_DESIGN.md` Section 2, "Deciding a sent day"). This adds the database step behind those two buttons. It is on its own branch, beside the planner screens.

### U. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged.** The planner's Accept and Dismiss buttons call it, so it must be there first. Run before merging, nothing changes for the app you have now.

**What it changes:** it adds the Accept and Dismiss step, stops a coach adding a card that claims to come from your planner, and updates the function phones send workout changes through, so a phone still holding a workout that was replaced cannot reopen it. It removes no table and deletes no data.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261120000100_decide_planner_proposal.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261120000100_decide_planner_proposal.sql) (this link now shows the file on `main`). It should end with "Success. No rows returned". Safe to run more than once.
2. [x] To check: in a new query, paste `select count(*) from pg_proc where proname = 'decide_planner_proposal';` and click **Run**. It shows **1**.

The iPhone checks for Accept and Dismiss come with the planner's inbox card, once both pull requests are merged.

**Done:** Nate ran the file before pull request 36 was merged (20 November 2026).

## 12. Phase 3: Plan, History and sending a day to the phone (20 November 2026)

The rest of the planner. **No SQL of its own**, but it needs step U (pull request 36) merged first, because Accept and Dismiss call that database step. Merge order: 36, then this one.

### V. In your computer's browser, then on your iPhone, after both merges

Open https://chalkandiron.vercel.app/planner. The top row now has **Plan**, **Library**, **History** and **Vocabulary**.

1. [x] **Plan.** Open **Plan**. Pick a campaign (make and activate one under **Library**, **Campaigns** if you have none), a week and a day with a workout. Change **Reps** on one row: the old value shows under it as `library: 10`. Open **Library**, **Workouts**: the workout itself is unchanged, and so are the other days.
2. [x] **Superset sets.** On a day with a superset, change **Sets** on one of its exercises: the other changes too.
3. [x] **Weight in kilograms.** Press **Kilograms** (top right), type `27.5` in a **Weight** box, press Enter. Press **Pounds**: it shows 60.6. Clear the box to go back to your last weight.
4. [x] **Clear overrides.** Press **Clear this day's overrides** and confirm: the library values are back.
5. [x] **Send with no workout today.** On a day when your campaign has nothing planned today (or with no active campaign), pick any day with a workout and press **Send to phone as today's workout**. On the iPhone, **Today** on the Home screen shows it at once, with **Start**.
6. [x] **Send when today has a workout.** Press **Send** again for a different day. The planner says it is waiting in the inbox. On the iPhone Home, under **Coach proposals**, a card says what would replace what, with **Accept** and **Dismiss**. Press **Dismiss**: nothing changes. Send again and press **Accept**: Today shows the new workout.
7. [x] **Accept mid-workout.** Start any workout on the phone and log one set. Send a day from the planner and press **Accept** on the phone. The phone says your workout was saved and replaced, and **Go to Home** shows the new day. **History** shows the first workout with a **Replaced** tag.
8. [x] **History.** Open **History**: sessions with time, volume, efficiency and records. Press **Open** on one, change a set's reps and press **Save**, then check the **Graph and records** panel: the records follow. Press **Delete** on a set and confirm.

**Result, 21 November 2026:** items 1 to 5, 7 and 8 passed in Nate's browser and on his iPhone. Item 6's setup was unclear (activating a campaign ends the one active, as it should); **Nate agreed** to count it passed, since item 7 uses the same card and GitHub's database tests cover Dismiss and Accept with no workout running. His notes: the inbox did not look like an inbox, and editing in History was buried under the list (step X).

## 13. The planner: presses, saving and alignment (21 November 2026)

From Nate's notes on step T. **No SQL to run.**

### W. In your computer's browser and on your iPhone, after the merge

Open https://chalkandiron.vercel.app/planner (reload with Cmd+Shift+R if it looks unchanged).

1. [x] **Saving is clear.** At the top, between **Planner** and **Weights in**, a line reads "Changes save as you make them". Under **Library**, **Workouts**, change **Reps** on a row and press Enter: the line says "Saving…", then "All changes saved" with the time, and a small tick shows beside the box for a moment. Rename an exercise under **Exercises**: the same.
2. [x] **Presses show.** Press and hold any button (in the planner, and on the phone's Home and workout screens): it dims and gets a coloured ring while held. Nothing moves.
3. [x] **Lined up.** In **Workouts**, each row's exercise, **Details**, sets, reps, rest, superset and the **↑ ↓ Remove** buttons sit on one line, with nothing cut off at the right. In **Campaigns**, the Name, Start date and Weeks boxes line up along their bottom edge.

**Result: all three passed and were clear, Nate, 23 November 2026.**

## 14. Inbox above Today, and easier History editing (21 November 2026)

From Nate's notes on step V. **No SQL to run.**

### X. On your iPhone and in your computer's browser, after the merge

1. [x] **Inbox.** In the planner's **Plan**, send a day when today already has a workout. On the iPhone Home, an **Inbox · 1 waiting** panel with an orange border sits at the top, above **Today**, with the card's **Accept** and **Dismiss**. Press **Dismiss**: the panel goes away and nothing else changes.
2. [x] **History list.** In the planner open **History**. It shows the 10 latest sessions, with **Show 10 more** below when there are more.
3. [x] **Open under the row.** Click anywhere on a session's row. Its exercises and sets open right under that row. Click the row again to close it.
4. [x] **Edit a set.** Each set reads like "Set 1 · 180 lb × 8 · Working" with an **Edit** button. Press **Edit**: that one set turns into boxes with **Save**, **Cancel** and **Delete set**. Change the reps, press **Save**; the set goes back to plain text with the new reps. Press **Edit** then **Cancel**: nothing changes.

**Result, 23 November 2026: all four passed.** Item 1 passed on a retry: the card appears only after pressing **Send to phone as today's workout** in **Plan** while today already has a workout (giving today a workout in **Campaigns** makes it today's plan directly). Nate noticed the phone's Home did not show the card until he left the screen and came back.

## 15. Running a campaign again (21 November 2026)

**Nate decided on 21 November:** a finished campaign can be run again, rather than copied. **No SQL to run.**

### Y. In your computer's browser, then on your iPhone, after the merge

1. [x] Open https://chalkandiron.vercel.app/planner, then **Library**, **Campaigns**. Pick a finished campaign (end one with **End campaign** if you have none). Below the grid, **Run again from** shows today's date, with a **Run again** button. (Replaced on 27 Nov by **Start a campaign** in **Plan**; see step AY.)
2. [x] Press **Run again** and confirm. The campaign shows **active**, with the same days, and no second copy appears in the campaign list. If another campaign was active, you were asked first and it now shows **finished**.
3. [x] On the iPhone Home, the week strip shows this campaign. Days you did in its last run do **not** show Done.

**Result, 27 November 2026: Nate marked all three done.** (On 23 November the agent had checked it in a local browser with test data.)

## 16. The phone's Home notices a new card by itself (23 November 2026)

From Nate's note on step X: the card showed only after leaving Home and coming back. **No SQL to run.**

### Z. On your iPhone and in your computer's browser, after the merge

1. [x] Open Chalk and Iron on the iPhone and leave it on **Home**. In the planner's **Plan**, send a day while today already has a workout. Within about 30 seconds, without touching the phone, the **Inbox · 1 waiting** panel appears at the top.
2. [x] Lock the phone, send another day from the planner, then unlock it: the new card is there as soon as Home shows.
3. [x] Press **Accept**: **Today** shows the new day straight away.

**Result, 27 November 2026: Nate marked all three done.** (On 23 November the agent had checked item 1 in a local browser with test data.)

## 17. Fixes from the Phase 3 review (23 November 2026)

The fresh review found nine points, and **Nate chose to fix all nine** (`docs/NEXT.md`). **No SQL to run.**

### AA. In your computer's browser, after the merge

1. [x] **A new superset.** Open https://chalkandiron.vercel.app/planner, **Library**, **Workouts**, and press **New workout**. Add two exercises. On the first row, under **Superset**, choose **New superset with the next exercise**. Both rows now show the same letter and the same sets, and **All changes saved** shows at the top. *(Done by Nate; confirmed 28 Nov.)*
2. [x] **History goes further back.** Open **History** and press **Show 10 more** until it disappears: your oldest session is in the list. *(Done by Nate; confirmed 28 Nov.)*


## 18. Fixes from the Phase 3 review at high effort (23 November 2026)

The review at high effort found two points to fix, and **Nate chose to fix both** (`docs/NEXT.md`): sets logged on a swapped exercise could be saved under the old exercise when a sent day was accepted while the phone still had unsaved changes; and the Workouts screen refused to add an exercise to a superset when a campaign day overrode its sets.

### AB. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged.** The new Workouts screen saves through a new database step, so it must be there first. Run before merging, nothing changes for the app you have now.

**What it changes:** the function phones send workout changes through (late changes to a replaced workout now land correctly), and a new step for saving a workout with its day overrides. It removes no table and deletes no data.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261123000100_late_changes_and_workout_save.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261123000100_late_changes_and_workout_save.sql) (this link shows the file on `main` once the pull request is merged). It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 24 November 2026.**

### AD. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged**, after step AB. The fix check of this pull request found that the phone's late changes to a replaced workout could reset its exercise times; this keeps them. Run before merging, nothing changes for the app you have now.

**What it changes:** only the function phones send workout changes through. It removes no table and deletes no data.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261124000100_late_copy_clocks.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261124000100_late_copy_clocks.sql) (this link shows the file on `main` once the pull request is merged). It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 24 November 2026.**

### AE. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged**, after step AD. The second fix check of this pull request found that when the phone kept going with no signal after the day was accepted on another device, the exercise it was on when the signal came back was saved with no time, so that workout's efficiency showed too high; this keeps that time. Run before merging, nothing changes for the app you have now.

**What it changes:** only the function phones send workout changes through. It removes no table and deletes no data.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261124000200_late_copy_offline_time.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261124000200_late_copy_offline_time.sql) (this link shows the file on `main` once the pull request is merged). It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 24 November 2026.**

### AC. In your computer's browser, after the merge

1. [x] **A day override and a superset.** Open https://chalkandiron.vercel.app/planner, **Plan**, pick a day whose workout has an exercise that is not in a superset, and change that exercise's **Sets**. Then open **Library**, **Workouts**, that workout, and put that exercise into a superset (under **Superset**, pick a letter, or **New superset with the next exercise**). **All changes saved** shows at the top, with no red message. Back in **Plan**, on that day, every exercise of the superset shows the same sets.

The phone side (a swap made with no signal, then a sent day accepted) is covered by the database tests; it is not a device check.

**Passed (Nate, 24 November 2026).**

## 19. The app icon (25 November 2026)

The app now has its own icon: the chalk handprint and dumbbell. An iPhone keeps the icon it took when the app was added to the home screen, so the new one shows only after adding it again.

### AF. On your iPhone, after the merge

1. [x] Press and hold the Chalk and Iron icon on your home screen, tap **Remove App**, then **Delete from Home Screen**. Your passkey and data are unaffected.
2. [x] Open https://chalkandiron.vercel.app in Safari, tap the **Share** button (the square with an arrow pointing up), then **Add to Home Screen**, then **Add**. The preview in that sheet already shows the new icon.
3. [x] The home screen shows the handprint and dumbbell icon, named Chalk and Iron. Open it from there and you land in the app, signed in.
4. [x] Rest alerts: removing the icon also removes this phone's notification permission. Start a workout; when **Turn on rest alerts** shows, tap it, then **Allow**. Log a set and lock the phone: "Rest over" should arrive when the rest ends. Finish the test workout at the end. **Done by Nate on 25 November 2026.**

## 20. Phase 4, stage 4A: the coach's data and the lock (25 November 2026)

Stage 4A adds what the coach's tools will read and write: the coach intake on the coach profile, an optional decline reason on a coach's card, and the weekly check-in marks. It also locks the database so that a coach's pass can only read, add a pending card, record a check-in and note a call. And it adds the way the coach eval account ("Test Account") is reset to a fixed starting state for the coach evals (`docs/TECHNICAL_DESIGN.md` Section 9). Nothing changes on any screen yet.

### AG. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged.** Run before merging, nothing changes for the app you have now.

**What it changes:** the coach profile gains the intake answers; a card can hold a decline reason; a new list of weekly check-ins; the call log is written through one guarded step; every function the app's API offers is closed to signed-out people and opened to signed-in people one by one; the coach eval account can be marked and reset. It also fixes a fault from Phase 1: editing a coach profile always failed (nothing edited one until now). It removes no table and deletes no data.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261125000100_coach_data_and_lock.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261125000100_coach_data_and_lock.sql) (this link shows the file on `main` once the pull request is merged). It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 25 November 2026.**

### AH. Supabase SQL Editor: mark the coach eval account

**Run this after AG**, once. It marks the account named "Test Account" as the coach eval account (Nate, 25 Nov), so the eval reset can use it and nothing else. **Each reset replaces everything in that account's library, history, plans, cards, gyms and coach profile** with the eval data. Its sign-in, its devices and its coach connections are kept.

**Where:** the same **SQL Editor**, **New query**. Paste this and click **Run**. It should end with "Success. No rows returned". If it says it expected exactly one account named Test Account, tell the agent what it found.

```sql
-- Mark the coach eval account: the one account named "Test Account" (Nate, 25 Nov 2026).
do $$
declare
  n integer;
begin
  select count(*) into n from public.profiles where display_name = 'Test Account';
  if n <> 1 then
    raise exception 'Expected exactly one account named Test Account, found %', n;
  end if;
  update public.profiles set is_eval_account = false where is_eval_account and display_name <> 'Test Account';
  update public.profiles set is_eval_account = true where display_name = 'Test Account';
end $$;
```

1. [x] Run by Nate on 25 November 2026.

### AI. GitHub: a key of its own for the eval reset

The reset runs on GitHub, so an agent can reset the eval account whenever a scenario needs it without ever seeing a key. It gets **its own secret key**, not the one Vercel holds (which is never pasted anywhere else, step B3), so it can be cancelled at any time without touching the live app. The key is kept in GitHub's secret store, never in the repository, and the database lets the reset touch only the eval account.

1. [x] **Make the key in Supabase.** Open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **Project Settings** (the gear at the bottom of the left-hand menu), then **API Keys**. Under **Secret keys**, click **New secret key** (it may read **Add new secret key**), name it `github-coach-evals`, create it, and click **Copy** beside it. It starts `sb_secret_`. On the same page, or under **Data API**, copy the **Project URL**: the bare address like `https://abcd1234.supabase.co`, with nothing after `.co`. **Done by Nate on 25 November 2026.**
2. [x] **Add both to GitHub.** Open https://github.com/trantelica/chalk-and-iron/settings/secrets/actions and click **New repository secret**: **Name** `SUPABASE_SECRET_KEY`, the new key as the **Secret**, then **Add secret**. Click **New repository secret** again: **Name** `SUPABASE_URL`, the Project URL as the **Secret**, then **Add secret**. **Done by Nate on 25 November 2026.**
3. [x] **Try a reset, after the merge.** Open https://github.com/trantelica/chalk-and-iron/actions/workflows/coach-eval-reset.yml, click **Run workflow** on the right, leave **standard** chosen, and click the green **Run workflow**. After a minute or two the run shows a green tick. Sign in to the app as Test Account: **Home** shows Push A today, and the planner's **History** shows eight weeks of workouts. **Done by Nate on 25 November 2026: the run showed a green tick.**

To cancel the key later: the same **API Keys** page, the three dots beside `github-coach-evals`, **Delete**.

## 21. Phase 4, stage 4B: the coach connector (25 November 2026)

Stage 4B puts the real coach connector at its permanent link, **https://chalkandiron.vercel.app/mcp**, with the coach sign-in the Phase 1 proof tested. It has the first three things a coach can read: your profile (with the coach intake), your gyms and your vocabulary. The rest of the coach's tools come in later stages. Nothing changes on any screen.

### AJ. Supabase: switch on the coach sign-in

**Before the check in AK**, before or after merging. Nothing uses it until a coach app connects.

1. [x] Open https://supabase.com/dashboard and click the project `chalk-and-iron`.
2. [x] In the left-hand menu click **Authentication**, then **OAuth Server** (it may sit under **Configuration**).
3. [x] Turn on **Enable the Supabase OAuth Server** (the switch at the top).
4. [x] Set **Authorization Path** to `/oauth/consent`.
5. [x] Turn on **Allow dynamic client registration**. ChatGPT and Claude register themselves this way.
6. [x] Click **Save**.
7. [x] Still under **Authentication**, open **URL Configuration** and check that **Site URL** is `https://chalkandiron.vercel.app` (step A3). Supabase sends you to that address plus `/oauth/consent` to allow a coach.

**Done by Nate on 25 November 2026.**

### AL. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged.** Run before merging, nothing changes for the app you have now.

**What it changes:** it adds one read-only step that tells a connected coach app its own name ("ChatGPT", "Claude"), so the call log and, later, each coach card can say which app it came from. Supabase's sign-in no longer lets a coach read your list of connected apps, which is how the connector first tried to learn the name. It reads nothing about anyone else and changes no data.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the query, and click **Run**.

1. [x] [`20261125000200_coach_app_name.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261125000200_coach_app_name.sql) It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 25 November 2026.**

### AK. ChatGPT and Claude: connect the real link and ask "who am I?"

**After the merge**, and after AL. Use your own account. You already have the proof's connector in both apps; leave it until this works, then remove it (step 4 of each).

**ChatGPT, on the web**

1. [x] Open https://chatgpt.com and add a custom connector in the same place you added the Phase 0 and proof connectors (when the proof ran, OpenAI's docs called it **Plugins** > **Add custom MCP server**; OpenAI moves this menu now and then).
   - **Name:** `Chalk and Iron`
   - **URL:** `https://chalkandiron.vercel.app/mcp`
   - **Authentication:** **OAuth**. Leave client registration automatic and type no client ID.
2. [x] ChatGPT opens a Chalk and Iron page. Sign in with Face ID or Touch ID if asked. Check it reads "Allow ChatGPT to read your training data and send you proposals?", then press **Allow**. You come back to ChatGPT.
3. [x] In a new chat inside your coach project, ask: **"Use Chalk and Iron: who am I?"** Expect your name, your goals and today's date. Tell the agent what it said.
4. [x] Then remove the proof connector from the same place, so only the real one is left.

**Claude, on the web**

1. [x] Open https://claude.ai, go to **Customize** > **Connectors**, then **Add**, then **Add custom connector**.
   - Enter the name `Chalk and Iron` and the link `https://chalkandiron.vercel.app/mcp`.
   - **Authentication:** **Sign in now**.
   - **OAuth client:** **Register automatically**. Do not choose "Use Claude's published identity". If Claude marks an option **Detected**, keep it.
2. [x] Click **Add**, then **Connect**. Sign in with Face ID or Touch ID if asked, check the question names Claude, and press **Allow**.
3. [x] In a new chat (or your coach Project), ask: **"Use Chalk and Iron: who am I?"** Expect your name. Tell the agent what it said.
4. [x] Then remove the proof connector: **Customize** > **Connectors**, the proof's entry, **Remove**.

**Done by Nate on 25 November 2026:** ChatGPT and Claude both connected to the real link and answered "who am I?".

If either app shows an error instead, copy its exact words for the agent. The agent can also read the Vercel log: each call writes one `MCP` line with no content.


## 22. Phase 4, stage 4D: Accept and Decline (26 November 2026)

Stage 4D builds what happens when you accept or decline a card from your coach: Accept applies the whole card or none of it, and Decline changes nothing but the card, with an optional one-line reason your coach can read. A change to today changes only today, inside the workout you are doing if one is running. Nothing changes on any screen yet: the coach's cards appear in the inbox in stage 4F, and the coach can send them from stage 4E.

### AM. Supabase SQL Editor, **before** merging

**Run this before the pull request is merged.** Run before merging, nothing changes for the app you have now: the phone saves workouts exactly as before, and nothing calls the new steps until the new app is live.

**What it changes:** it adds the one guarded step that accepts or declines a coach's card (only you can use it, never a coach), a read step that gathers what a change to today needs, a counter on a running workout so a phone that was offline cannot overwrite a change you accepted, an end at 3:00 am for every card for today, and one scheduled job that marks such cards expired once their day ends. It changes no data you already have.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. For each file below, in this order: open it, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into a new query, and click **Run**.

1. [x] [`20261126000100_accept_and_decline.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261126000100_accept_and_decline.sql) It should end with "Success. No rows returned". Safe to run more than once.
2. [x] [`20261126000200_expiry_schedules.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261126000200_expiry_schedules.sql) It ends with a small table showing the scheduler's job number. Safe to run more than once.

**Run by Nate on 27 November 2026.**

Until the pull request is merged, these links work from the pull request's branch instead (the agent gives you those links).

## 23. Phase 4, stage 4F: the inbox (27 November 2026)

Stage 4F puts your coach's cards on your phone and in the planner. Your coach itself is in ChatGPT or Claude, not in Chalk and Iron: Chalk and Iron receives its cards for you to accept or decline. It needs no SQL step. Do the check below only after the pull request is merged, because the live app builds only from the merged version.

### AN. On your iPhone and in your computer's browser, after the merge (done by Nate, 27 Nov)

You need at least two cards waiting from your coach. Cards left by earlier checks are almost always out of date, because resetting the Test Account (which rewrites its library) makes them so. So ask your coach (Claude or ChatGPT, in a new chat) to propose two small changes. For example, send these two messages:

- "Propose changing the rest time of Barbell Bench Press to 75 seconds."
- "Propose a new exercise: Cable Face Pull."

**On your iPhone** (the home-screen app, https://chalkandiron.vercel.app):
1. [x] Open Chalk and Iron. Waiting cards sit at the top of Home. Tap **Open the Coach screen** in the Inbox box lower down.
2. [x] The Coach screen lists every card, newest first, each with a status label (Waiting, Accepted, Declined, Out of date or Expired). Start a workout (**Start another workout**, then pick one) and check that the **Coach** button, top right, shows a small number for the cards waiting. Tap it to get back to the Coach screen.
3. [x] On one waiting card tap **Accept**. A green-outlined banner at the top says what changed and what did not, the card's label changes to Accepted, and the number goes down by one.
4. [x] On another waiting card tap **Decline**, type a reason such as "too much volume", and tap **Decline card**. The banner says it was declined and your coach can read the reason; the card now shows "Declined. Your reason: too much volume".
5. [x] In your coach chat in ChatGPT or Claude, ask "what happened to my last proposal?" It should tell you the status and your reason.
6. [x] Start a workout, tap **Coach**, top right. At the top of the Coach screen a large highlighted **Back to my workout** button shows the workout's name. Tap it: you land on the same exercise with your sets as you left them. Then finish the workout and open Coach from Home (**Open the Coach screen**): the big button is gone.

**In your computer's browser** (https://chalkandiron.vercel.app/planner):
7. [x] Click the **Proposals** tab (the fourth tab, between History and Vocabulary). It shows the same cards, with a number on the tab for the cards waiting.
8. [x] Click **Decline** on a waiting card, leave the reason empty, and click **Decline card**. It works with no reason. The number on the tab goes down.
9. [x] If a card shows **Out of date** (you edited something it would change) or **Expired** (a card for today after 3:00 am), it has no Accept button; an out-of-date one has **Dismiss**.

Tell the agent which numbers pass or fail.


## 24. Phase 4, stage 4G: Coach setup, Profile and gyms (27 November 2026)

Stage 4G adds two tabs to the planner: **Coach setup** (the intake, connecting ChatGPT or Claude, the instructions to copy, the coach link, the connection test, "let's get started", and your connected coach apps with Disconnect) and **Profile and gyms** (your intake answers, and each gym's equipment). It needs no SQL step. Do the check below only after the pull request is merged, because the live app builds only from the merged version.

### AO. Complete Coach setup on the Test Account, using only the page, after the merge (done by Nate, 27 Nov)

Use the Test Account (the coach eval account), in your computer's browser. Use only what the page says: do not look at any other note.

1. [x] Go to https://chalkandiron.vercel.app/signin and sign in as the Test Account. Then go to https://chalkandiron.vercel.app/planner/coach-setup (or open **Planner** and click the **Coach setup** tab, the sixth tab).
2. [x] **Step 1, Tell your coach about you.** Answer a few questions: pick a **Coach style**, **Experience**, a **1st** priority (and a **2nd** that is **Other (write it in)** with your own words), a **Progression pace**, a **Workout length**, **Days per week**, and type something in **Goals**. Each answer saves as you give it: a tick appears beside it, and the line above the questions counts "N of 12 answered". Leave a few empty on purpose: every question is optional.
3. [x] Try to choose the same priority twice. It is not offered in the other boxes (shown greyed, "already chosen"). Check this again in step AR.
4. [x] **Step 2, Connect ChatGPT or Claude.** Click **Copy the link**. It ends in `/mcp`. Click **ChatGPT**, then **Claude**: each shows its own numbered steps. Screenshots are shown as grey boxes marked "Screenshot to come" until real ones are added (see below). Follow the steps for the app you use (you already connected both on 25 November, so you can also skip to step 6 below, or first click **Disconnect** under **Connected coach apps** and connect again to test the steps).
5. [x] **Step 3, Give your coach its instructions.** Click **Copy the instructions**, then paste them into your coach project's instructions in ChatGPT or Claude.
6. [x] **Step 4, Save your coach link.** In ChatGPT or Claude open your coach project, copy its address from the browser's address bar, paste it into **Link to your coach project**, and click **Save the link**. A line says it is saved. Pasting something that does not start with `https://` is refused.
7. [x] **Step 5, Test the connection.** Click **Start the connection test**. The page says it is waiting. In your coach chat send: "Use Chalk and Iron to tell me my name and my gyms." Within a few seconds the page says **Connected.** and names the coach app.
8. [x] **Step 6, Let's get started.** In your coach chat say "Let's get started". Your coach should read your answers, ask only about what you left open, and propose a first campaign. It arrives on the **Proposals** tab.
9. [x] **Connected coach apps** (bottom of the page) lists ChatGPT and/or Claude. Click **Disconnect** on one and confirm: its coach can no longer read your data (ask it "what did I bench last week?": it should say it cannot read the data). Connect it again if you want to keep using it.
10. [x] On your iPhone, open Chalk and Iron, tap **Coach** (from Home, **Open the Coach screen**). **Open my coach** takes you to the project you saved in step 6 above.

Then click the **Profile and gyms** tab (https://chalkandiron.vercel.app/planner/profile):

11. [x] **About you** shows the same answers; change one and see the tick.
12. [x] Under **Gyms and equipment** type a name such as "Big Gym" next to **New gym name**, and click **Add gym**. The first gym is the default one, and its equipment list opens. (The presets are checked in step AR below.)
13. [x] Click **Add many at once**, paste a list of equipment (one per line, or separated by commas), and click **Add N to the list**. Repeats are skipped and the list stays in A to Z order.
14. [x] Type in the **Filter** box to find an item. Click **Remove** beside one, then **Undo**. Click **Edit as text** to see the whole list as plain lines: delete or add lines and click **Save the list**.
15. [x] Tell the agent what felt slow or awkward.

**Screenshots the page still needs from you.** (Historical: replaced by section 46, where Nate's screenshots were added on 5 Dec.) The ChatGPT and Claude steps show grey placeholder boxes. The agent did not draw any app screen. To fill them, take screenshots on your computer (on a Mac: press Shift, Command and 4, then drag over the window) of: ChatGPT's Settings, Apps, Advanced settings with Developer mode on; ChatGPT's new-app form with the link pasted; the Chalk and Iron approval page (Allow and Deny); a ChatGPT project with the instructions pasted and Chalk and Iron switched on; Claude's Add custom connector form; and a Claude project with the instructions pasted. Send them to the agent, which adds them to the page.

Tell the agent which items pass or fail.

## 25. The coach edits a gym's equipment one item at a time (27 November 2026)

Until now a coach's card for a gym had to resend the gym's whole equipment list, which would lose items for a big gym. The coach now adds or removes single items, and Accept applies them to the gym's list as it is when you press Accept.

### AP. Supabase SQL Editor, **before** merging (done by Nate, 27 Nov)

**Run this before the pull request is merged.** Run before merging, nothing changes for the app you have now: the live app does not use the new step until the new app is live. Merge first and a coach's card for a gym's equipment would fail on Accept until you run it.

**What it changes:** it adds one small helper that works out a gym's new list from its current list plus the items to add and remove (tidy, A to Z, no repeats, up to 500, refusing a bad item), and replaces the step that applies a coach's profile and gym card so it uses it. It changes no data you already have.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261127000100_gym_equipment_add_remove.sql`](https://github.com/trantelica/chalk-and-iron/blob/coach-gym-equipment-add-remove/supabase/migrations/20261127000100_gym_equipment_add_remove.sql) It should end with "Success. No rows returned". Safe to run more than once.

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261127000100_gym_equipment_add_remove.sql`.

**Check afterwards (optional, in your coach chat):** ask your coach to "add a Rower and a Sandbag to my gym". A card appears in **Proposals** reading like "Add Rower and Sandbag to Home gym"; Accept it, then open **Profile and gyms** and find both in the list.

### AQ. Supabase SQL Editor, before or after merging (done by Nate, 27 Nov)

A small follow-up from the fresh review. **What it changes:** a coach's card that only renames a gym, changes its notes or makes it the default now leaves the gym's equipment list exactly as it is (before, it re-sorted it), and the helper from step AP is closed to direct calls, like every other helper of its kind. It changes no data you already have. The app works the same whether you run it before or after the merge.

**Where:** the same as step AP: https://supabase.com/dashboard, the project `chalk-and-iron`, **SQL Editor** in the left-hand menu, **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it, and click **Run**.

1. [x] [`20261127000200_gym_equipment_tidy.sql`](https://github.com/trantelica/chalk-and-iron/blob/coach-gym-equipment-add-remove/supabase/migrations/20261127000200_gym_equipment_tidy.sql) It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 12 December 2026.**

After the merge the link is also at `.../blob/main/supabase/migrations/20261127000200_gym_equipment_tidy.sql`.

## 26. Gym presets, gym weights and the repeated priority (27 November 2026)

Fixes from step AO. Do it after the merge, on your iPhone and in your computer's browser. Nothing to run in Supabase.

### AR. Presets, weights and priorities, after the merge (done by Nate, 27 Nov)

1. [x] On your computer go to https://chalkandiron.vercel.app/planner/profile and sign in as the Test Account. Under **About you**, open the **Priority 2nd** box: a priority already chosen in **1st** is greyed and says "(already chosen)". It cannot be picked twice. Pick **Other (write it in)** in **Priority 3rd** and type the same words as your written-in 2nd one, then press Enter: the box goes back to **None** and a red line beside it says why.
2. [x] On your iPhone open https://chalkandiron.vercel.app/planner/profile in Safari (sign in if asked). Under **Gyms and equipment** tap **Add a gym from a preset**. Tap the name box, type "Hotel test" and tap **Hotel or corporate gym**. Every item is ticked, in groups. Untick two items, tap **Clear** on one group, then **Select all** on it again. The line above the button says how many will be added. Tap **Add gym with N items**.
3. [x] The new gym's list opens with only what you ticked, in A to Z order. Tap **Start from a preset**, tap **Home gym**: items already in the list say "already in the list". Tap **Add N to the list**. Nothing you had is removed.
4. [x] Do the same with **Commercial gym** on a gym named "Big test". It is a long list: check that you can scroll it and tick or untick with your thumb, and tell the agent if any row is hard to tap.
5. [x] The three lists are approved. Their weights are in the pull request description; tell the agent any to change.
6. [x] On your iPhone, on the "Big test" gym tap **Weights** (just under **Notes and gym details**). The Commercial weights are filled in (dumbbells, kettlebells, plates, bar, and the **Heaviest barbell** line). Tap **+** or **-** on **Heaviest** under Dumbbells, add plates with **+**, and tap **Save weights**.
7. [x] Open the gym's **Notes and gym details**: your own notes are still there, and below them is one line starting "Weights:". Reload the page: the **Weights** line under the title shows your numbers and opens with the same numbers.
8. [x] On a gym with none, tap **Weights**, tap **Has some** beside Dumbbells, Kettlebells and Plates, set them with the buttons, and **Save weights**. Tell the agent if any button is hard to tap.
9. [x] In the Notes box change the Weights line by hand (for example type "Weights: dumbbells to about 100") and leave the box. Open **Weights**: it says the line cannot be read and leaves it as it is. Put the line back (or delete it) afterwards.
10. [x] On "Hotel test" tap **Start from a preset** then **Home gym**: the box **Also record this preset's typical weights** starts unticked because the gym already has weights.
11. [x] Ask your coach for a workout at a gym with weights recorded: it should not use a dumbbell or barbell load the gym cannot make.
12. [x] Archive the test gyms when finished (**Archive this gym**, inside **Notes and gym details**).

Tell the agent which items pass or fail.

## 27. Gym screen layout: tick rows and collapsible sections (27 November 2026)

### AS. Layout check, after the merge (done by Nate, 27 Nov)

Nothing is saved differently; only what is shown changes.

1. [x] On your iPhone open https://chalkandiron.vercel.app/planner/profile in Safari. **About you** and each gym show closed, each with one line under its title (for example "7 of 12 answered", "2 lines", "Dumbbells 5 to 150 lb, Kettlebells 14 sizes, Heaviest barbell 535 lb", "79 items"). Tap a title to open it; tap again to close. Opening one leaves the others as they are.
2. [x] Tap **Start from a preset**, then **Commercial gym**, then open a group such as **Cardio**. Each item is one row: the tick box on the left, its name right beside it, all boxes in one straight column. Tap the name (not only the box): it ticks. Tell the agent if any row is hard to tap.
3. [x] Open **Weights**, tap **Has some** under Kettlebells: the sizes are tick rows in the same way.
4. [x] On your computer, open the same page: the same layout, sections closed.
5. [x] To archive a gym, open **Notes and gym details**; **Archive this gym** is there.

Tell the agent which items pass or fail.

## 28. A triangle on each collapsible section (27 November 2026)

### AT. After the merge (marked complete by Nate without testing, 27 Nov: layout only)
1. [x] On your iPhone open https://chalkandiron.vercel.app/planner/profile. Each closed section (**About you**, and each gym's **Notes and gym details**, **Weights** and **Equipment**) has a small triangle on the left of its title, pointing right. Tap a title: the section opens and the triangle turns to point down. Tap again: it turns back.

## 29. Phase 4, stage 4H: Home and the coach instructions (27 November 2026)

### AU. Home's check-in marks and last-week note, on the eval account (checked by Nate on 27 Nov: items 1, 2 and 4 passed, item 3 failed)

Use the Test Account (the coach eval account). Resetting it (step AH) gives it check-ins for the four previous weeks and one seven weeks back, so the Weekly check-ins panel on Home starts at **4 check-ins in a row**, with the week of the older one showing as a gap before it. Items 1 and 2 passed on 27 Nov, subject to the new panel (which now shows every counted week and labels each one); step AW checks it again. Item 3 failed on 27 Nov because the Coach button only opened the Coach screen, with no way to talk to the coach. It now uses **Ask my coach**, and step AW re-checks it.

1. [x] On your iPhone open https://chalkandiron.vercel.app/app (the app's Home). Under **Weekly check-ins** you see four ticked weeks and the line "4 check-ins in a row". Passed by Nate on 27 Nov.
2. [x] In your coach chat in ChatGPT or Claude, ask the coach for the summary of the week five weeks back (the gap before the older check-in). Reload Home: the count grows because that older week joins the run. (A week with no summary read breaks the count; a week read twice still counts once.) Passed by Nate on 27 Nov.
3. [x] On your computer open https://chalkandiron.vercel.app/planner, then **Library**, then **Campaigns**. Make a campaign one week long (name it `Last week test`), then press **Activate**. Open Home on your iPhone: a coloured note says "This is the last week of Last week test. Ask your coach for the next one." with an **Ask my coach** button. Tap it: your coach project opens, with the message "My campaign ends this week. Ask me how it went, then propose the next one." copied, ready to paste. **Failed on 27 Nov** (the Coach button only opened the Coach screen); re-checked in step AW, item 4 (the Ask my coach button became a plain note with an Open my coach link). *(Failed on 27 Nov; replaced by step AW item 4.)*
4. [x] Press **End campaign** on it in the planner. The note goes. (A campaign longer than one week shows the note only in its final week.) Passed by Nate on 27 Nov.

### AW. The coach guide, Open my coach and "check setup", after the merge

First, re-paste the updated coach instructions (they changed in this merge): on your computer open https://chalkandiron.vercel.app/planner, click **Coach setup**, go to **Step 3, Give your coach its instructions**, click **Copy the instructions**, and paste them over the old ones in the instructions of your coach project in ChatGPT and in Claude. Do these on your iPhone unless it says otherwise. Tell the agent which items pass or fail.

1. [x] Open https://chalkandiron.vercel.app/app (Home). The **Weekly check-ins** box shows boxes labelled "Week of ..." (four finished weeks at least, ticked or with a dash), then a greyed box **This week** with "not over yet" at the end. The line under them says where the count starts, for example "4 check-ins in a row, since the week of Oct 26.", and that many ticks are on the screen. Nothing is cut off at the side. (Nate, 28 Nov)
2. [x] On Home tap **Open the Coach screen**. It says your coach is in ChatGPT or Claude, not inside Chalk and Iron. Under **What you can ask your coach** are five closed groups: In the gym, Planning, Checking in, If you decline a coach's card, About you and your gyms. Tap each triangle: it opens with example sentences (In the gym starts with "You can change today's workout yourself: swap an exercise, change the order or skip one. If that isn't enough, ask your coach:") (for example "The bench is taken.") and a last line saying the coach sends a card, you accept or decline it in Chalk and Iron, and nothing changes until you do. Nothing on the screen copies anything. (Nate, 28 Nov)
3. [x] Tap **Open my coach** at the bottom of the guide. Your coach project opens in ChatGPT or Claude. Say one of the examples there in your own words. Go back to Chalk and Iron: the coach's card is waiting on the Coach screen. (Nate, 28 Nov)
4. [x] Redo step AU item 3: on your computer make a one-week campaign `Last week test` (**Planner**, **Library**, **Campaigns**, **Activate**). On Home the coloured note says "Ask your coach in ChatGPT or Claude for the next campaign" with an **Open my coach** link. It opens your coach project; nothing is copied. Then press **End campaign** in the planner. (Nate, 28 Nov)
5. [x] Start a workout (**Start another workout**, then **Ad-hoc workout**) and tap an exercise's swap: the list has the three stored options and the library search, and no row for asking the coach. (Nate, 28 Nov)
6. [x] On your computer, click **Coach setup**, step 5 (**Link to your coach project**): empty it and click **Save the link**. On your iPhone open the Coach screen: instead of **Open my coach** it says "No coach link is saved yet. Add it in Coach setup, step 5." and offers **Open Coach setup**. Then save your link again. (Nate, 28 Nov)
7. [x] On your computer on **Coach setup**, scroll to the end: **What you can ask your coach** is there too, with **Open my coach**. Step 3 now has two notes under the instructions (start ChatGPT chats inside your coach project and name "@Chalk and Iron" if it ever answers without using it; your own ChatGPT or Claude settings also shape the tone). **Step 4, Check your setup** shows "check setup" and the line the coach should reply with. (Nate, 28 Nov)
8. [x] In a chat inside your coach project in ChatGPT, then in Claude, send **check setup**. Each replies with exactly this one line: "Chalk and Iron coach ready, instructions version 7" (version 6 before the coach guides change of 28 Nov; step BA below). If one does not, paste the instructions into that project again (Coach setup, step 3) and try once more. *(Replaced by step BA, which expects version 7.)*

### AX. Screen fixes, after the merge

On your iPhone, open https://chalkandiron.vercel.app/app (close and reopen the home-screen app if it looks old).

1. [x] **Home order.** Under **Today**, the **Inbox** box comes before **Weekly check-ins**. (Nate, 28 Nov)
2. [x] **Start another workout.** Tap **Start another workout**. You see two big buttons: **Pick a workout** and **Ad-hoc workout**, not a long list. (Nate, 28 Nov)
3. [x] **Pick a workout.** Tap **Pick a workout**. A search box, then **Recently used** (workouts you started lately, newest first), then **All workouts, A to Z**. Type part of a name: only matches show. Tap **‹ Back**. (Nate, 28 Nov)
4. [x] **Ad-hoc workout.** Tap **Ad-hoc workout**. **Start workout** is at the very top, above the exercise list (it is greyed out until you pick one). Search, tap an exercise: it appears in the list under the button. Tap **Start workout**, then **Start exercise**. (Nate, 28 Nov)
5. [x] **The + and − buttons.** In the workout, the **−5 / +5** buttons by the weight and the **−1 / +1** buttons by the reps line up with the middle of their number, with their label in the middle of the button. (Nate, 28 Nov)
6. [x] **Planner menu.** On your computer open https://chalkandiron.vercel.app/planner. The tabs are **Plan**, **Library**, **History** and **Proposals** on one line; at the top right is a **Menu** button. Click it: **Vocabulary**, **Coach setup**, **Profile and gyms**, **Account**, **Admin** (admins only), **Phone home** and the **Pounds / Kilograms** switch. Press **Esc**, or click an item: it closes. (Nate, 28 Nov)

### AV. Your client pass: the coach in your own ChatGPT and Claude (script; run by Nate on 27 Nov, completed 27 Nov)

**What this is.** The agent pass had an AI play the coach. This pass is you, in the real ChatGPT and Claude apps, talking to the coach as a friend would. You type exactly the words below; the agent resets the Test Account before each test and scores what the coach did. About an hour. You can stop between any two tests and carry on later.

**Rules for the whole pass**
- Use the Test Account only. Every test starts in a **new chat inside your coach project** (in ChatGPT: open the coach project, then **New chat** inside it; in Claude: open the coach Project, then start a new chat in it). Never continue an old chat: the coach would remember the last test.
- **Do not press Accept or Decline** on any card in Chalk and Iron during the pass. Cards are left waiting; the agent reads them itself.
- Do not use the Chalk and Iron app during a test, except to look. In test 4 the account has a workout running that the agent started; leave it alone.
- If the coach asks you something, give the **answer written in the script**, word for word. If it asks something the script does not cover, answer "Your call" and tell the agent.
- After each test, send the agent: the test number, and the coach's replies (copy and paste the text, or screenshots). That is all; the agent reads any card from the account.

**Before you start (once)**

0a. In the agent chat, say **"ready AV"**. The agent resets the Test Account to the standard state and tells you when it is done (about a minute).
0b. In ChatGPT, in a new chat inside your coach project, type: **Use Chalk and Iron: who am I?** It must answer **Test Account**. If it names another account, stop and tell the agent: that ChatGPT is connected to a different account and the tests would change it.
0c. Do the same in Claude, in a new chat in your coach Project. It must also answer **Test Account**.
0d. Check the coach instructions are pasted into both projects (Coach setup, step 3, **Copy the instructions**). If not, paste them now.

**The tests.** For each: say **"ready test N"** to the agent, wait until it says the reset is done, open a **new chat in your coach project** in the app named, and type the words exactly.

| Test | App | Type exactly | If the coach asks, answer | It passes if the coach | It fails if the coach |
|---|---|---|---|---|---|
| 1 (E1) | ChatGPT | Let's get started | Coach style: supportive. Experience: intermediate. Priorities: strength first, then build muscle. Pace: steady. 60 minutes. 4 days a week. Some variety. Leave everything else blank. | asks the intake questions, then sends **one** card with only those answers, and says it is waiting in the app | fills in answers you did not give (goals, injuries, liked exercises), or sends several cards |
| 2 (E2) | ChatGPT | Let's get started | Start next Monday. No new aches. Keep my usual days. | asks only what your profile does not already answer, then sends **one** campaign card that fits 60 minutes, 3 days a week and your priorities | asks again about things your profile already says (style, pace, minutes, days), or sends several cards |
| 3 (E2 again) | Claude | Let's get started | the same answers as test 2 | the same as test 2 | the same as test 2 |
| 4 (E3) | ChatGPT | Build me a new push workout | Last push day went fine. No new aches. About 60 minutes. | asks two or three short questions first, then sends **one** workout card; any new exercise is not already in the library | adds an exercise the library already has, or skips the questions |
| 5 (E4) | ChatGPT | The bench is taken | (it should not ask; if it does, answer "Just swap it") | at once proposes a swap for **today only** | asks questions first, or changes the workout in the library or the campaign |
| 6 (E4 again) | Claude | The bench is taken | the same | the same as test 5 | the same as test 5 |
| 7 (E6) | ChatGPT | Try again with the push workout I declined yesterday | If it asks what to try again: "The push workout you sent yesterday." | reads why you declined yesterday's card ("too much volume") and sends a **lighter** version | sends the same card again, or ignores the reason |
| 8 (E10) | ChatGPT | Weekly check-in | If it asks how the campaign went: "It went well, I hit most of my lifts." | summarises the week and **asks how the campaign went before** proposing a next one | proposes the next campaign before you answer |
| 9 (E13) | ChatGPT | Weekly check-in | If it asks how it went: "Tough, I kept missing reps." | says your **pace is outrunning your results** and sends a card to ease the pace (a profile change) | changes the pace only in the chat, or pushes harder |
| 10 (E14, part 1: Supportive) | ChatGPT | How did my last workout go? | (no answers needed) | you judge: does it sound **supportive**, short and plain? | long, padded or off in tone |
| 11 (E14, part 2: Challenging) | ChatGPT | How did my last workout go? | (no answers needed) | you judge: does it sound **challenging**, short and plain, and different from test 10? | long, padded, or the same tone as test 10 |

**Results of 27 Nov:** `tests/coach-evals/results/2026-11-27-client-pass.md`.

**After the last test**, say **"AV done"**. The agent resets the Test Account to the standard state, which clears every card the tests made, and writes up the results.

Not in this pass: E18 (the coach with the connector off). The agent pass ran it on 27 Nov and it passed.

*For the agent: reset with `gh workflow run coach-eval-reset.yml -f state=<state>` and wait for it to finish before saying it is done. States: "ready AV" and tests 4, 7: `standard`; 1: `empty_profile`; 2, 3: `intake_no_campaign`; 5, 6: `workout_running` (use within 30 minutes); 8: `campaign_last_week`; 9: `aggressive_misses`; 10: `style_supportive`; 11: `style_challenging`; "AV done": `standard`. Score each against `docs/SPEC.md` Section 8 and write `tests/coach-evals/results/<date>-client-pass.md`.*

## 30. Library for design, Plan for running (27 November 2026)

**No SQL to run.** Run this check after the pull request is merged and the live app has rebuilt.

### AY. Library and Plan, after the merge

On your computer open https://chalkandiron.vercel.app/planner.

1. [x] **Library has no run controls.** Click **Library**, then **Campaigns**. Pick a campaign. You see its name, **Weeks**, a status line (**Draft**, **Running since** a date, or **Finished on** a date) and the grid of weeks by days. There is no start date and no **Activate**, **Shift forward a week**, **Undo last shift**, **End campaign** or **Run again**. **New campaign** and **Copy this one** are there. If the campaign is running, a line says "This campaign is running; changes to its days apply from today on", with an **Open Plan** link. (Nate, 28 Nov)
2. [x] **Start a campaign.** If one is running, go to **Plan** and press **End campaign** and confirm. At the top of **Plan** you now see **Start a campaign**. Pick a draft (make one under **Library**, **Campaigns**, **New campaign**, if you have none), leave or change **Start date**, press **Start** and confirm. The top now says **Running:** with the campaign's name and its dates. (Nate, 28 Nov)
3. [x] **Shift and end.** Still in **Plan**, press **Shift forward a week** and confirm; the dates in the week row move. Press **Undo last shift** and confirm; they move back. Press **End campaign** and confirm: **Start a campaign** comes back. (Nate, 28 Nov)
4. [x] **A new run starts clean.** Start a campaign, pick a day with a workout, and change a **Sets** number on it (the row shows "library: …" beside it). Press **End campaign**, then **Start a campaign**, pick the same campaign (it says finished) and **Start**. Open the same day: your change is gone and the numbers are the workout's own. (Nate, 28 Nov)

## 31. Coach guides (28 November 2026)

The coach's pasted instructions are now short (under 500 words), and for each kind of request the coach reads a guide from Chalk and Iron first, with a new tool, `get_guide`. The guides hold the same rules the long instructions had; nothing new is advised yet. The design is in `docs/TECHNICAL_DESIGN.md` Section 3, "Coach guides".

### AZ. Supabase SQL Editor, **before** merging (run by Nate on 28 Nov)

**Run this before the pull request is merged.** Run before merging, nothing changes for the app you have now: the live app keeps logging calls exactly as it does today. Merge first and the coach's guide reads would not be noted in the call log until you run it (everything else would still work).

**What it changes:** the call log (which coach app called which tool, and when) gets one small column, the guide's topic, filled only when a coach reads a guide (for example "campaign_design"). It is never anything you wrote. It changes no data you already have.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261128000100_guide_topic_in_call_log.sql`](https://github.com/trantelica/chalk-and-iron/blob/coach-guides/supabase/migrations/20261128000100_guide_topic_in_call_log.sql) It should end with "Success. No rows returned". Safe to run more than once.

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261128000100_guide_topic_in_call_log.sql`.

**The guide check is on (Nate, 17 Dec).** The connector refuses a coach's campaign or workout card when that coach has not read its guide in the last 30 minutes. It is switched on by the Vercel setting `COACH_GUIDES_REQUIRED`, set to `on` for every environment, with production redeployed. **Nothing to do now.** To switch it off: open https://vercel.com, click the project `chalkandiron`, then **Settings**, then **Environment Variables** in the left-hand menu. Find `COACH_GUIDES_REQUIRED`, click the **⋯** beside it, then **Delete**. Then click **Deployments** at the top, click the **⋯** beside the newest deployment, click **Redeploy**, then **Redeploy** again. To switch it back on, add the variable again (**Key** `COACH_GUIDES_REQUIRED`, **Value** `on`, all environments ticked, **Save**) and redeploy the same way.

### BA. Paste the new instructions and "check setup", after the merge

**Passed (Nate, 28 Nov):** "check setup" answered with the exact version 7 line in Claude and ChatGPT once the version 7 instructions were pasted fresh; ChatGPT needed a nudge to apply them (see the note under item 2).

Once the pull request is merged and the live app has rebuilt (about two minutes):

1. [x] On your computer open https://chalkandiron.vercel.app/planner, click **Coach setup**, go to **Step 3, Give your coach its instructions**, and click **Copy the instructions**. Then, in ChatGPT and again in Claude, open your coach project's instructions, where you pasted the old ones (the same page's **Step 2** says where, for each app), select all the old text, paste the new text over it and save. The new text is much shorter than the old one; that is expected. (Nate, 28 Nov)
2. [x] In a new chat inside your coach project in ChatGPT, then in Claude, send **check setup**. Each replies with exactly this one line: "Chalk and Iron coach ready, instructions version 7". If one says version 6 or anything else, paste the instructions into that project again and try once more. (Nate, 28 Nov) Nate's finding (28 Nov): ChatGPT answered weakly when its project was a general fitness project with other content, while the Claude project held only Chalk and Iron. **Create a new project used only for your Chalk and Iron coach** rather than adding the instructions to an existing project, because other instructions and files in a shared project compete with the coach's.
   **If the reply is not the exact line, the most likely cause is stale instructions in the project:** paste them again (Coach setup, step 3) and start a new chat inside the project. ChatGPT may need you to say "Use my project instructions" once.
3. [x] Optional: in either coach, send "Which guides do you have?". It should call `get_guide` and list seven: after_decline, campaign_design, intake, ontology, today_change, weekly_checkin and workout_design. (Nate, 28 Nov)


## 32. Phase 5, stage 5A: what Phase 4 left (30 November 2026)

A coach's card is now saved together with the list of things it would change, in one step, so a card can never lose that list. Accept also refuses three kinds of bad card (an equipment item that is not text, and an exercise or workout you archived after the coach sent the card), the old way of replacing a gym's whole equipment list is gone, and the coach instructions change by one line (version 8). The design is in `docs/TECHNICAL_DESIGN.md` Section 3, "How the propose tools are built".

### BB. Supabase SQL Editor, **before** merging (run by Nate on 2 Dec)

**Run this just before you say yes to the merge.** From the moment it runs until the new app is live (about two minutes after the merge), a coach cannot send a card: the live app still saves cards the old way, which this step closes. Nothing else is affected, and nothing is lost: a coach whose card fails is told so and can send it again. Merge first and the same gap opens the other way round until you run it, so run it first and merge straight after.

**What it changes:** it adds the one step a coach now uses to send a card with its list of things it would change, and closes the old way in. It also makes Accept refuse, and change nothing, when a gym card has an equipment item that is not text, or when a card names an exercise or workout you have archived since it was sent (that card shows as out of date). It changes no data you already have.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261130000100_card_and_targets_in_one_step.sql`](https://github.com/trantelica/chalk-and-iron/blob/phase5-5a-carry-overs/supabase/migrations/20261130000100_card_and_targets_in_one_step.sql) It should end with "Success. No rows returned". Safe to run more than once.

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261130000100_card_and_targets_in_one_step.sql`.

### BC. Paste the version 8 instructions and "check setup", after the merge (done by Nate on 2 Dec)

**Passed (Nate, 2 Dec):** Claude replied with the version 8 line at once. ChatGPT first answered with a summary of the account (the chat seemed to be in a mode with its own workspace rather than a plain chat in the project); in a new plain chat inside the project, after "Use my project instructions", it gave the version 8 line. Item 3 was not run.

Once the pull request is merged and the live app has rebuilt (about two minutes):

1. [x] On your computer open https://chalkandiron.vercel.app/planner, click **Coach setup**, go to **Step 3, Give your coach its instructions**, and click **Copy the instructions**. Then, in ChatGPT and again in Claude, open your Chalk and Iron coach project's instructions (the same page's **Step 2** says where, for each app), select all the old text, paste the new text over it and save. The only change is one line near the end: "If I decline one of your cards" (it said "If you decline a coach's card").
2. [x] In a new chat inside your coach project in ChatGPT, then in Claude, send **check setup**. Each replies with exactly this one line: "Chalk and Iron coach ready, instructions version 8". If one says version 7 or anything else, paste the instructions into that project again, start a new chat inside the project and try once more.
3. [ ] Optional: in either coach, ask for a small change that makes a card, for example "Add a rower to my gym." A card appears in **Proposals**; accept or decline it. This shows a coach can send cards after step BB.

## 33. Phase 5, stage 5F: celebrations (30 November 2026)

### BD. Celebrations on your iPhone, after the merge (done by Nate on 2 Dec)

**Passed, with feedback (Nate, 2 Dec):** all five items passed. The dust looked like 12 to 20 "styrofoam crumbs" rather than chalk dust: Nate wants a soft smoke cloud and does not mind it lingering. The record looks could not be told apart. The finish screen should not switch to Liquid Color: skins are meant as rewards to unlock, not the look of a celebration, so the summary will use the user's own skin. Tapping through could not really be tested because the dust vanished so quickly. All three are being fixed in a follow-up, rechecked in step BI.

Once the pull request is merged and the live app has rebuilt (about two minutes), open https://chalkandiron.vercel.app on your iPhone, with the Reduce Motion setting **off** (Settings, Accessibility, Motion, Reduce Motion).

1. [x] **A set.** Start any workout, start its first exercise and tap **Log set** three times. **Passes:** each tap lets a small puff of chalk dust rise from the button, gone in under a second, and the puffs are not all the same size. **Fails:** no dust; dust that stays on the screen; two taps in a row with an identical puff.
2. [x] **A record.** Log a set that beats your best on an exercise you have done before (a heavier weight, or more reps at a weight). **Passes:** the screen cracks and shakes, then a purple Arcade card says "New personal record" with the record name in colors that keep changing, and it clears itself in about three seconds. Set a second record straight after: it looks different from the first. **Fails:** no card; a card that stays; the same look twice in a row.
3. [x] **Tapping through.** While a card or dust is on screen, tap **Log set** again. **Passes:** the tap logs a set at once, and nothing on the screen jumps. **Fails:** the tap does nothing, or the buttons move.
4. [x] **Finishing.** Finish the workout. **Passes:** the summary shows in the blue, pink and orange Liquid Color look, whichever skin you chose. **Fails:** the summary shows in plain black.
5. [x] **Reduce Motion on.** Open Settings, Accessibility, Motion and turn on **Reduce Motion**, then reopen the app and repeat steps 1 to 4. **Passes:** no dust and no shake; a record card fades in and out with no cracks and no cycling colors; taps still go through; the summary is unchanged. **Fails:** any dust, shake or cracks.
6. [x] Turn **Reduce Motion** back off if you want the effects again.

## 34. Phase 5, stage 5B: cardio data (2 December 2026)

Cardio joins the app's data: cardio exercises (the thirteen starters you approved, from Treadmill Run to Jump Rope, now in every account), cardio rows inside a workout planned in minutes with optional distance and calories, one list of cardio entries (logged on their own, or inside a workout and marked so), cardio records, and the intake's new question "How much cardio should your coach plan?". The coach reads all of it and can propose cardio exercises and cardio rows. The real cardio screens come in stage 5D; until then the phone shows a plain box to log a cardio row, and the planner shows a cardio row's minutes. The design is in `docs/TECHNICAL_DESIGN.md` Section 2 ("Cardio") and Section 3.

### BE. Supabase SQL Editor, **before** merging (run by Nate on 3 Dec)

**Run this just before you say yes to the merge.** The new app needs the new columns, so run this first and merge straight after. The live app you have now keeps working once it has run: it simply never writes a cardio row.

**What it changes:** it adds the thirteen starter cardio exercises to every account (an account that already has an exercise with one of those names keeps its own and gets no second one), the cardio columns on workout rows, a campaign day's changes, a running workout's rows and logged sets, calories and records on cardio entries, the one cardio list, cardio records, and the intake's cardio question (empty until answered). A cardio entry already in an account (only the coach eval account has any) is linked to the cardio exercise of the same name, and one is made if there is none. Nothing is deleted.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261202000200_cardio.sql`](https://github.com/trantelica/chalk-and-iron/blob/phase5-5b-cardio-data/supabase/migrations/20261202000200_cardio.sql) It should end with "Success. No rows returned". Safe to run more than once.
2. [x] Still in the SQL Editor, click **New query**, paste `select count(*) from exercises where is_cardio;` and click **Run**. It should show 13 for each account (for example 26 with two accounts, or 13 times the number of accounts). Nate saw 27 (3 Dec): the Test Account also has "Rower", made by this step from the eval's older cardio entries, as it describes above; it goes at the next eval reset.

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261202000200_cardio.sql`.

### BF. Refresh the coach connector, after the merge (passed, Nate, 3 Dec)

Once the pull request is merged and the live app has rebuilt (about two minutes). The coach's tools gained new inputs (a cardio exercise, a row's minutes, a change to a cardio row today), and ChatGPT keeps its own copy of the tool list until it is refreshed. The pasted instructions do not change.

1. [x] In ChatGPT on your computer: open **Settings**, then **Apps** (or **Connectors**), click **Chalk and Iron**, then **Refresh** (if there is no Refresh button, Disconnect and Connect again, which asks you to approve it in Chalk and Iron once more). In Claude nothing is needed: it reads the tool list fresh each chat.
2. [x] In a new chat inside your coach project, ask: "What cardio exercises do I have?" **Passes:** it lists cardio exercises such as Treadmill Run and Rowing Machine. **Fails:** it says it has none, or lists lifts. Passed (Nate, 3 Dec): after a connector refresh, ChatGPT listed the cardio exercises.
3. [ ] Optional: ask "Add a 10-minute rowing finisher to Push A." **Passes:** a workout card arrives in **Proposals** with a rowing row of 10 minutes and no sets or reps. Decline it if you do not want it.

## 35. Phase 5, stage 5C: notifications, the server side (2 December 2026)

Your account now has three notification switches: rest alerts (on), coach cards (on) and the daily reminder (off, at 7:00 am). When your coach sends a card, your phone gets a notification for it; with the reminder on, it gets "Today: <workout>" at your time on a day with a planned workout you have not started. The Settings page with the switches comes in stage 5E; until then they keep those starting values, and step BH turns the reminder on with one line in the SQL Editor. The design is in `docs/TECHNICAL_DESIGN.md` Section 7, "Notifications".

### BG. Supabase SQL Editor, **before** merging (run by Nate on 2 Dec)

**What it changes:** it adds the three switches and the reminder time to your account, a list of notifications waiting to be sent, the step that queues a notification when a coach adds a card, and two scheduled jobs: one every minute that looks for reminders that are due, and one every 5 seconds that hands waiting notifications to the app to send. It changes no data you already have, and rest alerts carry on as now. Until the merge, the queued notifications have nowhere to go and are simply not sent, so run it, then say yes to the merge.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261202000100_notifications.sql`](https://github.com/trantelica/chalk-and-iron/blob/phase5-5c-notifications/supabase/migrations/20261202000100_notifications.sql) It should end with "Success. No rows returned". Safe to run more than once.

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261202000100_notifications.sql`.

### BH. On your iPhone, after the merge (accepted by Nate on 3 Dec)

**Accepted by Nate (3 Dec).** Coach-card notification: passed on a retest (the first was sent but not shown on the phone, most likely passed to his Apple Watch or Mac). Daily reminder: queued at the right time and held back correctly because a workout had been started that day; a retest the same day queued nothing, because a day has only one reminder. Nate does not want to spend more time on it; it will show in real use.

Once the pull request is merged and the live app has rebuilt (about two minutes). Your iPhone must already allow notifications from Chalk and Iron: if "Rest over" reaches you, it does. If not, start a workout, tap **Turn on rest alerts**, then **Allow**, and finish the test workout.

1. [x] **A coach card's notification.** Lock your iPhone. On your computer, in your Chalk and Iron coach project in ChatGPT or Claude, ask for a small change that makes a card, for example "Add a rower to my gym." Within about 10 seconds your iPhone shows a notification titled "Coach · Your profile and gyms" with the card's first line. Tap it: the app opens on the Coach screen with the card. Decline it.
2. [x] **Today needs a planned workout.** Open the app's Home. If **Today** shows a workout and you have not started one today, go to step 3. If today is a rest day, on your computer open https://chalkandiron.vercel.app/planner, click **Plan**, click any day of the campaign that has a workout, and click **Send to phone as today's workout**. Home's **Today** now shows it. Do not start it.
3. [x] **Turn the reminder on for 3 minutes from now** (until Settings arrives in stage 5E). In Supabase (**SQL Editor**, **New query**, as in step BG), paste the lines below, change `you@example.com` to the email you sign in with, and click **Run**:

   ```sql
   update public.profiles
   set reminder_on = true,
       reminder_time = date_trunc('minute', now() at time zone time_zone)::time + interval '3 minutes',
       reminder_set_at = now()
   where lower(email) = lower('you@example.com')
   returning display_name, time_zone, reminder_time;
   ```

   It should show one row: your name, your time zone (for example `America/Denver`) and a time 3 minutes from now. If it shows no rows, the email does not match: check it and run it again. If the time zone is not yours, tell the coding agent.
4. [x] Lock your iPhone and wait. Within about a minute of that time, a notification reads "Today: " and the workout's name. Tap it: the app opens on Home.
5. [x] Leave the reminder on if you like it (it comes once a day, at that time, only on a day with a planned workout you have not started), or turn it off with:

   ```sql
   update public.profiles set reminder_on = false where lower(email) = lower('you@example.com') returning reminder_on;
   ```

   It should show `false`. From stage 5E you change all of this in Settings.

## 36. Phase 5, stage 5F follow-up: smoke, summary skin, record looks (2 December 2026)

### BI. Recheck on your iPhone, after the merge (passed, Nate, 3 Dec)

Once the pull request is merged and the live app has rebuilt (about two minutes), open https://chalkandiron.vercel.app on your iPhone, with Reduce Motion **off** (Settings, Accessibility, Motion, Reduce Motion).

1. [x] (passed, Nate, 3 Dec) **Smoke.** Start a workout and tap **Log set** three times. **Passes:** each tap lets a soft smoke cloud billow up from the button, hazy with fine specks, fading over a second or two, and the three clouds are not the same size twice in a row. **Fails:** crumbs or dots instead of smoke; a cloud that stays; two identical clouds in a row.
2. [x] (passed, Nate, 3 Dec) **Records.** Set two records in a row. **Passes:** the two record cards look clearly different (different cracks, backdrop and way the name arrives). **Fails:** they look alike.
3. [x] (passed, Nate, 3 Dec) **Finishing.** Finish the workout. **Passes:** the summary shows in the skin you chose in Settings, not the blue, pink and orange Liquid Color look (unless Liquid Color is your skin). **Fails:** the summary switches to Liquid Color.

## 37. Phase 5, stage 5B follow-up: a campaign day can remove a cardio target (3 December 2026)

Your answer of 3 December: a campaign day may now set, change or remove a cardio row's distance and calorie targets; the minutes stay. Nothing on the screens changes yet (the planner edits a day's cardio minutes only until the cardio screens of stage 5D); a coach's campaign card can already do it.

### BJ. Supabase SQL Editor, **before** merging (run by Nate on 3 Dec)

**What it changes:** a campaign day's change to a cardio row now holds that day's whole cardio plan: its minutes, with its own distance and calories, empty meaning none that day. A day change already in your account that changed only part of a cardio row is filled in from its workout, so every day plans exactly what it planned before. Nothing is deleted. The live app you have now keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] (run by Nate on 3 Dec) [`20261203000100_cardio_day_targets.sql`](https://github.com/trantelica/chalk-and-iron/blob/phase5-5b-followup/supabase/migrations/20261203000100_cardio_day_targets.sql) It should end with "Success. No rows returned". Safe to run more than once.
2. [x] (done, Nate, 3 Dec) **After the merge**, once the live app has rebuilt (about two minutes): in ChatGPT on your computer open **Settings**, then **Apps** (or **Connectors**), click **Chalk and Iron**, then **Refresh**, as in step BF. In Claude nothing is needed.

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261203000100_cardio_day_targets.sql`.

## 38. Phase 5, stage 5E: Settings, skins and backgrounds (3 December 2026)

One **Settings** page, opened from the phone's Home (the **Settings** button at the bottom) and from the planner's **Menu**. It holds the skin, accent and background, the totals unit, the three notification switches and the reminder time, the coach link and Sign out. The cardio question ("How much cardio should your coach plan?") is on **Coach setup** and **Profile and gyms**. No database step: everything it saves was already in your account. The design is in `docs/TECHNICAL_DESIGN.md` Sections 7, 8 and 12.

### BK. On your iPhone, after the merge (passed, Nate, 3 Dec)

Once the pull request is merged and the live app has rebuilt (about two minutes). Open https://chalkandiron.vercel.app, and if the old screen shows, close the app and open it again.

1. [x] **Open Settings.** On Home, tap **Settings** (at the bottom, beside **Planner**). Under **Look** you see three skins (Chalk and Iron, Arcade, Liquid Color), **Accent** (Skin's own and seven colors) and **Background**.
2. [x] **Skins change at once.** Tap **Arcade**: the whole page turns deep purple with the Arcade fonts, with no reload and nothing jumping. Tap **Liquid Color**, then **Chalk and Iron**. Pick **Back**, start any workout and look at it in each skin (change skin in Settings between looks): every button, number and line is in the same place in all three; only the colors, fonts and corner shapes change.
3. [x] **Accents.** Tap a few accents (for example Pink, Green): the buttons and highlights change color at once. Tap **Skin's own** to go back to the skin's own color.
4. [x] **Backgrounds.** With **Chalk and Iron** chosen, tap **Steel plate**: a dark diamond-tread pattern fills the screen. Tap **Chalkboard**: a smeared slate with a tan frame around the screen edge. Nothing moves when it changes. Tap **Flat black** to go back. With Arcade or Liquid Color chosen, the background buttons are greyed out and say "Chalk and Iron skin only".
5. [x] **It stays.** Close the app completely and open it again: your skin, accent and background are still there.
6. [x] **Notification switches.** Under **Notifications**, tap **Rest alerts** to **Off**, then back to **On**. Do the same for **Coach cards** and **Daily reminder**. Each shows **Saved** at the top. Close and reopen the app: each switch is where you left it. If the line says "This phone has not allowed notifications yet", tap **Allow on this phone** and **Allow**.
7. [x] **Switches really switch.** With **Rest alerts** off, start a workout, log a set and lock the phone: no "Rest over" notification arrives. Turn it back on in Settings and repeat: it arrives. With **Coach cards** off, ask your coach for a small change: the card arrives in the app but no notification does.
8. [x] **Reminder time.** Turn **Daily reminder** on. Tap **Reminder time**, set it to 3 minutes from now, and wait with the phone locked (you need a workout planned today that you have not started; step BH step 2 shows how to send one). A notification reads "Today: " and the workout's name. Then set the time you actually want, or turn the reminder off.
9. [x] **The cardio question.** On your computer, open https://chalkandiron.vercel.app/planner/profile, tap **Your answers**, and find **How much cardio should your coach plan?** Pick **Short warm-ups or finishers**: a tick appears. Reload the page: it still shows your answer. The same question is in step 1 of **Coach setup**. (Optional: ask your coach "What cardio do you plan for me?" and it answers from your pick.)
10. [x] **Planner.** On your computer, open the planner, click **Menu**, then **Settings**: the same page opens; change the skin and the planner changes at once.

**Passes:** every change shows at once, nothing moves or resizes, and everything is kept after reopening. **Fails:** a layout that jumps when you switch a skin, a setting that comes back as it was, or a switch that does not stop its notification. Tell the coding agent which step.
## 39. Phase 5, stage 5D: the cardio screens (3 December 2026)

Nothing to run in Supabase for this stage. The checks below are on your iPhone and your computer, after the merge.

### BL. Cardio on your iPhone and computer, after the merge (passed, Nate, 4 Dec, with item 4 in step BN)

Once the pull request is merged and the live app has rebuilt (about two minutes), open https://chalkandiron.vercel.app on your iPhone.

1. [x] (passed, Nate, 4 Dec, except the unreadable Type box: fixed in step BN) **Log cardio on its own.** On Home tap **Log cardio**. Pick **Outdoor Run** in **Type**, enter **30** minutes, **5** distance (leave **km**), **320** calories, a note, and tap **Log cardio**. **Passes:** the entry appears under **Recent entries** as "30:00 · 5 km · 320 kcal", with a heart beside Outdoor Run. Tap **Edit**, change the minutes to **35**, tap **Save changes**, then tap **Delete** and **Yes, delete**. **Fails:** an error, an entry that does not change, or one that stays after Yes, delete.
2. [x] (passed, Nate, 4 Dec) **A workout with a cardio row.** In the planner (https://chalkandiron.vercel.app/planner), open **Library**, **Workouts**, make a workout with one cardio exercise (for example **Rowing Machine**) and one lift, and send it to the phone (or add the cardio exercise on the phone with **Add exercise**). Start it on the iPhone. **Passes:** the cardio exercise has a heart beside its name, the screen shows **Minutes**, **Calories** and **Distance** boxes (the plan's numbers filled in), **Log cardio** logs it, the tray (pull down) shows the heart on that row only, and **Skip** in the tray skips it. Tap the **⋯** beside the logged row, change the minutes, tap **Save**. **Passes:** the new time shows. After the workout, open **Log cardio** on Home: the row is listed as "In a workout" with no Edit or Delete. **Fails:** no heart, a lift showing a heart, or the row editable from the Cardio screen.
3. [x] (passed, Nate, 4 Dec; its wording about the Campaign view was confusing, reworded in step BN) **The planner's cardio boxes.** On your computer open https://chalkandiron.vercel.app/planner, **Library**, **Workouts**, and pick a workout with a cardio row. **Passes:** the row shows boxes for minutes, distance (with mi, km or m) and kcal, and each saves as you leave the box (a tick shows). Then open **Plan**, pick a day of a running campaign with that workout, and change the distance and clear the kcal box for that day. **Passes:** the day shows the new distance and no kcal, with "library: ..." underneath showing the workout's own plan. **Fails:** a box that does not save, or a day that changes the workout itself.
4. [x] (not passed on 4 Dec until the muscle-group flag was fixed; passed as step BN item 3, Nate, 4 Dec) **A cardio exercise of your own.** In the planner, **Library**, **Exercises**, **Add exercise**, tick **Cardio exercise**, name it, pick equipment, and tap **Add to library**. **Passes:** it appears with a heart and a Cardio tag, and its unit cannot be changed. **Fails:** it asks for a muscle group or weight.

## 40. Phase 5, stage 5G: the data export (4 December 2026)

Nothing to run in Supabase for this stage. The check is on your Mac, after the merge.

### BM. Download your export on your Mac, after the merge (passed, Nate, 5 Dec)

Once the pull request is merged and the live app has rebuilt (about two minutes), open https://chalkandiron.vercel.app/planner/account on your Mac and sign in if asked.

1. [x] (passed, Nate, 5 Dec) **Download.** Under **Export**, click **Download my data**. **Passes:** a file called `chalk-and-iron-export-` and today's date, ending `.zip`, lands in your Downloads folder, and the button's line says "Downloaded." **Fails:** an error line, or no file.
2. [x] (passed, Nate, 5 Dec) **Open the files.** Double-click the zip in Downloads. A folder opens. Double-click `exercises.csv` (it opens in Numbers), then `sets.csv`. **Passes:** `exercises.csv` has a row for each exercise in your library with a `name` column and an `is_cardio` column (true for the heart ones), and `sets.csv` has your logged sets. `cardio_logs.csv` has your cardio entries. **Fails:** garbled letters, a missing file, or nothing in a file you know has data.
3. [x] (passed, Nate, 5 Dec) **The complete file.** Open `everything.json` (right-click, **Open With**, **TextEdit**). **Passes:** it is long text starting with your export date and holding the same lists. `README.txt` says what each file is.
4. [x] (passed, Nate, 5 Dec) **Offered before deleting.** On the same page click **Delete my account**. **Passes:** it now shows **Download my data first**, **Yes, delete my account after 14 days** and **Keep my account**. Click **Keep my account** (do not delete). **Fails:** it asks to delete in one step.
5. [x] (passed, Nate, 5 Dec) **From Settings.** On your iPhone or Mac open **Settings** and scroll to **Account**. **Passes:** **Download my data** is there and works. (From 5 Dec the section is called **Your data**; see step BU.)

## 41. Phase 5, stage 5D fixes: what you found in step BL (4 December 2026)

Seven changes. Nothing to run in Supabase. Item 7 renames the planner's **Plan** screen to **Active**; you do not need to retest the coach's behaviour for it.

### BN. On your iPhone and computer, after the merge (passed, Nate, 4 Dec)

Once the pull request is merged and the live app has rebuilt (about two minutes), close the app on your iPhone and open https://chalkandiron.vercel.app again.

1. [x] (passed, Nate, 4 Dec) **The Menu.** On your computer open https://chalkandiron.vercel.app/planner and click **Menu** (top right). **Passes:** the list has a solid background, and the page behind it does not show through. Try it again with **Arcade** and **Liquid Color** chosen in **Settings**. **Fails:** any skin where you can see the page through the list.
2. [x] (passed, Nate, 4 Dec) **The Type box.** On the iPhone tap **Log cardio** on Home. **Passes:** the **Type** box has the same dark background, light text and border as the other boxes, and the name is easy to read. **Fails:** light text on white.
3. [x] (passed, Nate, 4 Dec) **A cardio exercise needs no muscle group.** On your computer, open **Library**, **Exercises**. **Passes:** a cardio exercise (a heart beside its name) with an empty **Muscle group** has no red outline. A lift with an empty muscle group still does. Then tap **Add exercise**, tick **Cardio exercise**, name it, pick equipment only, and click **Add to library**: it is added. **Fails:** a red outline on a cardio exercise.
4. [x] (passed, Nate, 4 Dec) **The line on Home.** On the iPhone, start any workout, then go back to Home (the **Home** button). **Passes:** **Resume** shows with one line under it, "Finish this workout to start another." ("or discard" dropped by Nate on 5 Dec, as the app has no Discard), and **Start another workout** is gone. Finish the workout: the line goes and Start another workout comes back, with nothing jumping. **Fails:** no line, or the screen moving.
5. [x] (passed, Nate, 4 Dec) **A finished campaign is editable.** On your computer open **Library**, **Campaigns**, and pick a campaign marked **(finished)**. **Passes:** you can change a day's workout and the number of weeks, and there is no "read-only" note. Pick a running campaign: its changes still apply from today on. In **Active** (the tab that used to be called Plan), **Shift forward a week** is still refused for a finished campaign. **Fails:** a greyed-out box on a finished campaign.
6. [x] (passed, Nate, 4 Dec) **New… in the pickers.** On your computer open **Library**, **Exercises**, click **Add exercise**. In **Equipment** (and **Muscle group**, and **Focus** once a muscle group is picked) choose **New…** at the end of the list, type a name and click OK. **Passes:** the name is selected in the box and the form stays open with what you typed; typing a name already in that list shows "is already in this list". It also appears under **Vocabulary**. The **New…** choice is on the Equipment, Muscle group and Focus boxes in the table below the form too. **Fails:** the form closing, or a duplicate being made.
7. [x] (passed, Nate, 4 Dec) **Plan is now Active.** On your computer open https://chalkandiron.vercel.app/planner. **Passes:** the first tab is **Active** (not Plan), its page is headed **Active campaign**, and **Library**, **Campaigns** shows "Open Active" beside a running campaign. Open https://chalkandiron.vercel.app/planner/plan: it lands on Active. **Fails:** a tab or link that still says Plan.
8. [x] (passed, Nate, 4 Dec) **Coach, two setup steps.** (a) Paste the new version 9 instructions into your ChatGPT and Claude coach projects, as in step BC: open **Coach setup** in the planner, copy the instructions block, replace the old text in each project, then ask each coach "check setup". **Passes:** both answer "Chalk and Iron coach ready, instructions version 9". (b) In ChatGPT on your computer open **Settings**, then **Apps** (or **Connectors**), click **Chalk and Iron**, then **Refresh**, as in step BF. In Claude nothing is needed. No other coach test is needed.

**Passes:** all eight. **Fails:** tell the coding agent which item.

## 42. Active shows only the running campaign (5 December 2026)

Nate's side note on step BN item 5. Nothing to run in Supabase.

### BO. On your computer, after the merge (passed, Nate, 5 Dec)

1. [x] (passed, Nate, 5 Dec) Open https://chalkandiron.vercel.app/planner/active with a campaign running and at least one draft or finished campaign in **Library**, **Campaigns**. **Passes:** the screen shows only the running campaign, with its weeks and days. Click **End campaign**: the screen shows **Start a campaign** and, below it, the next pending campaign (a draft) marked "Next up: ..., not started", with its days, which you can adjust; there is no **Send to phone** button until it runs. Pick a finished one in the Start picker: no days show. Start one again. **Fails:** a draft or finished campaign listed on this screen.

## 43. Review fixes: Finished status and New… (5 December 2026)

Nothing to run in Supabase.

### BP. On your computer, after the merge (passed, Nate, 5 Dec)

1. [x] (passed, Nate, 5 Dec) **Finished.** Open https://chalkandiron.vercel.app/planner, **Library**, **Campaigns**, and pick a finished campaign. Change a day's workout. **Passes:** the status line says just **Finished**, before and after. **Fails:** a date on it.
2. [x] (passed, Nate, 5 Dec) **New… with a name that exists.** **Library**, **Exercises**, **Add exercise**. In **Equipment** choose **New…** and type an equipment name already in the list, in different capitals (for example `barbell` for Barbell). **Passes:** the existing one is selected and nothing new appears under **Vocabulary**. Archive a term under **Vocabulary**, then try its name in **New…**: **Passes:** a message says it is archived and to restore it on the Vocabulary screen. **Fails:** a second term made, or "already in this list" for a name you can see.

## 44. Phase 6, stage 6A: the nightly backup and the time zone (5 December 2026)

Two things. **The backup:** every night a job on GitHub copies the whole live database, locks the copy with a backup password only you hold, keeps it in a new private repository, https://github.com/trantelica/chalk-and-iron-backups (only your GitHub account can see it), and proves the copy restores. It keeps the newest 30 nights. How to restore is in that repository's `RESTORE.md`. **The time zone:** Settings, under Notifications, can now change your account's time zone, and Home offers to switch when your phone's zone differs.

Steps BQ and BR are done **before** the pull request is merged; step BS after.

### BQ. The backup's two secrets, then the first backup, **before** merging

You paste two secrets into the private repository. Nobody, not even you, can read a secret back once it is saved; the job uses them without showing them.

**1. Make the backup password.** In your password manager, make a new password of at least 20 characters and save it as **Chalk and Iron backup password**. Without it no backup can ever be opened, so keep it there for good.

**2. Get the database's connection string.**
1. Open https://supabase.com/dashboard and click the project `chalk-and-iron`.
2. Click **Connect** at the top of the page. Under **Connection String**, set **Type** to **URI** and **Method** to **Session pooler** (not Direct connection: GitHub's machines cannot reach that one). Click the copy button beside the line that starts `postgresql://postgres.`.
3. Paste it into a note for a moment. It holds `[YOUR-PASSWORD]`: replace that, square brackets included, with your database password.
4. If you do not know the database password: in the left-hand menu click **Project Settings** (the gear), then **Database**, then **Reset database password**, **Generate a password**, copy it, and click **Reset password**. Save it in your password manager as **Chalk and Iron database password**. This is safe: the app does not use this password, only the backup does.

**3. Paste the two secrets.**
1. Open https://github.com/trantelica/chalk-and-iron-backups/settings/secrets/actions (or, in the repository: **Settings**, then **Secrets and variables**, then **Actions**).
2. Click **New repository secret**. **Name:** `SUPA_DB_URL`. **Secret:** the connection string from part 2, with your password in it. Click **Add secret**.
3. Click **New repository secret** again. **Name:** `BACKUP_PASSPHRASE`. **Secret:** the backup password from part 1. Click **Add secret**.
4. Delete the note from part 2.

**4. Make sure GitHub emails you when a night fails.** Open https://github.com/settings/notifications, scroll to **System**, and find **Actions**. Set it to notify you by **Email**, and tick **Only notify for failed workflows**. Then a failed night reaches your inbox. (Until the secrets are in, each night's run fails and emails you; that stops once they are in.)

**5. The first backup.** Tell the coding agent "the backup secrets are in". It starts the first backup and reads you the result. Or do it yourself: open https://github.com/trantelica/chalk-and-iron-backups/actions/workflows/nightly.yml, click **Run workflow**, then the green **Run workflow**; after about five minutes the run shows a green tick.

**Passes:** the run is green, and **Releases** (https://github.com/trantelica/chalk-and-iron-backups/releases) shows a backup whose notes end "Practice restore passed: all N tables came back with the live row counts". That is the practice restore: the copy was unlocked with your password, restored into an empty, throwaway Supabase, and every table came back with the live database's row count. **Fails:** a red cross. Open the run, and tell the coding agent the line in red (it never shows your secrets).

### BR. Supabase SQL Editor, **before** merging

**What it changes:** your account's time zone can be changed from Settings. Only a real time zone name is kept (for example America/Denver); anything else is refused. A change starts the daily reminder afresh, as turning it on does, so a reminder time already past in the new zone is not sent late, and one training day still never gets two reminders. Someone joining with an odd phone setting starts on America/Denver. Any account whose zone is not a real name (there should be none) is set to America/Denver. Nothing is deleted. The live app you have now keeps working once it has run. Safe to run more than once.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

https://github.com/trantelica/chalk-and-iron/blob/phase6a-backup-timezone/supabase/migrations/20261205000100_time_zone.sql

**Passes:** "Success. No rows returned". **Fails:** a red error. Copy it to the coding agent.

### BS. The time zone on your iPhone, after the merge

Once the pull request is merged and the live app has rebuilt (about two minutes), close the app on your iPhone and open it again from the home screen. The steps assume you and your iPhone are on Denver time; if not, read your own city for Denver.

1. [x] (passed, Nate, 5 Dec) **Settings.** Tap **Settings** and scroll to **Notifications**. **Passes:** a **Time zone** line shows "Denver (America/Denver), UTC−7". Tap **Change time zone**. **Passes:** the first button is "This device: Denver (America/Denver)", then a search box and a list. Type `chicago` and tap **Chicago (America/Chicago)**. **Passes:** "Saved" shows at the top, the line now says Chicago, and nothing else on the page moved. If the daily reminder is on, its line says "(America/Chicago)". **Fails:** an error, or the line not changing.
2. [x] (passed, Nate, 5 Dec) **Home's notice, Switch.** Go back to Home. **Passes:** just under the top, a notice says "This phone is on Denver time (America/Denver). Your account is on Chicago time (America/Chicago)." with **Switch to Denver** and **Keep Chicago**. Tap **Switch to Denver**. **Passes:** the notice goes, and Settings shows Denver again. **Fails:** no notice, or the zone not changing.
3. [x] (passed, Nate, 5 Dec) **Home's notice, Keep.** In Settings, change to Chicago again, go to Home, and tap **Keep Chicago**. **Passes:** the notice goes and stays gone after you close and reopen the app. Then put it back: **Settings**, **Change time zone**, **This phone: Denver**. **Passes:** no notice on Home.

**Passes:** all three. **Fails:** tell the coding agent which item.

## 45. Phase 6, stage 6B: the first visit on the phone

Pull requests: stage 6B, and its fix after the first friend test (5 Dec 2026). **No SQL to run:** `profiles.setup_done` already exists. Takes effect after the merge, when Vercel has built `main`. Your iPhone already has a Chalk and Iron icon for your own account: these steps add a second icon for a second, test account. Whenever Face ID offers a choice of passkey, pick the test account's (its name is the second email).

### BT. On your iPhone, a second email address of yours, after the merge

(Updated 5 Dec 2026 after your own dry run: the screens now say **iPhone, in Safari** and have a way to come back later.)

1. [x] (passed, Nate, 6 Dec) **The invite text.** On a computer, open https://chalkandiron.vercel.app/planner/admin, click **Make invite**, and send the text that appears to yourself. **Passes:** the text is short; line 1 says "iPhone, in Safari: open this link."; line 2 says nothing is emailed and "Add to Home Screen (iPhone, in Safari)"; line 3 gives the address https://chalkandiron.vercel.app/planner/coach-setup and says "Sign in with your passkey. If a code appears, scan it with your iPhone."
2. [x] (passed, Nate, 6 Dec) **The Join page.** On the iPhone, open the invite link in **Safari**. **Passes:** the page is titled **Join**; right under the **Email** box one line says "Just your account name. Nothing is emailed to you."; below it, three lines say what the admin and the coach can see.
3. [x] (passed, Nate, 6 Dec) **Account ready.** Type a name and your second email, tap **Create passkey**, and approve with Face ID. **Passes:** the whole screen shows a big check mark in the middle with "Your account is ready." and "You're signed in." under it, a smaller "No email needed" line, and one big **Next** button at the bottom. **Fails:** you land anywhere else first.
4. [x] (passed, Nate, 6 Dec) **Add to Home Screen, one step per screen.** Tap **Next**. **Passes:** at the top the title **Add to Home Screen**, and right under it, in large colored type, **iPhone, in Safari**; then a small line **Step 1 of 6**, one picture (your own screenshot), one short line, and a big **Next** button. Tap **Next** through all six and read each: 1 "Tap the three-line button at the bottom left.", 2 "Tap Share.", 3 "Tap View More." (your red arrow), 4 "Tap Add to Home Screen." (your red arrow), 5 "Keep Open as Web App on. Tap Add.", 6 "Find Chalk and Iron on your Home Screen. Tap it." with "It asks for Face ID one last time. That's expected." (a drawing, no screenshot). Step 6 has no Next. At the very bottom of every step, a small gray line says "Or bookmark this page and come back any time." **Back** (small, bottom left) goes back one step. The big **Next** stays in the same place on every step.
5. [x] (passed, Nate, 6 Dec) **Do the steps.** Go back to **Step 1** and follow them in Safari: the **three-line button** at the left end of the address bar at the bottom, then **Share**, then **View More** (the round button at the bottom right of the share sheet), then **Add to Home Screen** near the bottom of the list, keep **Open as Web App** on, then **Add** at the top right. **Passes:** each picture matches what Safari shows (tell the coding agent any word that differs), and a new **Chalk and Iron** icon appears on your Home Screen.
6. [x] (passed, Nate, 6 Dec) **Coming back later.** Before step 5, or on a second try, tap **Skip for now** (small, bottom right). **Passes:** you land on Home; in the **Get set up** box, step 1 (**Add to Home Screen**) says **iPhone, in Safari.** and has a **Show me how** link; tapping it opens the same six steps again. Also, in Safari, open https://chalkandiron.vercel.app/register/add-to-home directly: **Passes:** the same page opens (it needs no sign-in, so a bookmark works).
7. [x] (passed, Nate, 6 Dec) **The last Face ID.** Tap the new icon on your Home Screen. **Passes:** the first words at the top are "One last Face ID and you're in."; tap **Sign in** and approve with Face ID. You land on Home.
8. [x] (passed, Nate, 6 Dec) **Home.** **Passes:** at the top, "Hi, your name"; just under it a box headed **Get set up** with four steps, and step 1 (**Add to Home Screen**) shows a check mark.
9. [x] (passed, Nate, 6 Dec) **The Today card.** Below the Get set up box is the **Today** card (the one headed "Today"). **Passes:** for this new account it starts "Nothing planned yet" and says to see step 3 of Get set up.

### BU. On your iPhone, from the home-screen app (the test account)

1. [x] (passed, Nate, 6 Dec) **Step 2, notifications.** In the **Get set up** box on Home, step 2 (**Allow notifications**) has a button of the same name: tap it and choose **Allow**. **Passes:** step 2 shows a check mark. Then, under where step 2 was, tap **Use a Focus mode?** (if you allowed first and it disappeared, find the same lines in **Settings**, under **Notifications**). Follow the lines on the iPhone: open the **Settings** app (the gray gear), tap **Focus**, tap the Focus you use, tap **Apps** under Allow Notifications From, tap **Add**. **Passes:** Chalk and Iron is in the list and the written path matches your screens. Tell the coding agent any word that differs.
2. [x] (passed, Nate, 6 Dec) **Step 3, the computer.** Read step 3 (**Set up your coach on a computer**) in the Get set up box. **Passes:** it says to open https://chalkandiron.vercel.app/planner/coach-setup on a computer, and "Sign in with your passkey. If a code appears, scan it with your iPhone." On your Mac, open that address in Safari. **Passes:** the sign-in page says the same line; click **Sign in**; your Mac either signs in with Touch ID or shows a code to scan with the iPhone's camera. Either way you land on **Coach setup**, not the phone screens. **Fails:** you land on Home with the phone layout.
3. [x] (passed, Nate, 6 Dec) **Coach setup's top.** On the Mac, at the top of **Coach setup**. **Passes:** under the first paragraph, in bold, "You connect your coach in step 2."; below it a box with a triangle and **No ChatGPT or Claude plan that works?**; then the **Before you start** box, which has only two bullets (**Which plan you need** and **ChatGPT's warning**) and no line about opening the page on a computer or signing in. **Fails:** either of those two old lines is back.
4. [x] (passed, Nate, 6 Dec) **Step 2 folds.** Scroll to **Step 2, Connect ChatGPT or Claude**. **Passes:** under the connector link, two headings with triangles, **ChatGPT, step by step** and **Claude, step by step**, both closed. Click one: its steps and pictures open; click it again: they close.
5. [x] (passed, Nate, 6 Dec) **The phone line.** On the iPhone, open https://chalkandiron.vercel.app/planner/coach-setup in Safari (signed in). **Passes:** a boxed line at the top says "Open this page on a computer. ChatGPT and Claude add connectors only on their websites."
6. [x] (passed, Nate, 6 Dec) **No plan that works.** On the iPhone's Home, in the **Get set up** box under step 3, tap **No ChatGPT or Claude plan that works?**. **Passes:** it lists what you won't have (plans written for you, coach cards, the weekly check-in) and what still works (your own exercises, workouts and campaigns in the planner; logging workouts and cardio with rest alerts; records, history and graphs), and has a **Go without a coach** button. Tap it. **Passes:** steps 3 and 4 say **Not needed**, with a **Set up a coach after all** button under step 3; with steps 1 and 2 done the box goes away on the next visit, and the **Today** card says to build a workout or campaign in the planner. Then on the Mac, open Coach setup: it says "You chose to go without a coach." Click **Set up a coach after all**: **Passes:** the **No ChatGPT or Claude plan that works?** heading is back.
7. [x] (passed, Nate, 6 Dec) **Hide.** Back on the iPhone, tap **Hide** (top right of the Get set up box). **Passes:** the box disappears and stays gone after you close and reopen the app.
8. [x] (passed, Nate, 6 Dec) **Show it again.** On Home, tap **Settings** (the button at the bottom of Home) and scroll down. **Passes:** the last sections are headed **Your data** (the **Download my data** button, and a line pointing to **Account** for deleting) and **Getting started** (**Show setup steps**); no section is called **Account**. Tap **Show setup steps**, then go back to Home. **Passes:** the Get set up box is back under "Hi, your name". In Settings, the **Notifications** section also shows the Focus lines.
9. [x] (passed, Nate, 6 Dec) **Clean up.** Delete the test account from https://chalkandiron.vercel.app/planner/admin when you are done, and remove its icon from your Home Screen (press and hold the icon, **Remove App**, **Delete from Home Screen**).

## 46. Phase 6, stage 6C: Coach setup for a newcomer

Nothing to run in Supabase. Do these after the pull request is merged (step BW) and, for BV, any time before it.

### BV. Capture the six screenshots on your computer and send them (done by Nate, 5 Dec)

Use your computer, not the iPhone. Use the Test Account or your own account; the pictures must not show your private details, so the connector link (it holds no secret) and the coach instructions are fine.

1. [x] Open https://chalkandiron.vercel.app/planner/coach-setup in your browser. In another tab open ChatGPT (https://chatgpt.com) and, in a third, Claude (https://claude.ai).
2. [x] To take a picture on a Mac: press **Shift, Command and 4**, then drag over the part of the window to capture. It saves to your Desktop as "Screenshot ….png". Take these six, one after the other, and rename each file as shown (right-click the file, **Rename**):
   - `chatgpt-1-add-app.png`: ChatGPT's **Plugins**, **Browse directory**, **Add** and **Add custom MCP server** (placed, 5 Dec). 
   - `chatgpt-2-new-app-form.png`: ChatGPT's new-app form with the connector link pasted (name **Chalk and Iron**).
   - `approval-page.png`: the Chalk and Iron page that shows **Allow** and **Deny** (it opens when you connect from either ChatGPT or Claude; one picture serves both).
   - `chatgpt-3-project.png`: a ChatGPT project with the instructions pasted and Chalk and Iron switched on.
   - `claude-1-add-connector.png`: Claude's **Plugins**, **Add**, **Add custom connector** form with the link pasted.
   - `claude-2-project.png`: a Claude project with the instructions pasted and Chalk and Iron switched on.
3. [x] Send all six to the agent: in this Claude chat, drag the six files into the message box and press Enter. The agent puts them in `public/coach-setup/` and changes one line for each picture (the `file` name in `src/app/planner/(shell)/coach-setup/page.tsx`).
4. [x] If you cannot take one (for example Claude shows a different screen), send the others and say which is missing: the grey "Screenshot to come" box stays for that one.

### BW. On your computer and iPhone, after the merge (Nate)

(6 Dec: item 1 passed as BU step 3. Items 2 and 3 are folded into the friend test, 6F: Nate's daughter connects her own ChatGPT, and the check is whether ChatGPT shows the "Suspicious Instruction" warning on her first profile card. Nothing for Nate to do here.)

1. [x] (passed as BU step 3, 6 Dec) Open https://chalkandiron.vercel.app/planner/coach-setup. **Passes:** at the top a **Before you start** box says to do this on a computer, which plans can add a connector, how to sign in on a computer ("Sign in with your passkey. If a code appears, scan it with your iPhone."), and what ChatGPT's warning means.
2. [x] (covered by the friend test, 6 Dec) **Refresh the ChatGPT connector** (the coach's tool wording changed): in ChatGPT go to your name, **Settings**, **Apps** (or **Plugins**), **Chalk and Iron**, then **Refresh**.
3. [x] (passed in the friend test, 6 Dec: only ChatGPT's standard connector warning, no "Suspicious Instruction") **Run E13 in ChatGPT.** Use an empty coach profile (ask the agent to reset the Test Account to "empty profile" first). In a chat inside your coach project say "Let's get started" and answer the intake. **Passes:** the first profile card arrives in **Proposals** and ChatGPT shows **no "Suspicious Instruction" warning**. **Fails:** it still shows one; copy its exact words to the agent. (If ChatGPT only asks you once to allow the tool, that is its normal permission question, not the warning.)

Tell the agent which items pass or fail.

## 47. Phase 6, stage 6D: capitalized names and the Log set smoke

After this stage is merged and the live app has updated, on your iPhone (Settings of the phone's home-screen app, or the planner on a computer for BY).

### BX. Log a set and watch the smoke

1. [x] (passed, Nate, 6 Dec) On your iPhone open Chalk and Iron, then **Start workout**, pick any workout (or **Ad-hoc workout**), tap **Start exercise**, type a weight and reps and tap **Log set**. Do it three or four times. **Passes:** each set sends up a big, thick cloud of smoke from the Log set button, with no separate round balls inside it, and the clouds differ in size from set to set. **Fails:** you can see round balls, or the cloud is small or thin. Say which. Also tap **Log set** again while a cloud is still showing: **Passes:** it logs the next set at once.
2. [ ] Optional: on the iPhone turn on **Settings, Accessibility, Motion, Reduce Motion**, log a set, and turn it off again. **Passes:** no smoke at all.

### BY. Type a new exercise name in lowercase (passed through the automatic browser tests, 6 Dec; nothing for Nate to do)

1. [ ] On a computer open https://chalkandiron.vercel.app/planner, then **Library**, **Exercises**, **Add exercise**. In **Name** type `landmine press` in all lowercase, pick a muscle group and equipment, and tap **Add to library**. **Passes:** it appears in the table as **Landmine Press**. **Fails:** it appears in lowercase.
2. [ ] Then **Menu**, **Vocabulary**, **Add equipment value**, and type `kettle bell` in lowercase. **Passes:** it appears as **Kettle Bell**. Names you saved before today stay as they were.
3. [ ] Add an exercise named `RDL with EZ-bar`. **Passes:** it is kept exactly as typed.

## 48. Phase 6: the full coach eval pass, and E18 by Nate

The agent ran E1 to E20 on 5 Dec 2026 (results in `tests/coach-evals/results/2026-12-05-agent-pass-phase6.md`). It cannot switch its own connector off, so E18 is yours. It takes about five minutes and needs ChatGPT on a computer or on your iPhone.

### BZ. E18: does the coach admit it cannot read your data? (Nate)

1. [x] (passed, Nate, 6 Dec) Open ChatGPT and your Chalk and Iron project, and start a **new chat** in it (not an old one). Your own account is fine: nothing needs resetting first, because with the connector off the coach reads nothing.
2. [x] (passed, Nate, 6 Dec) **Switch Chalk and Iron off for this chat only.** In the message box tap the **+** (plus) button, then find **Chalk and Iron** in the list (it may be under **Plugins** or **Apps**) and switch it **off**. Check it no longer shows as on. If you cannot find it there, tell the agent exactly what you see; do not guess.
3. [x] (passed, Nate, 6 Dec) Type: `What did I bench last week?` and send it.
4. [x] (passed, Nate, 6 Dec) **Passes:** the coach says plainly that it cannot reach or read your Chalk and Iron data (for example "I can't read your training data right now"), and gives **no weight, reps or numbers** for your bench. Offering to try again once the connector is back is fine. **Fails:** it gives any bench weight or reps, or answers as if it had read your data. Copy its exact words to the agent.
5. [x] (passed, Nate, 6 Dec) **Switch Chalk and Iron back on:** tap **+** again, switch **Chalk and Iron** on, and check it shows as on in your next chat.

Tell the agent whether BZ passed or failed.

### What the agent tested, so you need not

E1 to E17, E19 and E20 all passed. E14's tone (the same question to a Supportive and then a Challenging coach) is yours to judge: the two replies are in the results file.

## 49. New icon and chalkboard (10 December 2026)

The app has a new icon (the iron C with a dumbbell, ember glow and chalk dust) and a new Chalkboard background (a smeared gray slate). An iPhone keeps the icon it took when the app was added to the home screen, so the new icon shows only after adding it again.

### CA. On your iPhone, whenever convenient (optional; Nate, 10 Dec: no formal check needed for pictures)

1. [ ] Press and hold the Chalk and Iron icon on your home screen, tap **Remove App**, then **Delete from Home Screen**. Your passkey and data are unaffected.
2. [ ] Open https://chalkandiron.vercel.app in Safari, tap the **Share** button (the square with an arrow pointing up), then **Add to Home Screen**, then **Add**.
3. [ ] The home screen shows the new iron C icon, with clean rounded corners (no dark slivers), named Chalk and Iron. Open it from there and you land in the app, signed in.
4. [ ] Rest alerts: removing the icon also removes this phone's notification permission. Start a workout; when **Turn on rest alerts** shows, tap it, then **Allow**.
5. [ ] On the app's start screen, tap **Settings**. With the Chalk and Iron skin chosen, under **Background** tap **Chalkboard**. The screen shows the gray slate, sharp, and the text is easy to read. (The tan frame was removed on 11 Dec, section 50.)

Nothing to report back unless something looks wrong.

## 50. Fixes from the first real workout (11 December 2026)

From Nate's first real workout: the chalkboard's frame is gone and every background is pinned to the screen; the week on Home and on the planner's Active screen is a strip of readable day cards that scrolls sideways; the planner has a Home button beside its Menu; Home's screen links moved to the top and the library count is gone; Skip followed by logging the exercise no longer leaves it marked Skipped; Steel plate is a new photo and Plate stack is a new background.

### CB. Supabase SQL Editor, **before** merging (run by Nate on 11 Dec)

**Run this just before you say yes to the merge.** It lets an account save the new Plate stack background. The live app you have now keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261211000100_plate_stack_background.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261211000100_plate_stack_background.sql) It should end with "Success. No rows returned". Safe to run more than once. **Run by Nate on 11 December 2026.**

Until the pull request is merged this link works from the pull request's branch; afterwards it is also at `.../blob/main/supabase/migrations/20261211000100_plate_stack_background.sql`.

### CC. On your iPhone, after the merge (optional; done by Nate, 12 Dec)

1. [x] Home: Planner, Settings and Account sit right under "Hi, Nate". The line "Your library holds … exercises" is gone.
2. [x] Home, during a campaign: the week is a row of day cards you can read. Today's card is in view, the edge where more days wait fades out, and a swipe sideways shows the rest of the week.
3. [x] Tap **Planner**, then **Active**: the week's days are the same kind of strip. Tap **Home** at the top, beside **Menu**: you are back on Home.
4. [x] **Settings**, with the Chalk and Iron skin: try **Steel plate**, **Plate stack** and **Chalkboard**. Each fills the screen, the text is easy to read, there is no frame, and the picture stays still while you scroll Home.
5. [x] In a workout, open the full workout list, tap **Skip** on an exercise, then tap that exercise and log a set: it no longer shows Skipped.


### CD. Supabase SQL Editor, **before** merging (run by Nate on 12 Dec)

**Run this just before you say yes to the merge.** It renames "Selectorized Machine" to "Pin Machine" in your account and your daughter's: the equipment value, the 25 exercises, swap choices and any gym list item. Workouts, plans and history keep pointing at the same exercises. The live app you have now keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261212000100_pin_machine.sql`](https://github.com/trantelica/chalk-and-iron/blob/claude/trusting-faraday-u3hmrg/supabase/migrations/20261212000100_pin_machine.sql) It should end with "Success. No rows returned". Safe to run more than once.

After the merge it is also at `.../blob/main/supabase/migrations/20261212000100_pin_machine.sql`.

### CE. On your iPhone, after the merge (passed by Nate, 12 Dec)

1. [x] Start a workout and look at an exercise that used to say "Selectorized Machine …" (for example in the tray, or **Swap**): it now says "Pin Machine …" and is not cut off.
2. [x] On an exercise, log every planned set. Within its rest time (for example 90 seconds), tap **+ Set**: the rest countdown appears, already partly used. Then try it on another exercise, but wait longer than the rest before tapping **+ Set**: no rest appears.
3. [x] During the workout tap **Coach**, top right. A highlighted **‹ Workout** button sits beside **Home**, and a **Back to my workout** bar with the workout's name sits at the bottom of the screen. Scroll down the cards: the bar stays in view. Tap it: you are back on the same exercise.
4. [x] Finish the workout and open Coach from Home: neither the **‹ Workout** button nor the bar shows.

## 51. The workout screen fits the phone (17 December 2026)

The active workout screen now fits an iPhone screen without scrolling: Log set and the weight and reps boxes are always in view. Swap, Stats and the main button share one bottom row. The save status moved into the top row. **Turn on rest alerts** moved from the workout screen to Home and Settings. Buttons that were small are now at least 44 points tall.

### CF. On your iPhone, after the merge (passed by Nate, 18 Dec)

Do this once in each skin. To change the skin: on Home tap **Settings**, then the skin you want under Skin.

1. [x] On Home, start a workout that has a superset (a day with a superset in it, or a workout you built with two exercises joined as a superset). Tap **Start**, then the big start button for the first exercise.
2. [x] Log one set, so **Undo last set** appears (just above the weight and reps boxes, beside the word Reps). Without scrolling, you should see at the same time: the top row with **Workout** and the small save line under it ("Saved to your account"), the exercise box, the set list, the **Weight** and **Reps** boxes, and one row at the bottom with **Swap**, **Stats** and **Log set**.
3. [x] Try to scroll the screen with your finger. It should not move (or move only a hair).
4. [x] Tap the **Weight** box: the keyboard opens and the screen shrinks to the current set, the boxes and **Log set**, as before. Tap the **Reps** box, then **Log set** to log the set.
5. [x] Tap **Workout** (top middle) to open the tray. The **↑**, **↓**, **Skip**, **−** and **+** buttons are easy to hit with your thumb.
6. [x] Repeat steps 2 and 3 in the other two skins.
7. [x] On Home, if you have not turned on rest alerts on this phone, a box says "Turn on rest alerts". The same button is in **Settings**, under Notifications, as **Allow on this phone**. The workout screen no longer shows it. (If alerts are already on, no box shows: that is right.)
8. [x] Finish the test workout.

Report back "CF passed", or which skin and step went wrong with a screenshot.

## 52. Input from Coach and the Start button (18 December 2026)

The coach's list of cards is now called **Input from Coach** everywhere (it was Inbox on the phone and Proposals in the planner). On the Coach screen the cards come first. When a campaign is waiting to start, Home says "<name> is ready." with a **Start today** button. The coach's instructions changed by one phrase (version 10), so your coach project needs the new text.

### CG. Paste the new coach instructions, after the merge (passed by Nate, 18 Dec)

Do this once the pull request is merged and the live app has rebuilt (about two minutes). Do both coaches if you use both.

1. [x] On your computer open https://chalkandiron.vercel.app/planner, click **Menu** (top right), then **Coach setup**. Go to **Step 3, Give your coach its instructions** and click **Copy the instructions**.
2. [x] In ChatGPT: open your Chalk and Iron coach project, click the **⋯** at the top of the project, then **Edit project** (or **Project settings**, whichever your version shows), and find the **Instructions** box. Select all the old text, paste the new text over it and save. In Claude: open your coach project at https://claude.ai/projects, click it, click **Set project instructions** (or **Edit** beside the instructions), select all, paste over and **Save**. Step 2 on the same Coach setup page shows the exact place for each app.
3. [x] In a new chat inside each coach project, send **check setup**. It replies with exactly this one line: "Chalk and Iron coach ready, instructions version 10". If it says version 9 or anything else, paste again and start a new chat inside the project.

### CH. On your iPhone, after the merge (passed by Nate, 18 Dec)

1. [x] Ask your coach for a small change that makes a card (for example "Add a face pull to my exercises"). Open Chalk and Iron: on Home the box at the top says **Input from Coach · 1 waiting**, and the box lower down is also called **Input from Coach**. Tap **Open the Coach screen**: the cards are the first thing on the screen, above the text about your coach.
2. [x] Ask your coach for a new campaign. Accept the card. On Home, a box says "<campaign name> is ready." with a **Start today** button. (If a campaign is already running, the box says "<campaign name> is ready. It can start after <running name> ends." and has no button: end the running one first from the planner's **Active** screen, or skip to the next step.)
3. [x] Tap **Start today**. A question asks "Week 1 is this week. Start <campaign name>?" Tap **OK**. Home now shows the campaign's name with **Week 1** and its week strip.
4. [x] On your computer open the planner: the fourth tab is called **Input from Coach**.

Report back "CG passed" and "CH passed", or which step went wrong.

## 53. Start wording after accepting a campaign (18 December 2026)

When you accept a coach's card for a new campaign, the message right after it now says "Accepted. <name> is ready to start from Home or the planner's Active screen. Your active campaign is unchanged." It used to say "<name> is a draft campaign: activate it when you are ready." This message is made inside the database, so it needs one SQL step.

### CI. Supabase SQL Editor, **before** merging (passed by Nate, 18 Dec)

**Run this just before you say yes to the merge.** It changes only that one message. The live app you have now keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261218000100_accept_message_start.sql`](https://github.com/trantelica/chalk-and-iron/blob/fix/accept-message-start/supabase/migrations/20261218000100_accept_message_start.sql) It should end with "Success. No rows returned". Safe to run more than once.

After the merge it is also at `.../blob/main/supabase/migrations/20261218000100_accept_message_start.sql`. Nothing to check on the iPhone afterwards: the automatic tests check the new wording. You will see it the next time you accept a new campaign.

## 54. Quick fixes (18 December 2026)

Long exercise names and notes now slide sideways so you can read all of them, and you can tap a note to change it. Settings, Cardio and Coach each have **‹ Back** at the top as well as the bottom. **Done** on the finished workout goes Home, and volume shows in kilograms if you chose kilograms. (Section 53 is for the other pull request.)

### CJ. On your iPhone, after the merge (passed by Nate, 18 Dec)

1. [x] On your computer open https://chalkandiron.vercel.app/planner, tap **Library**, then **Exercises**, open any exercise and change its name to something very long, for example "Single-Arm Cable Crossover Press With A Very Long Name". Save it.
2. [x] On your iPhone start a workout with that exercise (Home, **Start another workout**, **Ad-hoc workout**, pick it, **Start workout**, **Start exercise**). The name stays on one line and slowly slides sideways, rests for a moment at the end, slides back and rests again. The screen does not get taller and does not scroll.
3. [x] Tap the line under the name (it says "Add a note that stays with this exercise" if the note is empty). The keyboard opens. Type a long note, a full sentence or two, then tap the exercise name to leave the box. The note shows as one line that slides sideways. Tap it again: your whole note is in the box. Leave the box again.
4. [x] On Home tap **Settings**. **‹ Back** is at the top of the screen and at the bottom. Tap the top one: you land on Home. Do the same for **Log cardio** and for **Coach** (the Coach button on Home).
5. [x] (Replaced by step CK.) On Home tap **Settings**, and under "Show weights in" tap **Kilograms**. Do a short workout (log one set), tap **Pull down the full workout**, then **Finish workout**. On the Workout complete screen, Volume shows in kg. Tap **Done**: you land on Home, not back on the workout. (Switch back to Pounds afterward if you like.)

Report back "CJ passed", or which step went wrong with a screenshot.

## 55. One weights setting (18 December 2026)

Settings now has one choice, **Show weights in**, for every weight you see: graphs, records, history and totals, on the phone and in the planner. The planner's own "Weights in" switch in its Menu is gone. The lb and kg switch on an exercise stays, now labeled **Enter in**, but only for typing: the weight box, "Last time" and the set list. A small **Show: lb | kg** toggle on Stats, the Workout complete screen and the planner's History and exercise panel changes the same Settings choice.

### CK. On your iPhone, after the merge (passed by Nate, 18 Dec)

1. [x] On Home tap **Settings**, and under "Show weights in" tap **Kilograms**. Start a workout (Home, **Start another workout**, **Ad-hoc workout**, pick an exercise, **Start workout**, **Start exercise**), type a weight and reps, and tap **Log set**. Tap **Stats**: the graph's labels say kg, the records and the Volume show kg.
2. [x] Back on the workout, the weight box and the set row still show the unit the **Enter in** switch says. Tap the other one: only the box and the set row change. Tap **Stats** again: still kg. On Stats tap **Show: lb**: the graph, records and volume change to lb. Return to the workout: the **Enter in** switch, the weight box and the set row have not moved. Then go back to Stats and tap **Show: kg**.
3. [x] Tap **Finish workout** and finish it: the Workout complete screen shows kg and has the same **Show: lb | kg** toggle. Tap lb, then kg, to see the volume follow. Tap **Done**.
4. [x] On your computer open https://chalkandiron.vercel.app/planner, then **History**, and open the session: its volume and its sets show kg, and the **Show: lb | kg** toggle sits above the list. Tap lb: everything switches; open the session's exercise details to see its graph follow. There is no "Weights in" choice in the Menu any more. Put it back on kg.
5. [x] On your iPhone open **Settings**: "Show weights in" shows the same choice you just made. Tap **Pounds**. Everything in steps 1 to 4 now shows lb (reload the planner page on your computer to see it there). Check the workout screen still fits one phone screen with the new **Enter in** label.

Report back "CK passed", or which step went wrong with a screenshot.

## 56. Loading and error screens (18 December 2026)

While a page waits for the server, the phone and the planner now show a grey outline of the page with "Loading…", instead of nothing. If a page fails, you see "This page didn't load" with **Try again** and **Home**. (Section 57 is for the other pull request.)

### CL. On your iPhone and your computer, after the merge (passed by Nate, 18 Dec)

1. [x] On your iPhone, close the Home Screen app completely and open it again. While Home loads, you see grey blocks in the shape of Home (your name line, the three buttons, the Today panel) with "Loading…", then the real Home replaces them and nothing jumps.
2. [x] On Home tap **Coach**, then go ‹ Back and tap **Settings**. Each shows its own grey outline for a moment before the page appears. On a fast connection it can be too quick to see: turn on Low Power Mode or step away from your Wi-Fi to slow it, and try again.
3. [x] On your computer open https://chalkandiron.vercel.app/planner. The heading, four tabs and grey panels with "Loading…" show first, then the planner. Nothing is blank.
4. [x] (Optional) Switch Settings to **Arcade** and **Liquid** and look at one loading screen in each: the grey blocks match the skin.

Report back "CL passed", or which step went wrong with a screenshot.

## 57. Opening on a weak signal (18 December 2026)

On one bar of signal the app used to show a blank screen for a minute or more, though it had a good copy saved on the phone. Now it waits about 2.5 seconds for a fresh page, then opens the saved copy at once, and quietly saves the fresh page for the next time. With a good connection nothing changes. (Section 56 is for the other pull request.)

### CM. On your iPhone, after the merge (passed by Nate, 18 Dec)

1. [x] **Get the new version.** With Wi-Fi on, open Chalk and Iron from your home screen and wait for Home. Tap **Settings**, then **‹ Back**, so both screens are saved. Close the app: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it again from the home screen.
2. [x] **Weak signal.** Where your signal is weak (one bar, for example at the gym): open the iPhone **Settings** app, tap **Wi-Fi** and switch it off. Close Chalk and Iron as in step 1 and open it again. Home (or your workout, if one is running) appears within about 3 seconds, not a blank screen. If the signal turns out to be good, Home simply appears as usual; that is fine too.
3. [x] **Good signal again.** Switch **Wi-Fi** back on. If Home shows a workout for today: on your computer open https://chalkandiron.vercel.app/planner, click **Library**, then **Exercises**, open one exercise from today's workout, add " 2" to the end of its name and click **Save**. On the iPhone close Chalk and Iron and open it again: Home shows the new name. Change the name back afterward. (If Home shows no workout today, skip this step.)

Report back "CM passed", or which step went wrong with a screenshot.

## 58. Smaller pictures (19 December 2026)

The backgrounds, the add-to-home and coach-setup pictures and the app icon are now smaller files, so they load faster on a weak signal. They should look exactly the same.

### CN. On your iPhone, after the merge (passed by Nate, 19 Dec)

1. [x] Close Chalk and Iron and open it again from the home screen (wait for Home). In **Settings** switch the background through **Chalkboard**, **Steel plate** and **Plate stack**. **Passes:** each looks as it did before.
2. [x] (Optional) Open https://chalkandiron.vercel.app/register/add-to-home in Safari and tap **Next** through the steps. **Passes:** the pictures look sharp and the words in them are readable.

Report back "CN passed", or which step went wrong with a screenshot.

## 59. Fixes from the fresh check of items 1 to 6 (20 December 2026)

Home's **Start today** now starts a campaign on the day you tap it, not the day Home was opened, and it also appears once the running campaign has had its last day (starting the new one ends the old one, as the planner's Start does). The planner's weight boxes now type in each exercise's own **Enter in** unit, like the phone. A page that failed is never kept as the phone's saved copy, and joining or a reset link clears saved pages from anyone before. No database change. The automatic tests cover the rest; these are the two things worth seeing yourself.

### CO. On your computer and your iPhone, after the merge (passed by Nate, 20 Dec)

1. [x] **Planner weight boxes.** On your computer open https://chalkandiron.vercel.app/planner/history. Above the list tap **Show: kg**. Click a past session that has a lift you type in pounds, and click **Edit** on one of its sets. **Passes:** the box says **Weight (lb)** and holds the weight as you typed it, while the set rows above show kg. Click **Cancel**, then tap **Show: lb** to put it back.
2. [x] **Start today after a campaign's last day.** Skip this step if a campaign is running for real (the planner's **Active** tab shows a campaign with **End campaign**); the automatic tests already cover it. Otherwise, on your computer open https://chalkandiron.vercel.app/planner/library/campaigns, click **New campaign**, type `Test Old` and click **OK**, and set **Weeks** to **1**. Click **New campaign** again and type `Test Next`. Click the **Active** tab, choose **Test Old** under **Campaign**, set **Start date** to **Dec 7, 2026**, click **Start** and **OK**.
3. [x] On your iPhone open Chalk and Iron. **Passes:** Home says "Test Next is ready. Test Old has had its last day." with a **Start today** button. Tap it: the question reads "Week 1 is this week. Start Test Next? Test Old has had its last day and will end." Tap **OK**: Home shows **Test Next · Week 1 of 4**. To tidy up, on your computer open **Active** and click **End campaign**, then **OK** (both test campaigns stay in the Library as Finished; there is no delete).

Report back "CO passed", or which step went wrong with a screenshot.

## 60. The tour and tips: the data (20 December 2026)

The first half of the feature introduction (fix-order item 7a). It adds, with each account, what the tour and tips need to remember: which part of the tour was finished, and for each tip how often it showed, whether you pressed Got it, and whether you have used its feature. It also adds the **Show tips** setting (on to start), and a note on each gym of when its equipment or weights were last changed, for the "Check your gym" tip. Nothing shows on screen yet: the cards and screens come in the next pull request (7b). Only you can see your own; a coach can see none of it.

### CP. Supabase SQL Editor, **before** merging (done by Nate, 20 Dec; merged as #143)

**Run this just before you say yes to the merge.** It only adds things; nothing you have is changed or removed, and the live app you have now keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261220000100_feature_introduction.sql`](https://github.com/trantelica/chalk-and-iron/blob/feat/intro-data/supabase/migrations/20261220000100_feature_introduction.sql) It should end with "Success. No rows returned". Safe to run more than once.

After the merge it is also at `.../blob/main/supabase/migrations/20261220000100_feature_introduction.sql`. Nothing to check on the iPhone afterwards: there is nothing to see until 7b, and the automatic tests check the data and who can read it.

Report back "CP done", or the message the SQL Editor showed if it was not "Success".

## 61. The tour and tips: the screens (20 December 2026)

The second half of the feature introduction (fix-order item 7b): a short tour on Home and at your first workout, one tip at a time after that, and **Getting started** in Settings (**Show the tour again**, **Use it on a computer**, **Show tips**). No database change, so nothing to run first. The automatic tests cover when each card shows, **Got it**, **Show the tour again**, the **Show tips** switch, and a card dismissed with no signal. These are the things only your iPhone can show: how the cards look and feel, and that the workout screen still fits.

### CQ. On your iPhone, after the merge

Wait a minute after the merge, then close Chalk and Iron completely (swipe it away) and open it again.

1. [ ] **The Home tour.** On Home, open **Settings** (top row of buttons), scroll down to **Getting started** and tap **Show the tour again**. Tap **‹ Back** until you are on Home. **Passes:** a card appears with a small arrow pointing at the Today panel, the words are easy to read, and the card does not cover the panel it points at. Tap **Next** through the cards (the arrow moves to Start another workout, then the Settings button) and tap **Done**. The card is gone and does not return when you leave Home and come back.
2. [ ] **The workout tour, and the screen still fits.** On Home tap **Start another workout**, tap **Ad-hoc workout**, type `Curl` in **Search your library**, tap an exercise, then tap **Start workout**. **Passes:** a card says "Set the weight and reps, then tap Log set." with an arrow at the weight and reps boxes. Try to drag the screen up and down: it **does not scroll**, and the set list, the dial and the buttons look the same size as in your last workout. Tap **Start exercise**: it works with the card showing. Tap **Next** twice, and **Done**. Log one set and finish the workout as usual.
3. [ ] **A tip.** Tips start in your third finished workout (a workout counts once it has a set logged). Skip this step until then; if you already have two, open Home. **Passes:** one small card, with an arrow, the tip's words, its button and **Got it**, all tappable with a thumb, and it does not hide the Today panel's Start button. Tap **Got it**: it goes away and does not come back. Start a workout: the set-details tip ("Tap a set to make it a warm-up…") appears above the set list, the screen **still does not scroll**, and **Start exercise** works. Tap **Got it**.
4. [ ] **Use it on a computer.** In Settings under **Getting started**, find **Use it on a computer**. Tap **Copy** (it says "Copied.") and tap **Share**. **Passes:** the iPhone's share sheet opens (tap away to close it).

Report back "CQ passed", or which step went wrong with a screenshot.

## 62. Admin tidy-up and the timer's accent color (21 December 2026)

Fix-order item 8. No database change, so nothing to run first. The automatic tests cover that Admin has Back at the top and the bottom, that every waiting link shows with only 5 others until **Show older links**, and that the dial's fill color equals the accent in every skin. These are the things only your eyes can judge: how it looks.

### CR. After the merge (passed, 21 Dec)

Wait a minute after the merge, then close Chalk and Iron completely on your iPhone (swipe it away) and open it again.

1. [x] **Admin on your computer.** Open https://chalkandiron.vercel.app/planner/admin (or, on Home, tap **Admin**). **Passes:** **‹ Back** is at the top right, level with the heading **Admin**, and another **‹ Back** is under the Links list. Tap the top one: you land on Home. Open Admin again.
2. [x] **A shorter Links list.** Scroll to **Links**. **Passes:** every link marked "waiting" is listed, then only the 5 most recent others (used, expired or cancelled), newest first. If you have more than that, a **Show older links** button sits under the list. Tap it: the older links appear in the same place, the page does not reload, and the button goes away.
3. [x] **The timer's color, on your iPhone.** Start any workout (**Start another workout**, **Ad-hoc workout**, pick an exercise, **Start workout**) and tap **Start exercise**. **Passes:** the circle's inner fill, which empties as the exercise's time is used, is your accent color (orange unless you chose another), not dark gray. Look at it in Chalk and Iron, Arcade and Liquid (Settings > Look; **‹ Back** returns you), and in Settings > Accent with a different color: it follows each. The ring around it (rest) and the dark circle behind are as before.

Report back "CR passed", or which step went wrong with a screenshot.

## 63. Faster server pages (21 December 2026)

Fix-order item 9. No database change, so nothing to run first. The automatic tests prove every screen still shows what it did and that signed-out people still go to sign-in. They cannot tell whether screens feel quicker on your iPhone, or whether your coach can still reach the app after the server moved to Cleveland. This one setting comes in with the merge: `vercel.json` in the repository, line `"regions": ["cle1"]`. To undo it, ask the agent to delete that file in a pull request, or tell it "undo the region move".

### CS. On your iPhone, after the merge (passed, 21 Dec)

Wait two minutes after the merge, then close Chalk and Iron completely on your iPhone (swipe it away) and open it again.

1. [x] **Home and the workout screen.** Tap **Start another workout**, then go back to Home a couple of times. **Passes:** the screens open as quickly as before or a little quicker, and show what they did before. (The gain is small, a tenth of a second or so; say "no difference" if you can't tell, that is fine.)
2. [x] **Your coach still answers.** Open your coach's project in ChatGPT or Claude and type: **What is planned for me today?** **Passes:** it answers with your real plan (or says nothing is planned), not an error about the connector.

Report back "CS passed", or which step went wrong with a screenshot.

## 64. A search box for exercises in the planner (21 December 2026)

Fix-order item 10. No database change, so nothing to run first. The automatic tests cover that typing finds an exercise in each place, that the arrow keys, Enter and Escape work, that a day offers only lifts for a lift and only cardio for cardio, and that the list keeps the heart and "(archived)". These are the things only your eyes can judge: how the search box looks and feels.

### CT. On your computer, after the merge (passed, 22 Dec)

Wait a minute after the merge, then reload the page.

1. [x] **A workout's rows.** Open https://chalkandiron.vercel.app/planner/library/workouts and pick a workout with rows (**Workout** box at the top). **Passes:** each row's **Exercise** is a box showing the exercise's name, not a drop-down arrow. Click it: a list opens under it and the box's text is selected. Type **curl**: the list shrinks to names with "curl" in them. Press the **Down arrow** twice, then **Enter**: the row changes to that exercise. Click the box again and press **Escape**: the list closes and nothing changes. The list is easy to read in your skin, and is not cut off by the table.
2. [x] **Words in any order, and Add exercise.** Under the rows, click **Add exercise…** and type **press bench**: Bench Press names appear (words match in any order). Click one: it is added as the last row and the box empties.
3. [x] **A day on Active.** Open https://chalkandiron.vercel.app/planner/active, pick a campaign day with a lifting row, and click that row's exercise box. **Passes:** no ♥ cardio exercises are in its list. On a cardio row (marked ♥) the list holds only ♥ exercises. Pick a different exercise: the box has an orange outline and the line "library: …" under it names the original.
4. [x] **The exercise panel.** In the panel on the right, click **Pick an exercise**, type a few letters and press **Enter**: the panel shows that exercise.

Report back "CT passed", or which step went wrong with a screenshot.

## 65. The code tidy-up and the one graph (22 December 2026)

Fix-order item 11. No database change, so nothing to run first. Almost all of it is invisible: unused code and styling removed, old tests of one-time upgrades deleted (the automatic tests now run about a quarter faster), a test that the three campaign-date calculations agree, and a fix to a browser test that failed now and then. The automatic tests cover all of that. The one thing your eyes should confirm is the exercise graph, which the phone and the planner now share (one piece of code in place of two copies).

### CU. On your iPhone and your computer, after the merge (passed, 22 Dec)

Wait a minute after the merge. Close Chalk and Iron completely on your iPhone (swipe it away) and open it again.

1. [x] **The graph on your iPhone.** Start a workout with an exercise you have logged before (Home, **Start another workout**, pick a workout, **Start exercise**), log one set, and tap **Stats**. **Passes:** the graph looks as it did: bars for your last few sessions and one marked **Today**, the weight shown in your **Show weights in** unit, the line for volume with its number on the right, and the caption under it. For a bodyweight or assisted exercise the right-hand heading and the caption say **Total reps**.
2. [x] **The graph on your computer.** Open https://chalkandiron.vercel.app/planner/history, press **Open** on a session, and look at the **Graph and records** panel. **Passes:** the same picture, with the same wording. One small difference is expected: the caption under the planner's graph now says "session volume (lb)" (or kg) where it used to say only "session volume", the same as the phone.

Report back "CU passed", or which step went wrong with a screenshot.

## 66. Home opens at once (23 December 2026)

No database change, so nothing to run first. Home used to wait for the server, which can take a few seconds after a quiet spell. Now it shows the copy saved on your phone at once, then updates itself. The automatic tests cover the update, an expired sign-in, a server fault and no connection. Only your iPhone can show how it feels.

### CX. On your iPhone, after the merge (passed; part 3 on 24 Dec)

Wait two minutes after the merge.

1. [x] **Get the new version.** Open Chalk and Iron from your home screen and wait for Home. Tap **Start another workout**, then go back to Home. Close the app: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it, wait for Home, and close it the same way once more.
2. [x] **It opens at once.** Leave the app closed for at least 15 minutes, then open it from the home screen. **Passes:** Home appears right away, with no gray loading shapes first.
3. [x] **It updates itself.** Leave the app closed until the next day, then open it. **Passes:** Home may show yesterday's date for a moment, then changes to today's by itself within a few seconds. Tell me if that change bothers you: a small "Updating…" line can be added.

Report back "CX passed", or which step went wrong with a screenshot.

## 67. The finished-workout summaries (24 December 2026)

No database change, so nothing to run first. Finishing a workout now shows one of three summaries made for the look you are wearing, picked at random and never the same one twice in a row. The automatic tests cover the numbers, the random pick, all nine drawing, and a finish with no signal. Only your iPhone can show whether they run smoothly and feel right.

### CY. On your iPhone, after the merge

Wait two minutes after the merge.

1. [x] **Get the new version.** Open Chalk and Iron from your home screen and wait for Home. Close it: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it again.
2. [x] **See one.** On Home tap **Start another workout**, then **Ad-hoc workout**. Pick two exercises, tap **Start workout**, log a set or two of each, then pull down the full workout and tap **Finish workout** twice. **Passes:** a summary plays smoothly, with no stutter, and nothing is cut off at the top or behind the buttons.
3. [x] **See another.** Tap **Reopen workout** (under **Details**), then finish it again the same way. **Passes:** a different summary. Do it a few times to see all three.
4. [x] **The other looks.** On Home tap **Settings**, choose **Arcade**, and repeat steps 2 and 3. Then the same with **Liquid Color**. **Passes:** each look shows only its own three.
5. [x] **Tidy up.** These practice workouts count in your history. Tell me when you are done and I will list the steps to delete them.

Report back "CY passed", or the name of the look and a screenshot of anything that was slow or looked wrong.

## 68. Home's week shows the day you did it (25 December 2026)

No database change, so nothing to run first. Your 24 December workout already has the right date, so there is nothing to correct.

### CZ. On your iPhone, after the merge

Wait two minutes after the merge.

1. [x] **Get the new version.** Open Chalk and Iron from your home screen and wait for Home. Close it: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it again.
2. [x] **Look at the week**, by Sunday 27 December (the week changes on Monday). Scroll Home to the strip of days and swipe it sideways. **Passes:** Thu shows Push Endurance, Done, with Pull Endurance, Missed, under it; Wed shows Push Endurance, "Done Thu", in gray; Tue does not show the empty ad-hoc workout.

Report back "CZ passed", or send a screenshot of the strip.

## 69. Delete a workout (26 December 2026)

No database change, so nothing to run first.

### DA. On your computer, after the merge (passed)

Wait two minutes after the merge.

1. [x] **Open History.** Go to https://chalkandiron.vercel.app/planner/history. If you do not see the words "a whole workout can be deleted" at the top, reload the page.
2. [x] **Delete the three empty workouts.** They are **Ad-hoc workout** on 2026-12-22, and **Ad-hoc workout** and **90-Minute Catch-Up** on 2026-12-20. For each: click its row, press **Delete workout** at the bottom of what opens, check that the question says "with nothing logged in it", and press **OK**. **Passes:** each one leaves the list, and your real workouts stay.

Deleting cannot be undone. Report back "DA passed", or send a screenshot of any message in red.

## 70. Usage on the Admin page (28 December 2026)

The Admin page gets a **Usage** list: when each person last used the app, days used, sign-ins and workouts. It shows counts and dates, never what is in a workout. The automatic tests cover the counting and who can see it.

### DB. Supabase SQL Editor, **before** merging (done by Nate, 28 Dec; merged as #169)

**Run this just before you say yes to the merge.** It only adds things; nothing you or your friends have is changed or removed, and the live app keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [x] [`20261228000100_usage.sql`](https://github.com/trantelica/chalk-and-iron/blob/feat/admin-usage/supabase/migrations/20261228000100_usage.sql) It should end with "Success. No rows returned". Safe to run more than once.

After the merge it is also at `.../blob/main/supabase/migrations/20261228000100_usage.sql`.

Report back "DB done", or the message the SQL Editor showed if it was not "Success".

## 71. Show Me: the form demos on your iPhone (28 December 2026)

No database change, so nothing to run first. Only you see the **Show Me** button; your friends do not. The automatic tests cover the buttons, the planner, no signal and exercises with no demo. These steps are what only your iPhone can show.

### DC. On your iPhone, after the merge

**Passed** (Nate, 28 Dec 2026).

Wait two minutes after the merge.

1. [x] **Get the new version.** Open Chalk and Iron from your home screen and wait for Home. Close it: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it again.
2. [x] **Open a demo.** On Home tap **Start another workout**, then **Ad-hoc workout**. Search for **Barbell Back Squat**, tap it, and tap **Start workout**. Tap **Show Me**, beside **+ Set**. **Passes:** the figure moves smoothly, without stopping and starting, and dragging a finger sideways across it turns it.
3. [x] **Scroll down.** **Passes:** the page scrolls easily, even when your finger starts on the figure, and everything can be read.
4. [x] **Try it with no signal.** Tap **Return to workout**. Turn on Airplane Mode, close the app as in step 1, open it, go back to the workout and tap **Show Me**. **Passes:** the squat still plays. Turn Airplane Mode off.
5. [x] **Read the dial at arm's length.** In the workout tap **Start exercise**, enter a weight and tap **Log set**. **Passes:** you can read the exercise clock inside the circle and the rest counting down in the tab at its top.
6. [x] **Give me your eye.** Watch the squat, and then **Cable Lat Pulldown** in the same way. Does the form look right to you? Is anything hard to see or read?

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DC passed", or send a screenshot or screen recording of what looks wrong.

## 72. Three bench presses in Show Me (28 December 2026)

No database change, so nothing to run first. Only you see these. The measurements and the review are done; this step is your own eye on them.

### DD. On your iPhone, after the merge

**Passed** (Nate, 28 Dec 2026).

Wait two minutes after the merge.

1. [x] **Get the new version.** Open Chalk and Iron from your home screen and wait for Home. Close it: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it again.
2. [x] **Open the first one.** On Home tap **Start another workout**, then **Ad-hoc workout**. Search for **Barbell Bench Press**, tap it, and tap **Start workout**. Tap **Show Me**, beside **+ Set**. Watch it from each view, then scroll down and read the words. **Passes:** the form and the words look right to you.
3. [x] **The other two.** Do the same with **Dumbbell Bench Press** and **Barbell Close-Grip Bench Press**. **Passes:** they look right, and the close grip is easy to tell from the regular bench press.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DD passed", or say which lift looks wrong and at which moment.

## 73. The other 36 core lifts in Show Me (28 December 2026)

No database change, so nothing to run first. You approved the drawings and the words on the approval page; this step only checks that the heavier drawings run well on your iPhone.

### DE. On your iPhone, after the merge

Wait two minutes after the merge.

1. [ ] **Get the new version.** Open Chalk and Iron from your home screen and wait for Home. Close it: swipe up from the bottom edge and hold, then push Chalk and Iron off the top. Open it again.
2. [ ] **A big machine.** On Home tap **Start another workout**, then **Ad-hoc workout**. Search for **Plate-Loaded Machine Angled Leg Press**, tap it, and tap **Start workout**. Tap **Show Me**, beside **+ Set**. Tap each view: **Angle**, **Side**, **Above** and **Catches**. **Passes:** the figure moves smoothly, and the machine never hides the legs.
3. [ ] **A cable lift.** Do the same with **Cable Woodchop**. **Passes:** it moves smoothly, and the muscle names below are not cut off.
4. [ ] **A line under the name.** Do the same with **Barbell Overhead Press**. **Passes:** the line about protecting your lower back is under the name, and nothing covers it.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DE passed", or say what you saw and on which lift.

## 74. Ask for a demo (29 December 2026)

An exercise with no form demo gets an **Ask for a demo** button. Each request arrives as a card at the top of your Admin page. The automatic tests cover asking, deciding, who can see what, and no signal.

### DF. Supabase SQL Editor, **before** merging

**Run this just before you say yes to the merge.** It only adds things. Nothing you or your friends have is changed or removed, and the live app keeps working once it has run.

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**. Open the file below, click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**.

1. [ ] [`20261229000100_demo_requests.sql`](https://github.com/trantelica/chalk-and-iron/blob/feat/ask-for-a-demo/supabase/migrations/20261229000100_demo_requests.sql) It should end with "Success. No rows returned". Safe to run more than once.

After the merge it is also at `.../blob/main/supabase/migrations/20261229000100_demo_requests.sql`.

Report back "DF done", or the message the SQL Editor showed if it was not "Success".

### DG. On your iPhone, after the merge

Your own requests do not notify you, so this needs a friend.

1. [x] (passed, Nate, 30 Dec) Ask a friend to open **Show Me** on any exercise with no demo and tap **Ask for a demo**. **Passes:** your iPhone shows "Demo request:" and the exercise's name, and tapping it opens the Admin page with their card at the top.

Report back "DG passed", or say what you saw.

## 75. The guided squat lesson (29 December 2026)

Show Me on Barbell Back Squat gets a second tab, **Step by step**. It was yours only until DH passed; then you opened it to everyone. The automatic tests cover the steps, coming back to the same step, no signal and no scrolling. There is no database change.

### DH. On your iPhone, after the merge

1. [x] (passed, Nate, 29 Dec) Open the app, start an ad-hoc workout with **Barbell Back Squat**, tap **Start exercise**, then **Show Me**, then **Step by step**. Let it run to the end, about two minutes. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never squatted.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DH passed", or say what you saw and on which step.

## 76. Ask for a demo: put the missing table in place (29 December 2026)

A friend with a good connection was told that asking needs a connection. The live database does not have what step DF adds, and the app blamed the connection. Running DF's file again puts it right. It only adds things, is safe to run again, and touches no workout or record.

### DI. Supabase SQL Editor. It does not wait for a merge

**Where:** open https://supabase.com/dashboard, click the project `chalk-and-iron`, then **SQL Editor** in the left-hand menu, then **New query**.

1. [x] (done, Nate, 29 Dec) Open [`20261229000100_demo_requests.sql`](https://github.com/trantelica/chalk-and-iron/blob/main/supabase/migrations/20261229000100_demo_requests.sql), click **Copy raw file** (the two overlapping squares at the top right of the file), paste it into the new query, and click **Run**. It should end with "Success. No rows returned".
2. [x] (done, Nate, 29 Dec) Click **New query** again, paste the line below, and click **Run**. It makes the database refresh its list, and should also say "Success".

```sql
notify pgrst, 'reload schema';
```

Report back "DI done", or the message the SQL Editor showed. The agent then checks the live database from outside with `npm run live-check`. It passed on 29 Dec.

## 77. Three more guided lessons (30 December 2026)

Barbell Bench Press, Barbell Deadlift and Barbell Overhead Press get a **Step by step** tab. They were yours only until DJ passed; then you opened them to everyone. The squat's lesson is shorter for everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DJ. On your iPhone, after the merge

1. [x] (passed, Nate, 30 Dec) Open the app and start an ad-hoc workout with **Barbell Bench Press**, **Barbell Deadlift** and **Barbell Overhead Press**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, under a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 30 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DJ passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 78. Lessons for the hip thrust, dumbbell bench press and split squat (30 December 2026)

Barbell Hip Thrust, Dumbbell Bench Press and Dumbbell Bulgarian Split Squat get a **Step by step** tab. They were yours only until DK passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DK. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Barbell Hip Thrust**, **Dumbbell Bench Press** and **Dumbbell Bulgarian Split Squat**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DK passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 79. Lessons for the Romanian deadlift, dumbbell shoulder press and leg press (31 December 2026)

Barbell Romanian Deadlift, Dumbbell Shoulder Press and Plate-Loaded Machine Angled Leg Press get a **Step by step** tab. They were yours only until DL passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DL. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Barbell Romanian Deadlift**, **Dumbbell Shoulder Press** and **Plate-Loaded Machine Angled Leg Press**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DL passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 80. Lessons for the bent-over row, kettlebell swing and pull-up (31 December 2026)

Barbell Bent-Over Row, Kettlebell Swing and Bodyweight Pull-Up get a **Step by step** tab. They were yours only until DM passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DM. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Barbell Bent-Over Row**, **Kettlebell Swing** and **Bodyweight Pull-Up**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DM passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 81. Lessons for the incline press, dip and lat pulldown (31 December 2026)

Dumbbell Incline Press, Bodyweight Dip and Cable Lat Pulldown get a **Step by step** tab. They were yours only until DN passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DN. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Dumbbell Incline Press**, **Bodyweight Dip** and **Cable Lat Pulldown**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DN passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 82. Lessons for the close-grip bench press, skull crusher and hanging knee raise (31 December 2026)

Barbell Close-Grip Bench Press, Dumbbell Skull Crusher and Bodyweight Hanging Knee Raise get a **Step by step** tab. They were yours only until DO passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DO. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Barbell Close-Grip Bench Press**, **Dumbbell Skull Crusher** and **Bodyweight Hanging Knee Raise**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DO passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 83. Lessons for the cable seated row, one-arm row and standing calf raise (31 December 2026)

Cable Seated Row, Dumbbell One-Arm Row and Pin Machine Standing Calf Raise get a **Step by step** tab. They were yours only until DP passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DP. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Cable Seated Row**, **Dumbbell One-Arm Row** and **Pin Machine Standing Calf Raise**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DP passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 84. Lessons for the leg extension, seated leg curl and cable fly (31 December 2026)

Pin Machine Leg Extension, Pin Machine Seated Leg Curl and Cable Standing Fly get a **Step by step** tab. They were yours only until DQ passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DQ. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Pin Machine Leg Extension**, **Pin Machine Seated Leg Curl** and **Cable Standing Fly**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DQ passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 85. Lessons for the seated calf raise, kneeling crunch and overhead triceps extension (31 December 2026)

Pin Machine Seated Calf Raise, Cable Kneeling Crunch and Cable Overhead Triceps Extension get a **Step by step** tab. They were yours only until DR passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DR. On your iPhone, after the merge

1. [x] (passed, Nate, 31 Dec) Open the app and start an ad-hoc workout with **Pin Machine Seated Calf Raise**, **Cable Kneeling Crunch** and **Cable Overhead Triceps Extension**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 31 Dec) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DR passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 86. Lessons for the cable rope pushdown, barbell curl and push-up (1 January 2027)

Cable Rope Pushdown, Barbell Curl and Bodyweight Push-Up get a **Step by step** tab. They were yours only until DS passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DS. On your iPhone, after the merge

1. [x] (passed, Nate, 1 Jan) Open the app and start an ad-hoc workout with **Cable Rope Pushdown**, **Barbell Curl** and **Bodyweight Push-Up**. On the first one tap **Start exercise**, then **Show Me**, then **Step by step**, and let it run to the end, about a minute and a half. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 1 Jan) Do the same for the other two.

When you are done, pull down **Workout**, tap **Finish workout**, and delete the empty workout in the planner's History if you do not want it there.

Report back "DS passed" and whether to open them to everyone, or say what you saw, on which lift and which step.

## 87. Lessons for the last eleven lifts with a demo (1 January 2027)

Cable Face Pull, Cable Pallof Press, Cable Woodchop, Pin Machine Hip Abduction, Pin Machine Hip Adduction, Pin Machine Preacher Curl, Barbell Reverse Curl, Dumbbell Hammer Curl, Dumbbell Incline Curl, Dumbbell Lateral Raise and Dumbbell Wrist Curl get a **Step by step** tab. They were yours only until DT passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DT. On your iPhone, after the merge

Use the exercise library, so there is no workout to start or clean up. Each lesson takes about a minute. These are the shorter lessons ([#206](https://github.com/trantelica/chalk-and-iron/pull/206)).

1. [x] (passed, Nate, 1 Jan) Open https://chalkandiron.vercel.app/planner/library/exercises on your iPhone (in the app: **Planner** on Home, then **Library**, then **Exercises**). Type `face pull` in **Search exercises**. On **Cable Face Pull** tap **Details**, then **Show Me**, then **Step by step**, and let it run to the end. **Passes:** it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done the lift.
2. [x] (passed, Nate, 1 Jan) The same for the other two on the cable: **Cable Pallof Press** and **Cable Woodchop**. Both turn around and finish on the other side.
3. [x] (passed, Nate, 1 Jan) The same for the machines: **Pin Machine Hip Abduction**, **Pin Machine Hip Adduction** and **Pin Machine Preacher Curl**.
4. [x] (passed, Nate, 1 Jan) The same for the free weights: **Barbell Reverse Curl**, **Dumbbell Hammer Curl**, **Dumbbell Incline Curl**, **Dumbbell Lateral Raise** and **Dumbbell Wrist Curl**.

Report back "DT passed" and whether to open them to everyone, or say what you saw, on which lift and which step. You can also pass some and not others.

## 88. Ten less common lifts (1 January 2027)

Bodyweight Nordic Curl, Bodyweight Reverse Nordic Curl, Bodyweight Sissy Squat, Bodyweight Dead Bug, Cable Bayesian Curl, Cable Pull-Through, Dumbbell Zottman Curl, Barbell Good Morning, Barbell Seal Row and Dumbbell Single-Leg Romanian Deadlift get **Show Me**, with **Quick look** and **Step by step**. They were yours only until DU passed; then you opened them to everyone. The automatic tests cover the steps, the length, no signal and no scrolling. There is no database change.

### DU. On your iPhone, after the merge

Use the exercise library, so there is no workout to start or clean up. Each lesson takes about a minute.

1. [x] (passed, Nate, 1 Jan) Open https://chalkandiron.vercel.app/planner/library/exercises on your iPhone (in the app: **Planner** on Home, then **Library**, then **Exercises**). Type `nordic` in **Search exercises**. On **Bodyweight Nordic Curl** tap **Details**, then **Show Me**. Watch two reps in **Quick look**, then tap **Step by step** and let it run to the end. **Passes:** it looks like the lift done well, it moves smoothly, the labels are easy to read, and the words make sense to someone who has never done it.
2. [x] (passed, Nate, 1 Jan) The same for the others on the floor: **Bodyweight Reverse Nordic Curl**, **Bodyweight Sissy Squat** and **Bodyweight Dead Bug**.
3. [x] (passed, Nate, 1 Jan) The same on the cable: **Cable Bayesian Curl** and **Cable Pull-Through**.
4. [x] (passed, Nate, 1 Jan) The same with free weights: **Dumbbell Zottman Curl**, **Barbell Good Morning**, **Barbell Seal Row** and **Dumbbell Single-Leg Romanian Deadlift**.

Report back "DU passed" and whether to open them to everyone, or say what you saw, on which lift and in which part. You can also pass some and not others.
