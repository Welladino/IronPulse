# Implementation Note

## Topic
- timed-sets

## Context
- This is step 5 of [Exercise selection and weekly rotation](../research/2026-12-18_exercise-selection-and-rotation_research.md). Since step 3 the plan gives timed movements a time ("45s", "10 min"), but the workout still logged every set as weight × reps, so a plank asked for reps.
- The user asked to skip the mockup: it's a small change to the existing set row.

## Decision
- **Which movements are timed** (`isTimed` in `src/lib/timedSets.ts`):
  - A time target ("45s", "30–45 sec", "10 min", "1:30") makes a movement timed.
  - A number target ("12") keeps it on reps, even for a movement that's usually timed.
  - With no target (added by hand, prehab), the tag decides (`measure: "time"` from `lib/exerciseTags.ts`).
- **Data:**
  - `SessionExercise.timed` marks a timed movement.
  - `LoggedSet.seconds` holds how long a set lasted. Its `reps` are 0, so timed sets add no volume and no estimated 1RM.
  - Older workouts are unchanged.
- **Set logger:** a timed movement shows a **Secs** column in place of Reps (step 5 s). Weight stays, for loaded carries and weighted planks. The title line says "3 sets, timed".
- **Session:**
  - A timed movement's sets start at the target's seconds. With no target, they start at last time's seconds, else 30.
  - Add set copies the last set.
  - Swapping between a reps and a timed movement converts the sets not yet done.
- **Showing sets:** one helper, `setText`, gives "45s", "1:30", "24 kg × 40s", "60 kg × 8" or "10 reps". It's used in:
  - the set logger's "last time"
  - the session preview's best set and next target (a timed movement holds its planned time)
  - Progress history
  - the form-check prompt
  - the coach prompt
  - the training summary
- **Sheet and files:**
  - The Sets tab has a **Seconds** column after Reps (`Code.gs`). It's a readable copy, so the bridge version stays 3, and older scripts just leave it out.
  - CSV export adds a Seconds column at the end, and import reads it back.
  - The workout-import skill's header and example include it.

## Rationale
- Reusing the reps column for seconds would mix the two in volume, 1RM and progress. A separate field keeps those right without touching them.
- The target decides first because the AI or the user chose it for this plan. The tag is only a fallback.

## Impact
- New: `src/lib/timedSets.ts` and `tests/unit/timedSets.test.ts` (7 tests). The tests cover:
  - reading targets and choosing timed or reps
  - formatting
  - session sets, editing, adding and swapping
  - last time's seconds
  - CSV export and import
- Changed:
  - `types.ts`, `sessionEdits.ts`, `session.tsx`, `ActiveWorkoutTab.tsx`, `preview.tsx`, `LandingPanes.tsx`, `HistorySection.tsx`, `formCheck.tsx`
  - `readiness.ts`, `trainingSummary.ts`, `storage.ts`, `prompts/coach.ts`, `content/skills/workoutImport.ts`
  - `apps-script/Code.gs`
  - the session and sheet blog posts
  - the workout, code-map and script-updates runbook pages
- Typecheck, build and `npm test` pass (208 tests).
- Not checked in the browser.

## Follow-Ups
- A hold timer in the set row (start, count down, tick the set) for planks and stretches. The rest timer already runs between sets.
- "Log in words" (the AI log parser) still reads only reps, so "plank 60s" doesn't become a timed set yet.
- Editing a timed set in Progress history still edits weight × reps.
