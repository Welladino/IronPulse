# Implementation Note

## Topic
- openrouter-provider

## Context
- Rebuilding a routine took more than 5 minutes and then failed, while the coach chat still worked.
- Testing the real routine call on 17 Dec 2026 showed why:
  - `gemini-4-hydrogen` (the default) answered HTTP 503 "high demand" after about 100 s. Every routine test run since 15 Dec 2026 had failed the same way.
  - On the dev key, `gemini-4-neon` was refused straight away for quota (probably no free-tier allowance).
  - `gemini-3.8-flash` worked: 213 s, 20,449 answer tokens.
- The coach gets through because its requests are small. A routine is one answer of about 20k tokens.
- The user has OpenRouter credits and asked for OpenRouter, set the same way as Gemini: key and model in Script Properties.

## Decision
- **`Code.gs`, bridge version 3:**
  - `aiProvider_()` uses OpenRouter when `OPENROUTER_API_KEY` is set, otherwise Gemini.
  - `OPENROUTER_MODEL` is optional; the default is `google/gemini-3.8-flash`. It supports structured output on OpenRouter and is cheap.
  - `openRouter_()` sends the request in OpenRouter's chat format:
    - the system message plus text turns only, the same as for Gemini;
    - `max_tokens` 60,000;
    - with a schema: `response_format` `json_schema`, using the Gemini schema converted by `jsonSchema_()`, and `provider.require_parameters`.
  - It strips a code fence around JSON and treats `finish_reason: length` as `ai-cut-off`.
  - Errors map as follows; the key is masked in every message:

    | Error | Code |
    |---|---|
    | HTTP 401 | `bad-key` |
    | HTTP 402 | `no-credits` |
    | HTTP 429 | `quota` |
    | HTTP 502/503 | `ai-busy` |

  - Gemini's 503 now returns `ai-busy` too.
  - `ping` also returns `ai` and `model`.
- **App:**
  - `BRIDGE_VERSION` is now 3.
  - New messages for `ai-busy` and `no-credits`; the app's wording is used over the provider's.
  - The `no-key` and `bad-key` messages are now worded for either provider.
- **Setup page:**
  - Check shows "OpenRouter key added" (or "Gemini key added").
  - Step 2 has a fold-out "Have OpenRouter credits? Use those instead", with copy chips.
  - The landing FAQ has an OpenRouter question.

## Rationale
- **Script properties only, matching how Gemini works:** there's no new UI for keys, and the key stays out of the browser. The browser never calls OpenRouter, so the CSP is unchanged.
- **OpenRouter wins when its key is set:** this avoids a third "provider" property. Deleting the key switches back.

## Impact
- **Script update:** users must paste the new script and redeploy to use OpenRouter. Version 2 scripts keep working with Gemini, and setup shows "out of date".
- **Tests:**
  - `tests/security/appsScript.test.ts` has 6 OpenRouter tests: the header-only key, ping, model checking, the payload and schema, error mapping without the key, and fences and cut-offs.
  - The AI integration harness uses OpenRouter when `OPENROUTER_API_KEY` is in `.env` (see `.env.example`).
- **Docs:** updated the runbook (ai-requests, troubleshooting, sheet-and-script, sign-in-and-security, script-updates), the Gemini key blog post and the README.

## Follow-Ups
- **Not run for real:** the real routine, coach and test-days runs through OpenRouter haven't been done yet; the user chose to skip them. Run `npm run test:ai:routine` with `OPENROUTER_API_KEY` in `.env`.
- **6-minute limit:** a routine still has to finish within Apps Script's 6 minutes. Building one phase per request would make each answer shorter.
