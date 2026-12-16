# Workout

`components/ActiveWorkoutTab.tsx` and `components/Workout/`.

## Before the session: the day preview

- **Today's plan:** the planned exercises, with what was lifted last time next to today's targets.
- **Ready?:** recovery for the muscles today trains, from when each was last worked (`lib/readiness.ts`) and, if imported, Apple Watch sleep, resting heart rate and HRV. "Tired" suggests going lighter.
- **This week:** sessions done, and sets per muscle against a weekly target (`WEEKLY_SET_TARGET`).
- **Last time:** the last time this day was done.
- **Gym crowded:** skips gear for this session only, without changing the plan.

## During the session

- Each set has weight, reps and RPE (effort, 1–10). Ticking a set starts the rest timer: the exercise's rest between sets, or a longer change-over rest after its last set.
- Sections: warm-up, main work, finisher. Add-on tracks like prehab appear as their own block.
- **Swap** an exercise (`SwapExerciseModal.tsx`): pick from the library or ask the AI (`aiSwapExercise`), which knows the gear and injuries. "Skip this gear for the rest of today's session" keeps that gear (say, a busy bench or rack) out of the rest of the session.
- **Form demo** shows the exercise's pictures and instructions (`FormDemoModal.tsx`).
- **Form check** (`Workout/formCheck.tsx`, `lib/formCheck.ts`, prompt in `ai/prompts/formCheck.ts`): a **Form check** button at the top of the right panel opens a pop-up (`FormCheckModal`) with three steps: how to film this lift, the prompt to copy into any AI that takes video, and a box to paste the answer back. The answer is read from GOOD / FIX / SAFETY / NEXT SET lines (`parseFormReply`); anything else is kept as a note. It's saved on the set (`LoggedSet.form`, an "F" mark on the row) and syncs inside the workout's JSON, so the script needs no change. The right panel's **Your form** section (a tab on phones) shows past checks; the next prompt includes the last fix. The prompt is built when the pop-up opens, so it always uses the latest body check, movement limits (from the movement check or the latest test day) and injuries.
  - Every library exercise is sorted into one of 16 movement families by rules (`familyOf`: category, then name, then force and muscles). Each family has filming tips and a checklist; 51 main lifts have their own checklist (`LIFT_CUES`). `tests/unit/formCheck.test.ts` checks the whole library against a copy in `tests/fixtures/` and fails if more than 2% fall to the general fallback.
- **Log in words:** type what was done ("3x8 at 60kg, last set hard") and the AI fills in the sets (`aiParseLog`).
- At the end: how the joints felt (Pain-Free, Mild Tightness, Flared Up), then save. The workout goes into the history and syncs to the sheet.

## Test days (`Workout/testDay.tsx`, `lib/testDay.ts`)

- Once a routine exists, the day list shows a **Test day** row: the baseline any time until it's done, then on each test week (the first week of each phase: 1, 4, 8 and 11 by default) until that week's test is saved. On a test week the row says which session it replaces ("Instead of D1 this week"), and that day is tagged "Test day instead".
- **12-week calendar** under the page title opens the same grid as Plan → Calendar. Tapping a day switches the day list to that week (`viewWeek`) and picks the day, so the right panel shows its movements with that week's phase. A day from another week can be started: the session is logged as that week (`weekNumber`) with that week's phase, and keeps it while it runs. Skip/move, freestyle and "Up next" are hidden for other weeks, and "Back to week N" returns to the current week. The right panel's week strip shows that week's sessions by weekday (`weekPlan`), with the picked one in lime and done days filled.
- Sessions are numbered across the quarter (`sessionOffset` in `lib/plan.ts`): with 3 days a week, week 1 is D1–D3 and week 12 is D34–D36. The Plan → Routine step keeps D1–D3, because it edits the weekly template.
- 18 tests in four areas: 10 movement checks (including a side squat for the groin) (cm or OK / Limited, per side where it matters), one hard set of 5 on a squat, press and hinge (estimated 1RM, Epley), push-ups, plank, dead hang, 1 km row, and a weigh-in.
- Strength tests, push-ups and the cardio test have other versions (`variants`), e.g. a trap-bar deadlift for anyone who can't do a Romanian deadlift. A result is only compared with the same version. Any test can be skipped.
- Tests show demo photos where the exercise library has a true match for the version picked (`demo` on each test, `demoIdFor`), and every test has a YouTube link (`testVideoUrl`, with a specific search for the movement checks). The Profile's movement check pop-up has the same link.
- It runs like a session: the list on the left, one test at a time in the logger, how to do it on the right (a bottom sheet on phones). Results save on the profile as you go (`activeTest`), so you can leave and come back. A normal session in progress is left alone.
- **Finish** saves a `TestDayRecord` to `testDays` on the profile and adds the weigh-in to the body check. Both sync to the sheet inside the profile's JSON, so the script needs no change.

## Units

Weights are in the profile's unit (kg or lbs). Changing the unit doesn't convert old numbers.
