# Implementation Note

## Topic
- code-cleanup

## Context
- After the Plan, Workout and Progress redesigns, the user asked for a clean-up: break down monolithic files and remove unused code.
- An audit found no dead logic: every export and file was in use, and typecheck already rejects unused locals. What had piled up was unused UI kit components, CSS left over from the old two-panel layouts, needless `export`s, and four long files.

## Decision
- **Removed:**
  - The unused UI kit components `Badge`, `ListRow`, `PageHead`, `ProgressBar`, `SidePanel` and `TabBand`, and the CSS-only `SetRow/` and `RestTimer/` folders.
  - `PanelLayout` was only used with no panel, so `App.tsx` now renders its two wrapper divs directly, and the side panel size tokens are gone. The rules still needed by other code moved to where they're used: `.ip-scrim` to `PageInfo.css`, and the nav menu's row styles to `NavMenu.css`.
- **Removed about 50 unused CSS classes:**
  - mostly the old Plan step list and editor in `Plan.css`, which went from 554 to 477 lines;
  - also the `ip-grid-*` / `ip-stack` helpers, `ip-display-*`, and single classes in TopBar, NavMenu, Modal, Chip, Icon and Workout CSS.
  - The `ip-pl-ph1`–`ip-pl-ph6` classes look unused but are built at runtime (`phaseClass`), so they stay.
- **Dropped `export` from 55 names** that are only used inside their own file.
- **Split the long files:**
  - `Plan/StepTracks.tsx` (603 lines → 211): cards moved to `TrackDayGrid.tsx`, `ProgressionCard.tsx` and `TestingModal.tsx`, with shared pieces in `trackParts.tsx`.
  - `DashboardTab.tsx` (576 lines → 140): sections moved to `Progress/TrendsSection.tsx` and `Progress/HistorySection.tsx`.
  - `ActiveWorkoutTab.tsx` (1,315 lines → 786): the session edits moved to `Workout/sessionEdits.ts` (pure functions), the rest timer to `Workout/useRestTimer.ts`, the week's derived data to `Workout/weekView.ts`, and the AI log tool to `Workout/AiLogSheet.tsx`.

## Rationale
- The splits move code without changing what it does. Each cut was made where few values cross it. The Pick a day screen stays in the tab, because it uses about 45 of the tab's values, and passing them in would not make it simpler.
- Pure session edits can be unit-tested. `tests/unit/sessionEdits.test.ts` covers rest after a set, value edits, sets logged by the AI, building a session for a phase, and done days.

## Impact
- No visible change, except one: the AI log tool's message ("Logged and checked off your sets") now clears when its sheet is closed.
- Checks: typecheck, build, and `npm test` (140 tests, up from 134) all pass.
- Updated runbook pages: code map, Workout, Plan, and Progress and Apple Watch.

## Follow-Ups
- `apps-script/Code.gs` (779 lines) stays one file, because users paste it into their sheet.
- `App.tsx`, `lib/plan.ts` and `lib/storage.ts` are long but hold together; revisit if they grow.
- The Pick a day and session screens in `ActiveWorkoutTab.tsx` could become components if more of their state moves into hooks.
