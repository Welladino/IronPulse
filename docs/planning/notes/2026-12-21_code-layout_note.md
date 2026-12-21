# Implementation Note

## Topic
Code layout: `src/` grouped by what each part does, instead of one flat `lib/` and mixed `components/`.

## Context
`src/lib` held 31 files covering six jobs (catalogue, plan building, workouts, sync, content, hooks), and `plan.ts` had grown to 713 lines. Some pages had folders, others were loose files in `components/`. It was hard to tell from the tree where the catalogue comes from or what a file does.

## Decision
Agreed with the user on 21 Dec 2026:
- `app/` (shell), `catalogue/`, `planning/`, `training/`, `data/`, `content/`, `hooks/`, `pages/` (one folder per tab), `components/` (shared pieces, `frame/` for the top bar and menu). `ai/`, `demo/`, `styles/` unchanged.
- `plan.ts` split into `planning/tracks.ts`, `steps.ts`, `phases.ts`, `request.ts` and `weeks.ts`. The old re-exports of the schedule helpers are gone; callers import `planning/schedule.ts`.
- `exerciseDb.ts` split into `catalogue/load.ts`, `equipment.ts`, `blocks.ts` and `candidates.ts`. `routinePick` is `planning/pick.ts`, `routineCheck` is `planning/check.ts`, `exerciseTags` is `catalogue/tags.ts`, `functionalExercises` is `catalogue/ironpulse.ts`.
- `swapImpact.ts` merged into `planning/rationale.ts`. `testPlan.ts` (the AI request for test days) moved into `planning/request.ts`, not into `testDays.ts`, which stays free of AI calls.
- The blog loader is `content/blogPosts.ts` (a file named `blog.ts` beside the `blog/` folder made imports of `../blog` ambiguous).
- The catalogue stays JSON. A database (SQLite, DuckDB) adds a WebAssembly engine to download for 910 read-only rows and loses readable diffs.

## Rationale
One folder per question: where exercises come from, how the plan is built, where data is saved, what each tab shows. Dependencies run one way: `catalogue` → `planning` → `pages`, with `data` and `ai` used by both. Each logic folder has a README listing its files.

## Impact
- No behaviour change. Files were moved with `git mv` so history follows them; imports were rewritten by script. `index.html` loads `/src/app/main.tsx`.
- Paths in code comments, `CLAUDE.md`, `README.md`, the runbook (code map rewritten by folder) and `tests/integration/README.md` updated. Older planning notes keep the old paths, as records.
- Checks: typecheck clean, build OK, `npm test` 282 pass. Not checked in the browser.

## Follow-Ups
- ~~`tests/unit/` is still flat.~~ Done, see below.
- Possible: bake the tags into the catalogue file so the browser no longer works them out.

## Follow-up: test folders and one catalogue file (21 Dec)
- **Tests.** `tests/unit/` now has the same folders as `src/` (`catalogue/`, `planning/`, `training/`, `data/`, `content/`, `ai/`, `components/`, `pages/`). `npm test` and `npm run test:unit` run `tests/unit/*/*.test.ts`.
- **One catalogue file.** `public/catalogue/gym-v1.json` and `src/catalogue/ironpulse.ts` became `public/catalogue/exercises-v2.json`: 887 free-exercise-db movements, then our 23 (`ip_` ids), one per line so diffs stay readable. `mergeCatalogue` is gone; `loadExerciseDatabase` fetches the one file.
- **Trade-off.** Our movements used to be compiled into the app, so they never depended on the network. Now they come with the file. If the site can't serve it, the app uses the upstream free-exercise-db list plus our movements from the last cached copy; with neither file nor cache, our movements are missing until the file loads.
- **Refreshing.** `npm run catalogue:update -- <downloaded exercises.json>` (`scripts/update-catalogue.ts`) replaces the free-exercise-db part, keeps ours, lists new and removed ids, and stops if an id would disappear unless `--allow-removed`.
- **Checks:** typecheck clean, build OK (`dist/catalogue/exercises-v2.json`), `npm test` 282 pass, tag and muscle reports run on 910 movements. Not checked in the browser.

