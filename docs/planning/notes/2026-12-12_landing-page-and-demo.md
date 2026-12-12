# Implementation Note

## Topic
- landing-page-and-demo

## Context
- The first screen was a short text page with a setup button. The aim was a clean landing page that explains IronPulse, shows the app, and lets people try it without setting anything up.
- Mockups: `research/mockups/2026-12-12_landing-page.html` (v1, a busier layout) and `research/mockups/2026-12-12_landing-page-v2.html` (the chosen one). v2 tried a turning dotted figure in the background first. It was replaced by a moving dot pattern.

## Decision
- **Landing page** (`src/components/Welcome/Landing.tsx` + `Landing.css`):
  - Centred hero, then one app window with Workout / Plan / Progress / Coach tabs.
  - Four "What it does" cards, the "Your data" flow, a five-step setup line, and a closing call.
  - Nav, cards and the window are frosted glass.
  - Returning devices (a script address is saved) see Sign in first. New visitors see Try the demo first.
- **Dot pattern** (`DotField.tsx`):
  - One fixed canvas with a grid of faint dots, every 18 px.
  - Each section names a pattern with `data-pattern`: spiral, waves, ripple or cross. The patterns blend by scroll position.
  - Dot opacity is 5–30%, and the darkest dots use the accent colour.
  - It follows the theme, holds still when reduced motion is on, and stops when the page is hidden.
- **Demo mode**:
  - All demo data lives in `src/demo/`:
    - `profile.ts` builds the sample athlete, "Alex (demo)" (below).
    - `coach.ts` holds Alex's earlier chat (`DEMO_CHAT`, also shown in the landing page's Coach preview) and the pre-written answers.
    - `mode.ts` is the on/off switch.
  - Alex has:
    - a three-day routine
    - six weeks of history (17 sessions, weights climbing)
    - Apple Watch days and workouts
    - a sore-knee note
    - a short coach chat
  - In the demo the store isn't saved and sheet sync is off. Leaving reloads this device's own data.
  - A banner offers "Set up your own" (opens the setup steps) and "Leave demo".
  - AI in the demo:
    - The coach gets pre-written answers, picked by topic.
    - Swap offers the first other matching exercises.
    - The other AI features say they're not in the demo.
- The development-only "continue without a sheet" button is gone. The demo replaces it.
- **Older sample data, cleaned up** (same day):
  - Removed `createDefaultStrengthProfile` from `storage.ts`. It was the sample Push/Pull/Legs/Rehab routine and shoulder injury that early versions put in every new profile. `normalizeProfile` now fills gaps from `createBlankProfile`.
  - Kept the step that strips that old sample routine from saved data, renamed `LEGACY_SAMPLE_DAY_IDS` / `LEGACY_SAMPLE_INJURY_ID`.
  - Removed the Progress page's "Load demo history" button and `buildSampleWorkoutHistory`. It wrote four made-up sessions into the real profile, which then synced to the user's sheet. The demo covers that need without touching real data.
  - The landing page's preview panes now show Alex's numbers (week 7, Mon/Wed/Fri, bench 72.5 kg, 17 of 18 sessions) so the preview and the demo match.

## Rationale
- A dot pattern drawn on a canvas needs no 3D library, model file or outside requests. So it loads at once and fits the site's security rules (CSP).
- Running the demo as the real app with sample data shows what the app really does. It also means there's no second copy of the app to keep up to date.
- The demo switch lives in its own file (`src/demo/mode.ts`) with no imports. That way the AI client can check it without an import loop: demo data → plan → AI client.

## Impact
- `Welcome.tsx` shows `Landing` as its home view. A new `startAt` prop lets the demo banner open setup directly.
- `App.tsx`: `devLocal` is replaced by `demo` state. The store is only saved when not in the demo, and sheet sync runs only when signed in and not in the demo.
- `src/ai/client.ts` checks `isDemo()` before calling the script.

## Follow-Ups
- The app window's tabs are still pictures in code. They could show real components fed demo data.
- The pattern's speed, darkness and spacing are constants at the top of `DotField.tsx`. Tune them once it's seen on real screens.
