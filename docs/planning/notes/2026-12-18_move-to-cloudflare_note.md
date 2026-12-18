# Implementation Note

## Topic
- move-to-cloudflare

## Context
- Netlify's free plan ran out of monthly credits on 18 Dec after a day of deploys, so pushes stopped reaching the live site.
- A first step kept Netlify and added Cloudflare as a fallback ([Coach plan, licence and phone fixes](2026-12-18_coach-plan-licence-mobile_note.md), last follow-up).
- The user then chose to move to Cloudflare for good. They also chose to keep feedback in a Cloudflare D1 database rather than an email form service or GitHub issues.
- This note replaces the "fallback host" plan in that note.

## Decision
- **Hosting:**
  - A Cloudflare Worker with static files, built from `main`: `npm test && npm run build`, then `npx wrangler deploy`.
  - Address: `https://ironpulse.ironpulse-b51.workers.dev`. There's no custom domain for now.
  - Cloudflare's dashboard made a Worker rather than a Pages project. It works the same for a static site and allows the feedback endpoint.
- **`wrangler.jsonc`:**
  - Serves `dist/`, with unknown paths getting `index.html`.
  - Runs `worker/index.ts` only for `/api/*`.
  - Binds the `FEEDBACK` D1 database (`ironpulse-feedback`).
- **`netlify.toml` removed.** Security headers stay in `public/_headers`. The `.netlify/` ignore line and the hidden Netlify form in `index.html` are gone too.
- **Feedback (`worker/index.ts`):** `POST /api/feedback` with JSON `{ message, email, website }`. It:
  - accepts only the site's own Origin;
  - takes a body up to 12 KB, a message of 1–4,000 characters and an email up to 200;
  - quietly drops anything that fills the `website` honeypot;
  - adds a row to `feedback` (`id`, `created_at`, `message`, `email`), making the table on first use;
  - lets every other path fall through to the static files.
- **Reading feedback:** messages are read in the D1 console. There are no email alerts.
- **Script:** `APP_ORIGIN` in `Code.gs` is now the Cloudflare address. The user had already changed their own copy. It needs no bridge version change: an older script still works if its owner adds the address to `ALLOWED_ORIGIN`.
- **Docs and blog:**
  - The README, CLAUDE.md and runbook (deploy, how it works, security, troubleshooting, code map, script updates) name Cloudflare.
  - The blog posts (no-server, testing, your-sheet) say Cloudflare. The look-alike example is now `…workers.dev.evil.com`.

## Impact
- New:
  - `worker/index.ts`
  - feedback tests for the worker's checks: 5 tests in all, replacing the Netlify form test
- Changed:
  - `wrangler.jsonc`, `src/lib/feedback.ts`, `index.html`
  - `Code.gs` and its security test
  - the docs and posts above
- Removed: `netlify.toml`.
- Typecheck, build and `npm test` pass (223). `wrangler deploy --dry-run` lists the `FEEDBACK` D1 and `ASSETS` bindings.
- D1 database ID filled in: 7f59f659-c4a4-41c0-b3bd-1d0605c3ae49.

## Follow-Ups
- Done: the user created `ironpulse-feedback` in D1, and its ID is in `wrangler.jsonc`.
- **Delete the Netlify site** in Netlify's dashboard when ready. The old address keeps serving the last Netlify build until then.
- **Rate limiting feedback:** none beyond the origin check and honeypot. Add one if spam appears.

## Follow-up: Workers Logs

- Added `"observability": { "enabled": true }` to `wrangler.jsonc`. It's set in the file because a deploy overrides dashboard settings.
- Traces, Zero Trust Access and rate-limit rules are left off: none is needed for a static site with one small endpoint.
- The user switched off automatic builds to avoid deploys, then turned them back on.

## Follow-up: Demo chip instead of the demo banner

- The lime banner above the top bar took a line on phones and desktop. It's gone. The top bar now shows a small lime **Demo** chip after the IronPulse wordmark.
- Tapping the chip opens a small panel: "You're looking at sample data. Nothing is saved, and AI answers are pre-written." with **Set up your own** and **Leave demo**. Leave demo is also still in the menu.
- The code that measured the banner's height (`--demo-h`) is removed. The token stays at 0, so the sticky offsets that use it are unchanged.
- On phones the wordmark shrinks to 20px in demo mode, to make room for the chip.
- Typecheck, build and `npm test` pass. Not checked in the browser.

## Follow-up: phone fixes after the move

- **Demo options in the menu.** The chip's pop-up was cut off on phones. The chip now opens the side menu, which has a short demo card (what the demo is, and **Set up your own**) above the red **Leave demo**.
- **Day page on phones.** The All movements list no longer sits under the set logger. A **Movements** button beside **Form** (next to the day's name) opens it in a sheet. Picking a movement or adding one closes the sheet.
- **Movement pop-up on the Plan.** **Suggest a swap** and **Swap** are icon buttons (sparkles, arrows) with their names as tooltips. **Remove** and **Done** stay as text buttons.
- **Coach box cursor on iPhone.** Safari drew the caret where the pinned box was before the keyboard opened, until the first key. On focus, the box is nudged once the keyboard has opened, so the caret is redrawn in place.
- Typecheck, build and `npm test` pass (223). Not checked on a phone; the caret fix needs a check in iPhone Safari.

## Follow-up: night buttons, demo card, sign-in wait

- **Movements sheet:** the list has side padding, so **Add movement** no longer touches the screen edge.
- **White buttons at night.** Plain buttons used `--surface-1`, which at night is the page colour, so they almost vanished. New tokens `--btn-surface`, `--btn-ink`, `--btn-ink-muted` and `--btn-danger-ink`:
  - Sun: unchanged (`--surface-1`, `--ink`).
  - Night: white (`#eef1f4`) with dark text, and a darker red for red-text buttons such as **Leave demo**.
  - They apply to every plain and ghost button and to the workout dock tools. Primary (lime) and danger (solid red) are unchanged.
- **Demo card in the menu:** centred. The chip sits on top, then the line about sample data, then a full-width **Set up your own**.
- **Sign-in wait screen.** The script can take a second or two to start, so the page looked stuck after tapping Sign in. A full-screen card ("Opening your script…") with the spinner now shows until the browser leaves (`SignInWait` in `Welcome.tsx`). It's used on the landing and setup pages and on the "session ended" banner in the app. Coming back with Back hides it again.
- Typecheck, build and `npm test` pass (223). Not checked on a phone.

## Follow-up: dark option for buttons, form check in front

- **`dark` on `Button`** (class `ip-btn-dark`): at night it keeps the old dark page-colour fill instead of white. The Sun theme looks the same either way. It's used only on the menu button and **Sign out / Leave demo**, which the user wanted to stay dark. Other buttons stay white at night for now, to be revisited case by case.
- **Form check pop-up on phones** opened behind the Form sheet: modals sit at z-index 60 and bottom sheets at 70. `Modal` has a new `front` option (z-index 72, still under select menus and toasts), used by `FormCheckModal`. Other modals are unchanged, so a glossary sheet opened from a modal still shows above it.
- Typecheck, build and `npm test` pass (223). Not checked on a phone.
