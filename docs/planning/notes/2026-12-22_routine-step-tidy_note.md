# Implementation Note

## Topic
- routine-step-tidy

## Context
- The Routine step showed "Some movements have no suitable replacement" for a plan with a moderate left knee and a moderate right ankle. The saved rotation had 51 blocked slot-weeks (`quarterPlan.rotation.blocked`), all of them rehab moves: Banded Ankle Mobilisation, Band Ankle Eversion and Inversion, Standing Short Foot, Step-up with Knee Raise.
- Cause: `allowedForUser` (`planning/pick.ts`) keeps only staples for a joint with a moderate injury, and our own `ip_` movements never pass. The rehab moves the AI was given for that joint ([Planner fixes](2026-12-20_planner-fixes_note.md), `planning/rehab.ts`) load that joint, so the rotation found nothing allowed and dropped them. A rebuild would have picked them again.
- Blocked movements were silently left out of the day, and the warning didn't say which ones, so they couldn't be found in the app or on the sheet's Routine tab.
- The day cards wrapped onto three rows, and the AI's plan summary sat in a tip box above "How we built your plan".

## Decision
- **Rehab moves pass the filter for a moderate injury.** `allowedForUser` lets through `rehabMoveIds` for each moderate injury's joints (range, strength and control, no hops). A severe injury is unchanged: only warm-up and cool-down work (range) passes.
- The rotation signature moved to `training-intelligence-v4`, so saved rotations are built again with the new filter. For the plan above, blocked goes from 51 to 0.
- **Blocked movements stay visible.** On the Routine step a blocked movement stays in its place in the day, greyed out with "No safe replacement this week · left out of your workout", with Swap and Remove buttons. The warning names the days. The Workout page still leaves them out. Swapping one in a later week of a phase puts it back into that week's own version first, so the swap lands.
- **Day cards** are one row that scrolls sideways and snaps to each card (CSS on `.ip-plan-editor .ip-pl-daytabs`), cards about a quarter of the width on desktop and 72% on phones, names clamped to two lines.
- **The AI's summary** moved into "How we built your plan" as its first section, "The AI's summary". The card notes that the AI wrote the summary and the other reasons come from the plan's settings.

## Rationale
- The rehab list is already limited by severity, so it is the right list to trust; letting all movements for the joint through would undo the injury filter.
- Showing a blocked movement in place says what is missing and lets the athlete act on it; a list in the warning would still leave the day looking complete.
- The scrolling row reuses the existing day buttons and the sideways-scroll pattern of SegmentedControl and SectionNav, so no new component.

## Impact
- `planning/pick.ts` now imports `planning/rehab.ts` (which imports `injuredJoints` from pick). The cycle is safe: neither uses the other while loading.
- `StepRoutine` takes `baseDays` (the phase's days before the rotation) to find blocked movements.
- Tests: `tests/unit/planning/rehab.test.ts` checks the filter for moderate and severe injuries.
- Docs: `docs/runbook/04-features/plan.md`, `docs/runbook/06-ai/ai-requests.md`, blog post `exercise-library`.

## Follow-Ups
- The Workout page's caution ("Some movements have no suitable replacement…") still doesn't name the movements.
