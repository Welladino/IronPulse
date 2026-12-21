# AI integration tests

These call DeepSeek V4.1 Flash through OpenRouter for real, following the same steps as the app:

1. The app's own code builds the request (`src/planning/request.ts`, `src/ai/prompts/*`, `src/ai/client.ts`).
2. `apps-script/Code.gs` is loaded as-is and its `ai_()` sends it to OpenRouter, with the same token cap and settings as a user's deployed script.
3. The app's own code checks and parses the answer.

Only the network hop between the app and the deployed script is replaced (`harness.ts`), so no sheet or sign-in is needed.

## Setup

Copy `.env.example` to `.env` in the project root and add an OpenRouter key. The tests run on DeepSeek V4.1 Flash (`deepseek/deepseek-v4.1-flash-1214`), not Gemini; `OPENROUTER_MODEL` picks another model.

## Run

```bash
npm run test:ai:routine -- --profile big      # the large plan that failed; --profile small to compare; --runs 3 to repeat
npm run test:ai:coach -- --message "Hello"     # one coach reply, with a count of Markdown in it
npm run test:skills                             # no key needed: checks each AI skill's example file with the app's importer
npm run test:ai:routine -- --profile small --focus lower:glute-med,adductors   # with a muscle focus; prints each phase's coverage gaps
npm run tags:report                             # no key needed: every movement's tags as a CSV in output/, for checking by eye
npm run muscles:report                          # no key needed: every movement's direct, indirect and stabiliser muscles as a CSV
```

Each run prints the HTTP status, time, `finishReason`, token counts and whether the app could use the answer. The full reply is saved to `tests/integration/output/` (git-ignored).

`finishReason: MAX_TOKENS` (or `length`) means the model stopped at the script's `MAX_OUTPUT_TOKENS` before finishing, and thinking tokens count towards that cap.

Fixture profiles are in `fixtures/profiles.ts`, built with the app's own helpers. Use made-up data only.

These cost API calls, so they aren't part of the build. Run them when changing prompts, the model or `Code.gs`.
