# AI requests

## The path of a request

```
Feature (e.g. Build my routine)
  → ai/client.ts            builds the request with a prompt from ai/prompts/
  → data/bridge.ts           callBridge("ai", { request }) with the session
  → the user's Code.gs      checks session and rate limit, then ai_()
  → Gemini generateContent  with the user's key, model and limits
  → back to ai/client.ts    checks the answer (JSON parsed and validated)
  → the feature             uses it, or shows a plain error
```

The prompts live in the app, not the script. Changing a prompt is a normal deploy; users don't touch their script.

## Features and prompts

| Feature | Client function | Prompt | Answer |
|---|---|---|---|
| Build or rebuild the routine | `aiGenerateRoutine` (via `requestRoutine`, or `requestWholeRoutine` for the whole plan in two waves, in `planning/request.ts`) | `prompts/routine.ts` | JSON: phases → days → exercises, with a schema |
| Suggest 12-week phases | `aiPlanProgression` | `prompts/progression.ts` | JSON |
| Swap an exercise | `aiSwapExercise` | `prompts/swap.ts` | JSON |
| Log a workout in words | `aiParseLog` | `prompts/parseLog.ts` | JSON |
| Coach chat | `aiCoachChat` | `prompts/coach.ts` | Text (Markdown, shown with `RichText`) |

JSON answers use Gemini's `responseSchema`. Through OpenRouter, the script turns the same schema into standard JSON Schema (`jsonSchema_`) and sets `provider.require_parameters`, so only providers that can follow it are used. Either way, the app still checks the answers: unknown exercise ids are dropped (`known()` in `client.ts`) and routines are matched to the library (`reconcileRoutineWithDb`).

The routine prompt lists the movements chosen by `pickForRoutine` (`planning/pick.ts`). It keeps the user's equipment, drops skipped movements and those above their level, and removes movements that load a severely injured joint. A moderately injured joint keeps only staples, plus that joint's rehab moves (`planning/rehab.ts`). Each movement family gets a set number of places, more for the user's goals, and all staples and recently done movements are always kept. The list is numbered from 1 and grouped by movement family, staples first, with lines marked "staple" and "timed" (`routineCatalogue` in `prompts/routine.ts`). The AI answers with the numbers, and `knownByNumber` in `client.ts` maps them back. A real name wins when it disagrees with the number. The AI's picks are each phase's first week: they become slots, and the weekly rotation (`planning/rotation.ts`) changes them week by week, so the prompt asks for short notes about the slot, not the exact movement. After checking, `routineProblems` (`planning/check.ts`) rejects a routine that is cut short or was emptied by the checks: a missing phase or session, an empty session, a strength session with one movement, or a session that lost more than half its main movements. The previous routine stays. The AI's phases are lined up with the planned ones by start week (`alignPhases` in `planning/request.ts`); the weeks and split it echoes back are not used. Swaps and log parsing take a shorter list, cut from an even mix of movement kinds and muscles (`getCandidateExercisesForAI` in `catalogue/candidates.ts`), never in alphabetical order.

## Limits (`apps-script/Code.gs`)

| Setting | Value | Why |
|---|---|---|
| `DEFAULT_MODEL` | `gemini-4-hydrogen` | Override per user with the `GEMINI_MODEL` script property. |
| `DEFAULT_OPENROUTER_MODEL` | `google/gemini-3.8-flash` | Used when `OPENROUTER_API_KEY` is set. Override with `OPENROUTER_MODEL`. |
| `MAX_OUTPUT_TOKENS` | 100,000 | Gemini's `maxOutputTokens` and OpenRouter's `max_tokens`. Answer **and** thinking count towards it. A whole routine used up to about 40k in tests; the old 32,768 cut off about 1 in 3. |
| `MAX_REQUEST_CHARS` | 400,000 | Refuses oversized requests before calling Gemini. |
| `AI_PER_HOUR` (property) | 60 | Requests per hour per sheet. |
| Time | none in our code | Apps Script stops any run after 6 minutes. A whole routine took 1–2 minutes on `gemini-4-hydrogen` and about 3.5 minutes on `gemini-3.8-flash` (17 Dec 2026, big test profile). With the full 887-movement catalogue, `deepseek/deepseek-v4.1-flash-1214` through OpenRouter took about 5 minutes. With the filtered list it took 2–2.5 minutes, and with slots and short notes 1.7–2.1 minutes (answer about 81k characters, down from 120–145k) (18 Dec 2026, big test profile). |

If Gemini stops because of the token limit (`finishReason: MAX_TOKENS`, or `finish_reason: length` on OpenRouter), the script returns `ai-cut-off` with a plain message instead of half an answer. A busy model (HTTP 503, or 502 on OpenRouter) returns `ai-busy`. OpenRouter out of credits (402) returns `no-credits`.

## Two providers

`aiProvider_()` in `Code.gs` picks one per request:
- If `OPENROUTER_API_KEY` is set, requests go to OpenRouter (`openRouter_`), in its OpenAI-style chat format. The key goes in an `Authorization: Bearer` header.
- Otherwise they go to Gemini with `GEMINI_API_KEY`.

Since script version 3, `ping` also reports `ai` (`gemini` or `openrouter`) and `model`. The setup page shows which one after **Check**.

We added OpenRouter because the free Gemini tier was often too busy (HTTP 503 "high demand") to build a routine in December 2026.

## Changing a prompt

1. Edit the file in `src/ai/prompts/`.
2. Run the AI test for that feature at least 3 times (answers vary):

```bash
npm run test:ai:routine -- --profile big --runs 3
```

3. Check the saved replies in `tests/integration/output/`, then deploy as usual.

## Changing the model or a limit

These are in `Code.gs`, so every user must update their script (see [script updates](../07-operations/script-updates.md)). To try a model first, set `GEMINI_MODEL` (or `OPENROUTER_MODEL`) in your own script's properties, or in `.env` for the AI tests. With `OPENROUTER_API_KEY` in `.env`, the AI tests go through OpenRouter and use your credits.

## Choosing the provider

With both `GEMINI_API_KEY` and `OPENROUTER_API_KEY` set, Settings → **AI provider** (`pages/coach/AiProviderSection.tsx`) picks which one this device uses. The choice is kept in this browser (`ironpulse_ai_provider`, `getAiProvider` in `data/bridge.ts`) and sent as `request.provider`. The script's `aiProvider_(want)` uses it when that key is set, otherwise OpenRouter when its key is set, then Gemini. `ping` lists both providers (`providers.gemini` / `providers.openrouter`: key set or not, model) so Settings can grey out one without a key. Script version 4; older scripts ignore the choice.
