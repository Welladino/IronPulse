# Implementation Note

## Topic
- drop-yoga-tracks

## Context
- Yoga was removed on 21 Dec. Saved Yoga tracks then crashed the Plan page, so `normalizeProfile` loaded any track of an unknown type as a Stretching track, keeping its name and days ([planner fixes note](2026-12-20_planner-fixes_note.md), "Follow-up: saved Yoga tracks crashed the Plan page").
- Its yoga sessions and poses stayed in the saved routine until a rebuild. The poses had no picture or steps any more, as the yoga catalogue is gone.
- One real user besides the owner has a saved Yoga track. The user decided on 21 Dec to drop such tracks silently before `training-intelligence` merges to `main`, and to tell that person directly.

## Decision
- This replaces the "load as Stretching" rule. On load, a track whose type no longer exists is **dropped**, with no notice (`isKnownTrack` in `src/data/storage.ts`).
- What it built goes with it (`dropRetiredSessions`), in `routineDays`, every `phaseRoutines` and every `weekRoutines`:
  - its own sessions (`RoutineDay.track` is its name);
  - its warm-ups and finishers inside other sessions (`PlannedExercise.track` is its name);
  - any session left with no movements (older sessions with no track label).
- If no track is left, the profile gets the starting tracks, as a profile with no tracks always has.
- A kept track with the same name as a dropped one keeps its sessions, since sessions point at tracks by name.
- Workout history, logged sets and test days are not touched.

## Rationale
- Converting kept a track named "Yoga" with yoga sessions in it until a rebuild, so the person had to rebuild either way. Dropping it cleanly leaves no sessions without a track and no poses without pictures.
- Only one person is affected, and the user tells them to add a Stretching track and rebuild.

## Impact
- `src/data/storage.ts`: `knownTrackType` replaced by `isKnownTrack` and `dropRetiredSessions`.
- The next sync writes the profile back, so the dropped track and sessions leave the sheet too (the sheet's version history still has them).
- Tests in `tests/unit/data/blankProfile.test.ts`: tracks dropped, sessions and finishers removed in every saved routine, fallback to the starting tracks, and same-name tracks left alone.
- Checked: typecheck, `npm test` (324 pass), build. Not checked in the browser with a real saved Yoga plan.

## Follow-Ups
- Tell the affected person: their Yoga track is gone; add a Stretching track and rebuild the routine.

## Follow-up, 23 Dec: review fixes and Sun theme

A code review of `training-intelligence` against `main` found three planner bugs, now fixed:

- **Rebuild from your next session** (`planning/rebuildFrom.ts`) kept only finished weeks' own versions. A week edited on its own (or imported) for this week or later was dropped, even with "Keep movements I added or swapped by hand". With keep on, each such week now gets its phase's new days plus its own hand edits.
- **Kept hand edits** (`keepHandEdits` in `planning/weeks.ts`) were matched to new days by list position, so a new track could put them in another track's session. They now go to the day with the same weekday and track, or nowhere.
- **Push week back** (`planning/weekChange.ts`) piled the last day's session onto the one pushed into it. What was on the last day is now skipped, and the pop-up says so (`pushedOff`).

The review also flagged OpenRouter's `max_tokens` going from 60k to 100k in `Code.gs`. Left as it is: it works, and real requests use about 40k tokens.

UI changes in the same pass:

- Sun is now plain white with neutral greys (`tokens.css`; a warm off-white was tried first and dropped), with white plain buttons and a hairline edge (`--btn-edge`) so they show on the page and on cards.
- The day arrows on the Routine header are white on Sun's dark header and near-black on Night's light one (`Plan.css`).
- The focus outline on a Routine movement row now goes round the whole row.

Checked: typecheck, build, 327 tests; desktop 1440×900 in both themes on the demo. Not checked on a phone.
