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

## Follow-up: YouTube button at night, day pop-up without This week

- The "Watch on YouTube" button on the white demo panel kept the night theme's dark shadow, which read as a black outline. It now has its own light style in both themes (`.ip-wk-frames-empty .ip-btn`).
- The day pop-up on the Workout page no longer has the This week section (week strip and sets per muscle). The Plan's Muscles worked covers the same ground. Its props, styles and the runbook and blog rows are removed.

## Follow-up: look before training, clearer Muscles worked

- Workout: while a session is planning (opened, not started), clicking a movement only shows its form demo; phones open the Form sheet. Sets open with Log sets or after Start session. The form demo header has a Swap button.
- Plan → Muscles worked: the block of text is replaced by a weekly-minimum line that says why the targets were lowered (`targetReasons` in `planning/coverage.ts`, tested), a three-part key (main 1 set, helping ½, steadying not counted), "10.5 sets · min 4" labels, and a note on stabiliser cards that steadying work counts there. The "/4" was the weekly minimum: 6 for main muscles, scaled down for beginners, no size goal, 1–2 lifting days, injuries or lighter weeks.
- Then: "Log sets" became a plain **Sets** button. Phones show the movement list on the page until the session starts (`phoneLogFirst` is off while planning unless Sets was tapped), with Sets in the header in place of Movements. The bottom sheet's close button has a fixed round size so it can't be squeezed.
