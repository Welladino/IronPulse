# Implementation Note

## Topic
- coach-plan-licence-mobile

## Context
- After using the deployed site on a phone, the user listed ten things:
  - a. The coach should know the built plan.
  - b. An MIT licence, to make the repo public.
  - c. Setup should say to use one Google account's window, and check it if possible.
  - d. "Gemini key" wording on the landing page.
  - e. Blog placed awkwardly on the phone nav.
  - f. A post on how the exercise library is used.
  - g. Open demo unreadable in the dark theme.
  - h–j. Three phone layout bugs.

## Decision
- **a. Coach:**
  - New `ai/coachPlan.ts` builds `planText` for the coach prompt. It holds:
    - today and the week's start day;
    - this week's sessions, with weekday, date, exercises, sets and reps, and done or skipped;
    - every week's sessions with their weekday and exercises.
  - It reads through `weekSessions`, so it includes rotation, phase days, week-only versions and test days.
  - Before, the coach saw only the base routine. It couldn't answer "what's on Tuesday next week" or "what changes in week 9".
  - Chat history is now 10 messages in both the page and the prompt (the prompt allowed 12).
  - The coach's help text says what it sees.
  - `test:ai:coach` takes `--profile demo`.
- **b. Licence:**
  - `LICENSE` (MIT, copyright Welladino), `"license": "MIT"` in `package.json`, and a README section.
  - The README notes that the exercise library is public domain (free-exercise-db, the Unlicense), loaded at runtime rather than copied in.
  - The README's setup line now mentions both keys.
- **c. Setup:**
  - Step 1 has a caution: do setup, and come back to sign in, in a window signed in to only the Google account the sheet should belong to.
  - The website can't see which Google accounts a browser has. The script already checks the account at sign-in and shows a page explaining a wrong one.
  - Step 5 now says the script checks this, instead of adding a second check.
- **d. Landing wording:** "Gemini key" became "your AI key" or "bring your own AI key" in the FAQ and the data diagram. The diagram's "Gemini" box is now "Your AI" (Google AI Studio or OpenRouter).
- **e. Phone nav:** below 760px the nav is a flex row, so Blog sits beside the logo and the theme toggle and Sign in stay right.
- **f. Blog:** new post "How IronPulse picks from 900 exercises" (`content/blog/exercise-library.ts`). It covers tagging, filtering, the numbered list, checks and weekly rotation, with the figures from the tags and rotation notes.
- **g. Open demo:**
  - Its text used `--volt-ink`, which is lime in the Night theme, so it vanished on the lime button. It now uses `--on-volt`.
  - On phones, the four tabs share the pill's width and Open demo takes its own row, so the pill no longer runs off the screen.
- **h. Set row:** on phones the grid's last two columns (40px, 24px) were narrower than the tick (44px) and delete (30px) buttons, which spilled past the green band. The columns now match the buttons.
- **i. Pop-up footers:** bottom sheets and phone pop-ups wrap their buttons onto two lines. The routine's exercise pop-up has four buttons, which ran off the left edge.
- **j. Tracks pop-up:**
  - `.ip-pl-rows`, flush card bodies and `.ip-track-list` use `overflow: clip` instead of `hidden`.
  - Inside a scrolling pop-up, a hidden-overflow item can shrink and cut off its last rows. That cut off Injury Rehab and Test days.

## Impact
- New:
  - `src/ai/coachPlan.ts`
  - `tests/unit/coachPlan.test.ts` (2 tests)
  - the blog post
  - `LICENSE`
- Changed:
  - Coach: the coach prompt and page, the coach integration test.
  - Setup and landing: `Setup.tsx`, `Landing.tsx`, `Landing.css`.
  - Layout: `Workout.css`, `BottomSheet.css`, `Modal.css`, `Plan.css`.
  - README, `package.json`, runbook pages.
- Typecheck, build and `npm test` pass.
- `test:ai:coach --profile demo` (OpenRouter DeepSeek) answered "What am I doing on Tuesday next week, and what changes in week 9?" correctly from the plan: the week 8 strength test day, and week 9 back to the normal sessions.
- Not checked in the browser.

## Follow-Ups
- Making the GitHub repo public is a separate step, done on GitHub.

## Follow-up: Cloudflare Pages as a second host

- Netlify's free credits ran out on 18 Dec, so pushes stopped reaching the live site until they reset (9 Jan).
- The security headers moved from `netlify.toml` to `public/_headers`. Vite copies it into `dist/`, and both Netlify and Cloudflare Pages read it.
  - The theme-hash check in `vite.config.ts` and the CSP security test now read that file.
  - `netlify.toml` keeps the build and the single-page redirect.
- No script change is needed. The script's existing `ALLOWED_ORIGIN` property accepts the `pages.dev` address, so going back to Netlify is just a deploy.
- Feedback (Netlify Forms) doesn't work on Cloudflare.
- The setup steps are in `docs/runbook/07-operations/deploy.md`.
- The Cloudflare tools available to Claude only cover Workers storage, so the Pages project is created in the dashboard.
- Typecheck, build and `npm test` pass. `dist/_headers` matches `public/_headers`.
- Cloudflare's dashboard made a Worker with static files, not a Pages project, so it asks for a deploy command instead of an output folder.
  - Added `wrangler.jsonc`: `assets.directory` is `./dist`, and `not_found_handling` is `single-page-application`.
  - `wrangler deploy --dry-run` reads `dist`.
  - Address: `https://ironpulse.ironpulse-b51.workers.dev`.
