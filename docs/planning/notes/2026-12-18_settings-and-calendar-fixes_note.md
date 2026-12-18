# Implementation Note

## Topic
- settings-and-calendar-fixes

## Context
- After testing the live site, the user asked for five changes:
  - a. Shorter Plan cards.
  - b. A fix for the Workout page's exercise list not scrolling.
  - c. Calendar dates that match real weekdays.
  - d. A way to clear a profile's workouts.
  - e. A choice of AI provider in Settings.
- Item e changes the earlier rule that OpenRouter always wins when its key is set ([2026-12-18 brief](../research/2026-12-18_exercise-selection-and-rotation_research.md)). That rule is still the default, and the user can now override it.

## Decision
- **a. Plan cards:** profile goals, tracks and routine days show the first two, then "+N more" (`firstTwo` in `PlanBuilder.tsx`). Routine days drop the "Day N:" prefix and anything after a dash.
- **b. Scrolling:** the stacked list (`.ip-wk-stack`) had `overflow: hidden`. Inside the scrolling list, which is a grid, that let the card shrink to the panel's height and cut off the rows below. The card no longer clips; its first and last rows are rounded instead.
- **c. Weekdays:**
  - Weeks start on the start date's weekday, whatever it is: a plan starting on Friday 18 Dec runs Friday to Thursday.
  - Before, the start date was treated as a Monday, so 18 Dec showed under "Mon".
  - A first attempt snapped weeks to Monday–Sunday. The user wanted their own start day kept, so that was replaced before it shipped.
  - Weekday numbers stay real (0 = Monday), so a day set "on Mon" is still on a Monday. Only the order of the week changes.
  - New helpers in `lib/plan.ts`: `firstWeekday`, `weekOrder`, `dayInWeek`, `dateInWeek`.
  - What follows the order: the calendar columns, the Workout page's day list, "Today", "Tomorrow" and missed days, the week strip, the sets done this week, and the move pop-up. Moves stay inside the week: Thursday is the last day of a Friday week.
  - Starting the 12 weeks again keeps the start weekday.
  - The date field's hint reads "Each week starts on this day: week 1 is 18 Dec – 24 Dec."
- **d. Clear workouts:**
  - Settings → **Start your training log again** has a profile picker (when there's more than one) and a two-click confirm.
  - It clears that profile's logged workouts, any session in progress and its test day results.
  - The plan, profile, chat and Apple Watch data stay.
  - The sheet marks the workouts deleted on the next save.
- **e. AI provider:**
  - Settings → **AI provider** lists Google AI Studio and OpenRouter, each with its model.
  - One without a key in Script Properties is greyed out.
  - The choice is kept on this device and sent as `request.provider`.
  - `Code.gs` (bridge version 4) uses it when that key is set, otherwise OpenRouter, then Gemini.
  - `ping` now lists both providers. Older scripts work as before, and Settings asks to update.

## Impact
- New: `components/AiProviderSection.tsx`, 3 script tests, 5 week-order tests (`tests/unit/weekStart.test.ts`).
- Changed:
  - Plan: `PlanBuilder.tsx`, `StepCalendar.tsx`, `PlanCalendar.tsx`
  - Workout: `Workout.css`, `weekView.ts`, `preview.tsx`, `MoveSessionModal.tsx`, `ActiveWorkoutTab.tsx`, `lib/readiness.ts`
  - Settings: `App.tsx`, `ProfileBackupModal.tsx`, `Modal.css`
  - Library and AI: `lib/plan.ts`, `lib/bridge.ts`, `ai/client.ts`, `ai/types.ts`
  - Script: `apps-script/Code.gs` and its test helper
  - Runbook pages, the Gemini key post and the landing FAQ
- Typecheck, build and `npm test` pass (216).
- `npm run test:ai:coach` through the script with OpenRouter (DeepSeek) works.
- Not checked in the browser.

## Follow-Ups
- Users need to update the script (version 4) to choose a provider.

## Follow-up: clearing also removes the built plan

- After using it, the user wanted clearing to remove the routine that was built, not only the logs.
- `clearTraining` in `lib/plan.ts` clears:
  - the logs: workouts, the session in progress and test day results;
  - what was built: routine days, each phase's and week's days, the rotation, the start date, the calendar step, moves and planned test days.
- It keeps the Profile answers, tracks, progression and phases. The Plan page then shows the routine step, ready to build again.
- Settings section renamed **Start your training again**. The profile picker and button share a row, with the button on the right (stacked on phones). The confirm button reads "Yes, clear the routine and N workouts"; once cleared, the button turns into a disabled "Cleared" with a tick instead of a note below it.
- Test added. Typecheck, build and `npm test` pass (217). Not checked in the browser.

## Follow-up: OpenRouter on the setup page, and status chips in Settings

- **Setup step 2:**
  - It's now **Add your AI key**, with a Google AI Studio / OpenRouter switch.
  - Each side has its own numbered steps, the key's property name to copy, and a link.
  - OpenRouter also shows the optional `OPENROUTER_MODEL`.
  - `KeyVisual` draws the matching keys page and property.
  - A line at the end says both keys can be added and chosen in Settings → AI provider.
  - This replaces the folded "Have OpenRouter credits?" box.
- **Setup step 4's check** shows a tag for each key the script has (script version 4; older scripts show the one in use).
- **Landing page:** the "how it works" step is now "Add your AI key".
- **Settings → AI provider:** status lines (Demo, Not connected, Checking, Update script, Can't reach script) are now a chip plus normal text. They used to be the small mono note.
- **Settings → Start your training again:** the profile picker and the button share a row, and the button turns into "Cleared" when done.
- Typecheck, build and `npm test` pass. Not checked in the browser.
