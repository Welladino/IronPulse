# Troubleshooting

Problems by what the user sees, with the cause and the fix. Error codes come from `Code.gs` and are turned into messages in the app.

## Sign-in

| What they see | Cause | Fix |
|---|---|---|
| "Sign in with the account that owns this sheet" | Google didn't say who is looking: the browser isn't signed in to Google, or several accounts are signed in and the first (default) one isn't the owner. Google hides other people's addresses, so the script sees no one. | A private window (or browser profile) signed in to only the owner's account. Open IronPulse there, paste the web app URL again, sign in. |
| "This isn't your IronPulse sheet", with an address | Google saw another account (usually a colleague in the same Workspace, or the owner's work account in front of a work sheet). | Same as above. |
| "This sheet is set up for another account" | The viewer matches the account the script runs as, but not `OWNER_EMAIL`, the account pinned on the first sign-in. The deployment was changed to "Execute as: User accessing the web app", or someone else redeployed it. | Set Execute as back to **Me**. If the owner really changed, delete `OWNER_EMAIL` in Script Properties. |
| "Unknown app address" | The app's address isn't `APP_ORIGIN` or in `ALLOWED_ORIGIN`. Common when running locally. | Add the address to the `ALLOWED_ORIGIN` script property. |
| Signed out after a while | Sessions last 12 hours and only for that browser tab. | Sign in again. |
| Everyone signed out at once | `SESSION_SECRET` was changed or deleted. | Expected. Sign in again on each device. |
| "Update your script" | The script's `BRIDGE_VERSION` is older than the app expects. | Paste the new `Code.gs` and deploy a new version. |

The sheet's Access tab lists sign-ins and refused requests, newest first, with the reason (for refused sign-ins: no account seen, another account, or not the `OWNER_EMAIL` account). Background: [owner check research](../../planning/research/2026-12-17_owner-check-signin_research.md).

## AI

| Code / message | Cause | Fix |
|---|---|---|
| `no-key` | Neither `GEMINI_API_KEY` nor `OPENROUTER_API_KEY` is in Script Properties. | Add one. |
| `bad-key` | Gemini or OpenRouter rejected the key. | Make a new key and replace it. |
| `ai-busy` | The model is overloaded (HTTP 503, or 502 on OpenRouter). Common on the free Gemini tier. | Try later, set another model, or use OpenRouter. |
| `no-credits` | OpenRouter credits ran out (HTTP 402). | Top up at openrouter.ai. |
| `quota` | Gemini's own limit for that key (HTTP 429). | Wait, or check the key's quota in Google AI Studio. |
| `rate-limited` | More than `AI_PER_HOUR` requests (default 60) this hour. | Wait for the next hour, or raise `AI_PER_HOUR`. |
| `ai-cut-off` | The answer hit `MAX_OUTPUT_TOKENS`. | Try again. If it keeps happening, fewer tracks or days, or raise the limit in `Code.gs`. |
| "The AI's answer was cut off or malformed" | The app couldn't parse the JSON. With an old script (32,768 limit) this was the token limit; the script didn't report it. | Update the script. Run `npm run test:ai:routine` to see `finishReason`. |
| `ai-empty` | Gemini returned no text. Its stop reason is in the message. | Rephrase, or check the saved reply in an AI test. |
| `too-large` | The request was over 400,000 characters. | Shouldn't happen in normal use; look at what the prompt is sending. |
| Routine build takes minutes | Normal: a whole plan takes about 1–2 minutes (two waves of AI calls); one day under a minute. | The wait screen says so. Keep the tab open. |

## Sync and data

| What they see | Cause | Fix |
|---|---|---|
| A deleted workout came back | It was deleted on a device that hadn't synced since. | Delete it again; it's marked deleted in the sheet. |
| Edits in the sheet disappeared | The app rewrites the readable columns on each save. | Make changes in the app. |
| Apple Watch data missing on another device | It's only kept on the device that imported it. | Import on that device too. |
| Exercises have no pictures | The exercise library couldn't load (offline, or the CDN is down). | Reload later. The cached copy is used when there is one. |

## Browser console

| Message | Meaning |
|---|---|
| `about:srcdoc` … violates Content Security Policy | A browser extension tried to run an inline script. Blocked by our CSP. Harmless. |
| "Refused to connect to …" | The app tried a host not in the CSP. Add it to `public/_headers` if it's meant to be used. |
| "A form field element should have an id or name attribute" | A form field is missing a `name`. Add one; `TextField` sets one automatically. |
