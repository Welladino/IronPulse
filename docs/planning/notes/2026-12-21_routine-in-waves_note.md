# Routine built in waves; rebuilds ask only for their part

## What changed

- **Whole plan** (`requestWholeRoutine` in `planning/request.ts`): phase 1 first, then the other phases at the same time. Each later call is shown phase 1's days, one line each (`dayLines`), so the main lifts carry on. A phase that fails is tried once more.
- **Rebuilds** (`RoutineScope` on `requestRoutine`): a week or month asks only for the phases it falls in. One day asks for that one session (its weekday and track), with the rest of the week listed so it doesn't clash. A day with no weekday falls back to building its phase.
- **Prompt** (`ai/prompts/routine.ts`): `buildPhases`, `onlyDay` and `builtContext` change the "return" rule and add an ALREADY BUILT list. All planned phases are still listed for context.
- Checks (`checkRoutine`, `routineProblems`) run only on the phases asked for; a day rebuild expects only its one session.

## Why

A rebuild of one day used to build all 12 weeks and keep one day. The last logged full build took 150 s and 58k output tokens (33k thinking). Close to the 100k cap, a run was cut off ("The AI's answer was too long") after minutes of waiting.

## Checked

- Typecheck, build, unit tests (299 pass; `tests/unit/planning/routineScope.test.ts` is new).
- Not run against a real model. The user tests on the preview site.

## Open

- The four calls send the prompt four times (about 10k input tokens each); input is cheap, so the cost change is small.
- Phases 2+ can't see each other, only phase 1. The weekly rotation adds variety anyway.
