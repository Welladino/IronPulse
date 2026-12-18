# Implementation Note

## Topic
- plan-workout-tweaks

## Context
- The user asked for four changes after testing the weekly rotation:
  - a. The Routine step's "Your 12 weeks" strip should let you open a week and see that week's movements, since they now change week to week.
  - b. The Plan calendar's day pop-up should show each movement's picture, as the Workout page's day preview does.
  - c. Saving the last Plan step should open the Workout page.
  - d. Both swap kinds (the AI's suggestions and picking from the Library) should be on both the Routine step and the Workout page.
- No mockup: the user judged these small.

## Decision
- **a. Pick a week:**
  - The strip's 12 squares are buttons. The chosen one has a dark ring, and the card title says "Week N · D1 · …".
  - `PlanBuilder` shows the phase's days with that week's rotation (`applyRotation`). The default is this week when it's in the phase, else the phase's first week.
  - A week with its own version opens that version (the existing "Week N only" editing).
  - Edits to sets, reps, rest, notes and order still change the phase's days, so they apply to every week. A line under the strip says so.
- **Swaps on Plan:**
  - In the phase's first week, a swap changes the phase's days, as before.
  - In a later week, it changes only that week: the week gets its own version (`weekRoutines`), the page switches to editing it, and a toast says so. Otherwise, a swap made while looking at week 6 might not show in week 6, because the rotation fills that week.
  - The swapped movement keeps its place (`uid`, section, track).
- **b.** `PlanCalendar` takes the exercise map and shows `ExerciseThumb` on each row of the day pop-up.
- **c.** `PlanBuilder` takes `onPlanSet`. App switches to the Workout tab after **Save calendar** / **Finish plan**, and the toast says so.
- **d. Swaps on both pages:**
  - The movement pop-up on Routine has **Suggest a swap** (the AI) next to **Swap** (the Library).
  - `SwapExerciseModal` takes `context="plan"` (reasons that suit planning, no "skip this gear today", a "Swap in" button) and `onPickFromLibrary` ("Choose from the Library instead").
  - On the Workout page that button opens the Library picker in swap mode, and the session button now just says **Swap**.
  - The Library picker says "Swap in" when swapping.

## Rationale
- Showing a week's real movements matters now that weeks differ. Keeping edits phase-wide avoids a second editing mode. Only a swap needs to be week-specific, and own week versions already exist for that.
- One swap pop-up with a Library link keeps a single way in on both pages.

## Impact
- Changed:
  - `PlanBuilder.tsx`, `StepRoutine.tsx`, `PlanCalendar.tsx`, `StepCalendar.tsx`, `Plan.css`
  - `SwapExerciseModal.tsx`, `ExercisePickerModal.tsx`, `ActiveWorkoutTab.tsx`, `Workout/session.tsx`, `App.tsx`
  - the plan and workout runbook pages, and the AI plan blog post
- Typecheck, build and `npm test` pass (208).
- Not checked in the browser, at desktop or phone width.

## Follow-Ups
- A week-only swap copies the whole week. Later edits to the phase's days don't reach that week; this is how own weeks already behave.

## Follow-up: stacked session list and demo phases

### Context
- The user asked for the Workout page's session list to look like the day preview's plan (one card with rows), and for the demo's Routine step to show the phase bar.

### Decision
- `SessionList` wraps its rows in `.ip-wk-stack`: one bordered card, rows split by lines, smaller pictures (48 px). The open movement has a light fill and a dark bar on its left edge, instead of its own ring.
- The demo (`src/demo/profile.ts`) uses the "same" progression with a Push / Pull / Legs strength split, so `syncPhases` gives four phases (Base 1–4, Build 5–7, Peak 8–10, Lighter weeks 11–12). Each phase gets a copy of the three days in `phaseRoutines`, so Routine shows the phase tabs and the 12-week strip.
- The demo's days have no slots, so they don't rotate. That keeps "last time" and the next targets matching the demo's history. Picking a week shows the same lifts.

### Impact
- Changed: `Workout/session.tsx`, `Workout/Workout.css`, `demo/profile.ts`.
- Typecheck, build and `npm test` pass (208). Not checked in the browser.
