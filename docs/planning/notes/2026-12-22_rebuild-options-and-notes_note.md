# Rebuild options, notes boxes, AI log removed

## Context
- "Rebuild this day" went straight to the AI with no way to say what to change.
- After an injury mid-quarter there was no rebuild that left done work alone: Whole plan rewrote finished phases, and a week or month covers at most four weeks.
- Several notes boxes were one line, with no shared length limit.
- The Workout page's AI log (type what you did, the AI fills in sets) did what the set buttons already do.

## Decision
- **Rebuild this day** opens the Rebuild with AI pop-up for that day only (`dayOnly` in `RebuildModal.tsx`): quick picks that add a line to the notes, the notes box and "Keep movements I added or swapped by hand".
- **From your next session on**, a new rebuild scope (`planning/rebuildFrom.ts`). The user asked for the next session rather than the next week.
  - The current phase and every later one are asked for again, in the same two waves as a whole rebuild (`requestWholeRoutine` with `from`).
  - Finished weeks of the current phase are saved as their own week versions, so they keep their days and day names (a logged session counts as done by its day name).
  - This week: sessions already logged stay; the rest are new, matched by weekday and track.
  - Once training has started, the out-of-date banner's Rebuild opens on this option.
- **Notes boxes**: every multi-line box grows with its text (up to 320px, then scrolls) and takes at most 500 characters (`TEXT_MAX` in `TextField.tsx`), with a counter from 400. Feedback keeps 4,000 (the server checks it). Now multi-line: Notes for the AI (tracks), a movement's Notes, an injury's What to avoid. The rebuild notes, the 12-week ask box and the coach chat use the same limit. The form check's answer box is left alone, since it holds pasted AI output.
- **AI log removed**: the Workout tool, `AiLogSheet.tsx`, `aiParseLog`, `prompts/parseLog.ts` and `withLoggedEntries`.

## Checks
- Typecheck, 304 tests (new `rebuildFrom.test.ts`) and the build pass.
- AI tests not run, per the user; the new rebuild and the day pop-up are not checked in a browser.

## Follow-up: legend, warm-up cardio, wider pop-up (2026-12-22)

- Calendar legend: "No gym" and "One strip per session on a day" removed. This week is a soft green band, the same colour as the current set in a workout, on the desktop grid, the legend and the phone week cards. The dashed outline on no-gym days stays on the grid.
- Warm-up cardio: 1 × 60s on a treadmill or bike was too short. Steady-cardio warm-ups are now one set of at least 5 minutes (`planning/warmupCardio.ts`): asked for in the routine prompt, enforced after the AI answers, and applied on load to saved plans. Skipping and jumping drills are left alone.
- Rebuild with AI is 720px wide on desktop so "From your next session on" fits.
- Typecheck, 306 tests and the build pass. The prompt changed; the AI tests were not run, per the user.
