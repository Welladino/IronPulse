# Implementation Note

## Topic
- planner-fixes: Phase 1 of the training-intelligence work (branch `training-intelligence`).

## Context
- The plan for this work puts better training before new features. Phase 1 fixes the existing planner:
  1. The split was chosen twice: on the Strength track ("Split for the focused weeks", hidden under More options) and again for each phase. Only the track's first split was used, and the presets made up splits the user never picked ("Ease in" always went Full Body → Upper / Lower; "Switch" swapped with Full Body or Upper / Lower). Custom and AI phases stopped at 8.
  2. The routine prompt always said "Start with 1 Rehab & Mobility drill" and "End lifting days with Flexibility/PNF", whatever the rehab track's warm-up or finisher setting, so rehab finishers turned up for people who chose a warm-up.
  3. "Instead of a session" test days overwrote the week's first session and moved nothing, so that week lost a whole session's work (e.g. no push day in a push / pull / legs week).
  4. Apart from "didn't stop part way", nothing checked the AI's routine against the setup.
- The day picker in the track pop-up wrapped onto two rows with uneven widths (long track names).

## Decision
- **One place for splits.** "Splits to use" now sits in the Strength track pop-up, not under More options. `progressionDrafts` takes all chosen splits (`strengthSplitsOf`):
  - Ease in: a 3-week foundation in the most general chosen split, then each other chosen split across 7 weeks, then 2 lighter weeks. With a single focused split the foundation is still Full Body, since that is what "Ease in" means.
  - Switch: three 4-week blocks taking the chosen splits in turn. With one split it keeps the old Full Body (or Upper / Lower) change.
  - Same and Strength block: the first chosen split.
  - The number of phases follows the number of splits. Custom and AI allow up to 12 phases (`MAX_PHASES`).
  - A Custom phase picks only from the chosen splits; one that isn't (an old plan, or an AI phase like "Hotel gym") stays, marked "not on your track".
  - The progression AI is told the chosen splits and to use them unless the request plainly needs something else.
- **Rehab placement.** `placementRules(tracks)` in `ai/prompts/routine.ts` writes the rules into the prompt: each every-session track goes only in its warm-up or finisher, for its minutes; a rehab or yoga track with its own days keeps that work to those days; no rehab or stretching finisher unless one was chosen; with no rehab add-on at all, at most 2 general warm-up drills. The two unconditional lines are gone.
- **Routine check.** New `lib/routineCheck.ts` (`checkRoutine`), run on every AI answer in `requestRoutine`:
  - days on the athlete's training weekdays, none sharing a day, extras beyond the training days removed;
  - movements needing equipment they don't have removed;
  - rehab, mobility, stretching and yoga work on lifting days only in the section an add-on track chose, moved there from the main part, capped at about one movement per 3 minutes (summed when several tracks share a section). Days owned by a rehab or yoga track and movements added by hand are left alone.
  - The build toast says how many changes were made.
- **Test days.** "Instead of a session" now replaces the earliest session of the track with the most sessions that week, and `rebalance` moves that session's first two compound lifts into the same track's other sessions, one set fewer, after their own main lifts, with a note saying where they came from. "A spare day" is unchanged.
- **Day picker.** A 7-column grid with equal widths; the track name under each day is cut with an ellipsis (full name on hover). Days taken by another track have a grey fill, so they read differently from free days.

## Rationale
- Splits are a choice about the athlete; phases are about timing. Keeping the choice on the track and having phases pick from it removes the conflict, and lets presets give as many phases as there are splits.
- The prompt alone wasn't enough before. Checking the answer in code means the setup is always respected, whatever model the user runs.
- Moving lifts (not whole sessions) on test weeks keeps the extra load small, and the test day already counts as work.

## Checks
- `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, `npm run build`, `npm test` (242 pass; new `tests/unit/planFixes.test.ts`).
- `npm run test:ai:routine -- --profile small` (OpenRouter, Gemini 3.8 Flash): before counting minutes across tracks, the checker made 24 changes (the fixture has two every-session warm-up tracks); after, 0 changes. `--profile big` (3 strength, 2 yoga, 1 cardio day, rehab warm-up every session): 6 days a phase, 0 changes. `tests/integration/routine.ts` now prints the changes.
- Not checked in the browser yet: the track pop-up and day picker at 1440×900 and 390×844.

## Impact
- `progressionDrafts(prog, splits)` takes a list (a single string still works).
- Docs: `docs/runbook/04-features/plan.md`, blog post `ai-plan`.
- Existing plans keep their phases until something changes them; presets now give different phases for people whose track lists several splits.

## Follow-Ups
- Phase 2 and 3 of the training-intelligence plan (muscle priorities, exercise data, explanations).
- The routine AI isn't told which weeks are test weeks; the app handles it afterwards. Worth telling it if test weeks need lighter loads.
- Days aren't yet checked against which track owns each weekday (a strength day on the yoga day).

## Follow-up: test days no longer replace a session (2026-12-20)
- **Problem.** "Instead of a session" still dropped a whole session: in a push / pull / legs week the test day took Push's place, and only its first two lifts moved. The brief asked for test days planned within the week without replacing a workout, with the other sessions rebalanced. The demo was also out of date: since the phase change above, its phases start in weeks 1, 5, 8 and 11, but its saved test days and logged result were for week 4.
- **Decision.**
  - The test day always goes on the first weekday with no session, and the "Which day" choice is gone from the Test days pop-up. `TestingPlan.mode` stays in the type for old saves; an old "replace" now behaves the same.
  - Rebalancing: that week, compound main lifts in a pattern a strength test covers (squat test → squats and leg press, press test → bench and overhead presses, hinge test → deadlifts and hip thrusts) do one set fewer, never under 2, with a note on the lift (`lightenForTests`). Test days with no strength tests change nothing.
  - Only when every weekday has a session does the test take one's place, using the earlier `sessionToReplace` and `rebalance`.
  - Demo: the test day plans are keyed to weeks 1, 5, 8 and 11, and the second logged test day is in week 5.
- **Checks.** Typecheck clean, build OK, `npm test` 266 pass (test-day tests rewritten in `planFixes.test.ts` and `bodyAndTests.test.ts`). The demo's week 1 now has Push A, the test day on Tuesday, Pull A and Legs. Bench press, squat, Romanian deadlift and leg press do one set fewer. Not checked in the browser.
- Lifts without a rotation slot are matched to a test by name (leg press counts as a squat, any other press as a press).

## Follow-up: shared days, options per track, DeepSeek for tests (2026-12-20)
- **Two tracks on one day** (user decision: each gets its own session).
  - `weeklySessions()` in `lib/plan.ts` lists the week's sessions, one per own-days track per weekday. On a shared day they're ordered lifting, then cardio, then rehab, then yoga.
  - The routine prompt gets that list with weekday numbers (`sessionsText`). It's told that sessions on a shared day are separate days with the same weekday, each built only for its track and kept short.
  - AI days carry `track`, saved as `RoutineDay.track`.
  - `RoutineRules` now holds `sessions`, replacing `weekdays` and `owner`. `checkDays` matches each day to a session: weekday and track, then weekday, then track, then any free one. It drops days beyond the session count.
  - `backToBack` adds up a shared day's sessions.
  - Blank days are made one per session.
  - The calendar ("D1 + D2") and the Workout page (next undone session today) already handled two sessions a day.
  - Both day pickers say when a day has more than one session.
- **Track pop-up.**
  - "More options" is gone: style, methods and notes always show.
  - Each track type has its own styles and methods (`styleOptionsFor`, `methodOptionsFor`, `stylesOf`, `methodsOf`). Rehab shows "Its body areas come from your injuries" in place of a style.
  - New field: `TrainingTrack.styles`.
  - `trackBrief` sends splits only for strength, plus each track's own style and its fitting methods. The prompt describes each track with `trackStyleText`.
- **AI tests use DeepSeek.**
  - `tests/integration/harness.ts` gives the script only the OpenRouter key. The model is `deepseek/deepseek-v4.1-flash-1214` unless `OPENROUTER_MODEL` is set.
  - Updated `.env.example`, `tests/integration/README.md`, the checks-and-tests runbook page and `CLAUDE.md` to match.
- **Checks:**
  - typecheck clean, build OK, `npm test` 269 pass;
  - new tests cover a weekday shared by three tracks, and two AI days on one weekday;
  - new `--profile shared` fixture: Strength, Cardio and Yoga on Monday, plus Yoga on Saturday.
- **DeepSeek V4.1 Flash, `--profile shared`:**
  - First run: the extra Monday sessions were put on Tuesday, and the check moved them back (8 fixes).
  - After adding the weekday numbers and "do not move one to the next day" to the prompt, it built Mon Strength, Mon Cardio, Mon Yoga, Wed, Fri and Sat Yoga, with 0 fixes. The Monday cardio session followed its "Mixed" style.
  - Not checked in the browser.

### Demo shows a shared day
- The demo now puts Cardio ("Cardio · Easy ride + rows": stationary bike, then rowing efforts, style Mixed) and Yoga ("Yoga · Wind-down": five timed stretches, style Slow holds) on Monday as their own sessions, after Push A. Strength stays on Mon, Wed and Fri; prehab stays an add-on.
- Each demo day carries its `track`. The six weeks of history log all five sessions, with Monday's at 18:00, 19:00 and 20:00. Cardio and yoga are logged as timed sets with no weight, about 20 minutes each.
- Checked: every week shows Mon Push A, Mon Cardio, Mon Yoga, Wed Pull A and Fri Legs, with the test day on Tuesday in test weeks. `npm test` 269 pass, build OK. Not checked in the browser.

### Day numbers, no-gym sessions, clearer reasons
- **One number per training day.** Sessions on the same weekday share a D-number (`dayNumbers`, `dayOffset` replace `sessionOffset`) on the calendar, the Workout page and the Routine step. The calendar square shows "D1" with a coloured strip per session (its track's colour, lime for a test day), and the pop-up's tabs are named after each session.
- **Gym or no gym.** Cardio, yoga and rehab tracks with their own days have a "Where" choice: At the gym or No gym (`TrainingTrack.where`). No gym means bodyweight, bands, and running or cycling outside. It only applies on days without lifting; on a lifting day that session is at the gym, and the pop-up says so. The routine request adds no-gym movements for the AI (through the same picker, so injuries still apply), the prompt marks those sessions "NO GYM", and the check removes anything needing gym equipment.
- **Test days with a full week.** Test days still use the first free weekday. With Strength on Mon, Wed and Fri, Yoga on Tue, Thu and Sat and Cardio on Tue and Sat, that's Sunday. Only a week with all seven days trained falls back to replacing a session and lightening the rest.
- **Reasons.** Bullets show again (the CSS reset had removed them). "Why this plan" is now "How we built your plan", with Show as the main (lime) button; "Why it's here" is now "Why this exercise, and why these numbers". The Tracks grid lists each shared day's sessions in order.
- **Checks:** typecheck clean, build OK, `npm test` 271 pass. New tests: one number per shared day, and a no-gym session losing a rowing machine but keeping running and cycling. The shared AI fixture has Saturday yoga as no gym. Not checked in the browser.

### Per-day choices for cardio and yoga, coverage on the page
- **Gym or no gym per day.** `TrainingTrack.awayDays` replaces the one-for-all `where`. The track pop-up lists each of the track's own days with At the gym / No gym; a day with lifting shows "At the gym: you're lifting that day" instead.
- **No cycling on no-gym days.** `fitsAwayFromGym` now allows bodyweight, bands, running and skipping only (bicycling and skating removed).
- **Own days and part of the other sessions.** Cardio and yoga tracks with their own days have "Also part of your other sessions" (`alsoEverySession`), with When and Minutes. `isAddon()` covers both kinds of add-on; the prompt, `routineCheck`, "How we built your plan" and the Guide's plan text use it. The add-on isn't put in other sessions on the track's own weekdays.
- **Muscle coverage on the page.** No header card: a heading ("Muscles worked in week N"), status tags, and a grid of muscle tiles (one column on phones).
- **Checks:** typecheck clean, build OK, `npm test` 272 pass (new: per-day no-gym with no bikes; own days plus add-on). Not checked in the browser.
- **AI test (`--profile shared`, DeepSeek V4.1 Flash) failed: answer cut off.** OpenRouter sends each call to a different host. The model spent 23,000–35,000 tokens thinking. Today's runs:
  - Google: OK, 21k tokens.
  - Wafer: OK, 59k.
  - Morph: OK, 58k.
  - Pearl Research: broken answer.
  - Doubleword: hit our 60,000 `OPENROUTER_MAX_TOKENS`.
  - SiliconFlow: stopped at 35k, its own limit.

  The test prints "max output 100000", but that's the Gemini setting (`MAX_OUTPUT_TOKENS`); OpenRouter calls send 60,000.
- **Decision (user): one cap.** `OPENROUTER_MAX_TOKENS` is removed; OpenRouter calls send `MAX_OUTPUT_TOKENS` (100,000) as `max_tokens`, like Gemini. Runbook (AI requests, checks and tests, script updates) updated. Changes the 18 Dec choice in `2026-12-18_openrouter-provider_note.md`. A host with a lower limit of its own (SiliconFlow stopped at about 35k) can still cut an answer short. Not run yet.

### Calendar marks, a demo with every combination, plan the day before starting
- **Calendar.** A no-gym day has a dashed blue outline, and its strip is hatched when the day has several sessions. A legend under the grid shows the track colours and "No gym", only when the plan uses them. The day pop-up tags each session "At the gym" or "No gym" (once the plan has a no-gym day) and "+ Yoga finisher" when another track's warm-up or finisher is inside it.
- **Demo.**
  - Monday: Push, Cardio and Yoga sessions.
  - Tuesday: test day in test weeks.
  - Wednesday and Friday: Pull and Legs, each with a 5-minute yoga finisher (Yoga has `alsoEverySession`).
  - Saturday: "Cardio · Run + bodyweight (no gym)" (Cardio days Mon and Sat, `awayDays: [5]`).
  - Sunday: rest.
  - Six weeks of history include the Saturday runs and the finishers (38 workouts).
- **Workout day pop-up.**
  - A **Why** section: one fold per movement with its reasons, the same as the Routine step's.
  - The main button is **Open D1**, which opens the day without starting the clock (`ActiveSession.planning`). The movement list gets move up / down buttons, and swap and add work as usual. **Start session** starts the clock; ticking a set also starts it.
- **Move buttons removed (user, after a look in the browser).** The up / down arrows on each movement while planning are gone, with `moveExercise`; swap and add stay. The order is changed on the Plan page.
- **Checks:** typecheck clean, build OK, `npm test` 273 pass (new: `startClock`). Demo checked with a script: Mon D27 Push + Cardio + Yoga, Wed D28, Fri D29, Sat D30 no gym; week 5 adds the Tuesday test day. Not checked in the browser. No AI test run.

### Session view tidy-up and a demo note
- **Start session** is only the button in the bottom bar; the note at the top of a day opened to plan is gone.
- **Why this exercise, and why these numbers** is in the session's right panel for the current movement (a "Why" tab on phones), when it comes from the planned day.
- **Day pop-up "Why the day is built this way"** is plain text: each movement as a heading with its bullets, like the Plan pop-up, not folds.
- **Demo note:** under the calendar in demo mode, a tip says the calendar is an example and doesn't follow edits to the tracks. Every mix of tracks can't be shown in one demo. The demo data stays as it is.
- **Checks:** typecheck clean, build OK, `npm test` 273 pass. Not checked in the browser.

### Follow-up: offline review fixes
- Keep test days on a separate spare day and keep the existing stabiliser catalogue; no changes to either feature.
- Ease in and Switch use only selected splits. Switch fits all selected splits into 12 weeks. The AI client supports up to 12 phases and the requested number of weekly sessions (including shared weekdays).
- Routine validation matches by track before moving to other free weekdays; rejects missing phases/sessions, mismatched phase weeks or splits, empty sessions and incompatible session work instead of copying a previous phase. No automatic AI retry.
- Rotation respects fine isolation muscle targets, priority muscles, existing stabilisers and no-gym sessions. Unavailable slots are omitted and flagged for rebuild. The signature includes muscle preferences, session weekdays and track settings.
- Volume targets are estimates: reduce baseline targets for lower experience, fewer strength days, non-hypertrophy goals, moderate/severe active injuries and lighter phases. The prompt, coverage and rationale share targets; delivered set counts include phase adjustments. These are conservative heuristics, not individually validated clinical prescriptions.
- Checks: offline unit/security tests, skills import fixture, TypeScript and production build. Live AI generation intentionally not run (user request). Browser and real Google Sheets sync not checked.

### Follow-up: review of the offline fixes (21 Dec)
- **Import loop removed.** The track-day helpers (`trackDays`, `weeklySessions`, `liftingDays`, `hasOwnDays`, `isAddon`, `canBeAway`, `withTrackDays`, `trainingWeekdays`, `SPREAD`, `SESSION_ORDER`) moved from `plan.ts` to a new `lib/schedule.ts` that depends only on types. `rotation.ts` imports from it, so `plan.ts` and `rotation.ts` no longer import each other. `plan.ts` re-exports the names, so components and tests are unchanged.
- **`looksCutShort` removed.** It was no longer called. Its job is now in `routineProblems`: a strength session needs at least 2 main movements, and given the AI's days from before checking, a session that lost more than half its main movements is rejected ("most exercises removed from …").
- **Phase echo no longer rejects a routine.** The earlier check threw when the AI repeated a phase's weeks or split slightly differently. `alignPhases` now lines the AI's phases up with the planned ones by start week (when each planned week has exactly one match), else by position; a missing phase comes back empty and `routineProblems` reports it. The app's own weeks and splits are used.
- **Hip, ankle and foot injuries now filter the library.** `jointsOf` in `exerciseTags.ts` tags squats, lunges, hinges and hip-muscle work with the hip; lower-body jumps, running, calf raises, lunges and step-ups with the ankle; impact work with the foot. Word boundaries keep crunches, wood chops and upper-body plyometrics out. Before, only the hand-picked IronPulse exercises carried these joints, so a severe ankle injury blocked ankle drills but kept box jumps.
- **Yoga copy.** "See the tutorial link for the movement" is gone from the yoga instructions (code and `public/catalogue/yoga-v1.json`): poses have a picture, so the YouTube link never shows for them. Yoga poses have no how-to text since the API descriptions were dropped; open question.
- **Checks:** typecheck clean, build OK, `npm test` 282 pass (new tests for cut-short and emptied sessions, `alignPhases`, and hip/ankle tagging and filtering). No AI test run. Not checked in the browser.

### Follow-up: our own yoga pose steps (21 Dec)
- **Licence check.** The Yoga API repo (alexcumplido/yoga-api) is MIT, but its README doesn't name a source for the pose descriptions and benefits, and a search on one of them found nothing. MIT covers the author's own work; it can't clear text that may have come from elsewhere. Decision: keep the pose names, IDs, categories and pictures, and write our own steps.
- **Steps.** `src/data/yogaSteps.ts` has 2–3 short steps for each of the 47 poses, with safety notes on the harder ones (Crow, Forearm Stand, Handstand, Plow, Shoulder Stand, Wheel, Lotus). `mergeCatalogue` adds them in front of the "Yoga focus" line, for the snapshot, the live-API backup and a cached copy alike, without repeating them on a second merge.
- **Not changed.** Pose names, including two odd ones from the source ("Pigeon (Supta Kapotasana)", "Svsnssana"), stay as they are, since names and IDs are tied to saved plans. The pictures' rights are not checked, same as the gym photos.
- **Checks:** typecheck clean, build OK, `npm test` 283 pass (new: every pose has steps, no stray IDs, focus line last, no tier words). Not checked in the browser.

### Follow-up: our own yoga levels (21 Dec)
- The Yoga API rated 40 of 47 poses "beginner", Handstand, Wheel and the splits among them, and beginners were only kept from "expert" movements. `YOGA_LEVELS` in `src/data/yogaSteps.ts` sets 5 poses to expert and 14 to intermediate; the rest are beginner. `withYogaDetails` (was `withYogaSteps`) applies them in `mergeCatalogue`.
- `allowedForUser` offers yoga only at or below the athlete's level: beginners get 28 poses, intermediates 42, advanced all 47. This covers the routine list and the weekly rotation.
- The bigger question, what goes in the Mobility and Yoga tracks, is in the [mobility and yoga tracks brief](../research/2026-12-21_mobility-and-yoga-tracks_research.md), open.
- **Checks:** typecheck clean, `npm test` 284 pass. Not checked in the browser.

### Follow-up: yoga removed (21 Dec)
Decision in the [mobility and yoga tracks brief](../research/2026-12-21_mobility-and-yoga-tracks_research.md): drop yoga for now and focus on mobility, stretching and PNF. This replaces the yoga steps and levels added earlier today.
- **Track.** The Yoga track type (`Yoga & Flexibility`) is now **Stretching** (`Stretching & Flexibility`): stretches, mobility drills and foam rolling, styles Slow holds, Mobility drills and Mixed, methods PNF and tempo work. Icon, colour code (`f`) and calendar legend follow. New profiles start with a "Stretching & PNF" track.
- **Saved data.** No conversion of old yoga data (user, 21 Dec: there are no users yet). A profile saved with a Yoga track, "Yoga" blocks or yoga poses is not migrated; a CSV with "Yoga" in the Block column falls back to the movement's own block.
- **Catalogue.** `public/catalogue/yoga-v1.json`, `src/data/yogaSteps.ts`, the yoga API fallback and the `yoga` movement family are gone. `mergeCatalogue` takes the gym list only. The yoga API and Cloudinary hosts are out of the CSP (a security test checks it).
- **AI prompt.** The routine prompt no longer mentions yoga poses or the Yoga block; a Stretching track gets a rule to use stretches, mobility drills and foam rolling, 30-60s holds, tightest areas first. The coach skills' block lists drop "Yoga".
- **Content.** Guide article "Flexibility vs. mobility" (title and recovery-day line), blog posts (AI plan, exercise library, no server), README credits, and runbook pages updated. "Toe Yoga" in the stabiliser movements is a foot drill and stays.
- **Checks:** typecheck clean, build OK, `npm test` 284 pass (new: new profiles start with a Stretching track and no yoga; CSP drops the yoga hosts). AI tests not run: the routine prompt changed, so they are due. Not checked in the browser.

### Follow-up: band mobility and stretching moves (21 Dec)
From the [mobility and yoga tracks brief](../research/2026-12-21_mobility-and-yoga-tracks_research.md), which found band mobility thin.
- **10 new movements of our own** at the end of `public/catalogue/exercises-v2.json` (now 920): Band Shoulder Pass-Through, Band Face Pull, Band Y-T-W Raise, Banded Lying Hamstring Stretch, Banded Half-Kneeling Hip Flexor Stretch, Banded Lat Stretch, Banded Ankle Mobilisation, Half-Kneeling Band Thoracic Rotation, Band Good Morning Stretch (a hold, not the loaded lift already in the library), Banded Hip Rock-Back. Written steps, no pictures, equipment `bands`, beginner.
- Already in the library, so not added: Band Pull Apart, a cable Face Pull, the loaded Band Good Morning. The face pull and Y-T-W raise are shoulder prehab (family isolation), not stretches, so a Stretching session won't use them; rehab warm-ups and strength days can.
- **Role fix.** Our own movements were always tagged "accessory". `exerciseTags` now works out their role from the family as for library movements, so mobility, stretch and foam-rolling moves are "prep" (warm-up and cool-down work).
- **Checks:** a new test (`tests/unit/catalogue/bandMobility.test.ts`) checks the 8 mobility and stretch moves are prep, need no gym, and are offered for a flexibility goal with bands. Typecheck, build and tests pass. AI tests not run.

### Follow-up: Rehab methods (21 Dec)
The Rehab ("Mobility") and Stretching tracks offered the same methods, tempo work and PNF. Rehab now offers **tempo work and straight sets** (strengthening the injured area: slow lowering, isometric holds, light progressive sets), and its default is tempo work. PNF stays with Stretching, where it belongs. A rehab track saved with PNF drops it (`methodsOf`). Test: `tests/unit/planning/trackMethods.test.ts`.

### Follow-up: saved Yoga tracks crashed the Plan page (21 Dec)
On the first preview build, the user's own saved plan still had a track of type "Yoga & Flexibility". `methodsOf` looked that type up in a table that no longer has it and threw ("Cannot read properties of undefined (reading 'includes')"), and the track showed with a strength icon. This revises the "no conversion" decision above for track types only: `normalizeProfile` now loads a track of any unknown type as a Stretching track, keeping its name and days (`knownTrackType` in `data/storage.ts`); `methodsOf` and `stylesOf` then drop the yoga method and style. Saved routines with yoga poses are still not converted: Rebuild routine replaces them. Test in `tests/unit/data/blankProfile.test.ts`.
Replaced on 23 Dec: such tracks are now dropped with their sessions; see the [drop Yoga tracks note](2026-12-23_drop-yoga-tracks_note.md).

### Follow-up: Profile and track pop-up tidy-ups (21 Dec)
- **Appetite removed.** The Body and build pop-up no longer asks about weight gain or appetite; `BodyProfile.appetite`, its notes in `buildNotes` and the demo values are gone (no conversion: saved values are ignored).
- **Movement card** is now titled "Movement testing (optional)".
- **Stretching icon is purple** (`is-f`), matching its colour in the day grid; it was sharing Rehab's green.
- **Gym or no gym is the athlete's choice on every day.** Before, a cardio, stretching or rehab session on a lifting day was always "at the gym". Now the pop-up offers At the gym / No gym on lifting days too, so a stretching session can be at home before bed. `weeklySessions` no longer overrides it; `liftingDays` was removed as unused. Test updated in `tests/unit/planning/planFixes.test.ts`.
- **Rehab can also be a warm-up.** "Also part of your other sessions" now shows for Rehab & Prehab too (`canAlsoBeEverySession`: every type but strength), so a rehab track can keep its own days and be a short prehab warm-up before the lifts on the other days. Without any warm-up track, strength days only get up to 2 general drills, if the AI chooses to. Test in `tests/unit/planning/planFixes.test.ts`.
- **Rehab moves per joint** (`planning/rehab.ts`, new). Before, an injury only blocked moves; rehab work for the joint reached the AI's list only by chance. Now each active injury (and a limited movement check) adds that joint's moves in three stages (range, strength, control), limited by severity: severe and limited checks get range only, moderate adds strength and balance, hops only once mild. The routine prompt gets one line per joint and is told to use them in the Rehab track and prehab warm-up and progress them through the phases. The injury pop-up now says IronPulse doesn't diagnose or treat. The user's own case (ATFL reconstruction, poor range) was the example. Kept the "Rehab & Prehab" name rather than renaming it to avoid implying treatment. Tests in `tests/unit/planning/rehab.test.ts`. The paid AI routine test has not been run for this prompt change.
- **Session warm-up track** (decided with the user, 21 Dec): a new track type, "Session Warm-up", that is always part of every session and has only minutes and notes. The AI builds it for each day's lifts (pulse raiser, mobility for the joints in use, rehab moves on days that load an injured joint, ramp-up sets noted on the first lift). Rehab, Cardio and Stretching keep their own days, every-session and also-other-sessions options. No cool-down track: Stretching set as a finisher covers it. Not added to new profiles by default; added from its card. Ramp-up sets are a note, not logged sets. Test in `tests/unit/planning/planFixes.test.ts`.

