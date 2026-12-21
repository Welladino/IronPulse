# Code map

Where to look for what. Stack: React 19, Vite 8, TypeScript, Tailwind v4 (its reset only; styling is our own CSS), lucide-react icons, Recharts.

## The app (`src/`)

Folders are grouped by the question they answer. `catalogue/`, `planning/`, `training/`, `data/` and `pages/` each have a README listing their files.

| Folder | What's in it |
|---|---|
| `app/` | Start-up and the app shell (`main.tsx`, `App.tsx`). Navigation is state (`activeTab`, `planSubTab`), with no URL routes. `config.ts`: the template sheet link and where to get a Gemini key. |
| `types.ts` | The data shapes: `UserProfile`, `LoggedWorkout`, `RoutineDay`, `Injury`, `QuarterPlanConfig`, and more. |
| `catalogue/` | **Where exercises come from**: loading `public/catalogue/exercises-v2.json` (`load.ts`, which holds the free-exercise-db movements and our own), tags (`tags.ts`), finer muscles (`muscles.ts`), blocks, equipment, and the list sent to the AI (`candidates.ts`). |
| `planning/` | **Building the 12 weeks**: tracks and schedule, phases, the AI shortlist (`pick.ts`), the AI request (`request.ts`), checking its answer (`check.ts`), the weekly rotation, muscle coverage, reasons, test days, and each week's days (`weeks.ts`). |
| `training/` | **Doing and recording workouts**: timed sets, recovery, the training summary for the AI, body check, form check, Apple Health import. |
| `data/` | **Saving and syncing** with the user's sheet: local store (`storage.ts`), the script link (`bridge.ts`), sync, the training file, feedback. |
| `ai/` | One function per AI feature (`client.ts`), the prompts (`prompts/`), and the plan as text for the coach (`coachPlan.ts`). |
| `content/` | **Words shown in the app**: Guide articles (`guide/`), blog posts (`blog/`), skills for users' own AI (`skills/`), the glossary, and the loaders that collect them (`guideArticles.ts`, `blogPosts.ts`). |
| `hooks/` | React hooks: `useIsPhone`, `useSheetSync`, `useRestTimer`. |
| `pages/` | **One folder per tab**: `workout/`, `plan/`, `progress/`, `guide/`, `coach/`, `welcome/`. |
| `components/` | Pieces shared between pages: the UI kit (`ui/`, one folder per component, styles listed in `styles/ui.css`), the top bar and menu (`frame/`), the exercise picker, swap and form-demo pop-ups, Settings (`ProfileBackupModal.tsx`), and reasons (`Reasons.tsx`). |
| `styles/` | Tokens (colours, spacing and sizes for the Sun and Night themes), base styles and page styles. |
| `demo/` | Demo-mode sample data and canned coach replies. |

## Outside `src/`

| Path | What it is |
|---|---|
| `apps-script/Code.gs` | The script each user copies into their sheet. |
| `index.html` | The page shell, with the small inline theme script (its hash is in the CSP). |
| `public/_headers` | Security headers (CSP) for every page. |
| `public/catalogue/exercises-v2.json` | The exercise catalogue: free-exercise-db movements and our own (`ip_` ids). |
| `scripts/update-catalogue.ts` | `npm run catalogue:update`: refresh the free-exercise-db part of the catalogue, keeping ours. |
| `wrangler.jsonc` | Cloudflare hosting: serve `dist/` as a one-page app, `worker/index.ts` for `/api/*`, the feedback D1 database. |
| `worker/index.ts` | The Worker: stores Settings feedback in D1 (`/api/feedback`); everything else is a static file. |
| `tests/unit/`, `tests/security/` | Fast offline tests (`npm test`). `tests/unit/` has the same folders as `src/` (`catalogue/`, `planning/`, `data/`…). |
| `tests/integration/` | Real Gemini calls through the real script (`npm run test:ai:*`). Needs a key in `.env`. |
| `tests/helpers/` | Browser stand-ins and an offline Apps Script sandbox for the tests. |
| `docs/` | This runbook, architecture notes, and planning (research, mockups, notes). |
