# IronPulse

A free gym coach web app. It plans 12 weeks of training, runs each session set by set, tracks progress (including Apple Health data), and has an AI coach. Each user's data lives in **their own Google Sheet**, and the AI runs on **their own Gemini key**, through an Apps Script they deploy in that sheet. There is no IronPulse server for training data and no shared training database (the worker only keeps feedback and, for Sign in with Google, each account's script address). See `README.md` for how sign-in and the sheet work.

## Stack and commands

- React 19, Vite 8, TypeScript, Tailwind v4 (for the reset only; styling is our own CSS), lucide-react icons, Recharts. npm.
- `npm run dev`: dev server on port 3000. The user runs it themselves; don't start it.
- Typecheck: `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`. Build: `npm run build`. Tests: `npm test` (unit and security, offline, a few seconds). Run all three after every change.
- AI tests call DeepSeek V4.1 Flash through OpenRouter for real (`npm run test:ai:routine`, `test:ai:coach`, `test:ai:testdays`) with an OpenRouter key in `.env`, never Gemini. Run them after changing a prompt, the model or `apps-script/Code.gs`. See `docs/runbook/02-development/checks-and-tests.md`.
- Hosting: Cloudflare Workers with static files (`wrangler.jsonc`: serves `dist/` as a one-page app; `worker/index.ts` only handles `/api/feedback`, saved to a D1 database). `public/_headers` holds the security headers and CSP. If the app starts loading from a new host, add it to the CSP there.

## Where things are

- `src/app/App.tsx`: the app shell. Navigation is state-based (`activeTab`, `planSubTab`), with no URL routes.
- `src/pages/`: one folder per tab (`workout/`, `plan/`, `progress/`, `guide/`, `coach/`, `welcome/`).
- `src/components/`: pieces shared between pages, the frame (`frame/`) and the UI kit.
- `src/components/ui/`: the UI kit, one folder per component with its own `.css`. Exported from `ui/index.ts`; stylesheets are listed in `src/styles/ui.css`.
- `src/styles/tokens.css`: colours, spacing and sizes for the Sun and Night themes. Use tokens, not hard-coded colours.
- Logic, by question (each folder has a README):
  - `src/catalogue/`: where exercises come from (loading, tags, muscles, the list for the AI). The data is one file, `public/catalogue/exercises-v2.json` (free-exercise-db plus our own `ip_` movements).
  - `src/planning/`: building the 12 weeks (tracks, phases, the AI request and checks, rotation, coverage, each week's days).
  - `src/training/`: doing and recording workouts (timed sets, recovery, body and form checks, Apple Health import).
  - `src/data/`: saving and syncing with the user's sheet (storage, bridge to Apps Script, sync, training file).
  - `src/hooks/`: React hooks.
- `src/content/guide/`: Guide articles, one file per article, collected automatically. Glossary terms are in `src/content/glossary.ts`.
- `src/content/blog/`: public blog posts, one file each, collected automatically (`src/content/blogPosts.ts`, pages in `src/pages/guide/`). Posts are the user-facing version of `docs/runbook/`; when a change makes a post wrong, fix it in the same commit.
- `src/ai/prompts/`: AI prompts. They ship with the app; users never edit their script for them.
- `src/demo/`: sample data for demo mode.
- `apps-script/`: the script each user copies into their sheet.
- `tests/`: `unit/` (same folders as `src/`), `security/` (loads the real `Code.gs` offline), `integration/` (real Gemini calls), `helpers/`.
- `docs/runbook/`: how the whole app works and how to run, test, deploy and support it, one subfolder per area. Fix a page in the same commit when a change makes it wrong.

## Conventions

- Phone layouts apply below 768px (`useIsPhone()`). Check desktop (1440×900) and phone (390×844) for UI work.
- Buttons: `primary` (lime) is the main action in header cards and pop-ups. `danger` (solid red) is for a final delete or sign-out. `danger-ghost` (red text) is for small deletes inside rows. At night plain buttons are white; pass `dark` to keep the dark fill (used for the menu button and Sign out).
- Gym terms in UI text: wrap them with `<TermText>` or `<Term>` so they link to the glossary.
- Write UI copy in plain, short sentences.
- Work on `main`. Commit only when asked.

## Security: no script injection (XSS)

The site holds a 12-hour session to each user's sheet, so any script that runs on the page can read and change their training data. Keep it impossible for outside text to become code.

- **No raw HTML.** Never use `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` or `new Function`. Text from the AI, the user's sheet, the catalogue or the address bar is shown as plain text. AI replies go through `RichText`, which builds React elements and never reads HTML; extend it rather than adding an HTML renderer or a Markdown library.
- **Links and sources.** Build `href` and `src` from fixed addresses, with any text from data passed through `encodeURIComponent`. Never use a URL taken straight from AI, sheet or user text. External links get `target="_blank" rel="noopener noreferrer"`.
- **Security headers stay strict** (`public/_headers`). No `'unsafe-inline'` or `'unsafe-eval'` in `script-src`, and no new hosts unless a feature needs them; say which host and why. The one inline script in `index.html` (the theme) is allowed by its sha256 hash: if you change that line, update the hash in the same commit.
- **Packages.** Every package added runs with full access to the page. Before adding one, ask the user: say what it is for, check it's widely used and maintained, and prefer a few lines of our own code for small jobs. Never add a package that loads remote scripts at runtime. Keep `package-lock.json` committed so builds get the exact versions we checked, and don't raise versions without a reason.
- **Secrets.** AI keys stay in the user's script (Script Properties), never in the browser, the sheet or the repo. Nothing secret in `VITE_` variables: they ship to every visitor.
- **The script** (`apps-script/Code.gs`) trusts only signed sessions; keep every new action behind the session check, and add a test to `tests/security/` for it.
- When reviewing or writing code, flag anything that breaks these rules, even if the user didn't ask.

## Planning in `docs/`

Record what we look into and what we decide. Full rules: `docs/planning/planning_documents.md`.

- `docs/planning/research/`: research briefs (question, options, recommendation), from `templates/RESEARCH_BRIEF_TEMPLATE.md`. Named `YYYY-MM-DD_topic-slug_research.md`.
- `docs/planning/research/mockups/`: plain HTML mockups, opened in a browser, named `YYYY-MM-DD_topic-slug.html`. Mock up larger UI changes here before building.
- `docs/planning/notes/`: implementation notes (what changed, why, what was checked), from `templates/IMPLEMENTATION_NOTE_TEMPLATE.md`. Named `YYYY-MM-DD_topic-slug_note.md`. Follow-ups to the same piece of work are appended to its note as new sections.
- If a decision changes an earlier one, write a new note that points to the old one rather than rewriting it.
- Add each new brief or note to the index tables in `planning_documents.md`.
- `docs/architecture/`: how IronPulse works today, updated in place. `docs/runbook/`: how-to guides. `docs/archive/`: finished or replaced docs.

Typical flow: an open question gets a research brief, a UI idea gets a mockup, the user decides, we build it, then write or extend the note.
