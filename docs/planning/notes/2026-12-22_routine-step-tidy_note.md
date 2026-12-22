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

## Follow-up: choosing which sessions get the session warm-up (2026-12-22)

### Context
- The Session warm-up track went before every session. The athlete wanted it before strength and cardio, not before stretching and rehab.
- Phone layout for Routine and Calendar: mocked up in [2026-12-22_phone-routine-calendar.html](../research/mockups/2026-12-22_phone-routine-calendar.html) for a decision; not built yet.

### Decision
- `TrainingTrack.warmupFor`: the kinds of session (track types) the warm-up goes before. Not set means every session, so saved plans don't change. All on is saved as not set.
- The Session warm-up pop-up has "Before which sessions", one switch per kind of session the week has.
- The routine prompt (`placementRules`) and the track brief name the sessions that get the warm-up and those that get none. `checkDays` removes warm-up movements from sessions that shouldn't have them.
- Turning a kind off removes the warm-up's movements from those days straight away (`dropWarmupsFromPlan`: base days, each phase's days, each week's own version), with no AI call and the routine not marked out of date. Turning one on marks the routine out of date, since those days need a warm-up written.

### Checks
- Typecheck, unit and security tests (301) and the build pass. New test in `tests/unit/planning/planFixes.test.ts`.
- The paid AI routine test was not run; the athlete runs it by hand.

## Follow-up: phone Routine and Calendar (2026-12-22)

### Decision
- Built from the mockup [2026-12-22_phone-routine-calendar.html](../research/mockups/2026-12-22_phone-routine-calendar.html). Desktop is unchanged.
- Routine (`StepRoutine.tsx`, phone only): phase chips, one card per session, a day pop-up holding the same movement list as the desktop card (`dayBody`), and How we built your plan and Muscle coverage as cards. Time per session is estimated by `sessionMinutes` (work at about 3 s a rep or the set's time, rest, and the move to the next exercise, rounded to 5 minutes).
- Calendar (`PlanCalendar.tsx`): `PlanCalendarGrid` shows `PhoneWeeks` on phones: week cards and a week pop-up. A session opens the existing day pop-up at that session (`CalendarPick.start`). The Workout page's calendar gets the same, since it shares the grid.
- Calendar step settings (Start week, training days, Phases) fold into phone cards (`Fold` in `StepCalendar.tsx`).

### Checks
- Typecheck, 303 tests and the build pass; new `tests/unit/planning/sessionSummary.test.ts`. Not checked in a browser: the user checks the phone layout.

## Follow-up: phone fixes, round 2 (2026-12-22)

### Context
- After using the phone layout: coverage hid most muscles behind a link, How we built your plan needed a second tap, the 12 weeks sat in a header card, training days were a wall of tags, and the calendar's day pop-up ran off the screen with a squashed close button.
- Mockup: [2026-12-22_routine-calendar-cards-v2.html](../research/mockups/2026-12-22_routine-calendar-cards-v2.html). It also showed the cards on desktop; the user chose phone fixes only, so desktop keeps its tabs and grid.

### Decision
- Muscle coverage lists every muscle (priorities, then gaps, then the rest), phone and desktop; the "Show every muscle" link is gone.
- On phones, How we built your plan shows its sections at once.
- On phones, "Your 12 weeks" is an ordinary card, first on the Calendar step, that opens the week cards with the session legend.
- On phones, Your training days lists each weekday with its sessions as small cards (track colour, short name, track, gym or no gym) and rest days as one line.
- Calendar day pop-up on phones: a segmented switch with short names for days with two sessions, warm-up and main work headings, sets under the name, short title.
- Every pop-up's close button keeps its size, and titles wrap (`Modal.css`). The "+ Session warm-up warm-up" tag now reads "+ Session warm-up".

### Checks
- Typecheck, 303 tests and the build pass. Not checked in a browser.

## Follow-up: cards on desktop (2026-12-22)

- `PlanCard` takes `folded`: with an icon, it is a card that opens the section in a pop-up on desktop too.
- Routine: "How we built your plan" and "Muscles worked" (the coverage) are two cards side by side under the day, on desktop and phone. How we built shows its sections straight away; its Show button is gone.
- Calendar: Start week and Your training days are cards on desktop too, and training days uses the grouped-by-weekday list everywhere. Phases and the 12-week grid stay on the desktop page.
- Typecheck, tests and build pass. Not checked in a browser.

## Follow-up: cards to the top, one calendar legend (2026-12-22)

- Routine: How we built your plan and Muscles worked moved to the top of the step, under the header card, like the Calendar step's cards.
- Calendar: the session legend (track strips, "One strip per session on a day", No gym) joined the square legend (Training, Lighter week, This week, Test day, Done) at the top, so there is one legend instead of one above and one below the grid. Same on the Workout page's calendar and the phone weeks pop-up.
- Typecheck, tests and build pass. Not checked in a browser.

## Follow-up: desktop Routine and Calendar layout (2026-12-22)

- Mockup: [2026-12-22_desktop-routine-calendar.html](../research/mockups/2026-12-22_desktop-routine-calendar.html). The user kept the 12-week strip on Routine and asked for the phase cards under it to look like small document cards (white, no picture, scrolling sideways) instead of the mockup's merged timeline.
- Calendar: Phases is a third card beside Start week and Your training days on desktop too; its pop-up shows a 12-week bar and a card per phase with split, intensity and focus. The line above the old Phases section is gone.
- Routine (desktop only): phase document cards (`PhaseDocs.tsx`); the scrolling day tabs are replaced by a list of session cards on the left with the picked day on the right; the day's black header is replaced by a light one with all four actions together. Phones unchanged.
- Typecheck, 306 tests and the build pass. Not checked in a browser.

### Correction: Routine keeps its layout (2026-12-22)

- I misread the request and also replaced the day tabs with a side list and changed the day header. Both are put back.
- What the user asked for: the mockup's 12-week timeline on desktop Routine (`PhaseTimeline`), replacing the week strip and the phase cards, and the session tabs as white cards in the scrolling row. Phones unchanged.
- Typecheck, 306 tests and the build pass. Not checked in a browser.
- Then the session cards were dropped too, to keep it minimal: desktop Routine shows one day at a time with previous and next buttons around a day picker (`.ip-pl-dayswitch`). Weeks are picked on the 12-week timeline. Old day-tab styles that a macOS `sed` had failed to delete are removed.
- The switcher then moved into the day card's dark header, next to Edit day, and Add a day became the picker's last option, so there is no row between the 12 weeks and the day.
