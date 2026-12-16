# Implementation Note

## Topic
- template-copy-and-empty-start

## Context
- Part a of the plan agreed on 16 Dec 2026 (with b, body check and test days, and c, form check, to follow).
- An earlier attempt (commit a64542c: template copy, in-app Gemini key, sign-in codes) was reverted in 9e92acf. This note starts again from the reverted code and keeps only the template copy.
- Mockup: `research/mockups/2026-12-16_template-and-empty-start.html`. Option B of four landing designs was chosen.

## Decision
- **Landing page:** for new visitors, the hero shows Try the demo (lime), **Copy the sheet** and Sign in. The copy button opens the template's `/copy` link in a new tab and moves this tab on to the setup steps. A "What's the difference?" tip under the buttons explains copy, sign in and demo. Returning devices still see Sign in first.
- **Template link:** `TEMPLATE_SHEET_COPY_URL` in `src/config.ts` points at the IronPulse template sheet (shared "Anyone with the link can view"). Setup step 1 says the copy starts empty and lists the tabs its script adds on its first run. (A preview link was tried and dropped: the template is a single empty Sheet1 until the script runs.)
- **Tip:** a new UI kit component, `ui/Tip`. It opens on hover, keyboard focus or tap, and closes on Escape or a tap elsewhere.
- **Empty start:** `createBlankProfile` no longer picks Hypertrophy, Intermediate or Full Gym. `experienceLevel` is now optional. The Profile step can't be saved until experience, at least one goal and gear are picked. Its first save suggests tracks (and phases) from those goals.
- **No change needed:** the first-sign-in Workout page already says "No training days yet", and the Routine step already has "No routine yet" with Build with AI and Build by hand.

## Rationale
- People should make every choice about their own plan; pre-picked goals and gear went unnoticed and shaped the AI routine.
- Option B is the smallest change to the hero that still puts the copy step in plain sight.

## Impact
- `normalizeProfile` keeps empty goals, gear and experience instead of filling defaults. Existing profiles keep what they had.
- The demo profile and the AI test fixtures now set experience and gear themselves.
- New test: `tests/unit/blankProfile.test.ts`.
- Docs: runbook `03-user-setup/sheet-and-script.md`, `04-features/plan.md`; blog post `your-sheet`.

## Follow-Ups
- The template sheet must hold the current `Code.gs`; update it whenever the script changes.
- Next: part b (body check and test days), then part c (form check).
