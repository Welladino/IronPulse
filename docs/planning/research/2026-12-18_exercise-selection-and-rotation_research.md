# Research Brief

## Topic
- exercise-selection-and-rotation

## Question
- When it builds the 12 weeks, how does the AI get to see the whole exercise library, instead of the few it sees today?
- How do we give each week a fresh mix of exercises, main lifts included, without losing track of progress?
- How should stretches, foam rolling, cardio and holds be planned and logged by time, not reps?
- Which AI and model setup makes this workable while the free Gemini key is heavily throttled?

## Summary
- The AI only sees 380 of the 887 gym exercises, and they are picked in alphabetical order. Compound lifts stop at "Face Pull" and isolation lifts at "Lateral Raise", so staple lifts after F (pull-ups, Romanian deadlift, overhead press, lat pulldown, rows, leg press, leg curl and extension, plank) are never offered. In the last test run, 97 of the 146 exercises started with A to D. The examples in the prompt are not the cause.
- Recommendation: tag our own copy of the library once (movement family, muscle, staple / niche / skip, joint stress, reps or time), filter and balance it in code, and have the AI design **slots**. A scheduler in code then fills each slot week by week, and **every slot rotates**: main lifts get a new variation each week, and an accessory exercise does not come back for at least 3 weeks, anywhere in the 12 weeks.
- Timed exercises get their own way to plan and log (seconds and a timer, not reps). Keep the AI provider logic as it is: when an OpenRouter key is set, calls go to OpenRouter.

## Sources
- `src/lib/exerciseDb.ts`: `getCandidateExercisesForAI` (the 380 cap and the alphabetical slices), `classifyExerciseBlock`, `filterExercisesByUserEquipment`.
- `src/ai/prompts/routine.ts`: the routine prompt. The catalogue is sent as `id | name | block | muscles | equipment`, cut at 380 lines (`catalogLines`).
- `src/ai/client.ts`: `aiGenerateRoutine` drops any exercise the AI returns that wasn't in the list it was offered (`known()`).
- `src/lib/plan.ts`: `routineForWeek` (a week's own version, else its phase's days, else the base days), `requestRoutine`.
- `src/types.ts`: `PlannedExercise` (`targetReps` is free text), `LoggedSet` (weight, reps, rpe only).
- `apps-script/Code.gs`: `provider_()` (OpenRouter wins when its key is set), the set columns written to the sheet.
- `tests/fixtures/exercise-library.json`: a copy of free-exercise-db (887 entries). Checked with a short script on 2026-12-18.
- `tests/integration/output/2026-12-17T16-05-39-097Z_routine-big-run1.json`: the run whose picks are counted above.
- Options Gemini suggested (enriched JSON, embeddings, MiniSearch / Orama, tool calling, DuckDB / SQLite in the browser), compared below.

## Findings

### Why the AI misses most of the library
- `getCandidateExercisesForAI` takes the first 110 compound lifts, 110 isolation lifts, 50 stretches, 48 yoga poses, 35 cardio and plyometric moves and 27 core moves, in the library's order, which is alphabetical. Those add up to the 380 cap, so the final "fill from the rest" step adds almost nothing.
- The compound and isolation groups only take category `strength`. The powerlifting, olympic and strongman categories (94 exercises) are mostly left out.
- The library has no movement pattern, no sense of which lifts are staples, and no joint-stress or "timed" information. The only grouping is `classifyExerciseBlock`, which guesses from category and muscle.

### Ways to show the AI the library (Gemini's list)
| Option | Verdict | Why |
|---|---|---|
| Enriched JSON built ahead of time, filtered in JS | **Use** | No extra requests, works with any OpenRouter model, < 1 ms to filter. |
| Pre-computed embeddings | No | The search text must be embedded by the same model that built the embeddings. That ties us to one embedding provider, which clashes with choosing models freely on OpenRouter. It also adds a request on a throttled key. With ~900 items, the main model handles "gentle on front delts" well once its list is short and relevant. |
| MiniSearch / Orama | Later, separately | Useful for search in the swap modal, and for matching names the AI writes in log parsing. Not needed for building the routine. |
| Tool calling (the model searches the library) | No | Each call is another trip through Apps Script, so it uses up the throttled limit and runs into the 6-minute cap. Support also varies across OpenRouter models. |
| DuckDB / SQLite in the browser | No | 0.4–2.8 MB to filter 900 rows that `Array.filter` handles instantly. |

### Tagging the library
- Keep our own snapshot of free-exercise-db in the repo (the fixture already is one) instead of downloading it at runtime. Tags go in a file keyed by exercise id. Photos still come from the CDN. The yoga poses would get the same tags.
- Tags per exercise:
  - **Movement family:** squat, hinge, lunge, horizontal push, vertical push, horizontal pull, vertical pull, carry, core (anti-extension, anti-rotation, flexion), isolation by muscle, conditioning, mobility.
  - **Main muscle**, cleaned up from `primaryMuscles`.
  - **Staple / niche / skip.** "Skip" covers self-massage (SMR) moves, strongman events and odd duplicates.
  - **Joint stress:** knee, lower back, shoulder, wrist, elbow.
  - **Measured by:** reps, time, or time and distance.
  - **Role:** whether it can be a main lift, an accessory, or both.
- An LLM does the first pass offline. The user checks the staples and the timed list by eye. A unit test checks that every tag points to a real id and uses allowed values.

### Filtering in code (when nothing is filled in)
With a full gym, no injuries and no notes, the filters drop almost nothing. The list is still shaped by:
- **Tier.** Exercises tagged "skip" are removed.
- **Experience level.** Beginners don't get expert olympic lifts.
- **Goal.** It changes how much of each kind goes in: hypertrophy means more isolation and cable or machine work, strength means barbell staples first, fat loss means more conditioning.
- **Training history.** Lifts that moved stay, and lifts that stalled are replaced.
- **A set number of places per movement family** (for example 8–15), so no family crowds out another, and staples are listed first in each family.

The list goes to the AI in a short format, with numbers in place of the long ids (`#203 Romanian Deadlift | hinge | hamstrings | barbell | staple`). Code maps the numbers back to ids.

### Slots and weekly rotation
- The AI designs **slots** for each phase: for example "main squat 4×6", "vertical pull 3×10", "side delts 3×15", each with its movement family, muscle, sets, reps, rest, section and track. It no longer chooses the exact exercise for every week. Its answer gets smaller, so it is faster and less likely to be throttled.
- A **scheduler in code** fills every slot for all 12 weeks when the routine is built:
  1. List the exercises that fit the slot (family and muscle, equipment, injuries, level).
  2. Remove anything still in its no-repeat gap, or already used elsewhere that week.
  3. Score what's left: staples first, then whatever has gone longest unused. A seeded shuffle (profile id plus quarter) breaks ties.
  4. Take the top one.
- **The rules:**
  - **Main lifts** get a new variation of the same family every week (for a squat slot: back squat → front squat → hack squat → safety-bar squat). The same lift returns after at least 2 weeks.
  - **Accessories** do not repeat for at least 3 weeks: something done in week 1 can come back in week 5 at the earliest. Each accessory slot needs at least 4 options.
  - The gap counts across **all 12 weeks and every day of the week**, not just within a phase.
  - **Beginners** rotate main lifts more slowly (every 2–3 weeks), so they have time to learn them. The accessory rule applies to everyone.
  - The **phase** still sets sets, reps, rest and intensity. The rotation only chooses which exercise.
- **The result is saved with the plan**, as a small list of exercise ids per week, day and slot. Past weeks then never change if the tags change, and each week can be seen and edited ahead of time. A week edited by hand (`weekRoutines`) and exercises added by hand (`byHand`) still win. A "keep every week" pin on an exercise is optional.
- **When options run out** (dumbbells only, bodyweight only), the scheduler takes the option with the longest gap and marks the repeat in the plan. It never invents an exercise.
- **Progress:**
  - The "last time → today" target still looks up the exact exercise, which might be from 3 weeks ago. That's fine, because it's still that lift's own history.
  - Charts group variations by family and show estimated 1RM, so progress shows across the rotation.
  - The scheduler makes sure a lift with a test day comes up at least once in the 2–3 weeks before its test week.

### Timed exercises
- Today every set is weight × reps × RPE (`LoggedSet`), so a foam roll or a bike shows "3 × 10".
- With the "measured by" tag:
  - The plan shows "3 × 45 s" or "10 min", and the AI is told to give seconds for timed slots.
  - Timed sets show a Seconds field and a start/stop timer in place of Reps. The weight field is hidden unless it is a loaded carry or a weighted hold.
- **Storage:** add a `seconds` field to the set and a column in the sheet. This needs `Code.gs` and the sync to change, and users must update their script. The other way, storing seconds in `reps`, avoids a script update but makes the sheet confusing.
- This is a bigger UI change, so it gets a mockup in `research/mockups/` first.

### AI provider and models
- Keep `provider_()` as it is: when `OPENROUTER_API_KEY` is set, every call goes to OpenRouter. This makes testing easier than with the throttled free Gemini key.
- Smaller answers (slots, numbers for ids) cut the time and tokens per routine on any provider.
- Possible later additions:
  - A model per task (for example `OPENROUTER_MODEL_ROUTINE`, falling back to `OPENROUTER_MODEL`), so the routine, which is built once a quarter, can use a stronger model while chat stays cheap.
  - OpenRouter's fallback list of models.
- Extend `test:ai:routine` to report:
  - Staple coverage per movement family.
  - The share of valid ids.
  - The spread of first letters.
  - Slot balance.

  Models can then be compared on numbers, not by feel.

## Recommendation
Build it in this order. Each step is useful on its own:
1. **Quick fix.** Replace the alphabetical slices with a balanced pick across the whole equipment-filtered list. Send it in the short format with numbers in place of ids. Check with `test:ai:routine` through OpenRouter.
2. **Tag the library.** Keep our own snapshot, add the tags file, review the staples and the timed list, and add a unit test for the tags.
3. **Filter and balance in code** using the tags (tier, level, goal, history, places per family).
4. **Slots and the scheduler.** The AI returns slots per phase, and code fills all 12 weeks under the rotation rules. Save the result with the plan, and update `routineForWeek`, the calendar and the preview to read it.
5. **Timed sets.** Mockup first, then the `seconds` field, the sheet column, the script change and the timer.

Later, separately: a model per task on OpenRouter, and MiniSearch for the swap modal.

## Decisions (2026-12-18)
1. **Limited equipment.** When a slot runs out of options for the user's equipment, the scheduler adds **bodyweight** exercises of the same family and muscle. Bodyweight always counts as available for this, even if "Bodyweight" wasn't ticked. It never moves to a different family, and never uses equipment the user didn't choose. If there are still too few options, it allows a repeat with the longest gap available and marks the repeat in the plan.
2. **Beginners** rotate main lifts every 2 weeks. Intermediate and advanced lifters rotate them every week. The 3-week no-repeat rule for accessories applies to everyone.
3. **Saved rotation** lives in the plan data, next to `phaseRoutines` and `weekRoutines`: a small list of exercise ids per week, day and slot. No new sheet tab.
4. **Older plans** stay as they are, with no rotation, until the user rebuilds with the AI. **"Start the 12 weeks again"** works the rotation out again from week 1. It keeps each slot's design, picks fresh exercises, and takes the last weeks of the old round into account so the first new weeks don't repeat them.
5. **Strength block.** The main lift rotates during the Volume phase and stays the same through the Strength and Peak phases, so the user can peak and test it. Accessories keep rotating as normal.
6. **Model.** Testing uses OpenRouter with `deepseek/deepseek-v4.1-flash-1214`, set by the user through `OPENROUTER_MODEL` in Script Properties. Once the changes are in, the user tests by hand and tries other models themselves. `provider_()` stays as it is, and `DEFAULT_OPENROUTER_MODEL` is unchanged.

## Open Questions
- None for now. Revisit after the manual tests in decision 6.
