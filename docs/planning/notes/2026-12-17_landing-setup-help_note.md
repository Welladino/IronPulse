# Implementation Note

## Topic
- landing-setup-help

## Context
- The landing page had large gaps:
  - a full-screen hero with 100px of top padding;
  - sections padded up to 180px.
- A friend got lost setting up the script, and the Setup section only had five one-line steps.

## Decision
- **Spacing:**
  - The hero is no longer full-screen. Its padding is 36–64px at the top and 32–56px at the bottom, with smaller gaps between the hero's parts.
  - Sections are padded 56–96px (was 96–180px), and section headings have 28–44px below them (was 40–64px).
- **Setup section:**
  - A "What you need" row: a Google account, a computer (the script editor is hard to use on a phone), no card, about 10 minutes.
  - Each step now says where to do it: Extensions → Apps Script, Script properties with `GEMINI_API_KEY`, Deploy → New deployment → Web app with Me/Anyone, Check on the setup page, and the owner's account.
  - **If you get stuck:** six questions that open in place (`<details>`):
    - the unverified-app warning;
    - a sign-in refused because several Google accounts are signed in;
    - whether "Anyone" access is safe;
    - a missing Gemini key;
    - finding the Web app URL;
    - redeploying after a script change (Manage deployments → New version, so the URL stays the same).
  - It ends with a Start setup (or Sign in) button.
- **Copy:** the Plan card mentions that the next 12 weeks are built from how the last ones went, and the Progress card mentions a year of training days.

## Rationale
- The snags are the ones setup actually hits. The multiple-account refusal is what the friend ran into; commit 993601e made the script's refusal page explain it, and now the landing page explains it before people hit it.
- The full detail stays on the setup page (`Welcome.tsx`). The landing page gives enough to know what's involved and how to get unstuck.

## Impact
- Typecheck, build and tests pass. Not checked in a browser.
- `docs/runbook/03-user-setup/sheet-and-script.md` notes the new section, so its answers are kept in step with the script.

## Follow-Ups
- If the same snags keep coming up, the setup page could link to these answers at the step where each one happens.

## Follow-up: cleaner setup, FAQ at the bottom, real app previews (same day)
- **Setup** was cluttered: a third line per step with bold menu paths and code.
  - Each step is now a title and one plain line.
  - The chips are short: "A Gmail account", "A computer", "No card needed", "About 10 minutes".
  - A Start setup button sits under the steps, with a pointer to the FAQ.
- **FAQ:** "If you get stuck" became an FAQ section at the very bottom, above the footer, with a FAQ link in the nav.
  - It adds "Is it really free?" and "Can I use it on my phone?" ahead of the six setup snags.
- **App previews:** the Workout, Plan and Progress panes were hand-drawn copies of the old UI. They now render the real components with the demo athlete (`Welcome/LandingPanes.tsx`), scaled to 80% (70% on phones):
  - **Workout:** the in-session header and the real set logger. You can tick sets, edit values and move between movements, with the green band on the set to do now.
  - **Plan:** `PlanHero` and the four `PlanTile`s. A tile opens the demo.
  - **Progress:** the stat tiles and the Training days graph.
  - Because they're the real components, the previews keep up with UI changes. The Coach pane is still a static picture of the chat.
  - 17 CSS classes used only by the old panes were removed. `Progress.css` is imported by `LandingPanes.tsx`, not `ActivityGraph.tsx`, so the unit tests can still import the graph's helpers.

## Follow-up: logger spacing, a plain blog, posts brought up to date (same day)
- **Set logger:** the raised buttons were squashed against the set rows and the Next button.
  - The app's log view now has 14px between rows (was 10px), and the Add set / Swap / Remove row has a 12px gap with a little room above it.
  - The landing preview's logger had no spacing at all (it isn't inside `.ip-wk-view`), so `.ip-lp-wk-log` now uses the same grid and gap.
- **Blog:** the dot field and green glow are gone from the blog view (`Welcome.tsx`), so posts sit on the plain page background. The landing page and the Guide view keep theirs.
- **Posts:**
  - `session`: the set to do now sits on a green band, and Progress gains the training days graph.
  - `sync`: the Syncing badge in the top bar, and the "Loading your training" card on a fresh device.
  - `ai-plan` already covered Start a new 12 weeks and the history summary.
- **Demo section:**
  - The line under the tab pill and the Open the full demo button below the window are gone. An **Open demo** button now sits at the end of the pill, in lime, set off by a thin divider. Its tooltip says the data is sample data.
  - Nav links used to land the section under the sticky top bar, which hid the pill. Every section now has `scroll-margin-top: 104px`.
  - The Workout preview was cut off at the bottom: it kept the app's fixed window height. In the preview it now sizes to its content.
  - The Open demo button showed no lime: the plain tab style came later in the file and set a transparent background. A more specific selector fixes it. The Workout preview is drawn at 66% (60% on phones), smaller than the other panes at 80%.

## Follow-up: copy tweaks and a full-screen setup page (same day)
- **Hero:** the main text now says "your recurring 12-week training plan". The Copy the sheet button is now **Set up** (it still copies the sheet and opens setup). The hint and its tooltip say Set up too.
- **Setup page** (`Welcome/Setup.tsx`, drawings in `Welcome/SetupVisuals.tsx`, styles in `Welcome.css` under `.ip-su-*` and `.ip-mk-*`). The user asked for it to be built directly, without a mockup.
  - **Layout:** it used to be one narrow column of text. It's now full width, with the five steps listed on the left, each with ticks and a short subtitle.
    - One step shows at a time, with a time estimate, numbered instructions and Back / Next.
    - A step counts as done once you've moved past it; Connect counts as done once Check succeeds.
  - **Drawings:** each step has a simplified picture of the Google screen you'll be on. The things to click are ringed in lime, with numbered pins that match the instructions:
    - the Copy document dialog;
    - AI Studio's Create API key, and Apps Script's gear → Script properties;
    - Deploy → New deployment → Web app / Me / Anyone;
    - the "hasn't verified this app" warning with Advanced;
    - the Web app URL with Copy;
    - the account chooser, with the owner's account picked.
  - **Copy chips:** the values to type have copy buttons: `GEMINI_API_KEY`, Me and Anyone.
  - **Importing an old sheet** moved into a collapsible "Used an older IronPulse sheet?" under the step list.
  - **Smaller screens:** below 1180px the drawing sits above the instructions. On phones the step list is a row of numbered circles.
  - **Colours:** the drawings use Google's own blue, red and yellow on purpose, so they look like the real screens. Everything else uses tokens.
  - **Not checked in a browser.** Next: check desktop and phone, in both themes.
- **Stage bar instead of a side rail.** The step list is now a row under the top bar. The circles are joined by a line that turns green as you go, and the subtitles hide below 1280px. On phones it shows just the numbered circles. The page is two panels: instructions and drawing. "Used an older IronPulse sheet?" sits below them. The Home link in the top bar is now an icon button ("Back to home").
- **Pinned header and an older-sheet card:**
  - The top bar and the stage bar now stay pinned at the top together, and the drawing scrolls with the page.
  - "Used an older IronPulse sheet?" is a card under the instructions, closed until opened, with a +/– marker.
  - Each instruction line was splitting around its bold words, because the line was a grid; it is now plain text.
