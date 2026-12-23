# Implementation Note

## Topic
- landing-redesign

## Context
- The landing page was a centred hero with a dot field, a glass window showing the real app (Workout, Plan, Progress, Coach), four feature cards, a data diagram, setup steps and an FAQ.
- The user asked for a calmer, more minimal page, taking ideas from a phone-first product site, but not copying it. Several mockups were tried. The chosen one was `mockups/2026-12-23_landing-minimal.html` (v6, then v12 with the hero curve; deleted once built, in git history); the "chapters" version was not chosen.
- This replaces the layout described in [Landing page and demo mode](2026-12-12_landing-page-and-demo.md) and the setup row from [Landing page spacing and setup help](2026-12-17_landing-setup-help_note.md).

## Decision
- **Always Night.** The public pages (landing, setup, Blog, Guide) are always in the Night colours. `Welcome.tsx` sets `data-theme="night"` while it's shown and puts the user's own theme back when they leave (demo or sign-in). The saved theme choice isn't changed. There's no theme button on the public pages any more.
- **Top bar:** a serif "IronPulse" wordmark with a lime dot, then Guide, Blog, Sign in and a GitHub icon. Phones keep only Sign in and GitHub.
- **Hero:** left-aligned, using the device's own serif (nothing is downloaded). The headline "A coach for *every* kind of training." ends with the two buttons set into its last line: **Try the demo** in white, and **Set up your own** in lime. On a device that has set up before, the lime button is **Sign in**. The buttons are sized from the headline, so they grow and shrink with it. One line of text sits underneath.
- **Hero curve:** a 3:4 Lissajous curve (x = sin(3t + phase), y = sin(4t)) in 1,100 very small, faint dots, on the right of the hero and level with the middle of the words (centred and fainter on phones). The phase drifts slowly, so it seems to turn. It scrolls away with the hero and stops drawing when off screen; with reduced motion it stays still. `HeroCurve.tsx`, a canvas, no package. Tried first and dropped: a different figure per section (spirals, gym kit), drawing it in on scroll, and turning it with scroll.
- **Seven numbered sections:** Tracks, Plan, Train, Recover, Progress, Coach, Yours. Each has a heading, a short paragraph, an optional list of extras, and a small drawn piece of the app (plain HTML, not the real components). A section "lights up" once its top passes 60% down the screen: the number turns lime, the heading goes from grey to white, and the piece fades in. Sections stay lit.
- **FAQ:** kept, in two columns (heading on the left, questions on the right), opening in place. Same questions as before.
- **Close:** "Start your twelve weeks." with the same two buttons, then a footer with Guide, Blog, Privacy, Terms and GitHub. Blog and Guide now share the top bar and footer.
- **Removed:** `DotField.tsx`, `LandingPanes.tsx`, the glow, the glass styles, the app-window tabs, the feature cards, the data diagram, the setup-steps row (the setup page has the steps), and the "What's the difference?" tip.

## Rationale
- One kind of message per section reads faster than a tabbed window, and drawn pieces load instantly and never break when the app's screens change.
- Two clear ways in, right in the headline, rather than three buttons and a tip.
- One theme keeps the public pages simple to design.

## Impact
- `src/pages/welcome/Landing.tsx` and `Landing.css` were rewritten. `Welcome.tsx` has the new nav props, forces Night, and adds the footer to Blog and Guide.
- Runbooks updated: `03-user-setup/sheet-and-script.md`, `04-features/blog.md`, `04-features/guide-and-glossary.md`.
- No security changes: no new hosts, no raw HTML, and external links use `rel="noopener noreferrer"`.
- Checked: typecheck, `npm test` (321 pass), build. Not yet checked in a browser at 1440×900 and 390×844.

## Follow-Ups
- The section pieces are drawn by hand: if the app's labels change (recovery labels, phase names), update them.

## Follow-up: Blog and setup in the same style, Guide out of the top bar (2026-12-23)
- **Blog** (`BlogPage.tsx`, `styles/pages/blog.css`): serif heading "How IronPulse *works.*", a text filter with a lime underline, and one row per post (number square, kind and read time, serif title, summary) instead of gradient cards and the drawn sheet. Posts get serif headings and the same row list under "Keep reading". Both end with the landing's closing call and one **Try the demo** button. Figures are unchanged.
- **Setup** (`Setup.tsx`, `Welcome.css`): now under the landing's top bar and footer, with a serif intro "Set up *your own.*". The five steps are the landing's numbered squares (open step lit lime, done steps ticked); the step text has no card, with a serif heading. The back button is gone: the wordmark goes home. Drawings unchanged.
- **Guide removed from the landing page:** out of the top bar, the footer and the FAQ line (which now points to the Blog). The public Guide view stays, reached only from a glossary term in a blog post.
- Checked: typecheck, `npm test` (321 pass), build. Not yet checked in a browser at 1440×900 and 390×844.

## Follow-up, 23 Dec: learning to train

- **Why:** the landing page said what IronPulse does, but not the other half of the idea: that it explains every choice, so you learn how to train.
- **Decision (user):** option A from the mockup `mockups/2026-12-23_landing-learn.html` (deleted once built, in git history). Keep the headline and add the learning to the line under it, rather than a new headline.
- **Changes** (`src/pages/welcome/Landing.tsx`, `Landing.css`):
  - The line under the headline adds "Every choice comes with a reason, so you learn how to train, not just what to do."
  - A new first section, **Learn** ("Know why, not just what."). Its piece is a short "Why this exercise" card for External Rotation with Cable (three reasons), with the rotator cuff glossary entry open. The mockup's line "explanations come from rules we wrote, not the AI" was dropped at the user's request, and the card was cut to the size of the other pieces.
  - **Train** is now "Run it set by set." Its piece shows a rest timer, since the reasons moved to Learn. **Coach** is now "Ask why, and it answers from your plan." The close adds "Finish knowing how you train."
  - There are now eight numbered sections.
- **Hero curve fix:** the dot curve read its colour once, on mount, and React runs a child's effects before its parent's, so it ran before Welcome switched the page to Night. With the app on Sun it drew near-black dots on the dark page. Welcome now sets Night in a layout effect (before paint and before the pages' effects), and `HeroCurve` reads `--ink` as it draws.
- **Checks:** typecheck, build and tests. Not checked in a browser.

## Follow-up, 23 Dec: weekly sets on Progress

- **Why:** the demo's 7-day tile read "15.2 t". The sum was right (two lifting sessions, the leg press alone 4.8 t), but tonnes read like weight carried, and the rest of the app counts training in weekly sets.
- **Decision (user):** show weekly sets. The tile is now "Sets · 7 days" (completed sets), with the week's volume as its note (`src/pages/progress/DashboardTab.tsx`). Runbook `04-features/progress-and-apple-watch.md` updated.
- **Checks:** typecheck, build and tests. Not checked in a browser.
