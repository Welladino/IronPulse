# Implementation Note

## Topic

Test days become an optional part of the plan, set on the Tracks step, and run as normal sessions. This changes the test-day design in [Body check and test days](2026-12-16_body-check-and-test-days_note.md).

## Context

Test days were added on top of the plan: a separate "T" row on the Workout page, a "Test day instead" tag on the week's first session, their own session screen, and all 18 tests (movement checks included) every time. In the demo a test day and D1 looked like they were on the same day, and the test day didn't feel like part of the routine.

## Decision

- **Opt in from Tracks.** A Test days card (card 4 on Plan → Tracks) is off by default. When on, it sets when (start of each phase, or every 4 weeks), which day (a spare day, or instead of the week's first session) and which tests (`quarterPlan.testing`, `TestingPlan`).
- **A test day is a routine day.** `weekSessions()` adds a generated day (`withTestDay`, id `test_day`) to each test week wherever sessions are shown or started: the calendars, the Workout day list, D-numbers. The stored routine doesn't change, so turning test days on or off needs no rebuild.
- **Each test is a movement.** Library demos where there's a match, the test's own steps and video link, and a result logger in place of sets (`TestLogger`). Results save on the session (`SessionExercise.test`), and finishing also writes a `TestDayRecord` and the weigh-in.
- **Movement checks stay on the Profile.** They're not on test days any more. The Movement card suggests checking again at the start of each phase.
- Removed: the T row, `TestDaySession`, `TestPreviewPanel`, `activeTest`, `testDue` and the "Test day instead" tag. No mockup: it reuses the day list, session logger and Tracks cards.

## Rationale

Testing is something people choose. As a normal day it gets a D-number, can be moved or skipped, and uses the same screens as every other session. Movement checks are about how you move, not how fit you are, so they don't need a training day.

## Impact

- `lib/testDay.ts` (`DAY_TESTS`, `DEFAULT_TESTING`, `testWeeks`, `withTestDay`, `testRoutineDay`, `recordFromSession`, `withWeighIn`), `lib/plan.ts` (`weekSessions`, `weekdaysFor` keeps the test day's own weekday), `types.ts`.
- `Plan/StepTracks.tsx` (TestingCard), `Plan/PlanCalendar.tsx`, `Plan/StepCalendar.tsx`, `Plan/BodyCards.tsx`, `ActiveWorkoutTab.tsx`, `Workout/session.tsx`, `Workout/preview.tsx`, `Workout/panels.tsx`, `Workout/testDay.tsx`, `TestDays/TestDaysCard.tsx`.
- Demo: test days on, Tuesday of weeks 1 and 4, logged as sessions; all three normal sessions kept.
- Data: old profiles with `activeTest` keep the field unused; old test day records that include movement results still feed `latestMovement`.
- Docs: runbook `plan.md`, `workout.md`, `ai-coach-and-skills.md`; guide `body-check.ts`; glossary "Test day".
- Checks: typecheck, build and `npm test` pass. Not checked in the browser yet.

## Follow-Ups

- Have the AI routine builder suggest which tests suit the person's goals, gear and injuries.

## Follow-up: test days in card 2, planned by the AI

### Context

The separate Test days card (card 4) with hand-picked test chips wasn't what was wanted. Test days should be a row in the tracks list with its own on/off switch, the pop-up should only ask when and which day, and the AI should decide the tests. Test days don't need to cover everything: one can be mobility, the next flexibility, the next strength.

### Decision

- A **Test days** row at the end of card 2 (Your tracks), with a switch. Turning it on opens its pop-up: when, which day, what the AI will do, the planned test days and **Plan with AI**.
- New AI call `aiPlanTestDays` (`ai/prompts/testDays.ts`, `lib/testPlan.ts`): one test day per test week, each with a focus, a one-line why and 3–6 tests from all 18 (movement checks included), suited to goals, gear, injuries and movement limits, with tests repeated later. Unknown test ids and weeks are dropped. It runs from the pop-up and after a whole-routine rebuild. It goes through the script's generic `ai` action, so `Code.gs` needs no change.
- Until it runs, test weeks use `FALLBACK_TEST_DAYS` (strength, mobility, fitness, flexibility in turn), marked "Default".
- `TestingPlan.tests` is replaced by `days` (by week) and `plannedAt`.
- Progress compares each test with its own first or previous result (`testHistory`), since test days differ. The Movement card takes each check's newest result from the Profile check or a test day.
- Demo: weeks 1 (strength and fitness) and 4 (mobility) done, 8 and 11 planned; push-ups, plank and the weigh-in repeat so Progress has comparisons.

### Checks

Typecheck, build and `npm test` pass. New `npm run test:ai:testdays` passed on the "big" profile after one Gemini 503: four different focuses, tests repeated, no squat test for the knee injury. Not checked in the browser yet.
