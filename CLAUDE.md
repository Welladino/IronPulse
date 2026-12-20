# IronPulse

A free gym coach web app. It plans 12 weeks of training, runs each session set by set, tracks progress (including Apple Health data), and has an AI coach. Each user's data lives in **their own Google Sheet**, and the AI runs on **their own Gemini key**, through an Apps Script they deploy in that sheet. There is no IronPulse server and no shared database. See `README.md` for how sign-in and the sheet work.

## Stack and commands

- React 19, Vite 8, TypeScript, Tailwind v4 (for the reset only; styling is our own CSS), lucide-react icons, Recharts. npm.
- `npm run dev`: dev server on port 3000. The user runs it themselves; don't start it.
- Typecheck: `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`. Build: `npm run build`. Tests: `npm test` (unit and security, offline, a few seconds). Run all three after every change.
- AI tests call DeepSeek V4.1 Flash through OpenRouter for real (`npm run test:ai:routine`, `test:ai:coach`, `test:ai:testdays`) with an OpenRouter key in `.env`, never Gemini. Run them after changing a prompt, the model or `apps-script/Code.gs`. See `docs/runbook/02-development/checks-and-tests.md`.
- Hosting: Cloudflare Workers with static files (`wrangler.jsonc`: serves `dist/` as a one-page app; `worker/index.ts` only handles `/api/feedback`, saved to a D1 database). `public/_headers` holds the security headers and CSP. If the app starts loading from a new host, add it to the CSP there.

## Where things are

- `src/App.tsx`: the app shell. Navigation is state-based (`activeTab`, `planSubTab`), with no URL routes.
- `src/components/`: the pages (`ActiveWorkoutTab`, `Plan/`, `DashboardTab`, `TrainingGuideTab`, `AiCoachTab`), the frame (`AppFrame/`), and the landing and setup screens (`Welcome/`).
- `src/components/ui/`: the UI kit, one folder per component with its own `.css`. Exported from `ui/index.ts`; stylesheets are listed in `src/styles/ui.css`.
- `src/styles/tokens.css`: colours, spacing and sizes for the Sun and Night themes. Use tokens, not hard-coded colours.
- `src/lib/`: logic (plan, storage, sync, bridge to Apps Script, health import, glossary, guide).
- `src/content/guide/`: Guide articles, one file per article, collected automatically. Glossary terms are in `src/lib/glossary.ts`.
- `src/content/blog/`: public blog posts, one file each, collected automatically (`src/lib/blog.ts`, pages in `src/components/Blog/`). Posts are the user-facing version of `docs/runbook/`; when a change makes a post wrong, fix it in the same commit.
- `src/ai/prompts/`: AI prompts. They ship with the app; users never edit their script for them.
- `src/demo/`: sample data for demo mode.
- `apps-script/`: the script each user copies into their sheet.
- `tests/`: `unit/`, `security/` (loads the real `Code.gs` offline), `integration/` (real Gemini calls), `helpers/`.
- `docs/runbook/`: how the whole app works and how to run, test, deploy and support it, one subfolder per area. Fix a page in the same commit when a change makes it wrong.

## Conventions

- Phone layouts apply below 768px (`useIsPhone()`). Check desktop (1440×900) and phone (390×844) for UI work.
- Buttons: `primary` (lime) is the main action in header cards and pop-ups. `danger` (solid red) is for a final delete or sign-out. `danger-ghost` (red text) is for small deletes inside rows. At night plain buttons are white; pass `dark` to keep the dark fill (used for the menu button and Sign out).
- Gym terms in UI text: wrap them with `<TermText>` or `<Term>` so they link to the glossary.
- Write UI copy in plain, short sentences.
- Work on `main`. Commit only when asked.

## Planning in `docs/`

Record what we look into and what we decide. Full rules: `docs/planning/planning_documents.md`.

- `docs/planning/research/`: research briefs (question, options, recommendation), from `templates/RESEARCH_BRIEF_TEMPLATE.md`. Named `YYYY-MM-DD_topic-slug_research.md`.
- `docs/planning/research/mockups/`: plain HTML mockups, opened in a browser, named `YYYY-MM-DD_topic-slug.html`. Mock up larger UI changes here before building.
- `docs/planning/notes/`: implementation notes (what changed, why, what was checked), from `templates/IMPLEMENTATION_NOTE_TEMPLATE.md`. Named `YYYY-MM-DD_topic-slug_note.md`. Follow-ups to the same piece of work are appended to its note as new sections.
- If a decision changes an earlier one, write a new note that points to the old one rather than rewriting it.
- Add each new brief or note to the index tables in `planning_documents.md`.
- `docs/architecture/`: how IronPulse works today, updated in place. `docs/runbook/`: how-to guides. `docs/archive/`: finished or replaced docs.

Typical flow: an open question gets a research brief, a UI idea gets a mockup, the user decides, we build it, then write or extend the note.
