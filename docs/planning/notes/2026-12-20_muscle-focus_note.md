# Implementation Note

## Topic
- muscle-focus: Phase 2 of the training-intelligence work (branch `training-intelligence`): muscle priorities, finer muscle data, stability work, coverage across tracks. Follows [planner-fixes](2026-12-20_planner-fixes_note.md).

## Context
- The plan for Phase 2 asked for: muscle group preferences (balanced, upper, lower, custom); picking specific muscles, including easily missed ones (hip adductors, rotator cuff, glute medius); stability work without overloading the plan; richer exercise data (primary, secondary, stabilisers, patterns); coverage that tells direct from indirect work and finds gaps; and tracks that work together.
- The free library names only 17 broad muscles ("shoulders", "abductors"). It has no rotator cuff or glute medius, and nothing about stabilisers. Movement patterns already came from `lib/exerciseTags.ts`.
- The test copy of the library (`tests/fixtures/exercise-library.json`) had no secondary muscles or level.

## Decision
- **Finer muscles** (`lib/muscles.ts`): 22 muscles in three regions. Upper: chest, front, side and rear shoulders, rotator cuff, upper back, lats, traps, biceps, triceps, forearms, neck. Core: abs, obliques, lower back. Lower: glutes, glute medius, hip adductors, hip flexors, quads, hamstrings, calves. `muscleUse(ex)` gives each movement's direct, indirect and stabiliser muscles plus its pattern:
  - library primary → direct, library secondary → indirect, mapped to the finer names by the movement's pattern and name (a press's "shoulders" is front delts, a row's is rear delts, a lateral raise's is side delts, rotations are the rotator cuff; abductors are glute medius);
  - stabilisers by pattern: rotator cuff for presses and pulls, glute medius, adductors and obliques for single-leg work, trunk for squats, hinges, standing presses and carries;
  - extra rules (squats and lunges also work the adductors and glutes; leg raises the hip flexors) and a hand list of 25 movements the rules get wrong (Face Pull, Pallof Press, Monster Walk, Turkish get-ups, Sumo Deadlift…);
  - `npm run muscles:report` writes every movement's muscles to a CSV for review.
  - Shins (tibialis) were left out: the library has no movement that trains them, only foam rolling and a stretch.
- **Muscle focus** (`profile.muscleFocus`, Profile step "Muscle focus" card): Balanced / Upper body / Lower body / Custom, muscle chips by region (stability muscles marked), and a Stability work switch, on by default. Upper or lower makes that half's main muscles priorities; Custom uses only the picked muscles.
- **Picking** (`lib/routinePick.ts`): the emphasised half's movement patterns get 3 more each, and its isolation muscles 2 more. Then, on top of the family budgets, up to 6 movements that train each priority muscle directly and 4 for each stability muscle, staples first.
- **Prompt** (`ai/prompts/routine.ts`): the catalogue's muscle column now shows the finer direct muscles ("Rotator cuff", "Side shoulders"). New rule 6 gives weekly set targets: 10+ for priorities, 6 for other main muscles, 4 for the other half, and 2–3 sets each for rotator cuff, glute medius, adductors and obliques, as one or two accessories per lifting day, about 10 minutes at most. New rule 7 covers work across tracks: count every track's sets, no exercise twice in a day, no hard work for the same muscles on back-to-back days, no hard intervals or jumps the day before heavy squats or deadlifts, and stability work placed where it supports the lifts.
- **Check** (`lib/routineCheck.ts`): also removes a second copy of the same movement in one day.
- **Coverage** (`lib/coverage.ts`, Routine step "Muscle coverage" card): sets per muscle for the week shown, across every track. Direct sets count in full and helping sets count half (the usual way to count volume). Steadying sets are shown, and count only for the stability muscles, where 6 or more counts as covered. Stretches, yoga poses and tests don't count. The card lists priorities and muscles below target, can show every muscle, and flags muscles with 4+ direct sets on back-to-back days.
- The test library now has `secondaryMuscles` and `level`, copied by id from the free library's `dist/exercises.json`.

## Rationale
- Rules plus a short hand list cover all 887 movements, keep working when the library adds more, and can be checked in one CSV. Hand-tagging 887 entries can't.
- Set targets give the AI something it can count. The coverage card lets the athlete see the same numbers instead of trusting the AI.
- Stability work goes in as targets and extra candidates, not as a forced block, so it fits into existing sessions instead of adding one.

## Checks
- Typecheck, build, `npm test` (253 pass; new `tests/unit/muscleFocus.test.ts`; catalogue test updated for the finer muscle names).
- `npm run test:ai:routine -- --profile small` (balanced, stability on): 0 fixes. Gaps by phase: side shoulders 3/6 in phase 1; side shoulders, abs and glute medius 1/2 in phase 2; side shoulders and abs in phase 3; several muscles just under target in phase 4, the lighter phase.
- `--focus lower:glute-med,adductors`: 0 fixes. Glutes, quads, hamstrings and adductors met their 10-set targets in most phases. Glute medius reached 5–8 of 10, short because the library has only two movements that train it directly. Calves reached 9.5 of 10 once. Abs and side shoulders fell under target in some phases.
- Not checked in the browser: the Profile card and the coverage card at 1440×900 and 390×844.

## Impact
- `CandidateExercise.targets`, `UserProfile.muscleFocus`, `MuscleFocus` and `MuscleEmphasis` types.
- Docs: runbook `04-features/plan.md` and `01-overview/code-map.md`, `tests/integration/README.md`, blog post `ai-plan`.

## Follow-Ups
- Lighter phases are judged against the same targets; scale them down by the phase's lighter sets.
- The library has few movements for glute medius (Monster Walk, Thigh Abductor) and none for shins; adding a few of our own (clamshell, Copenhagen plank, side-lying hip abduction, tibialis raise) needs pictures and licences (Phase 5).
- Phase 3 can use `muscleUse` to explain what a swap changes.

### Follow-up: Stabiliser work goal and card buttons (21 Dec)
The user found the Stability switch and the pill chips hard to read. Changes:
- New goal **Stabiliser work** in the Goals list (`FitnessGoal`, `GOAL_OPTIONS`). `focusOf` sets `stability` from it when the profile's goals are known, so the switch in Muscle focus is gone. Saved `muscleFocus.stability` values are ignored, with no conversion (no backward compatibility, as decided). "Core stability" stays as its own goal (bracing and spine).
- Muscles to prioritise are card buttons (name, "Stabiliser" tag, check circle) in a grid, two columns on phones, instead of chips. The rest of Goals and gear is unchanged.
- The demo profile and the AI test fixtures include the new goal. Test in `tests/unit/planning/muscleFocus.test.ts`.

