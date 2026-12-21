# Checks and tests

## Every change

```bash
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
```

```bash
npm run build
```

```bash
npm test
```

`npm test` runs the unit and security tests and the skills check. It takes a few seconds, needs no key and no network. The build also fails if the theme script in `index.html` no longer matches its hash in `public/_headers`.

The test files have their own typecheck:

```bash
npx tsc -p tests/tsconfig.json
```

## What's tested

| Command | Folder | What it covers |
|---|---|---|
| `npm run test:unit` | `tests/unit/` | Plan logic (track days, 12-week phases, routine per week, keeping hand edits), workout CSV import and export, merging device and sheet data, glossary links, coach reply formatting. |
| `npm run test:security` | `tests/security/` | The script's sign-in and session checks, the AI request limits and key handling (offline, in a sandbox), the page's security policy, where the session is stored, HTML and spreadsheet-formula injection, and secrets in the repo. |
| `npm run test:skills` | `tests/integration/skills.ts` | Each AI skill's example file imports with the app's own importer. |
| `npm run test:ai:routine` | `tests/integration/` | **Real AI call (DeepSeek).** Builds a routine for a test profile, the way the Plan page does. Reports time, tokens and whether the app could use the answer. |
| `npm run test:ai:coach` | `tests/integration/` | **Real AI call (DeepSeek).** One coach reply, with a count of Markdown in it. |
| `npm run test:ai:testdays` | `tests/integration/` | **Real AI call (DeepSeek).** Plans the test days for a test profile, the way Plan → Tracks does. Fails if a test week has no day, a day has too few or too many tests, or every day has the same focus. |

The tests use Node's built-in test runner through `tsx`; there's no test framework to install. The security tests load the real `apps-script/Code.gs` in a sandbox with fake Google services (`tests/helpers/appsScript.ts`), so a change to the script is tested as-is.

## The AI tests

These cost API calls, so they aren't in `npm test`. Run them after changing a prompt, the model or `Code.gs`.

1. Copy `.env.example` to `.env` and add `OPENROUTER_API_KEY`. `.env` is git-ignored. The tests run on DeepSeek V4.1 Flash (`deepseek/deepseek-v4.1-flash-1214`) through OpenRouter, not Gemini; `OPENROUTER_MODEL` picks another model.
2. Run:

```bash
npm run test:ai:routine -- --profile big --runs 3
```

```bash
npm run test:ai:coach -- --message "Hello"
```

Profiles are in `tests/integration/fixtures/profiles.ts`: `big` is the largest realistic plan, `small` is one goal. Full replies are saved to `tests/integration/output/` (git-ignored).

How to read a routine run: `finishReason: STOP` is good. `MAX_TOKENS` (Gemini) or `length` (OpenRouter) means the model hit `MAX_OUTPUT_TOKENS` in `Code.gs`, or the OpenRouter host's own lower limit, and thinking tokens count towards it. A whole-plan build takes 1–2 minutes and about 17k–40k answer and thinking tokens.

## Adding tests

- Logic in `src/catalogue/`, `src/planning/`, `src/training/`, `src/data/` or `src/ai/`: add to the matching folder in `tests/unit/` (`tests/unit/planning/` for `src/planning/`, and so on). `npm test` runs `tests/unit/*/*.test.ts`. Import `../helpers/browser` first if the code touches `localStorage` or `window`.
- Anything about sign-in, keys, limits, or text from outside sources: add to `tests/security/`.
- Code that uses Vite-only features (`import.meta.glob`) can't load in Node; load the files directly, as `tests/unit/content/text.test.ts` does for Guide articles.
