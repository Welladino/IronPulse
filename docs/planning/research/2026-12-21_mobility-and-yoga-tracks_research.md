# Research Brief

## Topic
- mobility-and-yoga-tracks

## Question
- Yoga is hard for beginners, and today the Yoga track is also where stretching lives. Should yoga be a track of its own, with stretching, PNF and band mobility work moving to the Mobility track? And is the yoga content good enough to keep, worth adding to, or better dropped?

## Summary
- The app already has two tracks: **Mobility** (`Injury Rehab & Mobility`, a daily add-on by default) and **Yoga** (`Yoga & Flexibility`, its own days). The muddle is in what each holds: the Yoga track's styles include "Slow holds" and "Mobility drills", and both tracks offer PNF. So yoga and stretching are mixed in one track, and the Mobility track is framed around injuries.
- Recommended: keep two tracks but give each one job. **Mobility & Stretching** takes stretches, PNF, mobility drills, foam rolling, rehab and band work. **Yoga** holds yoga poses only. Keep yoga, now filtered by level, and add about 12 basic beginner poses of our own. Add about 10 band mobility moves of our own.
- No data migration is needed: the stored track type values stay; labels, style lists and prompt rules change.

## Sources
- Code: `TRACK_PRESETS`, `METHODS_BY_TYPE`, `STYLE_OPTIONS` in `src/lib/plan.ts`; `BASE` and `GOAL_EXTRA` in `src/lib/routinePick.ts`; `PREP_TYPES` in `src/ai/prompts/routine.ts`; `PREP_TRACKS` and the yoga-session check in `src/lib/routineCheck.ts`.
- Library counts, from `public/catalogue/gym-v1.json` plus `src/data/functionalExercises.ts`, tagged by `exerciseTags` (21 Dec 2026):
  - Stretches: 91 (19 staples). Mobility drills: 15. Foam rolling: 14.
  - Band movements: 24, mostly strength work (band bench press, band squats). The ones that suit mobility: band pull-apart, external and internal rotation, monster walk, hip flexion and extension, clamshell, and three ankle drills.
- Yoga: 47 poses from the Yoga API snapshot. With our own levels (`YOGA_LEVELS` in `src/data/yogaSteps.ts`, added 21 Dec): 28 beginner, 14 intermediate, 5 expert.
- Licences: free-exercise-db is the Unlicense (public domain). The Yoga API repo is MIT, but its pose text has no stated source, so we write our own steps (see the planner-fixes note, 21 Dec).

## Findings
- **The two tracks today**
  - **Mobility:** goals Injury Rehab and Core Stability; methods Slow eccentric and isometric, PNF. It has no styles, and the prompt describes it as "built around the athlete's injuries and movement limits". It is set up as a warm-up or finisher add-on.
  - **Yoga:** goal Flexibility & Mobility; methods Yoga flow, PNF. Styles: Flow, Slow holds, Mobility drills, Mixed. The session check (`routineProblems`) allows yoga, stretch, mobility, foam rolling and core work. A "Yoga" day can be all stretches today.
- **Yoga difficulty.** The source rated Handstand, Wheel and the splits "beginner". With our levels, beginners get 28 poses: enough for a gentle flow (Cat, Cow, Child's Pose, Downward Dog, Warrior One and Two, Triangle, Low Lunge, Tree, Sphinx, Butterfly, Seated Forward Bend). Missing basics that beginner classes use a lot: Mountain, Cobra, Bridge, Happy Baby, a reclined twist, Thread the Needle, Puppy, Legs up the Wall, Knees to Chest, Lizard, Gate and a seated side bend. Without them a beginner flow repeats the same few poses.
- **Stretching is better covered than I said earlier.** The stretch quota in `routinePick` is per muscle (4 per muscle, plus 3 for the flexibility goal), so a flexibility track can get plenty of stretches. The real gap is that the AI sees stretches as filler for a Yoga day, not as the content of their own session.
- **Band mobility is thin.** The library's band work is mostly lifting with bands. Common band mobility moves are missing:
  - shoulder pass-through
  - face pull
  - Y-T-W raises
  - banded hamstring, hip-flexor and lat stretches
  - banded ankle mobilisation
  - band thoracic rotation
  - band good-morning stretch

  These are easy to write as our own movements, like the 23 stabiliser movements: no photos, a YouTube search link, and our own tags.
- **PNF** is a way of stretching (contract, then relax into the stretch), not a separate kind of exercise. It fits as a method on the stretching track. It doesn't belong on yoga.

### Options
1. **Two tracks, one job each (recommended).**
   - **Mobility & Stretching:** keeps type `Injury Rehab & Mobility`, gets a new label. Styles: Mobility drills, Stretching (slow holds), PNF, Band work, Mixed. It can be an add-on or have its own days, as now.
   - **Yoga:** keeps type `Yoga & Flexibility`, labelled Yoga. Styles: Flow, Slow holds (yin-style), Mixed. Methods: Yoga flow and breathwork. The session check allows yoga poses (plus core) only.
   - Cost: label, style and prompt changes, the yoga-session check, and saved Yoga tracks that have the "Mobility drills" style (dropped, or the track is offered a switch).
2. **Three tracks: Rehab, Mobility & Stretching, Yoga.** Clearer names, but rehab and mobility use the same moves and both are usually warm-up add-ons. Users get one more card to understand, and sessions are harder to fit in the week. Not worth it now; injuries already shape every track.
3. **Drop yoga; stretching only.** Simplest to keep safe, but it removes a track people ask for. With level filtering and the added basics, yoga is safe enough to keep.

## Recommendation
- Option 1, with three content additions:
  1. Re-scope the two tracks as above. Keep the stored `type` values; change labels, blurbs, styles, methods, prompt wording and `routineProblems`'s yoga-session rule.
  2. Add about 12 beginner yoga poses of our own (the list above), with steps and levels in the same style as `yogaSteps.ts`.
  3. Add about 10 band mobility moves of our own to `functionalExercises.ts` (or a sibling file), tagged `mobility` or `stretch` with equipment `bands`.
- A small mockup of the Tracks step (the two cards and their pop-ups) before building, since labels and style options change.

## Open Questions
- Name for the mobility track: "Mobility & Stretching", "Mobility & Flexibility", or keep "Mobility"?
- Should the Mobility track's default stay as a daily add-on, or start with its own day when the athlete picks the Flexibility goal?
- Do we want yoga pictures for the poses we add, or are YouTube links enough (as with the stabiliser movements)?
- Saved Yoga tracks set to "Mobility drills": drop that style quietly, or suggest adding a Mobility track?

## Decision (21 Dec 2026)
- **Drop yoga for now.** The user chose option 3: no Yoga track, and no yoga poses offered. Effort goes into mobility, stretching and PNF instead, with the band mobility moves from this brief.
- Built the same day: the Yoga track is now a Stretching track (no conversion of saved yoga data, as there are no users yet), and the yoga catalogue, steps and levels are removed. The catalogue snapshot is in git history; the steps and levels were never committed, so they are gone. See the planner-fixes note, "yoga removed".
- Band mobility moves built 21 Dec: 10 of our own added to the catalogue (see the planner-fixes note, "band mobility and stretching moves").
