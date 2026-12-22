# Research Brief

## Topic
- feedback-issues-and-firebase-auth

## Question
- a. Can feedback from Settings go to GitHub issues instead of (or as well as) the D1 table?
- b. Should IronPulse use Firebase for sign-in and keep each user's sheet connection (script address) in D1?

## Summary
- **a is easy.** The Worker already receives feedback; it can also open an issue with one GitHub API call, using a token kept as a Worker secret. The catch: `Welladino/IronPulse` is **public**, so issues there are public. Feedback should go to a **private** repo, and the email shouldn't go into the issue at all.
- **b is possible, but it doesn't remove the script sign-in.** Your script has to trust each request itself, and Apps Script can't check a Firebase token. So Firebase would add a second sign-in whose job is remembering the script address across devices. It also changes the "no IronPulse server, no shared database" promise. Plain "Sign in with Google" does the same job without Firebase.

## Sources
- Code: `worker/index.ts` (feedback to D1, origin check, honeypot), `wrangler.jsonc` (D1 bindings, previews), `src/data/bridge.ts` and `apps-script/Code.gs` (12-hour signed session, script address in `localStorage`, Open on your phone), `docs/runbook/05-data-and-security/sign-in-and-security.md`.
- GitHub REST API: create an issue is `POST /repos/{owner}/{repo}/issues` with a token that can write issues. Fine-grained tokens can be limited to one repo and Issues only.
- Repo visibility checked: `api.github.com/repos/Welladino/IronPulse` answers 200 without a token, so it's public.

## Findings

### a. Feedback to GitHub issues
- **How:** in `handleFeedback`, after the checks, POST to GitHub: title = first line of the message (cut to ~80 characters), body = the message, label `feedback`. Keep the D1 insert as the record, so nothing is lost if GitHub is down or the token expires.
- **Token:** a fine-grained personal access token limited to one repo, with Issues read and write, saved with `wrangler secret put GITHUB_TOKEN` (and for previews). Never in the repo or the browser. Fine-grained tokens expire (up to a year, unless the Welladino org allows no expiry), so someone has to renew it. A GitHub App doesn't expire, but it's more setup; not worth it for this.
- **Privacy:** the IronPulse repo is public. Options:
  1. A private repo just for feedback (for example `Welladino/ironpulse-feedback`). **Recommended.**
  2. The public repo, which would publish whatever people type, including anything personal.
  Either way, the email stays in D1 only, and the issue says "Email given: yes" so you know to look it up.
- **Abuse:** the origin check and honeypot stay. Add a simple limit (for example 20 issues an hour, counted in D1) so a script can't flood the repo.
- **Effort:** small. About 40 lines in the Worker, tests with a fake `fetch`, a runbook update, and you creating the repo and token.

### b. Firebase sign-in, sheet connection in D1
- **Today:**
  - Each device keeps the script address in `localStorage`.
  - Sign-in is your own script's Google page, which gives a 12-hour session that only your script can check.
  - A new device gets the address by QR code (Open on your phone) or by pasting it.
  - There's no IronPulse account and no server-side user data.
- **What Firebase could do:** sign in with Google on any device, and the Worker (checking the Firebase ID token) looks up that user's script address in D1. A new device then skips the QR code or paste.
- **What it can't do:** replace the script's sign-in.
  - Every request to your sheet goes straight from the browser to your script, which has to decide by itself whether to trust it.
  - Apps Script can't check a Firebase token's signature: it has no built-in RSA check.
  - The alternative is for every request to go through the IronPulse Worker, which would then see everyone's training data. That reverses the main design choice.
  - So it's two sign-ins: Firebase (to find your sheet), then your script (to use it). Both are Google and quick, but it's not one.
- **What changes:**
  - IronPulse would hold a list of accounts (Google id, email) and their script addresses.
  - A script address isn't a password (only the owner can sign in through it), but it's still personal data, so the privacy page, the README, the security runbook and the blog would need updating.
  - Firebase also adds its SDK, its sign-in domain to the CSP, and a Firebase project to look after.
- **Lighter option with the same result:** Google Identity Services ("Sign in with Google") directly. The Worker checks Google's ID token against Google's public keys, with no Firebase project or SDK. Firebase earns its place only if you want other providers (Apple, email links) or other Firebase services later.
- **Other options, if the real goal is fewer sign-ins:**
  - Make the script session longer than 12 hours (for example 7 days), with a "Sign out everywhere" button. That's one line in `Code.gs` plus the docs.
  - A "remember this device" option that refreshes the session while the app is open.

## Recommendation
- **a:** do it, with a private feedback repo, the email kept out of issues, D1 kept as the backup, and a fine-grained token as a Worker secret.
- **b:** first decide what problem it solves.
  - If it's **setting up a new device**, use plain Google sign-in plus D1 (not Firebase), as an option on the welcome page next to the QR code.
  - If it's **signing in too often**, a longer script session is far simpler and keeps "no IronPulse server".
  - Firebase only makes sense if more sign-in providers are planned.

## Open Questions
- a: a new private repo for feedback, or the public IronPulse repo?
- a: who renews the token when it expires, and does the Welladino org require approval for fine-grained tokens?
- b: is the goal new-device setup, fewer sign-ins, or something else (for example, knowing who your users are)?
- b: are you OK changing the "no IronPulse server, no shared database" promise?

## Update: decisions and plan for b

- **a dropped.** Feedback stays in D1.
- **b's goal:** make setup and signing in on more devices easier, without pasting the script address or scanning a QR code. The user chose **Firebase** over plain Google sign-in, because Google sign-in needs its own Google Cloud project and OAuth client, while Firebase sets that up from its console.

### Flow
1. **Welcome:** a "Sign in with Google" button (Firebase, popup).
2. **Look up the sheet:** the app asks the Worker (`GET /api/account`, with the Firebase ID token) for the saved script address.
   - **Found:** the app saves it on this device and goes straight to the script's sign-in. Usually that's one tap, because Google is already signed in.
   - **None:** setup runs as today. Once the script is connected, the app saves the address (`PUT /api/account`).
3. **Existing users** who are already connected get a one-time offer to save their sheet to the account.
4. **Settings:** shows the IronPulse account email, with **Forget my sheet** (`DELETE /api/account`) and **Sign out**.
5. The QR code and pasting stay as a fallback, for anyone who doesn't want an account.

### Pieces
- **Worker:** checks the Firebase ID token with WebCrypto (RS256, Google's securetoken keys, cached).
  - It checks `aud` (project id), `iss`, `exp` and `iat`, then uses `sub` as the account id. No Firebase Admin SDK.
  - The token alone decides whose row is read or written.
- **D1:** a new database `ironpulse-accounts` (and a preview copy), kept apart from feedback. Its table is `accounts(uid PRIMARY KEY, email, script_url, updated_at)`. Only a normalised `script.google.com/macros/s/…/exec` address is accepted.
- **App:** `firebase/auth` loaded only on the welcome page and in Settings, so the rest of the app doesn't load it. It signs in with a popup: redirect sign-in breaks in Safari unless the auth domain is on the same site.
- **Config:**
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` and `VITE_FIREBASE_PROJECT_ID` at build time. A Firebase web key isn't a secret.
  - `FIREBASE_PROJECT_ID` as a Worker variable.
- **CSP:** the Firebase sign-in endpoints in `connect-src`, the auth domain in `frame-src` (Firebase uses a hidden iframe), and `https://apis.google.com` in `script-src`. This loosens the policy a little, and is noted in the security runbook.

### What doesn't change
- Your script still checks every request with its own 12-hour session. Firebase only remembers which script is yours.
- Training data never passes through the Worker.

### Trade-offs to state in the docs
- IronPulse now keeps an account list (Google account id, email, script address). That changes the "no IronPulse server, no shared database" line in the README, privacy text, security runbook and blog.
- A script address alone doesn't give access, because the script's own Google sign-in (and the `OWNER_EMAIL` pin) still guard it.
- Firebase's authorized domains need each host added: the live site, the `training-intelligence` preview and `localhost`. A new preview branch has to be added there before sign-in works on it.

### Setup the user does (about 10 minutes)
1. Firebase console → Add project (Analytics off).
2. Authentication → Get started → Sign-in method → Google → Enable.
3. Authentication → Settings → Authorized domains: add `ironpulse.ironpulse-b51.workers.dev` and `training-intelligence-ironpulse.ironpulse-b51.workers.dev`.
4. Project settings → Your apps → Web → register an app, then copy `apiKey`, `authDomain` and `projectId`.
5. Cloudflare: create the `ironpulse-accounts` D1 databases, and add the three build variables and the Worker variable.

## Update: Google sign-in checked by the user's own script (supersedes the Firebase plan above)

- **The real problem:** on a phone signed in to another Google account first, the script's sign-in page sees the wrong account and refuses. The fix it shows (private window, one account) is too much for most people. Remembering the script address (Firebase plus D1) doesn't help with this, so that plan is dropped.
- **Decided:** a "Sign in with Google" button in the app (Google Identity Services, a Google Cloud project with an OAuth client only).
  - Google's account chooser lets the user pick the sheet's owner account.
  - The app sends Google's ID token to the user's own script. The script checks it with Google's tokeninfo endpoint (audience = IronPulse's client ID, verified email, not expired, email = the script's owner and `OWNER_EMAIL`), then gives the usual session.
  - The old sign-in page stays as a fallback.
- **Why Google Cloud directly, not Firebase:** a Firebase project is a Google Cloud project anyway, with more APIs, an unrestricted browser key and a service account to look after. A sign-in-only project has no billing, no keys and no extra APIs. The app stays smaller and the CSP tighter (`accounts.google.com` only).
- **Limits:** none once the consent screen is published, with basic scopes only (no review, no logo). It's free. Token checks run in each user's script, not the project.
- **Also needed:** a plain `public/privacy.html` for the consent screen, linked from Settings and the welcome page; a message to open the link in Safari or Chrome when it's opened inside an app's own browser.
- **For existing users:** nothing breaks. Updating `Code.gs` once (bridge version 5) turns the button on; until then the app falls back to the old sign-in.
- **Ruled out: the website writing to the sheet directly** (Sheets API with `drive.file`, no script). It would make updates automatic, but the AI key would have to live in the browser or the sheet. CLAUDE.md's security rules keep keys in the script, so this is out.
- **Status:** waiting on the user to set up the Google Cloud project (consent screen, then an OAuth web client with the live site, the preview and `http://localhost:3000` as origins).

## Progress

- Google Cloud project `ironpulse-prod-1` (Production folder), Owner `gcp-deployment@welladino.com`. Only Logging, Service Management and Service Usage are on. Billing stays linked, by choice.
- Consent screen: External, IronPulse. Publishing needs a privacy policy, terms and a logo, so those were added: `public/privacy.html`, `public/terms.html`, the logo `public/legal/logo.png` (120 px, from `docs/brand/ironpulse-logo.svg`, the top bar's mark). The pages are linked from the home page footer and Settings → Feedback. A logo may mean Google checks the brand before publishing.
- OAuth web client ID: `1015530083915-ir4isksu5osricbodf7fqk55kemm5hsr.apps.googleusercontent.com` (public).

## Update (2026-12-23): Google sign-in dropped

Built and tried on the preview, then removed at the user's request. Sign-in stays on the sheet's own page; the privacy policy and terms are kept. See [the note](../notes/2026-12-22_google-signin_note.md).
