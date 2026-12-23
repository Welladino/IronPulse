# Workout

`pages/workout/ActiveWorkoutTab.tsx` holds the page's state and screens; the rest is in `pages/workout/`:

- `weekView.ts`: the shown week's days, where they land after moves, done days, up next, and each day's sets and minutes.
- `sessionEdits.ts`: building a session from a day and every edit to it (tick a set, change values, add or swap a movement, logged sets from the AI). Pure functions, tested in `tests/unit/pages/sessionEdits.test.ts`.
- `useRestTimer.ts`: the rest timer and its beep.
- `panels.tsx`, `preview.tsx`, `session.tsx`, `testDay.tsx`, `formCheck.tsx`, `MoveSessionModal.tsx`: the panels, preview, logger, test logger, form check and move pop-up.

## Before the session: the day preview

- **Today's plan:** the planned exercises, with what was lifted last time next to today's targets.
- **Ready?:** recovery for the muscles today trains, from when each was last worked (`training/readiness.ts`) and, if imported, Apple Watch sleep, resting heart rate and HRV. "Tired" suggests going lighter.
- **Why:** each movement as a heading with bullets underneath: why it's there, in that place, with those sets, reps and rest (`orderReason` and `prescriptionReasons` in `planning/rationale.ts`, the same reasons as the Routine step), and the glossary terms under it. Not on test days.
- **Last time:** the last time this day was done.
- **Open D1, then Start session:** the pop-up's main button is **Open D1**, not Start. It opens the day as a session with `ActiveSession.planning` set: the header says "Planning · not started", and movements can be swapped or added as usual. While planning, clicking a movement only shows its form demo on the right; its sets open with **Sets** (a plain button). **Start session** opens the first movement's sets. On phones the page shows the movement list until the session starts: tapping a movement opens its Form sheet, and the header's **Sets** button switches to the sets (then **Movements** switches back). Once started, phones show the sets and **Movements** opens the list. The demo header has a **Swap** button, so a movement can be swapped while looking. **Start session** (in the bottom bar, in place of Finish) starts the clock from that moment (`startClock` in `pages/workout/sessionEdits.ts`); ticking a set starts it too. Pick a day shows "Planning: …" and **Open** for a day opened but not started. Freestyle still starts straight away.
- **Gym crowded:** skips gear for this session only, without changing the plan.
- **Can't train today? / Move / Do it later** (`MoveSessionModal.tsx`, logic in `planning/weekChange.ts`): four actions, **Move it**, **Swap days**, **Push week back** and **Skip it**. Move and Swap take a tap on a day in the week strip; a second strip shows the week after the change, each moved day marked "was Mon". Everything on a day that isn't done moves together, so a day's stretching session goes with its strength session (the **Skip** button on the day does the same). Done sessions never move. Push week back moves every day from the missed one a day later; what was on the week's last day has nowhere to go, so it's skipped and the pop-up and toast name it (`pushedOff`). Under the strips, a recovery check (`checkWeek`) says whether the new order is fine: it warns about two strength sessions on one day, the same big muscles hard on back-to-back days (`hardMuscles`: primary muscles of the day's main strength lifts, not the core, calves or stretching), or three strength days in a row, and only when the change causes it. Only this week changes (`quarterPlan.weekMoves`); the toast has Undo.

## During the session

- **Why this exercise, and why these numbers:** the right panel (a "Why" tab on phones) shows the current movement's reasons, when it comes from the planned day (`why` on `FormDemoPanel`). Not for tests or movements added in the session.

- Each set has weight, reps and RPE (effort, 1–10). Timed movements (`SessionExercise.timed`: a time target such as "45s", or tagged `measure: time` in `catalogue/tags.ts`) log seconds (`LoggedSet.seconds`) in place of reps, and their reps are 0, so they add no volume. Helpers are in `training/timedSets.ts`; swapping between a reps and a timed movement converts the open sets. Ticking a set starts the rest timer: the exercise's rest between sets, or a longer change-over rest after its last set.
- Sections: warm-up, main work, finisher. Add-on tracks like prehab appear as their own block.
- **Swap** an exercise (`SwapExerciseModal.tsx`): ask the AI (`aiSwapExercise`), which knows the gear and injuries, or **Choose from the Library instead**, which opens the picker in swap mode (`librarySwap` in `ActiveWorkoutTab.tsx`). Each AI suggestion has **What changes** (`planning/rationale.ts`), as on Plan. "Skip this gear for the rest of today's session" keeps that gear (say, a busy bench or rack) out of the rest of the session.
- **Form demo** shows the exercise's pictures and instructions (`FormDemoModal.tsx`).
- **Form check** (`pages/workout/formCheck.tsx`, `training/formCheck.ts`, prompt in `ai/prompts/formCheck.ts`): a **Form check** button at the top of the right panel opens a pop-up (`FormCheckModal`) with three steps: how to film this lift, the prompt to copy into any AI that takes video, and a box to paste the answer back. The answer is read from GOOD / FIX / SAFETY / NEXT SET lines (`parseFormReply`); anything else is kept as a note. It's saved on the set (`LoggedSet.form`, an "F" mark on the row) and syncs inside the workout's JSON, so the script needs no change. The right panel's **Your form** section (a tab on phones) shows past checks; the next prompt includes the last fix. The prompt is built when the pop-up opens, so it always uses the latest body check, movement limits (from the movement check or the latest test day) and injuries.
  - Every library exercise is sorted into one of 16 movement families by rules (`familyOf`: category, then name, then force and muscles). Each family has filming tips and a checklist; 51 main lifts have their own checklist (`LIFT_CUES`). `tests/unit/training/formCheck.test.ts` checks the whole library against a copy in `tests/fixtures/` and fails if more than 2% fall to the general fallback.
- At the end: how the joints felt (Pain-Free, Mild Tightness, Flared Up), then save. The workout goes into the history and syncs to the sheet.
- **Save session** opens Progress on its History section (`initialView="history"` on `DashboardTab`, set by `handleWorkoutSaved` in `App.tsx`), with the new workout at the top.
- **Done days:** a day counts as done for a week when a workout with its name was logged as that week (`doneInWeek` in `planning/weeks.ts`; for the current week, a workout since the week started also counts; weeks start on the start date's weekday). Its card on Pick a day shows **Done** instead of Up next and readiness, and the 12-week calendar colours the square green (with a Done entry in the legend and a Done tag in the day pop-up).

## Calendar and session numbers

- **12-week calendar** under the page title opens the same grid as Plan → Calendar. Tapping a day switches the day list to that week (`viewWeek`) and picks the day, so the right panel shows its movements with that week's phase. A day from another week can be started: the session is logged as that week (`weekNumber`) with that week's phase, and keeps it while it runs. Skip/move, freestyle and "Up next" are hidden for other weeks, and "Back to week N" returns to the current week. The right panel's week strip shows that week's sessions by weekday (`weekPlan`), with the picked one in lime and done days filled.
- Sessions are numbered across the quarter (`dayOffset` in `planning/weeks.ts`): with 3 days a week, week 1 is D1–D3 and week 12 is D34–D36. The Plan → Routine step keeps D1–D3, because it edits the weekly template.

## Test days (`pages/workout/testDay.tsx`, `planning/testDays.ts`)

- Test days come only from the Test days row in Plan → Tracks (`quarterPlan.testing`). On a test week the test day ("Test day · Mobility") is in the day list like any other day, with its own D-number; it can be moved or skipped, but not shortened.
- Each test day has the tests the AI planned for that week (`testPlanFor`), from 18: 10 movement checks (cm or OK / Limited, per side where it matters), one hard set of 5 on a squat, press and hinge (estimated 1RM, Epley), push-ups, plank, dead hang, 1 km row, and a weigh-in.
- Each test is a movement in the session (`PlannedExercise.testId`), with demo photos where the exercise library has a true match for the version picked (`demoIdFor`) and the test's own steps and YouTube link in the right panel. Instead of sets, the logger shows the result to record (`TestLogger`): weight × reps, reps, seconds or a time, with pass rules, estimated 1RM and how it compares with the first time. There's no form check button on a test day.
- Strength tests, push-ups and the cardio test have other versions (`variants`), e.g. a trap-bar deadlift. A result is only compared with the same version. Any test can be skipped.
- The result is saved on the session movement (`SessionExercise.test`). A strength result also fills its one set, so it counts as lifting; other tests leave the set unticked, so a plank time never shows as "0 × 0" on a normal day.
- **Finish** saves the workout as usual, plus a `TestDayRecord` in `testDays` (`recordFromSession`) for the Progress card, and the weigh-in goes on the body check (`withWeighIn`). All of it syncs inside the profile's JSON, so the script needs no change.

## Units

Weights are in the profile's unit (kg or lbs). Changing the unit doesn't convert old numbers.
