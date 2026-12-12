# AI requests

## The path of a request

```
Feature (e.g. Build my routine)
  → ai/client.ts            builds the request with a prompt from ai/prompts/
  → lib/bridge.ts           callBridge("ai", { request }) with the session
  → the user's Code.gs      checks session and rate limit, then ai_()
  → Gemini generateContent  with the user's key, model and limits
  → back to ai/client.ts    checks the answer (JSON parsed and validated)
  → the feature             uses it, or shows a plain error
```

The prompts live in the app, not the script. Changing a prompt is a normal deploy; users don't touch their script.

## Features and prompts

| Feature | Client function | Prompt | Answer |
|---|---|---|---|
| Build or rebuild the routine | `aiGenerateRoutine` (via `requestRoutine` in `lib/plan.ts`) | `prompts/routine.ts` | JSON: phases → days → exercises, with a schema |
| Suggest 12-week phases | `aiPlanProgression` | `prompts/progression.ts` | JSON |
| Swap an exercise | `aiSwapExercise` | `prompts/swap.ts` | JSON |
| Log a workout in words | `aiParseLog` | `prompts/parseLog.ts` | JSON |
| Coach chat | `aiCoachChat` | `prompts/coach.ts` | Text (Markdown, shown with `RichText`) |

JSON answers use Gemini's `responseSchema`, and the app still checks them: unknown exercise ids are dropped (`known()` in `client.ts`) and routines are matched to the library (`reconcileRoutineWithDb`).

## Limits (`apps-script/Code.gs`)

| Setting | Value | Why |
|---|---|---|
| `DEFAULT_MODEL` | `gemini-4-hydrogen` | Override per user with the `GEMINI_MODEL` script property. |
| `MAX_OUTPUT_TOKENS` | 100,000 | Answer **and** thinking count towards it. A whole routine used up to about 40k in tests; the old 32,768 cut off about 1 in 3. |
| `MAX_REQUEST_CHARS` | 400,000 | Refuses oversized requests before calling Gemini. |
| `AI_PER_HOUR` (property) | 60 | Requests per hour per sheet. |
| Time | none in our code | Apps Script stops any run after 6 minutes. A whole routine takes 1–2 minutes. |

If Gemini stops because of the token limit (`finishReason: MAX_TOKENS`), the script returns `ai-cut-off` with a plain message instead of half an answer.

## Changing a prompt

1. Edit the file in `src/ai/prompts/`.
2. Run the AI test for that feature at least 3 times (answers vary):

```bash
npm run test:ai:routine -- --profile big --runs 3
```

3. Check the saved replies in `tests/integration/output/`, then deploy as usual.

## Changing the model or a limit

These are in `Code.gs`, so every user must update their script (see [script updates](../07-operations/script-updates.md)). To try a model first, set `GEMINI_MODEL` in your own script's properties, or in `.env` for the AI tests.
