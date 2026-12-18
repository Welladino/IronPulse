# Plan

The Plan page is first in the menu, because everything else depends on it. It has four steps (`components/Plan/`, `PLAN_SUBS` in `AppFrame/nav.ts`).

## 1. Profile (`StepYou.tsx`)

Name, age, experience and units; goals and gear; injuries.

- **A new profile starts empty:** no experience, goals or gear are picked for the person (`createBlankProfile` in `lib/storage.ts`). The step can't be saved until all three are chosen. The first save suggests tracks, and so phases, from the goals picked; after the Tracks step is done, changing goals no longer resets tracks.

- **Gear:** the routine only uses the gear picked here. "Full Gym" replaces the other choices.
- **Injuries:** where, how bad, what to avoid (optional), and "What's going on" in the user's own words. Click an injury to edit it. Switching one off keeps it but stops the AI working around it. All of this goes to the routine, swap and coach prompts.

- **Body and build** (card 4, `Plan/BodyCards.tsx`, `lib/body.ts`): optional. A pop-up takes weight, height, waist and neck (hips for women), and works out waist-to-height ratio, a US Navy body-fat estimate, lean mass and FFMI. A Build tab asks whether thighs, arms and torso are short, average or long, and an Appetite tab asks two questions. One entry is kept per day; saving twice on one day replaces it. People on lbs see lbs and inches; everything is stored in kg and cm.
- **Movement** (card 5): the 10 movement checks, marked OK or Limited. **Check now** opens a pop-up that goes through them one at a time, with how to do each; skipped checks keep their last result. Saved on `profile.movement`. A test day can recheck some of them; the card shows each check's newest result, from here or a test day (`latestMovement`). From the start of each phase, the card suggests checking again (the button turns lime).
- Field help in these pop-ups is in "?" tips (`ui/Tip`, `TextField`'s `tip`), not lines under the labels.
- Build, appetite, measurements and limited movements go to the routine and coach prompts as "Body and movement" (`athleteNotes` in `lib/testDay.ts`). Saving them does not mark the routine out of date.

Changing anything that affects the routine marks the Routine step out of date, so the user can rebuild or keep it.

## 2. Tracks (`StepTracks.tsx`; cards in `TrackDayGrid.tsx`, `ProgressionCard.tsx` and `TestingModal.tsx`, shared pieces in `trackParts.tsx`)

A track is a kind of training: strength, yoga, cardio, rehab and so on (`TRACK_PRESETS` in `lib/plan.ts`).

- **Dedicated days:** the track has its own weekdays. `trackDays()` spreads the first track evenly and gives later tracks the free days, so no two dedicated tracks share a day.
- **Add-on:** the track adds a block to every session, e.g. prehab.
- **Progression:** how the 12 weeks split into phases. `syncPhases()` turns it into phases that always cover weeks 1–12 with no gaps.
- **Ask the AI:** describe what you want, and `aiPlanProgression` suggests phases.
- **Test days** (a row at the end of card 2, `TestingModal`): off by default, with an on/off switch like a track. Its pop-up asks when (`phase`: the first week of each phase; `monthly`: weeks 1, 5 and 9) and which day (`add`: the first weekday with no session; `replace`: instead of the week's first session), saved on `quarterPlan.testing` (`TestingPlan`). **Plan with AI** (`requestTestPlan` in `lib/testPlan.ts`, prompt `ai/prompts/testDays.ts`) gives each test week a focus (e.g. mobility, flexibility, strength, fitness) and 3–6 tests from the app's 18, to suit the goals, gear, injuries and movement limits, with tests coming back later so they can be compared. It's planned again after a whole-routine rebuild. Until then each test week uses a default focus in turn (`FALLBACK_TEST_DAYS`), marked "Default". Changing "when" drops the plan, since the weeks change.
- The stored routine doesn't change: `weekSessions()` in `lib/plan.ts` adds the test day (`withTestDay`, id `test_day`) to each test week wherever a week's sessions are shown or started. So turning it on or off needs no rebuild.

## 3. Routine (`StepRoutine.tsx`, `PlanBuilder.tsx`)

The days and exercises for each phase.

- **Build my routine** sends the profile, tracks, phases, injuries, a summary of the last 12 weeks of training (`trainingSummary` in `lib/trainingSummary.ts`: sessions a week, least-done days, joint comfort, first and latest top sets of the main lifts, average RPE, test day results) and a list of suitable exercises to the AI (`requestRoutine` in `lib/plan.ts`, prompt in `ai/prompts/routine.ts`). One answer holds every day of every phase.
- **It takes 1–3 minutes** for a whole plan. The wait screen shows the steps, a progress bar and a clock. The build state lives in `buildStore.ts`, outside the page, so leaving and coming back still shows it. While it runs, the browser tab's title says so, and if the tab is in the background when it finishes, the title says "✓ Routine ready".
- **Rebuild with AI** can redo the whole plan, a month, a week or one day, with extra requests. "Keep movements I added or swapped by hand" keeps hand edits (`keepHandEdits`).
- **By hand:** start from blank days and pick exercises from the library.
- A week can have its own version (`weekRoutines`); otherwise it uses its phase's days (`phaseRoutines`), then the base days (`routineForWeek`).
- **Pick a week:** the "Your 12 weeks" strip is a row of buttons. A week shows its own movements (`applyRotation` in `PlanBuilder.tsx`, `shownWeek`), so you can see how they change. The default is this week if it's in the phase, else the phase's first week; a phase tab resets it. A week with its own version opens that version. Sets, reps, rest, notes and order still edit the phase's days, so they apply to every week.
- **Swap** a movement from its pop-up: the sparkle icon (**Suggest a swap**) asks the AI (`SwapExerciseModal` with `context="plan"`), and the arrows icon (**Swap**) picks from the Library; the AI pop-up also links to the Library. In the phase's first week a swap changes the phase's days. In a later week it changes that week only: the week gets its own version (`weekRoutines`) and the page switches to editing it.
- **Weekly rotation** (`lib/rotation.ts`): each movement the AI picks is a slot (`PlannedExercise.slot`: movement family, muscle, main lift or not). `routineForWeek` swaps in that week's movement from `quarterPlan.rotation`. Main lifts change every week (every 2 weeks for beginners; only in the first phase of a Strength block) and come back after 2 weeks or more. Accessories come back after 4 weeks or more. Warm-up, cool-down and carries come back sooner. Nothing is used twice in a week. Out of equipment options, bodyweight comes in; then an early repeat is listed in `rotation.repeats`. A slot with nothing allowed (a new severe injury) keeps its movement and is listed in `rotation.blocked`. `App.tsx` rebuilds the rotation whenever its signature (phase days, start date, progression, level, equipment, injuries) changes, keeping weeks already behind the user. A new 12 weeks avoids the old round's last weeks. Movements added by hand, test-day movements and plans without slots don't rotate. A week's own version doesn't rotate either.

If the AI answer can't be used, the user sees why and their profile and tracks stay saved. See [troubleshooting](../07-operations/troubleshooting.md).

## 4. Calendar (`StepCalendar.tsx`)

The 12 weeks laid out by date: the start week, which day trains what, and moving or skipping a day (`scheduleForWeek`, `applyMove`).

Each week starts on the start date's weekday: a plan starting on a Friday runs Friday to Thursday (`weekStartDate`). Weekday numbers stay real everywhere (0 = Monday, so a day "on Mon" is on a Monday); only the order changes. `firstWeekday`, `weekOrder` and `dayInWeek` in `lib/plan.ts` give that order. The calendar's columns, the Workout page's list and week strip, "this week" counts and the move pop-up all follow it, and moves stay inside the week (the last day is the day before the start weekday). Starting the 12 weeks again keeps the same start weekday. The date field's hint shows week 1's dates.

Saving this step (**Save calendar** or **Finish plan**) opens the Workout page (`onPlanSet` from `App.tsx`). The day pop-up shows each movement's picture (`ExerciseThumb`).

**Start a new 12 weeks** (next to Start week) runs `restartQuarter()` in `lib/plan.ts`: week 1 starts this Monday, `currentWeek` goes to 1, and the old round's one-week moves and own-week routines are cleared. It sets `quarterPlan.startedAt`, and `doneInWeek()` only counts workouts on or after it, so last round's week 1 doesn't show as done. The routine, tracks, phases and history stay. A toast offers Undo.

With test days on, the test day is a numbered session like any other (e.g. "D2 Test"), shown in lime, and its week is marked lime in the left column (`testWeeks` in `lib/testDay.ts`).

The grid is `Plan/PlanCalendar.tsx`, shared with the Workout page. Each training square is a button: it opens a pop-up with that week's version of the day (sets include the phase's change), or for a test day, its tests and what each measures. (On the Workout page, tapping a day switches the day list to that week instead.) Lighter weeks are a mid-grey fill.
