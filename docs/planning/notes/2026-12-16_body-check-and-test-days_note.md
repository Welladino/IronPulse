# Implementation Note

## Topic
- body-check-and-test-days

## Context
- Part b of the plan agreed on 16 Dec 2026: body measurements and build on the profile, and test days folded in to make progress visible. Part a is in `2026-12-16_template-copy-and-empty-start_note.md`.
- Mockup: `research/mockups/2026-12-16_body-and-test-days.html`.

## Decision
- **Profile step, card 4 "Body and build":** optional. A pop-up with Measurements, Build and Appetite tabs. Works out waist-to-height ratio, US Navy body fat, lean mass and FFMI (`lib/body.ts`). Stored in kg and cm on `profile.body`.
- **Profile step, card 5 "Movement":** read-only results of the latest test day's movement checks.
- **Test days** (`lib/testDay.ts`, `Workout/testDay.tsx`): 17 tests in four areas (movement, strength, fitness, body). Offered as a row in Workout's day list once a routine exists: the baseline any time, then in the first week of each phase (1, 4, 8, 11 by default). Runs like a session with its own logger; in-progress results live on `profile.activeTest`, finished ones on `profile.testDays`.
- **Progress:** a Test days card comparing the latest test day with the baseline.
- **Calendar:** test weeks are marked on their first training day.
- **AI:** build, appetite, measurements and limited movements go to the routine and coach prompts (`athleteNotes`).
- **Guide and glossary:** a "Body check and test days" article, and terms for waist-to-height ratio, body fat, lean mass, FFMI, test day and estimated 1RM.

## Rationale
- Everything lives in the profile JSON, which already syncs to the Profiles tab, so no `Code.gs` change and no script update for users.
- The test day reuses the Workout page's split, list rows, logger frame and right panel, so it feels like any other session.

## Changes from the mockup
- No "Use these results" button: working weights come from what was logged last time, not from a stored number, so there was nothing for it to update.
- No badge wall: the card shows better / same / not yet per area and "New best" tags.
- Lean mass is a tile in the pop-up only; the profile card shows weight, waist ÷ height, body fat and FFMI.
- The mockup's sample body fat (~24%) was wrong for its inputs; the Navy formula gives about 17%.

## Impact
- New profile fields: `body`, `testDays`, `activeTest` (`types.ts`).
- Prompts changed: `ai/prompts/routine.ts`, `ai/prompts/coach.ts`. Run the AI tests (`npm run test:ai:routine`, `test:ai:coach`).
- New tests: `tests/unit/bodyAndTests.test.ts`.
- Docs: runbook `04-features/plan.md`, `workout.md`, `progress-and-apple-watch.md`, `ai-coach-and-skills.md`.

## Follow-Ups
- Part c: form check.
- The readable Profiles tab in the sheet doesn't show body or test results (they're in the JSON). Add columns only if people ask; it needs a script update.

## Follow-up: after the first look (16 Dec 2026)

- Field help moved into "?" tips (`Tip` gained `help` and `below`; `TextField` gained `tip`). The neck tip no longer assumes an Adam's apple. Build and appetite questions have tips that say how to check.
- The body pop-up's tabs stay at the top while it scrolls; the body-fat formula choice fills its row.
- **Movement check pop-up:** the Movement card has **Check now**, going through the 9 checks one at a time with how to do each. Stored on `profile.movement`; the card and AI notes use whichever is newer, this or the latest test day. New users can do it straight after sign-up instead of waiting for a test day.
- **Versions:** strength tests, push-ups and cardio have other versions; results are compared only with the same version. Any test can still be skipped.
- **Progress:** "Compare with" picks any earlier test day, so after a year (4 quarters, about 16 test days) the card still shows two columns.
- Calendar test cells are lime (a CSS order bug made them black).

## Follow-up: second look (16 Dec 2026)

- Progress table: the earlier test day and the change column sit on a grey band, so the latest column stands out.
- Tips place themselves inside the pop-up (they were cut off at its edge). The neck tip no longer mentions the Adam's apple. Build and appetite tips have one line per answer.
- New movement check: **Groin · side squat** (10 checks, 18 tests).
- Calendar: lighter weeks now have a fill. The grid moved to `Plan/PlanCalendar.tsx`; every training square opens a pop-up with that day's movements, or the tests and the session a test day replaces.
- Workout: a **12-week calendar** button opens the same grid; days in this week can be picked from it. On a test week the test row says which session it replaces, and that day is tagged.
- Workout calendar: tapping a day now switches Pick a day to that week (look only, sessions start from this week), instead of opening a pop-up.
- The right panel's week strip shows the shown week's planned sessions by weekday. Sessions are numbered D1–D36 across the quarter on Workout and the calendars; the Routine step keeps D1–D3 for the weekly template.

## Follow-up: third look (16 Dec 2026)

- Demo: test weeks (1 and 4) no longer also log Push A on the test day's Monday.
- Tests show demo photos where the library has a true match (lifts, push-ups, plank, cardio, toe touch, squat hold) and a YouTube link for every test. Movement checks with no matching photo use a specific YouTube search.
- Workout: a day picked from another week in the calendar can now be started. It's logged as that week, with that week's phase.
