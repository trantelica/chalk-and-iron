# Form demos: how they will be built into the app

The plan, agreed by Nate on 28 December 2026, except the details of **Ask for a demo** (Section 5), which he confirms before stage 3. What is built so far is in `docs/NEXT.md`, not here.

**The goal:** tap an exercise, see an animated figure do it with correct form, see which muscles work, and read a few short cues. No AI runs inside the app (spec rule 1).

**The rule that shapes everything:** a lift shows a demo only after that lift has passed its own adversarial review. If it hasn't, the app says there is no demo yet. It never guesses.

## 1. Decided (Nate, 28 December 2026)

| # | Question | Decision | What it means |
|---|---|---|---|
| 1 | Who must check a lift before friends see it? | The adversarial AI review, then Nate's own look. No human coach | A lift opens to friends once Nate is happy with it. No qualified person will have checked it |
| 2 | What does an exercise with no demo show? | Its main muscle group, the person's own note, the words "No form demo yet", and an **Ask for a demo** button | Nobody sees unreviewed form. Some exercises will have no demo for a long time |
| 3 | Which lifts come first? | The 3 already made, then the other 39 of the 42 core lifts at the top of the starter library | Covers 24 of the 27 movement families early |
| 4 | Do we commit to all 227 lifts now? | No. Stop after the 42, look at real use, then decide on the other 185 | The work can stop with something complete |
| 5 | Is there a disclaimer? | Yes: one small, light line on the Form screen saying a person may want to consult a trainer | Wording in Section 4 |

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
| 3. Measure | Automatic checks: limb lengths, joint angles, bar path, wrist tilt, gaps between body and equipment, sudden jumps | Every number is inside its limit |
| 4. Adversarial review | Section 4 | No Critical or Major point is open |
| 5. Nate's look | Nate says yes to the merge, then sees the lift on his own iPhone. Only he can see it at this point | Nate is happy with it |
| 6. Open to friends | Nate says yes, and the lift opens to everyone in the next merge | Friends can see it |

**One lift, one record.** Each lift has a file in the repository holding its brief, measurements, every review point and how it was settled, which AI model reviewed it, Nate's yes, and the date. The repository is public, so records hold nothing about the people who use the app.

**The app enforces the gates.** An automatic test blocks a merge if a lift has no passing record for gates 1 to 4, or if its motion or words changed after its review. It also blocks opening a lift to friends without Nate's yes on record.

**A change to the shared figure** affects every lift. All of them are measured again, and any lift that moved more than a small set limit goes back to review.

## 4. The adversarial review, kept for every lift

This is the process that worked on the samples. The reviewer is a different AI from the builder: a review project in Nate's own ChatGPT. A variant such as Smith Machine Bench Press gets its own review and its own verdict. It does not inherit a pass from the barbell version.

1. **Blind standard.** The reviewer writes its own standard for the lift before seeing ours.
2. **Packet.** It gets five moments of the lift in three views, the measured numbers, and every word shown on screen.
3. **Attack.** It ranks what is wrong as Critical, Major, Moderate or Minor.
4. **Negotiate.** Each point is accepted, rejected or countered, with reasons. Either side can concede.
5. **Fix and measure again.** Up to three rounds.
6. **Video.** It watches a recording of the real screen, because still pictures miss timing faults.
7. **Verdict.** Pass, or held with the reason.

Rules that keep it honest:

- **The builder never passes its own lift.** If the reviewer is unavailable, the lift waits.
- **Still disagreeing after three rounds?** Nate gets both sides in plain words and decides. A lift with an open Critical or Major point is not shown.
- **Planted faults.** Each batch includes one recording with a deliberate fault. If the reviewer misses it, that batch's video verdicts don't count. It caught the one planted in the sample.
- **Three lifts to a chat,** from one family where possible. That is the size already tried.
- **It is an AI review.** The app and the records never call it coach approval. The Form screen carries one small, light line (Nate, 28 Dec). Suggested wording: "A general guide. Not sure about your form? A qualified trainer can help." It says "trainer" because "coach" in this app means the person's own AI coach.
- **Nate's part:** the review runs in his ChatGPT through his Chrome, so each batch needs his yes and his sign-in, and uses his ChatGPT allowance. Nothing about the app's users is ever sent.

## 5. "New" exercises

### How the app finds the right demo

1. **Same name: linked automatically.** The app already compares names in a way that ignores word order, capitals, plurals and common short forms. "Seated Cable Row" finds Cable Seated Row, and "Barbell RDL" finds Barbell Romanian Deadlift. If the exercise's equipment disagrees with the demo's, the app asks instead.
2. **Close name: the person chooses.** The app offers up to three likely lifts and **None of these**. Nothing is linked until they tap.
3. **No match: no demo.** The exercise shows what decision 2 (Section 1) says.

The screen always names the lift being shown ("Showing: Barbell Bench Press"), so a wrong link is easy to spot, with **Not this lift?** beside it.

*A small test of this (28 Dec):* 24 made-up names were tried against the 227 lifts. 4 linked automatically, none of them wrongly. 12 more had a true match, and it was in the top three each time. The other 8 had no true match, and none was linked. The names were written by the agent, so real names need checking too.

### Each case

| Case | What happens |
|---|---|
| Added by hand, or by a coach's accepted card | The three steps above |
| Created by a swap during a workout | Same, but the app never interrupts the workout to ask. The question waits until the person opens Form |
| A starter exercise someone renamed | If the new name no longer matches, the app offers likely lifts to choose from |
| Name or equipment changed after a link was chosen | The app asks again |
| A variation, such as a paused bench or sumo deadlift | It is a different lift, so no demo until it has its own. The person can still choose the plain version, and the screen names it |
| A movement we don't have, such as a Turkish get-up | No demo. The person can ask for one |
| A new exercise added to the starter library later | It may ship without a demo and joins the queue |
| Cardio | No Form button |
| A fault is found in a released demo | It is withdrawn in the next release and goes back to gate 1. A phone that is offline may show the old one until it reconnects |

### Ask for a demo, and the Admin page

Nate wants this feature (28 Dec). The details below are proposed; he confirms them before stage 3.

**What the person does.** They tap **Ask for a demo** on an exercise that has none, a starter lift or one of their own. The app first offers any likely match, since that may be all they need. Otherwise it shows exactly what will be sent (the exercise's name, muscle group and equipment), says that the app's admin will see it, and sends it only if they agree. One request per exercise. They can take it back.

**What an admin sees.** A new **Demo requests** list on the Admin page, one line per lift, most asked for first:

| Lift | Asked by | First asked | State | Actions |
|---|---|---|---|---|
| Landmine Press (Shoulders, barbell) | 3 people | 28 Dec | Waiting | Making it, Not planned |

- Requests for the same lift in different words are counted together, using the same name comparison as the links.
- The Admin link on Home shows how many new requests are waiting. No phone notification.
- Every admin sees the list, not only Nate.

**What each state means.**

| State | Set by | What the person sees on the exercise |
|---|---|---|
| Waiting | The app | "You asked for this demo" with the date |
| Making it | An admin | "This demo is being made" |
| Not planned | An admin | "No demo is planned for this one" |
| Ready | The app, when a matching demo opens to friends | The Form button works. Anyone else with a matching exercise gets it too, including ones added long before |

**Admin does not start the work.** The app has no AI, so no button there can make a demo. **Copy requests** gives Nate a ready-to-paste list for a building session, the way Admin already does for invites. The lift then goes through the same gates as any other.

**Privacy.** Admin promises today that an admin sees no one's training data, and the sign-up note says an admin sees only name, email and date joined. A request is the first thing from someone's library an admin could see, so:

- only the three facts above are sent, only when the person taps, and never their note, workouts, weights or history;
- the list shows how many people asked, not who (Nate to confirm). The database does know, because each request is stored under the person's account so they can see its state and take it back;
- the sign-up note, the Admin page's own line and the spec are reworded in the same change, so the promise stays true;
- deleting an account deletes its requests.

The user's own AI coach can help choose a match later (stage 5). It can never create or approve a demo, or send a request.

## 6. Protecting what people already have

- **Automatic links need no database change.** They are worked out from the name when Form is opened, so existing exercises work and nothing saved is touched.
- **A person's choice needs one new table,** separate from the exercise itself. Saving it in the exercise would count as a library edit and could make a waiting coach card out of date. Requests need a second small table. Both only add; no existing row changes. Nate runs the migration before the merge, as usual.
- **Offline:** a demo opened before works with no signal. One never opened says it needs a connection.
- **Colors** come from the theme, so the figure fits all three skins. With Reduce Motion on, it stays still and the person steps through it.
- **The workout screen already fills one phone screen.** Where the Form button goes is a design choice, and Nate will get pictures to choose from. The rest timer keeps running while Form is open.

## 7. Stages

One at a time. Each ends with its tests passing and Nate's yes.

| Stage | What gets built | Done when |
|---|---|---|
| 1. Foundation | The figure, the measuring checks, the review records and the release block, with the 3 sample lifts moved in and checked again | A lift with no passing record cannot ship |
| 2. The Form screen | The button and screen on the phone and in the planner, visible only to Nate | It runs smoothly on Nate's iPhone, online and offline |
| 3. New exercises | Likely matches, saved choices, **Ask for a demo**, the Admin list of requests, the reworded privacy lines (database change) | Every case in Section 5 passes a test, including on exercises saved before this change |
| 4. Core lifts, opened to friends | The 3 sample lifts open first, once Nate is happy with them. Then the other 39 core lifts, three at a time | Each has a passing record and Nate's yes |
| 5. Decide what's next | The other 185 by request and real use, and the user's AI coach helping with matching | Nate's call |

After stage 1 and the first batch of stage 4, we will know how long a lift really takes. No date is promised for the rest before then.

**Models:** the figure, the checks, the database work and reviews on Opus at high effort; ordinary screens on Sonnet at medium. Drawing lifts is a new kind of work, so stage 1 adds a row for it to `docs/MODEL_AND_EFFORT.md`.

**Biggest risks**

- **Machines.** 48 of the 227 lifts use pin or plate-loaded machines, which differ by brand. Those demos can show the movement and body position, not the exact machine.
- **One body.** The figure has one build. Cues must say what changes for different people.
- **Agreement is not proof.** Two AIs can share a mistake, and no qualified person checks the lifts (decision 1). What guards against it: sources for safety and muscle claims, measured limits, planted faults, Nate's look, and withdrawing a lift quickly if a fault turns up.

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
