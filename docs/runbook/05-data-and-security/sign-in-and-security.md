# Sign-in and security

The user's script is deployed to "Anyone", so anyone who learns its address can send it requests. Everything below is what stops them. `tests/security/appsScript.test.ts` checks it against the real `Code.gs`.

## Sign-in

Pressing **Sign in** opens a pop-up (`components/GoogleSignIn/GoogleSignInModal.tsx`) with Google's button first and **Use your sheet's sign-in page** as a fallback.

### With Google (script version 5)

**One-time codes.** Before showing Google's button the app gets a one-time code from the script (`signin-nonce`, kept 10 minutes in the script's cache) and, on the website, one from the site (`/api/signin/code`, signed with `SIGNIN_SECRET`, 15 minutes). They go into the ID token's `nonce` as `<site code>.<script code>`. The script only accepts a token carrying a code it issued, once; the site only accepts one carrying its own fresh code. So a token sent to someone else's script (say, through a fake "Open on your phone" link) can't be replayed at yours or used to change your saved link.

1. Google's sign-in script (`https://accounts.google.com/gsi/client`, loaded only when the pop-up opens, `data/googleSignIn.ts`) shows Google's account chooser. The user picks the sheet's account, or adds it, whichever account is first in the browser.
2. Google gives the app an ID token for IronPulse's OAuth client (`GOOGLE_CLIENT_ID`, Google Cloud project `ironpulse-prod-1`; public, the same value in `googleSignIn.ts` and `Code.gs`). Only basic sign-in scopes are asked for, so the consent screen needs no review and has no user cap.
3. The app posts it to the user's own script (`signin-google`, no session needed). Besides the checks below, the token's nonce must end with an unused code from this script. `googleSignIn_` checks its shape, rate-limits (30 an hour), and asks Google's `tokeninfo` endpoint whether it's genuine. It must be for `GOOGLE_CLIENT_ID`, from `accounts.google.com`, not expired, with a verified email equal to `OWNER_EMAIL` (or, before one is pinned, the account the script runs as). Refusals are logged in Access; another account gets "This sheet belongs to another Google account".
4. The script returns the same 12-hour session as the page below. The app saves the script address, keeps the session in `sessionStorage`, and IronPulse keeps no email or account.
- **New browser.** With no script saved, the first Google tap goes to the site (`/api/signin/find`), which returns the script linked to that Google account; then the pop-up gets that script's code and asks for a second tap (Google's "Continue as …" card can do it without one). With nothing linked, it says how to link (open the phone link once) or start setup.
- **The link (`worker/signin.ts`).** After each Google sign-in to a known script, the app saves it (`/api/signin/save`). D1 table `sheet_links` in the FEEDBACK database: `account` = HMAC-SHA256(`SIGNIN_SECRET`, Google `sub`), `script`, `updated_at`. No email. Only script addresses (`script.google.com/…/exec`) are accepted. Settings → **Forget my sheet** deletes it after a Google tap (`/api/signin/forget`). All routes need POST from the site's own origin; without `SIGNIN_SECRET` (32+ characters) they answer 503 and the pop-up falls back to the script address. The dev server has no worker, so on localhost only known scripts work.
- Google blocks sign-in inside apps' own browsers (Instagram, Facebook, …): the pop-up says to open the page in Safari or Chrome (`inAppBrowser`).
- A version 4 script answers `unknown-action`: the pop-up says to update the script or use the sign-in page.
- Tests: `tests/security/googleSignIn.test.ts` (owner, other accounts, other apps, expired, unverified, codes, bad input, rate limit) and `tests/security/signinWorker.test.ts` (site codes, lookups kept per account, no email stored, only script addresses, origin and secret).
- Each site address must be an **Authorized JavaScript origin** on the OAuth client (the live site, the `training-intelligence` preview, `http://localhost:3000`, `http://localhost`). A new preview branch needs adding there.

### With the sheet's sign-in page

1. The app opens `<script address>?mode=signin&return=<app address>` in Google.
2. Google runs the script **as the owner**, and the script asks Google who's looking (`visitor_` in `Code.gs`). The viewer must be the account the script runs as, and, once it is saved, the `OWNER_EMAIL` account. Otherwise it refuses, says what Google saw (no account, or the viewer's own address, never the owner's), and logs it in the Access tab.
   - `OWNER_EMAIL` is saved by `setup` or on the first sign-in. It matters if the deployment is ever switched to "Execute as: User accessing the web app": then Google reports every visitor as both users, and without the pin anyone could sign in.
   - Google only tells a consumer script the viewer's address when the viewer is the owner. With several accounts in one browser, the script sees the default (first) account, so the owner must be the default, or alone in a private window.
3. The return address must start with the IronPulse address (`APP_ORIGIN` in `Code.gs`) or one in the `ALLOWED_ORIGIN` script property. Anything else, including look-alikes like `…workers.dev.evil.com`, is refused.
4. The script makes a session: the expiry time (12 hours), signed with HMAC-SHA256 using `SESSION_SECRET`.
5. It sends the user back to the app with the session in the URL fragment (`#ip_session=…`), which browsers don't send to servers. The app takes it out of the URL and keeps it in `sessionStorage`, for that tab only.

### Another device: Open on your phone

The script's address is kept in each browser's storage (`localStorage`, per site address), so a new browser, a new phone or a new site address starts without it. Settings → **Open on your phone** shows a QR code (and Copy / Share link) for `<site>/#ip_script=<script address>`. It's drawn in the app (`ui/QrCode`, the `uqr` package), so the address never goes to a QR service, and it's after `#`, so it isn't sent to Cloudflare either.

Opening the link (`readScriptFromUrl` in `bridge.ts`) accepts only a `https://script.google.com/…/exec` address. It stays in the address bar until the user answers (`clearScriptFromUrl`): the iPhone's Code Scanner opens links in its own small viewer, and its **Open in Safari** passes on the address as it is at that moment, so clearing it early lost the script. The Camera app opens Safari directly. The address is **not** saved straight away: the welcome page asks "Use this script?" with a shortened script id, because anyone could send a link to their own script, and signing in there would save your training to their sheet. The link holds no password; only the script's owner can sign in through it. `tests/unit/data/phoneLink.test.ts` covers it.

## Every request

- Every action except `ping` needs a valid session. The script checks the signature (in constant time) and the expiry. A made-up, edited, expired, oversized or other-sheet session is refused, and the refusal is logged (at most 60 an hour, so the sheet can't be flooded).
- `ping` only says the script is IronPulse, its version, and whether a key is set, never the key.
- Rate limits per hour: AI requests 60 (change with `AI_PER_HOUR`), sync 600.
- Signing out forgets the session on the device. Changing `SESSION_SECRET` in Script Properties signs out every device at once.

## The Gemini key

- It lives only in Script Properties. The browser never sees it, and the page's security policy doesn't even allow the browser to contact Gemini.
- The script sends it to Google in a header (`x-goog-api-key`), never in the URL.
- Error messages from Gemini have the key masked before they're returned.
- The model name from `GEMINI_MODEL` is checked (letters, digits, dots and dashes), so it can't change the address the key is sent to.
- An `OPENROUTER_API_KEY` is handled the same way: it lives in Script Properties, goes only to `openrouter.ai` in an `Authorization` header, and is masked in errors. `OPENROUTER_MODEL` is checked too (letters, digits, `.` `_` `-` `/` `:`, at most 100 characters). The browser never contacts OpenRouter, so the CSP doesn't list it.
- Requests over 400,000 characters are refused before calling Gemini. Only text, user and model turns, and the last 30 messages are passed on; system instructions are cut at 20,000 characters.

## The website

Security headers are set in `public/_headers`, which Cloudflare applies to every file:

- **Content Security Policy:** scripts only from the site itself, the one inline theme script allowed by its exact hash, and Google's sign-in script (`accounts.google.com/gsi/client`). No `unsafe-inline` or `unsafe-eval`. Connections only to the script hosts, Google's sign-in (`/gsi/`), the exercise catalogue, and fonts. The only frames allowed are Google's sign-in button and pop-up (`accounts.google.com/gsi/`); no plugins, and the site can't be framed. `Cross-Origin-Opener-Policy: same-origin-allow-popups` lets Google's sign-in pop-up report back.
- HSTS, `nosniff`, a strict referrer policy, and camera, microphone, location and payment turned off.

If the app needs a new host, add it to the right CSP directive. `tests/security/app.test.ts` checks the hosts the code fetches from are allowed, and that the theme script's hash matches.

A console message about an `about:srcdoc` script being blocked comes from a browser extension; the policy is doing its job.

## Feedback

The Settings feedback page sends only what the person types (message and an optional email) to this site's `/api/feedback` (`worker/index.ts`), which stores it in a Cloudflare D1 database. No sheet data, profile or key is attached. The worker only accepts a POST from the site's own origin, caps the message (4,000 characters) and email (200), and quietly drops anything that fills the hidden `website` honeypot. `tests/unit/data/feedback.test.ts` checks the fields sent and the worker's checks.

## Text from outside

- AI replies are rendered as text (`RichText`), never as HTML.
- Exercise names come from third-party catalogues. In the sheet, text cells are stored as plain text, so they can't run as formulas. In exported CSVs, risky cells get a leading `'`.
- The sign-in page escapes the sheet's name.

## Secrets in the repo

- `.env` (for the AI tests) is git-ignored. `.env.example` shows the names only.
- `npm test` scans tracked files for Gemini, OpenAI-style and private keys.

## Privacy policy and terms

`public/privacy.html` and `public/terms.html` (styles `public/legal/legal.css`, logo `public/legal/logo.png`) are plain pages with no scripts, linked from the home page footer and Settings. Google's sign-in consent screen links to them. When a change alters what IronPulse keeps or who sees it, update the privacy policy and its date in the same commit.
