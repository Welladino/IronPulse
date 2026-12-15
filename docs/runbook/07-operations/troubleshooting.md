# Troubleshooting

Problems by what the user sees, with the cause and the fix. Error codes come from `Code.gs` and are turned into messages in the app.

## Sign-in

| What they see | Cause | Fix |
|---|---|---|
| "This isn't your IronPulse sheet" | The Google account viewing the sign-in page isn't the sheet's owner. Often several Google accounts are signed in in one window. | Use **Sign in with a code**: open the copied sign-in link in a browser profile where the owner is the main account, then type the code in the app. Or sign out of the other accounts first. |
| "That code didn't work" | The code was mistyped, already used, or older than 5 minutes. | Open the sign-in link again for a new code. |
| "too old for sign-in codes" | The script predates `redeem`. | Update the script, or use the normal sign-in. |
| "Too many codes tried" | 10 codes were tried in the last hour. | Wait for the next hour, or use the normal sign-in. |
| "Unknown app address" | The app's address isn't `APP_ORIGIN` or in `ALLOWED_ORIGIN`. Common when running locally. | Add the address to the `ALLOWED_ORIGIN` script property. |
| Signed out after a while | Sessions last 12 hours and only for that browser tab. | Sign in again. |
| Everyone signed out at once | `SESSION_SECRET` was changed or deleted. | Expected. Sign in again on each device. |
| "Update your script" | The script's `BRIDGE_VERSION` is older than the app expects. | Paste the new `Code.gs` and deploy a new version. |

The sheet's Access tab lists sign-ins and refused requests, newest first, with the reason.

## AI

| Code / message | Cause | Fix |
|---|---|---|
| `no-key` | `GEMINI_API_KEY` isn't in Script Properties. | Paste it in Settings → Your IronPulse sheet, or add it in Script Properties. |
| `bad-key` | Gemini rejected the key. | Make a new key and paste it in Settings (Change key). |
| `bad-key-format` | What was pasted in Settings isn't shaped like a key (spaces, part of it, something else). | Copy the whole key from Google AI Studio. |
| "too old to take a key from here" | The script predates `setkey`. | Add the key in Script Properties, or update the script. |
| `quota` | Gemini's own limit for that key (HTTP 429). | Wait, or check the key's quota in Google AI Studio. |
| `rate-limited` | More than `AI_PER_HOUR` requests (default 60) this hour. | Wait for the next hour, or raise `AI_PER_HOUR`. |
| `ai-cut-off` | The answer hit `MAX_OUTPUT_TOKENS`. | Try again. If it keeps happening, fewer tracks or days, or raise the limit in `Code.gs`. |
| "The AI's answer was cut off or malformed" | The app couldn't parse the JSON. With an old script (32,768 limit) this was the token limit; the script didn't report it. | Update the script. Run `npm run test:ai:routine` to see `finishReason`. |
| `ai-empty` | Gemini returned no text. Its stop reason is in the message. | Rephrase, or check the saved reply in an AI test. |
| `too-large` | The request was over 400,000 characters. | Shouldn't happen in normal use; look at what the prompt is sending. |
| Routine build takes minutes | Normal: a whole plan takes 1–3 minutes. | The wait screen says so. Keep the tab open. |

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
| `about:srcdoc` … violates Content Security Policy | Netlify's injected "Powered by Netlify" badge (or a browser extension) tried to run an inline script. Blocked by our CSP. Harmless. |
| "Refused to connect to …" | The app tried a host not in the CSP. Add it to `netlify.toml` if it's meant to be used. |
| "A form field element should have an id or name attribute" | A form field is missing a `name`. Add one; `TextField` sets one automatically. |
