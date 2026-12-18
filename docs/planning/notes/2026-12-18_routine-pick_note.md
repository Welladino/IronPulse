# Implementation Note

## Topic
- routine-pick

## Context
- This is step 3 of [Exercise selection and weekly rotation](../research/2026-12-18_exercise-selection-and-rotation_research.md). It uses the tags from [Exercise tags](2026-12-18_exercise-tags_note.md).
- After step 1, the AI saw all 887 movements with no sense of which ones matter. The prompt was long (14k tokens), and odd or unsafe picks were possible.

## Decision
- **`pickForRoutine`** (`src/lib/routinePick.ts`) chooses the list the routine AI sees:
  1. Only the user's equipment.
  2. No movements tagged "skip".
  3. **Level:** beginners get no olympic lifts and no expert-level movements. Intermediate lifters get expert-level movements only if they're staples. Advanced lifters get everything.
  4. **Injuries** (active ones only; the joint is read from the injury's own words by `injuredJoints`):
     - Severe: nothing that loads that joint, except warm-up and cool-down work.
     - Moderate: only staples that load it. The AI is told about the injury and chooses among them.
     - Mild: no change.
  5. **A set number per movement family** (squat 12, hinge 12, horizontal push 12, core 14 and so on), counted per muscle for isolation work (6) and stretches (4).
     - All staples are always kept, plus anything done in the last 12 weeks.
     - Other movements fill the remaining room, in an order mixed by the profile id and the quarter's start date. Two people with the same answers get different lists, but rebuilding gives the same one.
  6. **Goals add room:** Strength adds olympic lifts and main lifts, Hypertrophy adds isolation work, Fat Loss and Stamina add cardio and plyometrics, Flexibility adds stretches, mobility and yoga, Core Stability adds core, and Injury Rehab adds mobility and foam rolling.
- **The catalogue is grouped by movement family**, each heading naming its block (for example "## Hinge (block: Compound)"), with staples first. Each line is marked "staple" and/or "timed".
- The prompt tells the AI to:
  - Build sessions mostly from staples.
  - Take "block" from the section heading.
  - Give timed movements a time ("45s", "10 min"), never a rep count.
- **Candidates now carry their tags** (`family`, `tier`, `measure`) through `toCandidate` in `exerciseDb.ts`. This is shared with the swap and log lists, which otherwise work as before.
- **`looksCutShort`** in `plan.ts` treats a routine as an error ("The AI's answer stopped part way through. Try again.") when even its fullest phase has under half the training days, or under 2 movements a day. Before, such a routine was saved.
- **`test:ai:routine`** also reports how many timed movements were given a time.

## Rationale
- A shorter, relevant list is what a coach would choose from. The prompt dropped from about 14.2k to 7.5–9.3k tokens.
- Keeping every staple means the rotation in step 4 always has the common lifts to work with.
- Injury filtering only removes movements for severe cases. For moderate cases it keeps the staples, because the AI reads the user's own description of the injury and can choose safely among them.

## Impact
- New: `src/lib/routinePick.ts`, `tests/unit/routinePick.test.ts` (10 tests), and tests for the family grouping, the marks and `looksCutShort`.
- Typecheck, build and `npm test` pass (186 tests).
- **AI runs** (`npm run test:ai:routine -- --profile big`, OpenRouter `deepseek/deepseek-v4.1-flash-1214`, 18 Dec 2026):

  | | Step 1 (whole list) | Step 3, run A | Step 3, run B | Step 3, run C |
  |---|---|---|---|---|
  | Prompt tokens | 14,181 | 9,275 | 8,184 | about 9,300 |
  | Days and picks | 6 days per phase, 366 picks | 6 days per phase, 274 picks | 6 days per phase, 280 picks | 6 days per phase, 283 picks |
  | Distinct movements | 71 | 127 | 102 | 116 |
  | Distinct movements starting A–F | 38% | 40% | 38% | 40% |
  | Staples used (of 12 checked) | 9 | 9 | 9 | 9 |
  | Timed movements given a time | not checked | 149 of 149 | 145 of 145 | 152 of 156 |
  | Time | 309 s | 138 s | 130 s | 198 s |
  | Cost | $0.016 | $0.035 | $0.018 | not recorded |

- **One earlier run broke** (171 s, $0.006). The model reasoned through a full plan, then wrote a garbage character as the first exercise number and stopped, leaving one day with one movement per phase. The app saved that as a success, which is why `looksCutShort` was added. It's unclear whether the shorter list made this more likely or it was chance: three runs after it were fine. A rerun of the same model and profile is the fix for users, and the new error message says to try again.

## Follow-Ups
- In run C, Monster Walk was given "12 steps each way". Steps may suit it better than time, so consider tagging it reps.
- If the garbage-number failure comes back, change `exerciseId` to an integer in the schema, or retry once automatically.
- Step 4: slots and the weekly rotation scheduler.
- Step 5: timed sets in logging (the plan side, "45s", is now asked for).
