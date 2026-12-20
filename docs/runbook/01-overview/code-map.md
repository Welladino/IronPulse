# Code map

Where to look for what. Stack: React 19, Vite 8, TypeScript, Tailwind v4 (its reset only; styling is our own CSS), lucide-react icons, Recharts.

## The app (`src/`)

| Path | What it does |
|---|---|
| `main.tsx`, `App.tsx` | Start-up and the app shell. Navigation is state (`activeTab`, `planSubTab`), with no URL routes. Decides between the landing/sign-in screens and the app. |
| `config.ts` | Settings to change before publishing: the template sheet link and where to get a Gemini key. |
| `types.ts` | The data shapes: `UserProfile`, `LoggedWorkout`, `RoutineDay`, `Injury`, `QuarterPlanConfig`, and more. |
| `components/Welcome/` | Landing page, the blog and public Guide views (the Guide opens from a glossary term in a post), and the set-up and sign-in steps. |
| `components/AppFrame/` | The top bar and the page menu (`nav.ts` sets the menu order). The menu button opens it on every screen size; phones have no bottom dock, because mobile browsers float their own bar over the bottom of the page. |
| `components/Plan/` | The Plan builder: Profile, Tracks, Routine, Calendar. `buildStore.ts` holds an AI build in progress. |
| `components/ActiveWorkoutTab.tsx`, `components/Workout/` | The Workout page: day preview, then the live session set by set. |
| `components/DashboardTab.tsx`, `components/Progress/`, `components/Health/` | Progress page (overview, Trends, History) and the Apple Watch card. |
| `components/TrainingGuideTab.tsx` | The Guide (articles and glossary). Loaded only when opened. |
| `components/AiCoachTab.tsx`, `components/AiSkills.tsx` | AI coach chat, and the "Skills for your AI" pop-up. |
| `components/ProfileBackupModal.tsx` | Settings: profiles, units, sheet, import and export. |
| `components/ui/` | The UI kit: one folder per component with its own CSS, exported from `ui/index.ts`. Stylesheets are listed in `styles/ui.css`. |
| `styles/tokens.css` | Colours, spacing and sizes for the Sun and Night themes. Use tokens, not hard-coded colours. |
| `lib/plan.ts` | Plan logic: track days, phases, routines per week, turning AI answers into routines. |
| `lib/storage.ts` | The local store, blank profiles, workouts CSV import and export, phase lookup. |
| `lib/trainingFile.ts` | The training file: export, import, the import preview. |
| `lib/bridge.ts` | Talking to the user's script: address, session, sign-in, `callBridge()`. |
| `lib/sync.ts`, `lib/useSheetSync.ts` | Keeping the device and the sheet in step. |
| `lib/exerciseDb.ts` | Loading and caching the exercise library and yoga poses, and choosing candidates for the AI. |
| `lib/exerciseTags.ts` | Tags for every movement (family, staple or not, joints, reps or time, role), from rules and hand-picked lists. `npm run tags:report` writes them all to a CSV. |
| `lib/routinePick.ts` | The filtered list of movements offered to the routine AI (equipment, level, injuries, a set number per family, extra movements for priority and stability muscles). |
| `lib/muscles.ts` | 22 finer muscles (side delts, rotator cuff, glute medius…) and how each movement works them: direct, indirect or as a stabiliser. `npm run muscles:report` writes them all to a CSV. |
| `lib/coverage.ts` | Muscle focus (`focusOf`, `priorityMuscles`), weekly sets per muscle across every track, gaps against targets, and muscles worked hard on back-to-back days. |
| `lib/rationale.ts` | Why the plan, a day's order and each movement's sets, reps and rest look the way they do, each reason tied to a glossary term. |
| `lib/swapImpact.ts` | What a swap changes: muscles, movement pattern, loading, stability. |
| `components/Reasons.tsx` | Shows a list of reasons, with links to the glossary terms behind them. |
| `lib/routineCheck.ts` | Checks the AI's routine against the setup and fixes it: weekdays, equipment, the same movement twice in a day, where rehab work goes. |
| `lib/rotation.ts` | The weekly rotation: slots, and which movement fills each slot in each week. |
| `ai/coachPlan.ts` | The built plan as text for the coach: this week by day and date, and all 12 weeks. |
| `components/AiProviderSection.tsx` | Settings → AI provider: Google AI Studio or OpenRouter, greyed out without a key. |
| `lib/timedSets.ts` | Timed movements: reading "45s" or "10 min" targets, and showing a set as "45s" or "60 kg × 8". |
| `lib/health.ts`, `lib/readiness.ts`, `lib/bodyMap.ts` | Apple Health import, recovery and weekly sets, the muscle map. |
| `lib/glossary.ts`, `lib/guideArticles.ts`, `lib/guidePlan.ts` | Glossary terms, the article list, and the "In your plan" blocks. |
| `ai/client.ts` | One function per AI feature. Builds the request, sends it, checks the answer. |
| `ai/prompts/` | The prompts: `routine`, `progression`, `swap`, `parseLog`, `coach`. |
| `content/guide/` | Guide articles, one file each, collected automatically. |
| `content/blog/` | Public blog posts, one file each, collected automatically (`lib/blog.ts`). Drawn by `components/Blog/`. |
| `content/skills/` | Skills for users' own AI tools, one file each, listed in `index.ts`. |
| `demo/` | Demo-mode sample data and canned coach replies. |

## Outside `src/`

| Path | What it is |
|---|---|
| `apps-script/Code.gs` | The script each user copies into their sheet. |
| `index.html` | The page shell, with the small inline theme script (its hash is in the CSP). |
| `public/_headers` | Security headers (CSP) for every page. |
| `wrangler.jsonc` | Cloudflare hosting: serve `dist/` as a one-page app, `worker/index.ts` for `/api/*`, the feedback D1 database. |
| `worker/index.ts` | The Worker: stores Settings feedback in D1 (`/api/feedback`); everything else is a static file. |
| `tests/unit/`, `tests/security/` | Fast offline tests (`npm test`). |
| `tests/integration/` | Real Gemini calls through the real script (`npm run test:ai:*`). Needs a key in `.env`. |
| `tests/helpers/` | Browser stand-ins and an offline Apps Script sandbox for the tests. |
| `docs/` | This runbook, architecture notes, and planning (research, mockups, notes). |
