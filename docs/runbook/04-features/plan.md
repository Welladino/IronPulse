# Plan

The Plan page is first in the menu, because everything else depends on it. It has four steps (`components/Plan/`, `PLAN_SUBS` in `AppFrame/nav.ts`).

## 1. Profile (`StepYou.tsx`)

Name, age, experience and units; goals and gear; injuries.

- **A new profile starts empty:** no experience, goals or gear are picked for the person (`createBlankProfile` in `lib/storage.ts`). The step can't be saved until all three are chosen. The first save suggests tracks, and so phases, from the goals picked; after the Tracks step is done, changing goals no longer resets tracks.

- **Gear:** the routine only uses the gear picked here. "Full Gym" replaces the other choices.
- **Injuries:** where, how bad, what to avoid (optional), and "What's going on" in the user's own words. Click an injury to edit it. Switching one off keeps it but stops the AI working around it. All of this goes to the routine, swap and coach prompts.

Changing anything that affects the routine marks the Routine step out of date, so the user can rebuild or keep it.

## 2. Tracks (`StepTracks.tsx`)

A track is a kind of training: strength, yoga, cardio, rehab and so on (`TRACK_PRESETS` in `lib/plan.ts`).

- **Dedicated days:** the track has its own weekdays. `trackDays()` spreads the first track evenly and gives later tracks the free days, so no two dedicated tracks share a day.
- **Add-on:** the track adds a block to every session, e.g. prehab.
- **Progression:** how the 12 weeks split into phases. `syncPhases()` turns it into phases that always cover weeks 1–12 with no gaps.
- **Ask the AI:** describe what you want, and `aiPlanProgression` suggests phases.

## 3. Routine (`StepRoutine.tsx`, `PlanBuilder.tsx`)

The days and exercises for each phase.

- **Build my routine** sends the profile, tracks, phases, injuries and a list of suitable exercises to the AI (`requestRoutine` in `lib/plan.ts`, prompt in `ai/prompts/routine.ts`). One answer holds every day of every phase.
- **It takes 1–3 minutes** for a whole plan. The wait screen shows the steps, a progress bar and a clock. The build state lives in `buildStore.ts`, outside the page, so leaving and coming back still shows it. While it runs, the browser tab's title says so, and if the tab is in the background when it finishes, the title says "✓ Routine ready".
- **Rebuild with AI** can redo the whole plan, a month, a week or one day, with extra requests. "Keep movements I added or swapped by hand" keeps hand edits (`keepHandEdits`).
- **By hand:** start from blank days and pick exercises from the library.
- A week can have its own version (`weekRoutines`); otherwise it uses its phase's days (`phaseRoutines`), then the base days (`routineForWeek`).

If the AI answer can't be used, the user sees why and their profile and tracks stay saved. See [troubleshooting](../07-operations/troubleshooting.md).

## 4. Calendar (`StepCalendar.tsx`)

The 12 weeks laid out by date: the start week, which day trains what, and moving or skipping a day (`scheduleForWeek`, `applyMove`).
