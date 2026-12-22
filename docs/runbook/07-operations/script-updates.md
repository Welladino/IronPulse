# Script updates

Changes to the website reach users on their next visit. Changes to `apps-script/Code.gs` don't: each user runs their own copy, so each must paste the new one in.

## Prefer changing the app

Most changes can live in the app: prompts, screens, how answers are checked. Change `Code.gs` only for what needs the key or the sheet: limits, the Gemini call, sign-in, the sheet layout.

## Shipping a script change

1. Change `Code.gs` and run `npm test` (the security tests load the real script).
2. If the app depends on the change, raise `BRIDGE_VERSION` in **both** `Code.gs` and `src/data/bridge.ts`. Users with an older script then see an "Update your script" prompt.
3. Keep the app working with the previous script where you can, since users update at different times.
4. Deploy the website.
5. Tell users what changed and how to update (steps in [the user's sheet and script](../03-user-setup/sheet-and-script.md#updating-the-script)): paste the code, then Manage deployments → edit → New version. Same address, no new sign-in.

## Script changes so far that users need

| Change | Why it matters | Bridge version |
|---|---|---|
| `MAX_OUTPUT_TOKENS` 32,768 → 100,000, and the `ai-cut-off` error | Large routines no longer get cut off | 2 (unchanged; the app works with either) |
| Details column on the Injuries tab | The user's injury description is readable in the sheet | 2 |
| Clearer sign-in refusal, and `OWNER_EMAIL` pinned on first sign-in | The refusal says what Google saw and how to fix it; a deployment switched to "User accessing" can't let others in | 2 |
| OpenRouter as a second AI provider (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`), `ai-busy` and `no-credits` errors, and `ping` reports the provider and model | Use OpenRouter credits when the free Gemini tier is too busy | 3 (the app works with 2; setup shows "out of date") |
| Seconds column on the Sets tab | Timed sets (planks, carries, stretches, cardio) show how long they lasted | 3 (unchanged; older scripts leave the column out, and the app's data is the same) |
| `provider` on AI requests and `providers` in `ping` (each key set or not, and its model) | Settings → AI provider picks Google AI Studio or OpenRouter when both keys are set | 4 (the app works with 3: requests ignore the choice, and Settings says to update) |

| `APP_ORIGIN` is `https://ironpulse.ironpulse-b51.workers.dev` (was the Netlify address) | The site moved to Cloudflare; sign-in only returns to this address | 4 (unchanged; an older script still sends sessions to the Netlify address, so update it or add the new address to `ALLOWED_ORIGIN`) |
| `OPENROUTER_MAX_TOKENS` (60,000) removed: OpenRouter calls use `MAX_OUTPUT_TOKENS` (100,000) like Gemini | Long plans with a lot of thinking aren't cut off at 60k | 4 (unchanged; older scripts keep the 60k cap) |
| `watch` (shortcut key, one step per tap) and `watchkey`; Watch and WatchState tabs; `push_` keeps a just-finished Watch workout | The Watch shortcut ([watch-shortcut.md](../04-features/watch-shortcut.md)) | 5 (setup marks a version 4 script out of date; everything but the Watch shortcut still works with it) |

Add a row here whenever `Code.gs` changes.
