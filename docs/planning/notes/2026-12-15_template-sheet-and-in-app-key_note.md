# Implementation Note

## Topic
- template-sheet-and-in-app-key

## Context
- Setup took about ten minutes in five steps. The fiddliest part was adding `GEMINI_API_KEY` by hand in Apps Script → Project Settings → Script Properties.
- `TEMPLATE_SHEET_COPY_URL` was already supported in `src/config.ts` and the setup screen, but was empty, so users made a blank sheet and pasted the script.
- Founder (15/12/2026): publish a template like Horology's starter pack, with only the folders that are needed, and let users paste their key in the app.

## Decision
- Drive folder `08_IronPulse/` (next free number in My Drive), with `01_Starter_Pack/IronPulse` (the template sheet, Anyone with the link can view) and `99_Archive/`. No registers, templates or Start here doc: the setup screen does that job, and research and notes stay in the repo's `docs/`.
- `TEMPLATE_SHEET_COPY_URL` points at the template's `/copy` link.
- New `setkey` action in `Code.gs`: needs a session, 10 an hour, checks the key's shape, asks Google whether it works (`GET /v1beta/models?pageSize=1`, key in a header), and saves it only if it does. The reply is `{ ok, hasKey }` and never contains the key.
- After sign-in, the app pings the script once. If it has no key, a banner asks for it ("Later" hides it for the visit). Settings → Your IronPulse sheet shows whether a key is set and has **Change key**. Shared form: `src/components/GeminiKey/GeminiKeyForm.tsx`.
- Setup screen order: copy the sheet, deploy, connect, sign in, then add the key in the app. The local-testing `ALLOWED_ORIGIN` tip moved to the deploy step.
- `BRIDGE_VERSION` stays 2. Existing users already have a key; an older script answers `setkey` with `unknown-action`, which the app turns into "add it in Script Properties, or update the script".

## Rationale
- The key passes through the browser once, over HTTPS, to the user's own script. It's not stored on the device, and the page still can't contact Gemini. This was judged worth it to remove the hardest manual step.
- Checking the key with Google first means a typo never replaces a working key.
- Not raising the bridge version avoids an "Update your script" prompt for every existing user over an optional feature.

## Impact
- Code: `apps-script/Code.gs`, `src/lib/bridge.ts`, `src/App.tsx`, `src/components/ProfileBackupModal.tsx`, `src/components/Welcome/Welcome.tsx`, `src/components/GeminiKey/`, `src/config.ts`, `src/styles/ui.css`.
- Tests: `tests/security/appsScript.test.ts` covers `setkey` (session, Google check, no echo, bad shapes, outages, rate limit).
- Docs: runbook `03-user-setup/sheet-and-script.md`, `05-data-and-security/sign-in-and-security.md`, `07-operations/script-updates.md` (new template upkeep section), `07-operations/troubleshooting.md`, `01-overview/how-ironpulse-works.md`, README; blog posts `gemini-key`, `no-server`, `your-sheet`.

## Follow-Ups
- The template's script was pasted by hand in the browser (the Drive tools can't attach an Apps Script project). It must be updated by hand whenever `Code.gs` changes: see `script-updates.md`.
- Check in a real copy: Make a copy → deploy → sign in → paste key → AI coach answers.

## Follow-up (15/12/2026): copy link on the landing page and sign-in codes

### Context
- The landing page had no way to copy the template, and its setup steps (5 steps, "about 10 minutes", key before deploy) and "never sees your key" were out of date.
- Founder asked whether people signed into several Google accounts can sign in. Google opens the Apps Script sign-in page as the browser's main account, so a non-default owner account was refused. Only sign-in is affected: later requests carry the session and `credentials: "omit"`.
- Mockup: `docs/planning/research/mockups/2026-12-15_landing-copy-sheet.html`. Founder chose option A (a link in the hero).

### Decision
- Hero fine print for new visitors: "Ready to start? Copy the IronPulse sheet ↗ · Already set up? Sign in". After the click: "Copied it? Next, deploy its script. Continue setup". Landing steps are now the 4 setup steps, "about 5 minutes".
- One-time sign-in codes. The owner's sign-in page also shows an 8-character code (alphabet without I, O, 0, 1; 40 random bits from an HMAC of two UUIDs). The script caches only an HMAC of it, for 5 minutes. The new `redeem` action needs no session, allows 10 tries an hour, deletes the code under the script lock, and returns a normal session. Wrong codes are logged in Access.
- In the app, `src/components/SignInCode/` (copy the sign-in link, type the code) is on the landing page for returning visitors ("Sign in with a code"), on the setup screen's sign-in step, and behind **Use a code** in the "session ended" banner.
- `BRIDGE_VERSION` stays 2; an older script answers `redeem` with `unknown-action`, shown as "too old for sign-in codes".

### Rationale
- Google's `/u/N/` account addresses aren't reliable for Apps Script web apps, so the fix can't be "pick the account".
- A code typed by the user keeps the session out of other windows' URLs, and single use plus 5 minutes plus a rate limit makes guessing hopeless (about a trillion codes, 10 tries an hour).
- The main remaining risk is someone talking the owner into reading out a code; the page warns against it.

### Impact
- Code: `apps-script/Code.gs`, `src/lib/bridge.ts` (`signInLink`, `signInWithCode`), `src/components/SignInCode/`, `src/components/Welcome/Landing.tsx` and `.css`, `src/components/Welcome/Welcome.tsx` and `.css`, `src/App.tsx`, `src/styles/ui.css`.
- Tests: `tests/security/appsScript.test.ts` "one-time sign-in codes" (owner only, single use, expiry, bad shapes, rate limit, other sheets); the fake cache in `tests/helpers/appsScript.ts` now expires entries and supports `remove`.
- Docs: runbook `05-data-and-security/sign-in-and-security.md`, `03-user-setup/sheet-and-script.md`, `07-operations/troubleshooting.md`, `07-operations/script-updates.md`; blog post `no-server`.

### Follow-ups
- The template's script must be pasted again, since `Code.gs` changed.
