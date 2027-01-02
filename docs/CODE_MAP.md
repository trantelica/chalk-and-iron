# Code map

Where each part of the code lives, one line each. Made from the file tree on 22 December 2026; if you add, move or rename a part, change its line here in the same pull request. How the parts work is in `docs/TECHNICAL_DESIGN.md`; what they must do is in `docs/SPEC.md`.

## The phone app (`/app`)

- Home: `src/app/app/page.tsx`, with its buttons in `src/app/app/home-actions.tsx`; its Start today panel is `src/components/start-campaign.tsx`, which starts a campaign through `src/lib/campaign-start.ts`, the routine the planner's Start uses too.
- The tour and tips on screen: the card `src/components/intro-card.tsx` (with `ComputerAddress`: the address, Copy, Share), and one file per place: `intro-home.tsx` (Home), `intro-workout.tsx` (the workout screen), `intro-planner.tsx` (the planner's shell), and `getting-started.tsx` (Settings > Getting started). Controls they point at carry a `data-intro` mark. Tests: `tests/browser/intro.spec.ts`.
- Workout (the active workout, dial, tray, supersets, swap, finish): `src/app/app/workout/workout-app.tsx`, opened by `src/app/app/workout/page.tsx`; celebrations in `src/app/app/workout/celebrations.tsx`; the finished-workout summary in `src/app/app/workout/summary/` (`summary.tsx` is the screen, `kit.ts` what each summary draws with, `scenes.ts` the list, and one file for each of the nine), its numbers and random pick in `src/rules/summary.ts`, its styles in `src/styles/summary.css`, and its unit toggle's test in `tests/browser/summary-unit.spec.ts`.
- Cardio: `src/app/app/cardio/`. Coach (Input from Coach and the coach link): `src/app/app/coach/`. Settings: `src/app/app/settings/`.
- Loading and error screens: a `loading.tsx` beside each page, `src/app/app/error.tsx`, and the shared pieces in `src/components/loading-screens.tsx` and `src/components/route-error.tsx`.
- First visit and sign-in: `src/app/register/` (with `add-to-home/`), `src/app/signin/`, `src/app/reset/`, `src/app/oauth/consent/` (the coach's Allow and Deny page).

## The planner (`/planner`)

- Screens: `src/app/planner/(shell)/`, one folder each for `active`, `plan`, `history`, `library` (`exercises`, `workouts`, `campaigns`), `vocabulary`, `profile`, `proposals` (Input from Coach), `coach-setup` and `settings`; the frame and menu are `shell.tsx` and `layout.tsx` there. Deleting a workout from History: `src/lib/delete-workout.ts` (tests: `tests/supabase/delete-workout.test.ts`, `tests/browser/delete-workout.spec.ts`).
- Account (delete) and Admin (invites, resets): `src/app/planner/account/` and `src/app/planner/admin/` (`links-list.ts` picks which links show before Show older links). Its usage figures: `src/rules/usage.ts`; noting a use: `src/components/record-use.tsx`.
- Shared planner pieces (exercise panel, editable cells, data loading): the files directly in `src/app/planner/`. The exercise search box every planner exercise choice uses: `src/app/planner/exercise-picker.tsx` (a combobox; its list is drawn on the page itself), with its search and labels in `src/rules/exercise-search.ts`. Tests: `tests/rules/exercise-search.test.ts`, `tests/browser/exercise-picker.spec.ts`.
- Which lists the planner reads again after an edit: `src/lib/planner-reads.ts`, used by `src/app/planner/planner-data.tsx`. A new edit names its lists in `reload([...])`; anything the database changes along with a list goes in `ALSO_CHANGES`.
- Shared screen pieces for phone and planner: `src/components/` (among them `exercise-graph.tsx`, the one exercise graph the phone's Stats and the planner's exercise panel both draw).

## Rules

- The rules the app must never break, as pure code with no screens or database: `src/rules/` (workout, session, supersets, units, swaps, cardio, notifications, the training day and time zone, campaign runs, coach intake and inbox, the Get set up steps, the feature introduction's tour and tips in `intro.ts`, and `sync.ts` for what the phone sends). Their tests are `tests/rules/`.

## Form demos

The plan, the gates and the builder's guide: `docs/FORM_DEMOS.md`. How the screen works: design Section 18.

- The figure: `src/form/figure.ts` (joints and bones, pure math), `body.ts` (muscles), `gear.ts` (equipment and hands), `bench.ts` (lying on a flat or tilted bench, the bench, the rack and the presses), `stand.ts` (standing with a bar or dumbbells), `hinge.ts` (bending at the hips), `kneel.ts` (kneeling, and leaning from the knees), `hanging.ts` (hanging from a bar or held up by the arms), `cables.ts` (pulleys, weight stacks, handles and rope), `sit.ts` (seats, seated machines and their handles), `thighs.ts` (the two hip machines), `calves.ts` (a foot over the edge of a step), `rig.ts` (all of it posed, with no screen), `stage.ts` (lamps, camera, drawing, the muscle map). Its colors: `tokens/form.json`.
- What a lift is made of: `src/form/lift.ts`. The lifts, one file each, and who may see them: `src/form/lifts/` (`release` in its `index.ts`).
- The Show Me screen, on the phone and in the planner: `src/components/show-me.tsx`; the muscle names and lit colors: `src/form/labels.ts`.
- Ask for a demo: the button and its answer `src/components/ask-for-demo.tsx`, the admin's cards `src/app/planner/admin/demo-requests.tsx`, the rules `src/rules/demo-requests.ts`, the database `supabase/migrations/20261229000100_demo_requests.sql`.
- Guided lessons (**Step by step**): what a step is made of and where it is seen from `src/form/lesson.ts`; the lessons and who may see them `src/form/lessons/`; the movements they share (walking, lying down, reaching, letting go) `src/form/lesson-kit.ts`; the rack for a bar on the upper back, shared by the back squat and the good morning, `src/form/back-rack.ts`; the mid-thigh rack that the Romanian deadlift, the row and the two barbell curls share `src/form/lesson-rack.ts`; the bench rack and its safety bars, shared by the two barbell bench presses, `src/form/rack-bench.ts`; the step under a fixed bar, shared by the pull-up and the hanging knee raise, `src/form/step-bar.ts`; choosing the weight on a stack with a pin, shared by the machine and cable lessons, `src/form/weight-pin.ts`; setting, getting into and getting out of a leg machine, shared by the leg extension and the seated leg curl, `src/form/leg-machine.ts`; the cable column with a rope, its clip and the peg it waits on, shared by the kneeling crunch, the overhead triceps extension, the rope pushdown and the face pull, `src/form/rope-station.ts`; the same column with one handle, for a lifter who stands side-on, and changing sides, shared by the Pallof press and the woodchop, `src/form/handle-station.ts`; getting in and out of the hip machines and setting their pads `src/form/thigh-station.ts`; picking two dumbbells up from the floor and putting them back `src/form/floor-bells.ts`; the bench whose back goes up, shared by the incline press and the incline curl, `src/form/tilt-bench.ts`; the player `src/components/lesson.tsx`; starting the 3D figure, shared with Quick look, `src/components/form-stage.ts`.
- The review records, one for each lift: `data/form-reviews/`; the drawing as it was reviewed: `data/form-reviews/motion/`; the lessons' own: `data/form-reviews/lessons/`.
- The measuring checks, limits and release block: `tests/form/` (`measure.ts`, `record.ts`, `fingerprint.ts`, `lesson-record.ts` and their tests). The builder's tool: `scripts/form.mjs`; its drawing page: `tests/form/lab/` (`show=lesson` draws every step of a lesson side by side).

## Server

- There are no Next.js "server actions". Pages load their data on the server (`src/lib/supabase/server.ts`) and the screens save from the browser (`src/lib/supabase/browser.ts`), kept safe by the database's per-user rules and its functions, which are in the migrations.
- Server-only code: `src/server/` (accounts, notifications and push, today's workout, the admin client); the web addresses the server answers: `src/app/api/` (`register`, `reset`, `admin/`, `rest-due`, `notify-due`, `connector/metadata`).
- Supabase clients and settings: `src/lib/supabase/`.

## Offline and the service worker

- The service worker: `public/sw.js` (notifications, the kept copy of phone pages, the 2.5 second wait, Home from its kept copy at once). Home's update after that: `src/lib/home-copy.ts` and `src/components/home-update.tsx`. Only a page carrying the marker drawn by `src/components/page-ready.tsx` is kept. Tests: `tests/service-worker.test.ts` and `tests/browser/offline.spec.ts`, `tests/browser/slow-connection.spec.ts`, `tests/browser/kept-pages.spec.ts`.
- The outbox (what the phone has logged but not yet sent): `src/lib/outbox.ts`. The phone's own saved copy of an account's data: `src/lib/phone-store.ts`. What gets sent, and how a clash is settled: `src/rules/sync.ts`.
- The feature introduction's data: reading the facts and recording marks, `src/lib/intro.ts`; on the phone (marks through the outbox, the phone's own copy of the facts), `src/lib/intro-phone.ts` (design Section 14).

## The coach connector (`/mcp`)

- The address: `src/app/mcp/route.ts`; everything behind it is `src/server/connector/`: `mcp.ts` (the protocol), `auth.ts` and `token.ts` (sign-in), `limits.ts`, `calls.ts` (the call log), `repeat.ts` (the repeat guard), `descriptions.ts` (what each tool tells the coach), and the tools in `read.ts`, `tools-*.ts` and `propose.ts`.
- The coach guides the coach reads with `get_guide`: `src/server/connector/guides/*.md`, loaded by `guides.ts`.
- The instructions a user pastes: `docs/COACH_INSTRUCTIONS.md`, mirrored by `src/lib/coach-instructions.ts`; the version and "what you can ask" list are in `src/lib/coach-guide.ts`.
- The coach eval scenarios: `tests/coach-evals/`; the account reset for them: `scripts/coach-eval-reset.mjs` and `.github/workflows/coach-eval-reset.yml`.

## Database

- Migrations, in name order, the only way the database changes: `supabase/migrations/` (see "The live database" in `AGENTS.md`).
- The starter library and vocabulary every new account is given: `data/starter-library.json` (its page, `docs/STARTER_LIBRARY.md`, is made from it by `scripts/build-starter-library-doc.mjs`).

## Look and feel

- Colors, fonts and backgrounds come only from `tokens/` (built into CSS by `scripts/build-tokens.mjs`) and `src/styles/globals.css`; `src/rules/look.ts` and `src/lib/look.ts` apply them. Pictures are in `public/` (`backgrounds/`, `add-to-home/`, `coach-setup/`, `icons/`, all WebP except the icons).

## Tests

- Unit tests (no accounts needed, `npm test`): `tests/rules/` (`campaign-dates-agree.test.ts` holds the three campaign-date calculations to the same answers), `tests/connector/`, `tests/*.test.ts`.
- Database tests on a local in-memory Postgres (also in `npm test`): `tests/db/`.
- Database and account tests on Supabase's own local version (`npm run test:supabase`): `tests/supabase/`.
- Browser tests in a test browser (`npm run test:browser`): `tests/browser/`.
- Whether the live database has every migration, asked from outside: `npm run live-check` (`scripts/live-check.mjs`).
- Automatic checks that run before the unit tests: `scripts/check-no-hardcoded-style.mjs`, `scripts/check-no-llm.mjs`; after the build: `scripts/check-guides-traced.mjs`. The order is in `.github/workflows/test.yml`.
