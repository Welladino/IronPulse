# Implementation Note

## Topic
- settings-coach-and-mobile-check

## Context
- A round of front-end fixes after the landing page: settings pop-up layout, sign-out placement, the Apple Watch card, native drop-downs, and the AI coach page. Then a phone-size check of the Workout and Plan pages (390 × 844, demo data).

## Decision
- **Sign out**:
  - In the nav menu footer, next to the theme toggle (`NavMenu.tsx`). In the demo it reads "Leave demo".
  - In settings it is now its own section at the bottom, styled like "File export and import", not inside the sheet card.
- **Weight units**: a full-width kg / lbs toggle under the heading (`SegmentedControl block`).
- **Apple Watch card** (`HealthCard.tsx`): the setup steps no longer break apart (each step's text is one grid cell). "Import newer export" is a plain ghost button on the black header, like "Edit day" on the Plan cards.
- **Drop-downs**: the last native `<select>`s (settings goal, Progress chart exercise, edit-session week and joint comfort) now use the UI kit `Select`.
- **AI coach**:
  - Listed with the other pages; the "Support" group is gone.
  - The chat sits straight on the page; your messages are right-aligned in a soft tint, the coach's are plain text under a "Coach" label.
  - The message box is a rounded card that stays at the bottom (above the dock on phones). Enter sends, Shift+Enter adds a line.
  - It is still one running chat per profile; the coach reads the last 10 messages.
- **Demo bar**: one line on phones.
- `index.css`'s global input style skips elements with `.ip-bare` (used by the coach box), since that rule is outside the CSS layers and beats component styles.
- Removed the old sample-routine IDs from `storage.ts`.

## Phone check: what's hard to use
- **Workout, picking a day**: the day preview comes first in a box capped at 44% of the screen with its own scroll; the day list is a second scrolling box below. Two nested scroll areas, and the preview's tabs wrap onto three rows.
- **Workout, in a session**: the form demo fills the first screen; the set logging is below it and partly behind the dock.
- **Plan**: works, but exercise names are cut to ~12 characters and the step cards run off the side.

## Follow-Ups
- Mobile layout for Workout and Plan (not started; options to be agreed).
- Multiple coach conversations, if wanted.

## Phone layouts built (from `research/mockups/2026-12-12_mobile-workout-plan.html`)

Below 768px only. Desktop and tablet are unchanged.

- **`src/lib/useIsPhone.ts`**: a `matchMedia("(max-width: 767px)")` hook. Workout and Plan use it to render different markup, not only different CSS.
- **Workout frame (`Workout/panels.tsx`)**:
  - On phones, `WorkoutSplit` renders `.ip-wk.is-phone`: one column that scrolls with the page, with no inner scroll boxes.
  - The tool sheet and bottom bar sit in `.ip-wk-pin`, sticky above the dock.
  - The right panel (day preview or form demo) opens in a new `PhoneSheet` (`.ip-psheet`). It is portalled to `body`, has a scrim, a grab handle (drag down past 90px to close), ✕ and Esc, and locks the body scroll.
- **Pick a day**:
  - Tapping a day opens the preview sheet.
  - The Plan / Ready? / This week / Last time jump tabs sit on one line, with no icons.
  - The sheet footer holds Skip / Do it later (or Move / Put it back) plus Start.
  - **Default: Start goes straight into the session.** It closes the sheet first.
- **In session**:
  - The logger comes first, then "All movements". Tapping a movement scrolls back up to the logger.
  - A slim sticky bar (`.ip-wk-slim`) shows time, sets, volume and a progress bar. The three stat tiles are hidden on phones.
  - A **Form** button by the title opens the form demo sheet.
  - Set rows are at least 44px tall, and the first set not yet ticked is outlined (`.is-current`, on all sizes).
  - The rest timer stays on one line.
  - **Default: "Next: …" stays visible.**
- **Plan**:
  - The four steps are one row of small tiles showing the number and name. Summaries and tags are hidden; an out-of-date step gets an ember ring.
  - Movement names wrap to two lines, with "sets × reps · rest · type" underneath.
  - Library and Rebuild with AI move into the ⓘ panel under "Tools".
- **Different from the mockup**:
  - The form demo keeps its current layout (a Video toggle, then the steps and muscles as you scroll) rather than Steps / Muscles / Video tabs.
  - The "Ready?" verdict was not added as a callout above the day list. The Ready tags on each day and the sheet's Ready? section cover it.
- **Checked**: typecheck and build pass. In the browser at 390×844, the page has no nested scrollers and no sideways overflow; the sheet opens, closes and starts a session; Plan has no overflow. At 1440×900 the desktop two-panel layout is unchanged.

### Follow-up: form tabs and Plan scrolling

- **Form demo tabs (phones)**:
  - `FormDemoPanel` keeps the frames at the top, with a Steps / Muscles / Video `SegmentedControl` underneath. Steps is the default.
  - The Video tab holds the "Watch on YouTube" link.
  - Desktop is unchanged: the Video button sits in the header and the steps and muscles follow as you scroll.
- **Plan scrolls as one page (all sizes)**:
  - Previously both panes were sticky, full-height boxes. The editor (`.ip-pl-right`) had its own scroll with `overscroll-behavior: contain`, so a scroll stopped at the card's edge.
  - Now the editor is static and grows with its content, so the page itself scrolls.
  - The step list (`.ip-pl-left`) stays pinned beside it, capped at the screen height.
  - The Back / Continue bar (`.ip-pl-foot`) is still sticky, now against the bottom of the screen.
  - The editor's title row is no longer sticky, because it would hide under the top bar.
  - Switching steps scrolls back to the top of the editor if you had scrolled past it (`editorRef` in `PlanBuilder`).
  - The Workout page keeps its two panes that scroll separately on desktop.

### Follow-up: demo bar and button colours

- **Demo bar no longer covers the top bar.**
  - Both were sticky at `top: 0`, and the demo bar has the higher z-index, so once you scrolled it sat on top of the top bar.
  - App now measures the demo bar with a ResizeObserver and sets `--demo-h` on `<html>`. The token is `0px` by default and is removed when you leave the demo.
  - The top bar sticks at `top: var(--demo-h)`.
  - Everything else pinned under the top bar adds `--demo-h`: Workout and Plan pane offsets, the phone slim bar, TabBand, SidePanel, the ⓘ pop-over and the nav overlay padding.
- **Button roles** (the `Button` / `IconButton` variants in `ui/Button`):
  - `primary` (lime): the main action. Every button on a black header card is now lime: Edit day, Add injury, Change days, Spread them for me, and Import newer export. So is each pop-up's main action: Settings Create / Save now / Export, and the guide's Next.
  - `danger` (now **solid red**; it was red text): labelled buttons that delete or sign out. These are Sign out, Yes sign out and clear, Discard session, Delete day, Remove track, and Remove movement.
  - `danger-ghost` (new, red text or icon): small deletes inside rows. These are the Workout Discard trigger and the logger's Remove, Clear chat, Sign out and clear (the trigger), the delete-profile icon, the nav Sign out icon, the Apple Watch remove icon, the Progress delete-workout icon, and the set-row ✕.
  - New token `--on-danger`: white text in Sun, dark text in Night, where the red is light.

### Follow-up: header buttons, Plan left card, ⓘ button

- **Lime buttons on black header cards are flat.** The raised shadow's light half showed as a white glow on the black header. `.ip-pl-pc-aside .ip-btn-primary` and `.ip-hl-h .ip-btn-primary` now keep only the volt edge.
- **The Plan left card is as tall as the editor.**
  - From 1100px up, `.ip-pl` uses `align-items: stretch`, so both cards end at the same line.
  - The card itself no longer sticks. Its content (`.ip-pl-left-in`, the header, steps and tools) is sticky inside it and stays in view while the page scrolls.
- **The Plan left header matches the editor header.**
  - It uses the same `.ip-pl-ed-head` look: label "Plan · {quarter}", a 22px title, and a "Week n of 12 · {phase}" line.
  - "n of 4 done" is a chip at the top right. It is lime while steps are left and green when all four are done.
  - The progress bar was removed. Both titles use `line-height: 1.25`, so the two headers are the same height (116.5px).
- **The ⓘ / filters button** (`.ip-pagebtn`) is filled with `--ink`, so it is black in Sun and white in Night, with the icon in `--bg`. It turns lime while its panel is open.

### Follow-up: Plan works like Workout on desktop

From 1100px up (two columns), both Plan cards fill the screen exactly, the same way the Workout page does.
- The page itself never scrolls. `.ip-page:has(> .ip-pl)` gets a bottom padding, and the panes use `height: calc(100dvh - --demo-h - --topbar-height - 2 × space-6)`.
- The editor card scrolls on its own, and the Back / Continue bar stays pinned at its bottom.
- The left card keeps its header and tools fixed, and its step list scrolls if it ever runs long.
- Switching steps scrolls the editor card back to the top.
- This replaces the earlier "page scrolls, left content pinned" version. Below 1100px the cards still stack and the page scrolls, so phones and tablets are unchanged.

### Follow-up: progression cards stacked; Guide wiki mockup

- **"How your 12 weeks progress" cards** (`.ip-pl-pgrid`) are one per row at every size, matching the phone view. The fixed 54px description height was dropped too.
- **Guide wiki mockup:** `research/mockups/2026-12-12_guide-wiki-and-terms.html`. It covers:
  - Terms underlined across the app with hover tooltips, and a bottom sheet on phones.
  - Three Guide layouts: A, contents + article; B, A plus an "On this page" rail; C, a glossary-first index.
  - The phone views.
  - A build plan (`glossary.ts` and a `<Term>` component) with open questions.
  - Nothing is built yet.

## Follow-up: Guide wiki and glossary terms

Built from `docs/planning/research/mockups/2026-12-12_guide-wiki-and-terms.html`: layout A (contents left, reading right) with C (glossary index) as the landing view.

- **Categories** (`guideArticles.ts`): How to train, Effort & planning (new), Training methods, Workout splits, Injuries & recovery (new), Fuel & nutrition (renamed from "Fuel & recovery" so it doesn't clash). `GUIDE_CATEGORY_ORDER` sets the contents order; Previous / Next and the index cards follow it. `sectionId(heading)` gives section anchors.
- **New articles:** quarter-phases (planning), prehab-rehab and recovery-signals (recovery). progressive-overload moved to planning.
- **Glossary** (`src/lib/glossary.ts`): 24 terms, each `{ name, aliases, type, short, facts?, article, section? }`. `splitTerms(text)` marks the first mention of each term (whole-word, longest alias first).
- **UI kit:** `BottomSheet` (moved from `Workout/panels.tsx` `PhoneSheet`, same `.ip-psheet*` classes) and `Term` / `TermText` / `GuideNavProvider`. On devices with a mouse: hover or focus shows a tooltip after 180ms, and click opens the Guide. On touch: tap opens a bottom sheet with "Read in the Guide". Clicks stop propagation so terms inside clickable rows don't trigger the row.
- **App:** `openGuide(target)` sets `guideTarget` and switches to the Guide. The Guide scrolls to the section and flashes it. `openAppLink` handles "In your plan" links (Plan sub-tab, Workout, Progress).
- **Guide page** (`TrainingGuideTab.tsx`, `styles/pages/guide.css`): two fixed panes at 900px and up (the right one scrolls). On phones: a sticky Contents bar opening a drawer sheet. Index: category chips, article cards, glossary A–Z. Article: crumbs, key facts, sections (terms marked once per article, except the ones the article itself explains), "In your plan", "Terms explained here", Related, Previous / Next.
- **"In your plan"** (`src/lib/guidePlan.ts`): phase and effort (overload / quarter), stretching tracks (PNF, flexibility), sore areas and rehab tracks, warm-up add-ons, cardio tracks, the routine's split, and watch readiness (recovery signals).
- **Terms placed:** track names and summaries (Plan › Tracks), phase cards (Calendar), routine block labels, Workout phase line and the ⓘ target effort, the session "· Prehab" tag, ready-check signal labels, HealthCard stat labels, and coach replies (not the user's own messages).
- **Checked:** tsc and build pass. Browser at 1440×900: hovering a term shows the tooltip; clicking RPE opens the article at "Use RPE to judge effort" (flash, In your plan filled in); the index shows 14 cards and 24 terms with no overflow. At 390×844 touch: the Contents drawer opens an article; tapping a term opens the sheet. Night theme only; Sun not checked.

## Follow-up: Guide on the landing page, and where articles live

- **Bullets:** Tailwind's reset removed list markers, so bullet lists looked like an indented paragraph. `.ip-prose ul` now sets `list-style: disc` (lime markers).
- **Landing view:** "All topics" is now **Glossary A–Z**, showing the glossary only. A category or a search also lists its articles. The "Reference › Glossary A–Z" link and the Glossary chip were removed as duplicates.
- **Renamed** "Training guide" to **Guide** (nav label, ⓘ title).
- **Landing page:**
  - The nav is a three-column grid: brand left, links centred, actions right. It's a shared `LandingNav`, with a new **Guide** link that stays visible on phones.
  - Guide opens a public Guide page (Welcome view `"guide"`): the same `TrainingGuideTab` under the landing nav, with no profile, so no "In your plan" blocks.
  - Terms inside it open their article in place. The nav's section links go back to the landing page at that section.
- **Where articles live:**
  - One TypeScript file per article in `src/content/guide/<id>.ts`, each `export default` a `GuideArticle` with an `order` field.
  - `src/lib/guideArticles.ts` collects them with `import.meta.glob`, so a new file is picked up automatically.
  - The glossary no longer imports the articles. The Guide page is `React.lazy` in both App and Welcome, so the articles and the page build into their own file (~34 kB, 12.6 kB gzipped), loaded only when the Guide opens.
- **Why not a database:** the articles are written by us and change with releases, and IronPulse has no server database by design (Netlify static site plus the user's own sheet). Shipping them as static files is the fastest option: served from the CDN, cached, no request at read time. Move them to a CMS or database only if non-developers need to edit them without a deploy.

## Follow-up: AI integration tests, token limit, coach formatting and small fixes

**AI integration tests** (`tests/integration/`, run with `npm run test:ai:routine`, `test:ai:coach`, `test:skills`). They run the app's own request and parsing code, with `apps-script/Code.gs` loaded unchanged in `node:vm` making the Gemini call, so the model and limits match a deployed script. The key comes from `.env` (git-ignored, see `.env.example`). Full replies go to `tests/integration/output/` (git-ignored). `tests/tsconfig.json` typechecks them.

**Routine "cut off" error, confirmed.** With the old 32,768-token cap, the large test plan (7 goals, 4 tracks, 2 injuries, about 24 days of exercises) failed 1 in 3 runs with `finishReason: MAX_TOKENS`. The answer took 17.6k–24.3k tokens and thinking another 6.6k–8.4k, and both count towards the cap. Each run took 79–127 s.
- Decision (user): raise the cap rather than build phase by phase, since splitting needs the earlier phases sent back as context anyway. `MAX_OUTPUT_TOKENS` is now 100,000.
- `ai_()` now returns `ai-cut-off` with a clear message when `finishReason` is `MAX_TOKENS`, instead of passing on half a JSON.
- Users must paste the new `Code.gs` into their sheet's script for either change to apply.
- No time limit in our code; Apps Script's own 6-minute limit per run is the ceiling.

**Coach replies show Markdown.** New `ui/RichText` renders paragraphs, bullet and numbered lists, headings, bold and italic, and keeps the dotted glossary terms (first mention per reply). It never renders HTML from the text.

**Other changes**
- Plan cards: in Night, the header strip is off-white with dark text.
- Injuries: a long "What's going on" box (`Injury.details`), and "What to avoid" is now optional. Clicking an injury opens it for editing. Details go to the routine, swap and coach prompts and to the sheet's Injuries tab (new Details column).
- `TextField` gained `multiline` and `hint`, and gives every field an id and name.
- Settings, new profile: goals are a multi-select.
- Menu order: Plan comes first.
- Every raw `<input>`/`<textarea>` has a `name` (Chrome's "form field should have an id or name" issue).
- Chrome's `about:srcdoc` CSP message: nothing in IronPulse makes a srcdoc iframe, and the CSP blocks all frames. It is a browser extension's injected frame being blocked. No change.

**Skills for your own AI** (AI coach page, "Skills for your AI"). Skills live in `src/content/skills/`, one file each. The first, `ironpulse-workout-import`, turns notes, logbook photos or another app's export into the CSV that Settings imports. The pop-up offers "Copy prompt" (for ChatGPT or Gemini) and "Download SKILL.md" (for Claude). `npm run test:skills` checks the example CSV against `parseCSVToWorkouts`; all 17 exercise names it recommends were checked against the exercise library.

**Checked:** typecheck, build, tests typecheck, the RichText output on a sample reply, `test:skills`. Not checked in the browser: the dev server wasn't running.

## Follow-up: white headers in Night everywhere, and a wait screen for the routine build

- **Header cards in Night** are off-white with dark text across the app: Plan cards, the Apple Watch card on Progress, and the day-preview section headers on Workout. Hover and the red delete button inside them were adjusted to suit a light background. The Guide's "In your plan" block is a callout, not a header card, and stays dark.
- **Routine build wait** (the integration tests measured 1–2 minutes for a whole plan):
  - The steps now follow the real time: 6 steps over about 2 minutes for a whole plan, faster for a day, week or month rebuild. Before, they ran through in 7 seconds and then sat still.
  - Added an orbiting animation, a progress bar that eases towards 95% (it never claims to be done), and a clock. Past the expected time it says "taking longer than usual, still working".
  - Whole-plan builds say "This takes 2–3 minutes… you can switch to another tab or app and come back; keep this tab open."
  - The build state moved to `Plan/buildStore.ts` (outside the page), so leaving the Plan page and coming back still shows the build. While building, the browser tab's title says "Building your routine…". If the tab is in the background when the build finishes, the title says "✓ Routine ready" (or "failed") until you look.
  - Known limit: a single-day rebuild started, then left on another page, finishes without being applied, because that day's edit lives in the page. Whole, week and month builds are saved to the profile either way.
- Checked: typecheck, build, tests typecheck. The user checks the UI.

## Follow-up: unit and security tests, and the runbook

**Did we need more tests?** Yes. Before this there were only the AI integration scripts, so nothing checked sign-in, the session checks, sync merging or the plan logic, which are the places a bug would lose data or expose a sheet.

**Added** (`npm test`, offline, about 1 second, 65 tests plus the skills check):
- `tests/unit/`:
  - Plan logic: dedicated tracks never share a weekday; every progression covers weeks 1–12; which routine a week uses; hand edits kept on rebuild.
  - Workout CSV export and import round trip.
  - Device and sheet merging (8 rules, e.g. "a workout deleted on another device is removed", "first link never deletes").
  - Glossary links point at real sections; coach reply formatting.
- `tests/security/`:
  - `Code.gs` loaded as-is in a sandbox with fake Google services (`tests/helpers/appsScript.ts`). Covers: protected actions need a session; made-up, edited, expired, oversized and other-sheet sessions are refused; only the owner gets a session, and only for the app's address (look-alike addresses refused); the sheet name is escaped; the key goes in a header and never comes back in errors; the model name can't change the address; oversized requests, rate limits and cut-off answers are handled.
  - The app: the CSP has no inline or eval scripts and its theme-script hash matches `index.html`; fetched hosts are allowed; the session is kept in sessionStorage only; AI replies can't inject HTML; no keys in tracked files; `.env` is ignored.
- No new dependencies: Node's built-in test runner through `tsx`.

**Found and fixed:** the workout CSV export wrote names as-is, so a name starting with `=` (exercise names come partly from a third-party yoga API) would run as a formula when the file was opened in Excel or Sheets. Risky cells now get a leading `'` (`csvSafe`), which the importer removes. The sheet itself was already safe: text cells are stored as plain text.

**Runbook** in `docs/runbook/`, seven subfolders: overview and code map, development and tests, user setup, features (Plan, Workout, Progress and Apple Watch, Guide, AI coach and skills), data and security, AI requests, operations (deploy, script updates, troubleshooting). `CLAUDE.md` points to it and to `npm test`.

**Not done:** tests don't run automatically on push. Netlify builds with `npm run build` only.

## Follow-up: tests in the Netlify build, and no bottom dock on phones

- `netlify.toml` build command is now `npm test && npm run build`, so a failing unit or security test stops a deploy. The file setting overrides the Netlify UI. `tsx` is a dev dependency; Netlify installs those by default.
- **Phones: bottom dock removed.** Mobile browsers (Safari's bottom bar, Chrome's toolbar) float over the bottom of the page and covered it. Phones now use the same menu button as desktop, in the top bar, which opens the full-screen page menu. `Dock.tsx`/`Dock.css` are deleted. `--dock-height` became `--bottom-inset` (the phone's safe-area inset, 0 on desktop), so the page bottom, toasts, the coach message box, the Plan footer and the Workout pin sit just above the browser's bar instead of leaving room for a dock.
- Not checked in the browser (the user checks UI).

## Follow-up: phone bottom bars, Safari zoom, and the Netlify badge

From the user's iPhone screenshots (Safari and Chrome):
- **Action bars looked off.** The Workout bar ("Start D1", "Finish") was a rounded card stuck above the bottom with the list showing underneath it, and the Plan Back/Continue footer was a band inside the card. On phones both are now one solid sheet fixed to the bottom edge (rounded top, shadow), and pages with a bar get 120px of bottom padding so the last card scrolls clear. Toasts move above the bar on those pages. Tried on the live site at 390×844 by injecting the CSS before changing the code; no parent element breaks fixed positioning.
- **Coach page and Settings cut off on the right.** Not reproducible in desktop Chrome's phone view. Cause: iPhone Safari zooms in when a text box under 16px gets focus (the coach box is 15px, fields 14px) and stays zoomed. On touch screens, text boxes are now at least 16px.
- **The `about:srcdoc` CSP message** comes from Netlify's "Powered by Netlify" badge, injected into the live site as an iframe; its inline script is blocked by our CSP. Harmless. This corrects the earlier note that blamed a browser extension.
- **Zoom, second guard:** the viewport meta now has `maximum-scale=1`. iPhone Safari then doesn't zoom when a text box gets focus, while pinch-to-zoom still works (iOS ignores the limit for the user's own zoom). The Settings pop-up measured 388px wide on a 390px screen at rest, so its cut-off look on the iPhone was the zoom too.
- **Settings pop-up still too wide (correction).** It wasn't the zoom. The "Sign out and clear this device" button can't wrap and sat in a two-column row, so the sheet grew to 436px on a 390px screen (the grid item's minimum width was its content). Fixed on phones: the sheet is capped with `minmax(0, 1fr)` and `min-width: 0`, and the paired buttons and the new-profile fields stack in one column. Checked on the live site at 390×844 with the CSS injected: nothing inside goes past the edge.

## Follow-up: solid top bars, feedback, Plan and Apple Watch tidy-ups

- **Landing nav:** no longer a floating glass pill. It's a solid bar across the top in the page colour, with a hairline under it; the page scrolls under it. Layout of the links and buttons is unchanged.
- **App top bar:** solid page colour instead of see-through glass, so text scrolling under it no longer shows through.
- **Plan step boxes:** a small gap between the header's hairline and the four step boxes at tablet and phone widths.
- **Apple Watch header:** "Import new" on desktop; on phones an icon-only import button, and the "Up to …" date on its own line. Stat labels now wrap as text beside their icon instead of word by word.
- **Feedback:** a "Feedback" section in Settings opens a "Send feedback" page inside the same pop-up (slide-in), with a message box and an optional email. It posts to Netlify Forms; Netlify emails it once a form notification is set up (runbook: 07-operations/deploy.md). Only typed text is sent. Three tests in `tests/unit/feedback.test.ts`.
- Bug caught while checking: the feedback state hooks first sat after the pop-up's `if (!isOpen) return null`, which crashed the app (React error 310) when Settings opened. Moved above it.
- Checked on a local build at 390×844: landing nav, Settings → feedback page, Progress → Apple Watch. Typecheck, build and 68 tests pass.
- **Docs on the landing page (open question d):** not built. See the reply in chat.

## Follow-up: GitHub link and blog mockup

- Pushed the previous section as `c49cbf0`.
- **GitHub link:** icon button in the landing nav, beside the theme toggle, and a "GitHub" link in the landing footer (`REPO_URL` in `Landing.tsx`). The repo is still private; the user is making it public in a few days, so the links go live with it. On phones (≤480px) the nav has no room, so only the footer link shows. Checked at 390×844 and 1440×900.
- **Blog:** mockup only, `docs/planning/research/mockups/2026-12-12_blog.html`. A "Blog" link next to Guide; a list with a featured post and cards, filtered by "How it works" and "Behind the build"; one sample post ("Your training lives in a Google Sheet you own"). Posts would be user-facing rewrites of runbook pages, one file each in `src/content/blog/`. Waiting on the user's decision.

## Follow-up: nav icons, feedback card, and the blog

- **Landing nav (desktop):** GitHub and the theme toggle moved to the left, beside the title. On phones (≤760px) the toggle stays on the right and GitHub is only in the footer; at ≤480px the wordmark hides so Guide and Blog fit next to the logo. The theme toggle now follows the page's `data-theme` (`useSyncExternalStore` + `MutationObserver`), so the two toggle instances never disagree.
- **Settings → Feedback:** the bare button became a full-width card: lime icon, "Send feedback", one line of text, and an arrow. Opens the same feedback page.
- **Blog (built from the mockup, with the user's go-ahead):** a "Blog" link in the landing nav opens a list (featured post, filters for "How it works" and "Behind the build") and post pages with a contents list on desktop.
  - Posts are data files in `src/content/blog/`, drawn by `src/components/Blog/figures.tsx`: flow charts, swim lanes, a Google Sheet view (column letters, row numbers, hidden columns, tab bar), tables, a 12-week timeline, code, stats, callouts. Plain text links glossary terms; `[text](post:slug)` links posts.
  - Eight posts, written from the runbook and checked against the code: your sheet; the 12-week plan; your Gemini key; Apple Watch; a session; a gym app with no server (sign-in swim lane, headers); sync (merge decision table); testing (the security-test table matches real test names, the 32k vs 100k AI runs).
  - `tests/unit/blog.test.ts` checks links and figure shapes (17 tests). Runbook page: `04-features/blog.md`.
  - Checked on a local build at 1440×900 and 390×844: list, swim lanes, sheet view, timeline, flow chart, nav fit, no sideways scroll. Typecheck, build and 85 tests pass.
- Not done: posts have no URL of their own (the app has no routes), so a post can't be shared as a link yet.
- **Then:** the user dropped Guide from the landing nav ("Blog will do"). The public Guide view stays only as the target of "Read in the Guide" on a glossary term in a post, so that button still works. The blog page now has the landing page's dot-field background.
- **Then:** Netlify's form email notifications turned out to be a Pro feature. The user chose to stay on Netlify Forms and read feedback in the dashboard (Forms → feedback); an Apps Script mailer was the alternative if email is wanted later. Runbook `07-operations/deploy.md` updated. The GitHub button on the landing nav is now a raised round button like the theme toggle.

## Follow-up: grey Night cards, clearer export

- **Night surfaces:** cards and tiles are a lighter grey (`--card` #111316 → #1a1d22, hover #20242a, `--surface-2` #060708 → #121418, `--surface-3` #2a2e35, `--line` #2a2e35); the raised-shadow highlight follows. The page background stays #0a0b0d. Sun is unchanged.
- **Export:** the user got an empty CSV. The CSV only holds logged sets (one row each), so with no workouts it was a header line only. It now shows a message instead. Buttons renamed "Workouts (CSV)" and "Full backup (JSON)" with a line saying what each holds.
- **CSV import:** importing the same file twice used to double the sessions. Sessions already present (same day and workout name) are now skipped.

## Follow-up: training file, import preview, training coach skill

Asked: could an outside AI (ChatGPT, Claude) review and change the routine? The workouts CSV had no routine and its import only added workouts; the in-app coach only chats and doesn't get the exercise library. The user chose one training file in place of the workouts CSV, a preview on import, a new skill, and the JSON kept as "Device backup".

- **`src/lib/trainingFile.ts`:** `exportTrainingFile` writes `[Profile]`, `[Injuries]`, `[Tracks]`, `[Phases]`, `[Routine]` (one row per exercise; "Applies to" is `Default`, `Phase: <name>` or `Week <n>`) and `[Workouts]` (the existing workouts CSV). `parseTrainingFile` reads it, or an older workouts-only CSV, and tolerates a spreadsheet's trailing commas and CRLF. `previewImport` lists changes in words; `applyTrainingImport` replaces only routines that differ, keeps day and exercise ids and hand-edit flags, and adds workouts not already present. Profile, injuries, tracks and phases are read-only in the file.
- **Settings:** "Your training file" (Export my training (CSV), Import a training file) and "Device backup" (Download device backup, Restore a backup). Importing opens a "Check before importing" page in the same pop-up: routine changes per routine, new and skipped workouts, unmatched exercise names and unusable rows; Import is disabled when nothing would change.
- **Skill `ironpulse-training-coach`:** explains the format, links the exercise library repo and its `exercises.json` for exact names and ids (with a fallback when the AI can't fetch it; the preview flags unmatched names), how to coach (summarise first, respect injuries and equipment, change only what was agreed), and to return the whole file. Listed first on the Skills pop-up. The workout import skill now points at "Import a training file".
- **Tests:** `tests/unit/trainingFile.test.ts` (9): sections, round trip with no changes, edits previewed and applied (ids, weekday, hand-edit flag, name matching, unmatched names), removals, unknown phase, spreadsheet round trip, old CSV, formula-looking text, the skill's example. 94 tests pass; typecheck and build clean.
- Not checked on screen: the new Settings sections and the preview page (browser tab closed); the user checks UI.
