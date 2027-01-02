# Form demos: how they will be built into the app

The plan, agreed by Nate on 28 December 2026. What is built so far is in `docs/NEXT.md`, not here.

**The goal:** tap an exercise, see an animated figure do it with correct form, see which muscles work, and read a few short cues. No AI runs inside the app (spec rule 1).

**The rule that shapes everything:** a lift shows a demo only after that lift has passed its own adversarial review. If it hasn't, the app says there is no demo yet. It never guesses.

## 1. Decided (Nate, 28 December 2026)

| # | Question | Decision | What it means |
|---|---|---|---|
| 1 | Who must check a lift before friends see it? | The adversarial AI review, then Nate's own look. No human coach | A lift opens to friends once Nate is happy with it. No qualified person will have checked it |
| 2 | What does an exercise with no demo show? | Its main muscle group, the person's own note, the words "No form demo yet", and an **Ask for a demo** button | Nobody sees unreviewed form. Some exercises will have no demo for a long time |
| 3 | Which lifts come first? | The 3 already made, then the other 39 of the 42 core lifts at the top of the starter library | Covers 24 of the 27 movement families early |
| 4 | Do we commit to all 227 lifts now? | No. Stop after the 42, look at real use, then decide on the other 185 | The work can stop with something complete |
| 5 | Is there a disclaimer? | Yes: one small, light line on the Show Me screen saying a person may want to consult a trainer | Wording in Section 4 |
| 6 | Which lifts get a step-by-step lesson, and when? | Back squat, bench press, deadlift and overhead press, after demos open to friends. Next (30 Dec): barbell hip thrust, dumbbell bench press and dumbbell Bulgarian split squat. Then (31 Dec): barbell Romanian deadlift, dumbbell shoulder press and angled leg press; then barbell bent-over row, kettlebell swing and pull-up; then dumbbell incline press, dip and cable lat pulldown; then barbell close-grip bench press, dumbbell skull crusher and hanging knee raise. Since 1 Jan: every lift with a demo | Section 7, "Guided lessons" |

## 2. What we have to work with

- **227 lifts** in the starter library, which sort into **27 movement families** (Section 8). The 13 cardio exercises get no demo.
- **3 sample lifts** (squat, one-arm row, lat pulldown), each through the adversarial review in Section 4. They have not been tried on an iPhone.
- **A drawing method that suits the app.** The figure is drawn live, not filmed. The figure and all three lifts come to about 10 KB. The app already includes the 3D drawing library it needs, for one of the finished-workout screens. Filmed clips of the samples were 0.9 to 1.7 MB each, so 227 would be roughly 200 to 400 MB, each from one fixed angle.
- **One gap.** An exercise in someone's library has no link back to the starter list. People can rename exercises, so the app needs a safe way to know which demo belongs to which exercise (Section 5).

## 3. The path every lift takes

Every lift goes through these gates in order.

| Gate | What happens | Passes when |
|---|---|---|
| 1. Brief | The builder writes down the setup, joint positions, range, tempo, muscles and cues, with sources for any safety or muscle claim | Every claim has a source or is marked as judgment |
| 2. Draw | The lift is drawn using its family's shared base | It plays from every view |
| 3. Measure | Automatic checks: limb lengths, joint angles, bar path, wrist tilt, gaps between body and equipment, sudden jumps, a hand or a piece of equipment turning suddenly, and a handle turning, slanting or slipping in the hand | Every number is inside its limit |
| 4. Adversarial review | Section 4 | No Critical or Major point is open |
| 5. Nate's look | Nate says yes to the merge, then sees the lift on his own iPhone. Only he can see it at this point | Nate is happy with it |
| 6. Open to friends | Nate says yes, and the lift opens to everyone in the next merge | Friends can see it |

**One lift, one record.** Each lift has a file in `data/form-reviews/` holding its brief, measurements, every review point and how it was settled, which AI model reviewed it, Nate's yes, and the date. The repository is public, so records hold nothing about the people who use the app.

**A lift starts as a draft.** Nobody can see a draft, so unfinished work can be kept safely. A lift is then shown to the admin (gate 5), and last to everyone (gate 6).

**The app enforces the gates.** An automatic test (`tests/form/records.test.ts`) blocks a merge if a lift has no passing record for gates 1 to 4, or if its motion or words changed after its review. It also blocks opening a lift to friends without Nate's yes on record.

**A change to the shared figure** affects every lift. All of them are measured again, and any lift that moved more than 5 mm anywhere goes back to review.

## 4. The adversarial review, kept for every lift

This is the process that worked on the samples. The reviewer is a different AI from the builder: a review project in Nate's own ChatGPT. A variant such as Smith Machine Bench Press gets its own review and its own verdict. It does not inherit a pass from the barbell version.

1. **Blind standard.** The reviewer writes its own standard for the lift before seeing ours.
2. **Packet.** It gets five moments of the lift in three views, both hands close up at the same five moments and again from the thumb side, the measured numbers, and every word shown on screen.
3. **Attack.** It ranks what is wrong as Critical, Major, Moderate or Minor.
4. **Negotiate.** Each point is accepted, rejected or countered, with reasons. Either side can concede.
5. **Fix and measure again,** in as many rounds as it takes until both sides agree (Nate, 28 Dec).
6. **Video.** It watches a recording of the real screen, because still pictures miss timing faults.
7. **Verdict.** Pass, or held with the reason.

Rules that keep it honest:

- **The builder never passes its own lift.** If the reviewer is unavailable, the lift waits.
- **Stuck on a point?** Nate gets both sides in plain words and decides. A lift with an open Critical or Major point is not shown.
- **Planted faults.** Every packet holds two recordings of the lift. Chance decides whether one of them has a deliberate fault, which one, what kind and in which rep; some pairs are the same on purpose. The reviewer is not told that faults are planted. If it misses one, that round's video verdict doesn't count. If chance puts no fault in any round's pair, film new pairs until one has a fault, and send that one too.
- **Three lifts to a chat,** from one family where possible, and a brand-new chat for every batch (Nate, 28 Dec).
- **It is an AI review.** The app and the records never call it coach approval. The Show Me screen carries one small, light line (Nate, 28 Dec). Suggested wording: "A general guide. Not sure about your form? A qualified trainer can help." It says "trainer" because "coach" in this app means the person's own AI coach.
- **Nate's part:** the review runs in his ChatGPT through his Chrome, so it needs his yes and his sign-in, and uses his ChatGPT allowance. Nothing about the app's users is ever sent.

## 5. "New" exercises

### How an exercise gets its demo

Simplified by Nate, 29 Dec: "the demo request should be attached to the specific exercise and not a separate search experience". The earlier plan, where the app suggested likely lifts and the person picked one, is dropped.

1. **Same name: the demo plays.** The exercise's name must be the demo's name. Capitals and extra spaces don't matter.
2. **Any other name: no demo yet,** and an **Ask for a demo** button on that exercise. There is nothing to search and nothing to choose.
3. **A demo made from a request goes to the exercise it was asked for.** The lift is filed under the name the request carries, so it shows on that exercise by itself. If the request turns out to be a lift we already have under another name, that demo is given the requested name as well, after Nate confirms it is the same lift. (The code for a second name is written when the first such request comes.)

### Each case

| Case | What happens |
|---|---|
| Added by hand, or by a coach's accepted card | The rules above |
| Created by a swap during a workout | Same. The app never interrupts the workout about it |
| A starter exercise someone renamed | The new name has no demo until one is asked for. Changing the name back brings the demo back |
| A variation, such as a paused bench or sumo deadlift | It is a different lift, so no demo until it has its own |
| A movement we don't have, such as a Turkish get-up | No demo. The person can ask for one |
| A new exercise added to the starter library later | It may ship without a demo and joins the queue |
| Cardio | No Show Me button |
| A fault is found in a released demo | It is withdrawn in the next release and goes back to gate 1. A phone that is offline may show the old one until it reconnects |

### Ask for a demo: a card in the admin's inbox

Decided by Nate, 28 Dec: a request shows who asked, their contact info, and the exact exercise and equipment, and arrives as a card in an inbox, like a coach's card in Input from Coach.

**Asking.** On an exercise with no demo, the person taps **Ask for a demo**. The request belongs to that exercise. The screen says their name and email go with the request. One request per exercise; the exercise then says "You asked for this demo" with the date.

**The card.** Requests are listed at the top of the Admin page, newest first:

> **Landmine Press**
> Barbell · Shoulders · added by their coach
> Asked by Sam Lee, sam@example.com, 28 Dec
> **Make it** · **Decline**

- "Added by" says where the exercise came from: the starter library, the person, a swap or their coach.
- If several people ask for the same lift with the same equipment, one card lists all of them.
- **Put back** on the to-make list undoes a mistaken **Make it**.
- The Admin link on Home shows how many cards are waiting, and the admin's phone gets a notification, as with a coach's card.

**Deciding.**

| Card | What the person sees on the exercise |
|---|---|
| Waiting | "You asked for this demo" with the date |
| **Make it** | "This demo is being made" |
| **Decline**, with an optional one-line reason | "No demo is planned for this one", and the reason |
| Ready (set by the app when the demo opens to friends) | The demo plays on that exercise. Anyone else with an exercise of the same name gets it too, including ones added long before |

**Make it does not draw the lift.** The app has no AI. It puts the lift on the to-make list, and **Copy list** gives Nate the lifts, without names, to paste into a building session. The lift then goes through the same gates as any other.

The user's own AI coach can never create or approve a demo, or send a request.

## 6. Protecting what people already have

- **Finding a demo needs no database change.** It is worked out from the name when Show Me is opened, so existing exercises work and nothing saved is touched.
- **Requests have one small table of their own.** It only adds; no existing row changed.
- **Offline:** a demo opened before works with no signal. One never opened says it needs a connection.
- **Colors** come from the theme, so the figure fits all three skins. With Reduce Motion on, it stays still and the person steps through it.
- **The workout screen already fills one phone screen.** The Show Me button takes the place of +0:15 and Skip rest beside the dial (Nate, 28 Dec), so it costs no height. The rest timer keeps running while Show Me is open.

## 7. Stages

One at a time. Each ends with its tests passing and Nate's yes.

| Stage | What gets built | Done when |
|---|---|---|
| 1. Foundation | The figure, the measuring checks, the review records and the release block, with the 3 sample lifts moved in and checked again | A lift with no passing record cannot ship |
| 2. The Show Me screen | The button and screen on the phone and in the planner, visible only to Nate | It runs smoothly on Nate's iPhone, online and offline |
| 3. New exercises | **Ask for a demo** and the admin's request cards (database change). Suggesting likely matches was dropped (Nate, 29 Dec) | Every case in Section 5 passes a test, including on exercises saved before this change |
| 4. Core lifts, opened to friends | All 42 open together (Nate, 29 Dec; the plan had been the 3 samples first) | Each has a passing record and Nate's yes |
| 5. Decide what's next | The other 185, by request and real use. The first ten (Nate, 1 Jan): less common lifts that are easy to get wrong, each with its demo and its lesson together (order, item 15). 175 are left | Nate's call |
| 6. Guided lessons | A **Step by step** tab in Show Me for four barbell lifts (below). It follows stage 4 and does not wait for stage 5 | Each lesson has a passing record and Nate's yes, and someone new to squats has tried the first one |

**Drawing the 39 may start early** (Nate, 28 Dec): once stage 1 is merged, and only when Nate says go, a separate session draws and reviews them while stages 2 and 3 are built. Nothing opens to friends any sooner: gates 5 and 6 still need the Show Me screen and Nate's yes.

After stage 1 and the first batch of stage 4, we will know how long a lift really takes. No date is promised for the rest before then.

**Models:** the figure, the checks, the database work, drawing lifts and running their reviews on Opus at high effort; ordinary screens on Sonnet at medium (`docs/MODEL_AND_EFFORT.md`).

**Biggest risks**

- **Machines.** 48 of the 227 lifts use pin or plate-loaded machines, which differ by brand. Those demos can show the movement and body position, not the exact machine.
- **One body.** The figure has one build. Cues must say what changes for different people.
- **Agreement is not proof.** Two AIs can share a mistake, and no qualified person checks the lifts (decision 1). What guards against it: sources for safety and muscle claims, measured limits, planted faults, Nate's look, and withdrawing a lift quickly if a fault turns up.

### Guided lessons (stage 6)

Agreed by Nate, 28 December 2026. The plan came from a sample made outside the app: a guided back squat that passed the adversarial review in three rounds.

**What it is.** A second tab in Show Me that teaches the lift one step at a time, with pointers on the figure and a common mistake shown wrong, then right.

- **Two tabs, only for a lift that has a lesson.** **Quick look** is the Show Me screen as it is, and it opens first. **Step by step** is the lesson. A lift with no lesson shows no tabs and looks as it does now.
- **Quick look is the short reminder.** No separate short lesson is made.
- **No scrolling in the lesson,** with the return button, the rest countdown and the tabs showing. On a mock-up at 393 x 759 the figure had about 400 px of height; at 375 x 553, 220 px; at 320 x 480, 125 px.
- **At most 90 seconds, with no least** (Nate, 29 Dec and 1 Jan; the first one ran 118, and a least of 60 invited filler). A step takes at least 5 seconds, and has two or three sentences and at most 2.8 words for every second they are on screen. The lesson's checks hold it to these.
- **Every step earns its place** (Nate, 1 Jan). No number of steps to reach. Keep what a person could get wrong: where a pulley, pad, seat, hook, safety bar or bench angle goes, a grip or stance special to the lift, where to stop, the common mistake, and a real way out from under a weight. Leave out the obvious: choosing a light weight, sitting down, getting set, picking up and putting down, and getting out when it is only getting in backward. A detail worth keeping from such a step goes into the step beside it. **Your turn** stays: it is the one place the whole rep plays at its real pace, with the breathing.
- **It works around a rest.** Going back to the workout and opening Show Me again returns to the same step. The phone remembers this for that workout only.
- **Offline:** the lesson (about 8 KB) loads when Show Me opens for that lift, so it then works with no signal.
- **Reduce Motion:** the figure stays still and the person steps through.
- **No database change.**

**Which lifts.** At first a lift got a lesson only when getting into it, or safely out of it, is hard to show in one repeating rep. Since 1 Jan every lift with a demo gets one (Nate). The first four: **Barbell Back Squat, Barbell Bench Press, Barbell Deadlift and Barbell Overhead Press.** Nate asked for more on 30 Dec. The next three: **Barbell Hip Thrust** (getting under the bar and out again), **Dumbbell Bench Press** (lying back and sitting up with the dumbbells) and **Dumbbell Bulgarian Split Squat** (finding the distance, and getting the back foot on and off the bench). Three more, asked for on 31 Dec: **Barbell Romanian Deadlift** (it starts at the top, so the bar has to get there and back), **Dumbbell Shoulder Press** (getting both dumbbells from the floor to the shoulders and down again) and **Plate-Loaded Machine Angled Leg Press** (the weight is above you, held by two catches). Three more, asked for later on 31 Dec: **Barbell Bent-Over Row** (getting the bar out of the rack, and bending over with it before the first rep), **Kettlebell Swing** (the first swing from the floor and the last one back to it) and **Bodyweight Pull-Up** (getting up to the bar and down from it with a step). The builder then picked by the same rule, when Nate asked for three more the same day: **Dumbbell Incline Press** (getting the dumbbells up and down on a raised bench), **Bodyweight Dip** (getting up between the bars and back to the step) and **Cable Lat Pulldown** (setting the pad, sitting down with the bar and putting it back). Three more, asked for on 31 Dec: **Barbell Close-Grip Bench Press** (the same rack and safety bars as the bench press, and a grip that is easy to get wrong), **Dumbbell Skull Crusher** (lying back and sitting up with the dumbbells, and getting them away from the head when an arm gives out) and **Bodyweight Hanging Knee Raise** (up to the bar and down from it with a step). Three more, asked for on 31 Dec: **Cable Seated Row** (choosing the weight, clipping on the handle, and sliding back with it and forward again), **Dumbbell One-Arm Row** (picking the dumbbell up, getting the knee onto the bench and down again) and **Pin Machine Standing Calf Raise** (setting the pads, and getting under them and out again with the weights resting). Three more, asked for on 31 Dec: **Pin Machine Leg Extension** and **Pin Machine Seated Leg Curl** (lining the knees up with the hinge, and getting in and out with the weights resting) and **Cable Standing Fly** (setting both pulleys alike, and taking and returning two handles one at a time). Three more, asked for on 31 Dec: **Pin Machine Seated Calf Raise** (locking the pad over the thighs, and getting out from under it), **Cable Kneeling Crunch** (clipping on the rope, and kneeling down and standing up with it) and **Cable Overhead Triceps Extension** (turning around under the rope and back again). Three more, asked for on 1 Jan: **Cable Rope Pushdown** (clipping on the rope, and giving the weights back), **Barbell Curl** (taking the bar out of the rack and putting it back) and **Bodyweight Push-Up** (getting into the position and out of it, and making it easier). Then Nate asked for all the rest (1 Jan): **Cable Face Pull, Cable Pallof Press, Cable Woodchop, Pin Machine Hip Abduction, Pin Machine Hip Adduction, Pin Machine Preacher Curl, Barbell Reverse Curl, Dumbbell Hammer Curl, Dumbbell Incline Curl, Dumbbell Lateral Raise and Dumbbell Wrist Curl.** The ten lifts of stage 5 got their lessons with their demos.

**Approval.** A lesson goes through the gates in Section 3 on its own: its own record, review, look by Nate and yes to open it to friends. It never opens to friends before its lift does. The release block (`tests/form/lesson-record.ts`) covers its words, its motion at eight moments in every step, and its pointers. A lesson that isn't approved doesn't hold up the lift's demo.

**Order,** once stage 4 has opened demos to friends:

1. Build the Step by step tab with the squat lesson, open to the admin only. Done; Nate opened it to everyone on 29 Dec, without waiting for step 2.
2. Someone new to squats tries it, and what confuses them is fixed. Done: it works for a new person (Nate, 29 Dec). Only its length had to change.
3. Make the other three lessons, and cut the squat's to 60 to 90 seconds. Done (30 Dec): squat 89 seconds, bench press 87, deadlift 73, overhead press 76, all passed by the review. Step DJ passed and Nate opened the three new ones to everyone the same day.
4. Nate decides whether to make more. He did (30 Dec): hip thrust 89 seconds, dumbbell bench press 89, Bulgarian split squat 87. All three passed the review in three rounds. Step DK passed and Nate opened them to everyone on 31 Dec.
5. Three more, asked for on 31 Dec: Romanian deadlift 88 seconds, dumbbell shoulder press 87, angled leg press 90. All three passed the review in two rounds. Step DL passed and Nate opened them to everyone the same day.
6. Three more, asked for on 31 Dec: bent-over row 90 seconds, kettlebell swing 90, pull-up 88. All three passed the review in two rounds. Step DM passed and Nate opened them to everyone the same day.
7. Three more, asked for on 31 Dec: dumbbell incline press 89 seconds, dip 88, cable lat pulldown 88. All three passed the review in two rounds. Step DN passed and Nate opened them to everyone the same day.
8. Three more, asked for on 31 Dec: close-grip bench press 90 seconds, dumbbell skull crusher 88, hanging knee raise 90. All three passed the review in two rounds. Step DO passed and Nate opened them to everyone the same day.
9. Three more, asked for on 31 Dec: cable seated row 90 seconds, dumbbell one-arm row 90, standing calf raise 89. Two passed the review in two rounds and the one-arm row in three. Step DP passed and Nate opened them to everyone the same day.
10. Three more, asked for on 31 Dec: leg extension 87 seconds, seated leg curl 89, cable fly 85. All three passed the review in three rounds. Step DQ passed and Nate opened them to everyone the same day.
11. Three more, asked for on 31 Dec: seated calf raise 86 seconds, kneeling crunch 86, overhead triceps extension 85. All three passed the review in two rounds. Step DR passed and Nate opened them to everyone the same day.
12. Three more, asked for on 1 Jan: cable rope pushdown 82 seconds, barbell curl 80, push-up 79. All three passed the review, the curl in three rounds and the others in two. Step DS passed and Nate opened them to everyone the same day.
13. All the rest, asked for on 1 Jan: face pull 83 seconds, Pallof press 88, woodchop 89, hip abduction 87, hip adduction 89, preacher curl 90, reverse curl 80, hammer curl 79, incline curl 89, lateral raise 79, wrist curl 77. All eleven passed the review, the wrist curl in three rounds and the others in two. Step DT passed on the shorter versions (item 14) and Nate opened them to everyone on 1 Jan.
14. Shorten all 42 (Nate, 1 Jan): 481 steps became 345, and the lessons run 40 to 89 seconds. The lengths above are from before this. The first cut, to 336 steps, went to the review again; twelve lessons were held, because a cut had taken a way out, a safety line or a movement the next step needed. Nine steps' worth came back, and all 42 passed.
15. Ten less common lifts, demo and lesson together, asked for on 1 Jan: Nordic curl 77 seconds, reverse Nordic curl 72, sissy squat 71, dead bug 68, Bayesian curl 62, pull-through 60, Zottman curl 64, good morning 84, seal row 62, single-leg Romanian deadlift 59. All ten demos and all ten lessons passed the review, in one to three rounds. Step DU passed and Nate opened them to everyone the same day.

**What the sample taught**

- Say "the highlighted muscles", not a color. In the app the main muscles take the person's chosen accent.
- The squat's Quick look never mentioned the rack or the safety bars. A line was added with the lesson, so its words were due a new review.
- Show the equipment: setting the hooks and safety bars, taking the bar out, putting it back, and what to do if you can't stand up. Use an empty bar throughout.
- After the bar is back on the hooks, move the lifter away from it, so it is clear the hooks are holding it.
- Show a mistake where it really happens in the rep, then show the same moment done right, and end on the right one.
- Fade between views that are far apart. Spinning the figure from back to front confuses.
- Show "Mistake" just before the mistake starts, nothing on the way back, and "Correct" only once the figure is right again. Someone may pause at any moment.
- Finish every way out: the lifter ends clear of the bar or the bench, not halfway.
- Where machines differ, say what to check, not which way to turn it.
- Someone who is stuck and someone losing control need different ways out. Show each one.
- When the figure stands still only so that it can be looked at, say so ("Paused to show you"). A held swing or pull otherwise looks like part of the rep.
- Keep "Mistake" up until the wrong movement is over, and let the right one run all the way through. A correct rep that stops at the top and jumps back was marked down in two lessons.
- Anchor every pointer to the body or the equipment. Arrows that float were marked down.
- Show the awkward parts, not only the lift: getting under the bar, testing the safety bars, and getting out of a rep that fails. The sample only said them, and its second review held the lesson for it.
- End one step where the next begins. A rep that finishes only so the step can start over teaches the wrong order, and a figure that has to start somewhere else fades in.
- Never tell someone to adjust their hands, feet or rack while they hold the bar.
- Cutting words can cut a safety cue. After any cut, read the old words against the new.
- What the review put back after the big cut (1 Jan) shows where the line is. Keep: taking a bar out of a rack and putting it back, getting a weight into the hands when the lifter is already in position, a last grip test before the feet leave the box, how to get a pad or a rope off safely, and one step for being done and being stuck together. A short line is enough for: clear floor, closed clip, pin all the way in, thumbs around, and what to do with a rep that cannot be finished.
- Measure the walk too. The sample passed its review by eye with a knee that jumped 2 cm as the walk out began, and a shin that stretched. The lesson's own checks found both.
- Once the hands are off a bar, nothing of the body may press into it. The bench press lesson passed three rounds with the bar 0.9 cm inside the chest on the safety bars, and the head brushing it on the way out and on the way down. The checks now stop this in every barbell lesson.

**Building one.** A lesson is a file in `src/form/lessons/`, made of steps (`src/form/lesson.ts`): words, seconds, a pose for every moment, a view, pointers, and the moment shown when the figure is still. What it takes to walk, lie down, reach and let go is in `src/form/lesson-kit.ts`. The lesson says what may hold its bar (`rests`: hooks, safety bars or the floor), and the checks stop the hands from letting go anywhere else. For a pair of dumbbells it gives the height at which they lie on the floor (`rests.bells`), and `withBells` in the kit puts one in each fist; the checks then follow each dumbbell, its angle in the fist and whether it passes through the body. For a sled on rails it gives where the foot plate is on the catches and on the safety stops (`rests.sled`), and every pose says how far the catches are swung in; the checks then stop the feet from leaving a sled that nothing holds. A pose marked `sat` has the lifter's weight on the floor or a bench, so both feet may move at once. `rests` also takes `ground` (a lifter on the floor, and whether a bar holds the ankles), `post` (something to hold on to) and `behind` (a cable that pulls from behind and stays in the hands). The comments in `src/form/lesson.ts` say what each one allows. The drawing page shows any moment of a lesson with `show=lesson&steps=1,7`. A shown mistake must be large enough to see. Each lesson has three faults of its own for the reviewer to find. `npm run form -- lesson <slug> <folder>` makes the packet for the reviewer: a still of every step, the whole lesson filmed on the real screen, and a pair of recordings that may hold a planted fault (`tests/form/lesson-faults.ts`). `npm run form -- reviewed <slug> <folder>` then files the lesson that was reviewed. Its record is `data/form-reviews/lessons/<slug>.json`.

## 8. The 27 movement families

The lead lift is drawn first, and the rest of the family builds on its drawing.

| Family | Lifts | In the core 42 | Lead lift |
|---|---|---|---|
| Chest press and push-up | 18 | 5 | Barbell Bench Press |
| Biceps curl | 18 | 5 | Barbell Curl |
| Triceps extension | 15 | 3 | Cable Rope Pushdown |
| Hip hinge | 14 | 2 | Barbell Deadlift |
| Row | 13 | 3 | Dumbbell One-Arm Row |
| Lunge, split squat and step-up | 12 | 1 | Dumbbell Bulgarian Split Squat |
| Hip abduction and adduction | 12 | 2 | Pin Machine Hip Adduction |
| Calf raise | 10 | 2 | Pin Machine Standing Calf Raise |
| Overhead press | 9 | 2 | Barbell Overhead Press |
| Reverse fly and rear delt | 9 | 1 | Cable Face Pull |
| Leg curl | 9 | 1 | Pin Machine Seated Leg Curl |
| Pull-up and pulldown | 8 | 2 | Cable Lat Pulldown |
| Lateral raise | 7 | 1 | Dumbbell Lateral Raise |
| Wrist and forearm | 7 | 1 | Dumbbell Wrist Curl |
| Hip thrust and bridge | 7 | 1 | Barbell Hip Thrust |
| Squat | 7 | 1 | Barbell Back Squat |
| Fly | 6 | 1 | Cable Standing Fly |
| Core: crunch and leg raise | 6 | 2 | Cable Kneeling Crunch |
| Core: twist and side bend | 6 | 1 | Cable Woodchop |
| Leg press and sled squat | 6 | 1 | Plate-Loaded Machine Angled Leg Press |
| Core: resist rotation or movement | 5 | 1 | Cable Pallof Press |
| Leg extension | 5 | 1 | Pin Machine Leg Extension |
| Shrug and upright row | 5 | 0 | Dumbbell Shrug |
| Pullover and straight-arm pulldown | 4 | 0 | Cable Straight-Arm Pulldown |
| Dip | 3 | 1 | Bodyweight Dip |
| Swing and jump | 3 | 1 | Kettlebell Swing |
| Sled push and drag | 3 | 0 | Plate-Loaded Machine Sled Push |
| **Total: 27 families** | **227** | **42** | |

**Drawn since the 42** (stage 5, 1 Jan): Bodyweight Nordic Curl, Bodyweight Reverse Nordic Curl, Bodyweight Sissy Squat, Bodyweight Dead Bug, Cable Bayesian Curl, Cable Pull-Through, Dumbbell Zottman Curl, Barbell Good Morning, Barbell Seal Row and Dumbbell Single-Leg Romanian Deadlift. That makes 52 drawn and 175 left.

## 9. Building a lift: the builder's guide

For the agent that draws lifts. The code is listed in `docs/CODE_MAP.md`, "Form demos".

**The tool.** `npm run form -- lab` opens the drawing page; `measure <slug>` prints every number and what is outside its limit; `packet <slug> <folder>` makes the pictures, recordings and numbers for a review in about half a minute, with a recording of the real Show Me screen; `reviewed <slug> <folder>` files what the reviewer saw. The recordings need `ffmpeg`. If Playwright's own browser is not installed, set `FORM_BROWSER` to one that is.

**The steps, for each lift**

1. Write the brief in `data/form-reviews/<slug>.json`: setup, range, tempo, claims with sources, targets and expected contacts. The slug is the starter library name in lower case with hyphens. Do this before drawing.
2. Write `src/form/lifts/<slug>.ts`, starting from its family's lead lift, and add it to `src/form/lifts/index.ts` as a `draft`.
3. Run `measure` until every number is inside its limit. Then look at the sheet, the hands and feet, and the map. The packet's `marks.png` shows the far end from the side and from directly above, with the joints and the drawing's own landmarks named: use it to prove where a bar touches. Look at every foot and hand on purpose: the sample row passed four rounds with a foot on backwards, and only the gap check found it.
4. Review it as Section 4 says: the blind standard first, then the packet. The packet holds `recording-A.mp4` and `recording-B.mp4`, and one of them has the planted fault. Ask the reviewer to compare them rep by rep, and do not hint. `do-not-send.txt` says which one it is; never send that file or `fingerprint.json`. `screen.mp4` is the real screen, at true speed.
5. When the reviewer has judged the final packet, run `reviewed` on that packet, fill in the record, and change `draft` to `admin`. If anything changes after that, it needs a new packet and a new verdict.

**Words the reviewer has asked for** (28 Dec), so write them in from the start:

- A lift done one side at a time ends with "Finish your reps, then switch sides."
- Every pull or press says where to stop, by something the person can see or feel, such as "when your elbow is about level with your back".
- No rep ends at a feeling of stretch. It ends at a position, such as "until your arm is straight".
- The setup names every hand, knee and foot that rests on something, and which way the palms face.
- The caption at a held position is "Hold" and its cue is "Keep breathing". Never "Pause", which is the name of a button, and nothing that could be read as holding the breath.
- A bar over the body: the set up starts with a trained spotter, or safety bars that are tested, not just set to a height. The words say where the bar comes down, "never toward your neck", and end with setting it back on both hooks.
- Every press or pull says where the elbows point.
- The last step says how to finish the set safely: back on the hooks, or how to sit up with dumbbells.
- A check on posture says from which side to look, and at which moment, if it is only true there.
- The common mistake ends with stopping for pain: "pain", never "sharp pain". Stop comes first; a lighter try comes later.
- The setup says how to pick the weight up, to start light, and to check what can come loose: collars tight, thumbs wrapped, the clip closed, the pin pushed all the way in with the weights resting.
- The last step says how to put it down: let the weights rest, then let go. Stop before the grip gives out.
- "Nearly straight" when it isn't straight. No absolutes ("only your forearms move"), and no claim about a muscle that isn't in the sources.
- A bodyweight lift gives an easier version for someone who can't do one rep.

**Rules**

- A target, contact or exception that lets a lift pass needs a reason a reader can check. Never loosen a limit only to get a pass.
- The figure can twist at the waist (the woodchop) but not bend sideways. Add to the shared figure so that existing lifts do not move, then run all of `tests/form`.
- What must touch must touch for the whole rep. `measure` prints the closest and the widest each contact gets ("never more than"): read the second number too.
- On a machine the weights must be seen to rise.
- Extras a lift may have (`src/form/lift.ts`): `note`, a line under the name; `mapNote`, a line under the muscle map; `oneLeg` and `sideHip`, for the map; a view of its own, such as Close-up or Catches.
- Several batches can be under review at the same time, each in its own chat and tab. They need Nate's yes and his sign-in.
- **All at once** (Nate, 28 Dec, after batch 1): batches 2 to 13 were drawn and reviewed without stopping, in one pull request. Nate approves them in one sitting, lift by lift, before the merge.

**Lying on a bench.** `src/form/bench.ts` has the lying body, the bench, the rack and the press. A new flat press is one line of numbers; an incline press needs the bench and the body tilted there first.

**What batch 1 taught** (28 Dec):

- Before drawing, check that the reviewer's numbers can all be true at once on this figure (upper arm 30 cm, elbow to grip 32 cm). It withdrew one when shown the sum.
- Name the landmark a bar must touch (the end of the breastbone), and measure from it. The close-grip bar first landed 3 cm too low, which our own checks had allowed.
- A step holds 340 characters. Write the safety line first, then fit the rest.
- The planted fault was always the same one, in the third rep at the same second, and the reviewer was told about it after round 1, so rounds 2 and 3 were an easier test. Since batch 2 chance varies it, and the reviewer is told nothing.
- It took about half an hour, three review rounds and 4 messages to the reviewer. Claude's 5-hour allowance went from 4% to about 12%, the weekly one from 26% to 27%. ChatGPT does not show its own.
- One message takes 20 files. For three lifts, join the numbers into one file and the marks into one picture.

**What batches 2 to 13 taught** (28 Dec):

- Agree on the words first: many of the reviewer's points were about words, and the same few came back in every batch. They are now in the list above.
- Our gap check had two holes, both fixed. It showed only the closest a contact gets, so a foot could float above a bench for most of a rep. And it did not follow a piece that moves inside a larger part, such as the foot plate of a leg press.
- A verdict of Pass can come with Moderate points. Fix them anyway when the fix is small, and send that lift once more.
- A shared part saves the most time on machines and cables: `cables.ts`, `sit.ts`, `thighs.ts`, `hinge.ts`, `stand.ts`, `hanging.ts` and `calves.ts`.
- In a long chat the reviewer may no longer see its own standard from the start. The record says so where that happened (batches 3, 4, 9 and 12).

**What Nate's first sitting taught** (29 Dec): he sent back six lifts and noted three more.

- The barbell curl and the reverse curl swapped grips halfway up, in one frame, and the dumbbells of the hammer curl turned in the hands. The measurements and the reviewer had both passed them. The hand pictures showed only the start and the end, where both grips looked right, and no check followed the hand between them.
- `measure` now checks five more things on every lift: how fast each hand and each piece of equipment turns ("sudden turn"), a held handle turning in the hand, lying across the fist at a slant, or leaving the hand, and a hand closed on nothing. Each has a planted fault in `tests/form/measure.test.ts`. The hand pictures now show both hands at five moments.
- Run on all 42 lifts, the checks also found handles lying across the fist at a slant in Cable Pallof Press, Cable Woodchop and Pin Machine Standing Calf Raise. Those were redrawn and reviewed again too. The six lifts already in the app passed.
- In a curl, give the direction the hand travels, square to the forearm (`curling` in `stand.ts`), not a fixed direction in the room. A fixed one flips when the forearm passes it.
- Ask what the lift should feel like, not only whether it is safe. The hip thrust measured fine, but the chest and head did the moving instead of the hips.
- Words must name the exact place to stop. "Near your knees" makes people stop short. The reviewer adds the other half: say when to stop sooner too, before something goes wrong and not after.
- A rack drawn into a repeating rep hides the lifter. The words cover getting the bar out and back.
- The numbers sent to the reviewer now name each contact that is allowed and its limit, so it does not have to take the builder's word for it.

**What Nate's second look taught** (29 Dec): he approved all but one, and sent the barbell curl back because the thumbs were on the wrong side of the hands.

- Each arm was carrying the other arm's hand. The palms faced the right way and the bar sat right, so every check passed, and the reviewer passed it too. The same fault was in Cable Kneeling Crunch, which Nate had approved.
- A hand is now made for its arm (`Hand` in `gear.ts`) and can never be drawn as the other one. `measure` checks both hands at every depth on every lift ("each arm's own hand", limit 0): the thumb is where that arm's thumb belongs, and the palm faces the way the recipe asks.
- The hand pictures now add each hand up close from its thumb side, with the rest of the body left out. From the outside, a wrong hand looks right.
- Ask the reviewer about the left and the right hand separately: where the thumb, the palm, the knuckles and the back of the hand are, and whether it is truly that arm's hand.
- The reviewer also asked whether the crunch's knees touch the mat. They were 1.2 cm above it. The checks look for what presses too far, not for what should touch and does not, so look at whatever carries the body.

**What the ten less common lifts taught** (1 Jan):

- Ten lifts and ten lessons went through the review the same day, in four chats, two at a time in a message. The first draft of the words was the main cause of second rounds: say where to stop, in something the person can feel, in every lesson.
- Whatever lies or kneels on a mat has to touch it. The reviewer found feet, a head and a lower back hovering 1 to 6 cm above it, and the checks had passed them all. Look at every contact up close, and ask for each one in the numbers.
- A dumbbell or a hand that only just clears the body at one moment needs the map and the numbers, not the eye: the Zottman curl's were 3 mm inside the thigh.
- For a lift where the hands turn, set the dumbbells by the back of the hand as well as the thumb (`pair` with `firm`). By the thumb alone they spin when the hand passes palm up.
- Show the way out to its end: a foot clear of the anchor, both feet on the floor, the dumbbells set down. Four of the ten lessons were marked down for stopping before that.
- Kneeling, and a bar on the upper back, now have files of their own: `src/form/kneel.ts` and `src/form/back-rack.ts`.

**The 39 lifts in 13 batches**

| Batch | Lifts |
|---|---|
| 1 (passed, 28 Dec) | Barbell Bench Press, Dumbbell Bench Press, Barbell Close-Grip Bench Press |
| 2 (passed, 28 Dec) | Dumbbell Incline Press, Bodyweight Push-Up, Cable Standing Fly |
| 3 (passed, 28 Dec) | Barbell Bent-Over Row, Cable Seated Row, Cable Face Pull |
| 4 (passed, 28 Dec) | Barbell Deadlift, Barbell Romanian Deadlift, Kettlebell Swing |
| 5 (passed, 28 Dec) | Barbell Overhead Press, Dumbbell Shoulder Press, Dumbbell Lateral Raise |
| 6 (passed, 28 Dec) | Barbell Curl, Dumbbell Hammer Curl, Barbell Reverse Curl |
| 7 (passed, 28 Dec) | Dumbbell Incline Curl, Pin Machine Preacher Curl, Dumbbell Wrist Curl |
| 8 (passed, 28 Dec) | Cable Rope Pushdown, Cable Overhead Triceps Extension, Dumbbell Skull Crusher |
| 9 (passed, 28 Dec) | Bodyweight Pull-Up, Bodyweight Dip, Bodyweight Hanging Knee Raise |
| 10 (passed, 28 Dec) | Cable Kneeling Crunch, Cable Pallof Press, Cable Woodchop |
| 11 (passed, 28 Dec) | Dumbbell Bulgarian Split Squat, Barbell Hip Thrust, Plate-Loaded Machine Angled Leg Press |
| 12 (passed, 28 Dec) | Pin Machine Leg Extension, Pin Machine Seated Leg Curl, Pin Machine Hip Adduction |
| 13 (passed, 28 Dec) | Pin Machine Hip Abduction, Pin Machine Standing Calf Raise, Pin Machine Seated Calf Raise |
