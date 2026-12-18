# Implementation Note

## Topic
- weekly-rotation

## Context
- This is step 4 of [Exercise selection and weekly rotation](../research/2026-12-18_exercise-selection-and-rotation_research.md). The user wanted every week to feel different, main lifts included, and an accessory not to come back for at least 3 weeks.
- Before, every week of a phase repeated the same exercises.
- It follows [Filtered exercise list for the routine](2026-12-18_routine-pick_note.md).

## Decision
- **Slots** (`PlannedExercise.slot`: family, muscle, `main`). `withSlots` in `src/lib/rotation.ts` gives one to every movement the AI picks, when `requestRoutine` builds the days. The first two main-section lifts of a day that can lead a session are its main lifts. Movements added by hand and test-day movements get no slot.
- **The rotation** (`QuarterPlanConfig.rotation`) is built by `buildRotation` for all 12 weeks and saved with the plan. It's compact: ids and names are listed once, and each week maps a slot's uid to an index. About 30k characters for the big test profile.
  - **Main lifts:**
    - A new variation of the same family every week (every 2 weeks for beginners).
    - In a Strength block they change only in the first phase, then hold through each later phase.
    - One comes back after 2 weeks or more.
  - **Accessories:** a new movement every week, back after 4 weeks or more (week 1, then week 5 at the earliest).
    - The gap counts across all 12 weeks and every day.
    - Nothing is used twice in a week.
    - Isolation work, stretches and foam rolling keep the slot's muscle.
    - Timed slots stay timed.
  - **Warm-up, cool-down and carries** (mobility, stretch, foam rolling, yoga, carry): these change week to week when they can and may come back after one week off. A repeat here isn't flagged. This changes decision 2's "3 weeks for everyone", for the reason under Rationale.
  - **Order of choice:**
    1. The first week of each phase keeps the AI's own pick when the rules allow.
    2. Otherwise the best free option scores highest for: staple, then a main-capable lift for main slots, then same muscle, then same equipment, then longest unused, with a seeded tie-break.
    3. If the user's equipment has nothing free, bodyweight options of the same family come in.
    4. Then the longest-rested option, listed in `rotation.repeats`.
    5. If nothing at all is allowed (for example a squat slot after a new severe knee injury, or leg extensions for dumbbells only), the slot keeps its planned movement and is listed in `rotation.blocked`.
- **Showing it:** `routineForWeek` applies the week's rotation to the phase's days. A week's own version (`weekRoutines`) doesn't rotate. The calendar, the workout and the session preview all read through `routineForWeek`, so they show the rotated movements.
- **Keeping it current:** an effect in `App.tsx` rebuilds the rotation when `rotationSignature` changes. The signature covers the phase days' slots, start date, progression, level, equipment and active injuries.
  - Weeks before the current week keep their movements.
  - A new 12 weeks (new start date) counts the old round's weeks 10–12 as just done, so week 1 doesn't repeat them.
  - Plans without slots (built before this change) don't rotate until they're rebuilt with the AI.
- **The prompt** says each pick is a slot for the phase's first week, that the app rotates them, to put main lifts first, and to keep notes at most 15 words and about the slot.
- **`test:ai:routine`** reports the rotation: distinct movements, the share of slots changing week to week, early repeats and blocked slots.

## Rationale
- **Rotation in code, not the AI:** it follows the rules exactly, can't invent movements, takes 20–40 ms, and keeps the AI's answer short.
- **Saved, not worked out each time:** past weeks stay as they were when tags or rules change later, and every device shows the same weeks. The signature check means it only rebuilds when its inputs change.
- **The looser warm-up rule:** the big profile has a warm-up in all 6 sessions, and there are only 14 mobility drills. Under the 4-week gap, 97 of 114 mobility slot-weeks had to repeat. Repeating ankle circles in warm-ups is normal, so flagging it would only be noise.

## Impact
- New: `src/lib/rotation.ts` and `tests/unit/rotation.test.ts` (15 tests). The tests cover:
  - Main-lift marking, week-1 picks and a change every week.
  - The 2- and 4-week gaps, no reuse in a week, and family and muscle kept.
  - Beginners holding for 2 weeks and the Strength block.
  - Equipment with bodyweight fallback, and same input giving the same output.
  - Past weeks kept on a rebuild, a new injury blocking slots, a new round, applying the rotation, and old plans left alone.
- Changed: `ExerciseSlot` and `Rotation` types, `allowedForUser` split out of `routinePick.ts`, `routineForWeek`, `requestRoutine`, `App.tsx`, the routine prompt, and the `plan.md` and `ai-requests.md` runbook pages.
- Typecheck, build and `npm test` pass (201 tests).
- **AI runs** (`npm run test:ai:routine -- --profile big --runs 2`, OpenRouter `deepseek/deepseek-v4.1-flash-1214`, 18 Dec 2026). The rotation numbers are rebuilt from the saved answers with the real library, including 47 yoga poses, after the fixes below:

  | | Run 1 | Run 2 |
  |---|---|---|
  | Time | 104 s | 128 s |
  | Answer | 80,658 chars | 81,878 chars |
  | Picks (all 4 phases) | 205 | 251 |
  | Staples used (of 12 checked) | 7 | 10 |
  | Timed movements given a time | 103 of 103 | 128 of 128 |
  | Distinct movements over 12 weeks | 257 | 278 |
  | Slots that change week to week | 96% | 87% |
  | Early repeats | 23 of 616 | 18 of 765 |
  | Blocked slots | 0 | 0 |

- For comparison, step 3 answers were 120–145k characters, and a whole quarter used only 102–127 distinct movements.
- The early repeats left are real shortages: outer-thigh (abductor) isolation, timed core, a few cardio moves.
- **Fixed during checks:** when a warm-up slot found a fallback, it was still marked blocked and the fallback was thrown away. A new test covers this.

## Follow-Ups
- Show `rotation.blocked` in the app with a prompt to rebuild, and optionally mark `repeats`. Today they're only recorded. A severe injury already marks the routine out of date.
- Make sure each lift that has a test day comes up in the 2–3 weeks before its test week. That was in the brief but isn't built yet.
- Not checked in the browser: the calendar, session preview and workout with rotated weeks, and how the 30k-character rotation behaves in a sheet sync.
- The sheet's Routine tab still lists each phase's first-week movements, not the rotation.
- Step 5: timed sets in logging.
