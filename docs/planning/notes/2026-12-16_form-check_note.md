# Form check

**Date:** 2026-12-16
**Mockup:** [research/mockups/2026-12-16_form-check.html](../research/mockups/2026-12-16_form-check.html)

## What changed

- **Form check** tool in the session bar. It opens a tool sheet with three steps: film (with the view for this lift), copy the prompt, paste the answer (optional). **See the full prompt** opens a pop-up with the user's own data highlighted.
- The prompt (`src/ai/prompts/formCheck.ts`) includes the lift, age and experience, build from the body check, movement limits, active injuries, the set being filmed, the last fix for this lift, and the checklist. It asks for a fixed answer format: GOOD, FIX 1, FIX 2, SAFETY, NEXT SET.
- `parseFormReply` reads that format (markdown and "none" are allowed). Anything else is kept as a note.
- The answer is saved on the last done set (or the first set), as `LoggedSet.form`, with an "F" mark on the set row. It syncs inside the workout JSON; no script change.
- Right panel: a **Your form** section (a fourth tab on phones) with this family's filming tips and the last 5 form checks for the lift.
- 16 movement families, sorted by rules (`familyOf`). On the 887-exercise library: 3 fall to the general fallback (band and cable rotation drills). 51 main lifts have their own checklist (`LIFT_CUES`).
- Test day demo for the split squat now uses the dumbbell split squat (the library's "Split Squats" is a stretch).

## Changes from the mockup

- 16 families, not 15: carries and strongman got their own, since their checks (posture under load, steps) don't fit anything else.
- The coverage test uses a trimmed copy of the library in `tests/fixtures/exercise-library.json`, so it runs offline.

## Checked

- Typecheck, build, unit tests (`tests/unit/formCheck.test.ts`: every exercise has a family, few fall to the fallback, every cued lift exists in the library, prompt content, answer parsing, history order).
- Not run against a real AI: the prompt is copied by the user into their own AI, so there's no integration test.

## Follow-up: first look (16 Dec 2026)

- The form check moved out of the session bar into a pop-up, opened by a **Form check** button next to Video at the top of the right panel. The pop-up has the three steps: filming tips, the prompt (with the full version inline), and the paste box. Your form in the right panel now shows only past checks.
- The session bar no longer wraps: tool labels hide when it's narrow, so Finish stays on the right.
- The prompt is built each time the pop-up opens, so profile changes (build, movement limits, injuries) show up straight away.
