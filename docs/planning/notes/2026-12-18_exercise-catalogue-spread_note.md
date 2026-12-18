# Implementation Note

## Topic
- exercise-catalogue-spread

## Context
- The routine was built from only 380 of the 887 movements, taken in alphabetical order. Compound lifts stopped at "Face Pull" and isolation lifts at "Lateral Raise". Staples like pull-ups, Romanian deadlift, overhead press, lat pulldown, rows, leg press, leg curls and extensions, and plank were never offered.
- This is step 1 of the plan in [Exercise selection and weekly rotation](../research/2026-12-18_exercise-selection-and-rotation_research.md).

## Decision
- **`getCandidateExercisesForAI`** (`src/lib/exerciseDb.ts`):
  - It no longer takes the first N of each group. It spreads the whole equipment-filtered list across kinds of movement (compound, isolation, core, stretch, cardio, yoga). Each main muscle takes turns within a kind, and the order within a muscle is mixed by a fixed hash of the id. Any cut is therefore a fair sample.
  - Powerlifting, olympic and strongman lifts now count as lifting. Before, only category "strength" did.
  - It takes a `limit` (default 380, as before).
  - With target muscles (swaps), those still come first.
- **The routine asks for the whole list** (`ROUTINE_CATALOGUE_MAX`, 1,200).
  - `routineCatalogue` in `src/ai/prompts/routine.ts` orders it by block, then main muscle, then name, and the prompt lists it numbered, under a heading per block.
  - The AI puts the number in `exerciseId` and the exact name in `exerciseName`.
  - `knownByNumber` in `src/ai/client.ts` maps the number back (it accepts "203", "#203" or 203). It still accepts ids and names, and trusts a real name over a number that disagrees.
  - The prompt now tells the AI to look through every section, not just the first entries.
- **`test:ai:routine`** now reports variety: distinct movements, the share starting with A–F (34% of the library), and which of 12 staples were used. It also reads OpenRouter answers.
- Unchanged: the AI provider logic (OpenRouter is used when its key is set), the swap and log prompts' own caps (260 and 200 lines), and `DEFAULT_OPENROUTER_MODEL`.

## Rationale
- Sending the whole list is cheap: the prompt went from about 9.9k to 14.2k tokens.
- Numbers are shorter than ids and harder to misspell.
- Grouping by block and muscle lets the model scan a section instead of reading a long alphabetical list.
- A mixed order by id hash avoids keeping only the first letters, which round-robin by muscle alone still did. The new unit test caught that.
- Tags and ranking by staples come in step 2. Until then there is no "staple first" order.

## Impact
- **Checks:** typecheck, build and `npm test` all pass (164 tests). New tests are in `tests/unit/exerciseCatalogue.test.ts`.
- **AI run** (`npm run test:ai:routine -- --profile big`, OpenRouter `deepseek/deepseek-v4.1-flash-1214`, 18 Dec 2026):

  | | Before (17 Dec, gemini-3.8-flash) | After (18 Dec, DeepSeek) |
  |---|---|---|
  | Catalogue sent | 380 movements, mostly A–F | 887 movements |
  | Prompt tokens | 9,897 | 14,181 |
  | Picks kept | 146 of 146 | 366 of 366 |
  | Distinct movements starting A–F | ~66% | 38% |
  | Staples used | few (most weren't offered) | 9 of 12 |
  | Time | 213 s | 309 s |
  | Cost | free tier | $0.016 |

- The comparison isn't one-to-one, since the model also changed. The skew toward A–F is gone, and every pick mapped to a real movement.
- Only 71 distinct movements across 366 picks: the same days repeat across all four phases. Weekly rotation (step 4) is meant to fix this.
- `docs/runbook/06-ai/ai-requests.md` now describes the numbered catalogue and the DeepSeek timing.

## Follow-Ups
- **Time is close to Apps Script's 6-minute limit.** 309 s, almost all of it writing the answer: 51k tokens, 17.6k of them thinking. The slot design in step 4 makes the answer much smaller. Until then, the big profile may time out on slower models.
- Yoga poses didn't load in the Node test (the catalogue had 887 entries, no poses), so the yoga part of the list wasn't tested here.
- Next: step 2, tagging the library.
