# Implementation Note

## Topic
- exercise-tags

## Context
- This is step 2 of [Exercise selection and weekly rotation](../research/2026-12-18_exercise-selection-and-rotation_research.md). The weekly rotation and the filtering need to know, for each movement, its pattern, whether it is a staple, which joints it loads, and whether it is counted in reps or time. The free library has none of this.
- It follows [Whole exercise list for the AI](2026-12-18_exercise-catalogue-spread_note.md).

## Decision
- **`src/lib/exerciseTags.ts`** gives every movement these tags:
  - **family:** squat, lunge, hinge, h-push, v-push, h-pull, v-pull, olympic, carry, core, isolation, plyo, cardio, mobility, stretch, smr or yoga.
  - **muscle:** the first primary muscle.
  - **tier:** staple, niche or skip.
  - **joints:** any of knee, back, shoulder, wrist, elbow.
  - **measure:** reps or time.
  - **role:** main, accessory, prep or conditioning.
- **How tags are set:** rules read the category, mechanic, force, muscle and name. Hand-picked lists sit on top:
  - `STAPLES`: 264 names.
  - The skip list: strongman gear, chains, reverse bands, lifts from blocks, pool and outdoor cardio, neck harness work, behind-the-neck lifts, and a few odd drills.
  - Overrides where the rules guess the family or the measure wrong.
- `exerciseTags(ex)` works a movement's tags out once and keeps them. Nothing is stored, so the localStorage cache and the sheet are unchanged.
- **Results for the 887 gym movements:**
  - Tier: 264 staple, 553 niche, 70 skip.
  - Measure: 153 timed, 734 reps.
  - Role: 298 can be a main lift.
- **Yoga poses** (fetched at runtime) are tagged by the same rules: family yoga, measured in time, role prep. Arm balances and inversions are niche.
- **`npm run tags:report`** writes every movement's tags to `tests/integration/output/exercise-tags.csv` (git-ignored), sorted by family with staples first, for checking by eye.
- The app doesn't use the tags yet. Step 3 (filtering) and step 4 (rotation) will.

## Rationale
- The brief planned an LLM first pass saved as a JSON file. Rules plus hand-picked lists turned out better for this library:
  - The names are very regular ("Barbell …", "… Curl", "… -SMR").
  - The result is reviewable as code.
  - It needs no build step or API cost.
  - It also tags yoga poses and anything upstream adds later.
  - A wrong tag is fixed with one line in an override list.
- The staples are hand-picked so they're decided deliberately, not guessed by the rules.
- The library is still fetched from jsDelivr at runtime. Keeping our own copy wasn't needed for tags, because they're worked out from each movement's own fields.

## Impact
- New: `src/lib/exerciseTags.ts`, `tests/unit/exerciseTags.test.ts` (8 tests), `tests/integration/tagsReport.ts` and the `tags:report` script.
- **The tests check that:**
  - Every staple is a real name.
  - 33 well-known lifts land in the right family.
  - Timed and reps movements are measured the right way.
  - The skipped movements are skipped.
  - Every main family has at least 4 staples.
  - Roles, joints and yoga poses are tagged correctly.
- Typecheck, build and `npm test` pass (172 tests).
- The code map in `docs/runbook/01-overview/code-map.md` and the integration test README mention the new file and script.

## Follow-Ups
- **The user should review the staples and the timed list** in the CSV. Change `STAPLES`, `SKIP_NAMES`, `FAMILY_OVERRIDES` or `TIMED_OVERRIDES` where they disagree.
- **Joint tags are rough.** For example, a barbell squat loads both knee and back, but a leg press only knee. Check them against real injury cases when step 3 starts filtering by them.
- **Some families are thin on staples:** carry has 1 and olympic has 6. The scheduler's fallback rules (from the brief's decisions) cover that.
- **Next:** step 3, filtering and balancing the AI's list with these tags.
