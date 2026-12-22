# Implementation Note

## Topic
- move-and-swap-sessions

## What changed
- The Workout page's move pop-up (`pages/workout/MoveSessionModal.tsx`) was rebuilt from the mockup [2026-12-22_move-and-swap-sessions.html](../research/mockups/2026-12-22_move-and-swap-sessions.html):
  - four actions as tiles: **Move it** (**Do it later** for a missed day), **Swap days** (new), **Push week back**, **Skip it**;
  - a week strip to tap the day for Move and Swap, and a second strip with the week after the change, moved days outlined with "was Mon";
  - short names (`shortDayName`): no weekday or track prefix, which also fixes the "MON · MON" eyebrow; a day's other sessions show as chips ("+ Stretching");
  - a recovery check line, green or amber;
  - on phones, a 2×2 grid of actions and the week as a list.
- New `planning/weekChange.ts`: `changeWeek` (move, swap, push, skip), `dayGroup`, `hardMuscles`, `checkWeek`. Everything on a day that isn't done moves as one; done sessions stay. The day's own **Skip** button skips its whole day too.

## Why
- The old pop-up crammed full names into two grids of bright tiles, hid options behind scrolling, and treated a day's stretching session as a second workout: moving Monday left its stretch behind and warned about "two sessions on Wed".
- The user asked whether swapping today and tomorrow is a good idea: usually yes, as the week's training is the same. The check speaks up only when a change puts the same big muscles hard on back-to-back days, two strength sessions on one day, or three strength days in a row.

## Checked
- Typecheck, `npm test` (321 pass, including `tests/unit/planning/weekChange.test.ts`), build. Not yet looked at in the browser (the user checks UI).
