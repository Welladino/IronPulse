# Implementation Note

## Topic
- google-signin

## What changed
- **Sign in with Google**, from the research brief [2026-12-22_feedback-issues-and-firebase-auth_research.md](../research/2026-12-22_feedback-issues-and-firebase-auth_research.md).
  - The app (`data/googleSignIn.ts`, `components/GoogleSignIn/GoogleSignInModal.tsx`) shows Google's button in a Sign in pop-up, used on the welcome page, the setup page, "Open on your phone" links and the "session ended" banner. The sheet's own sign-in page stays as a link in the pop-up.
  - The script (`googleSignIn_` in `Code.gs`, bridge version 5) checks the ID token with Google's tokeninfo endpoint: IronPulse's client ID, Google as issuer, not expired, verified email equal to the owner. Then it gives the usual 12-hour session.
- Google Cloud: project `ironpulse-prod-1`, OAuth web client `1015530083915-ir4isksu5osricbodf7fqk55kemm5hsr.apps.googleusercontent.com`, consent screen External and published, basic scopes only.
- Security headers: Google's `/gsi/` paths only (script, style, connect, frame), and `Cross-Origin-Opener-Policy: same-origin-allow-popups` for Google's pop-up.
- Privacy policy and terms (`public/privacy.html`, `public/terms.html`) for the consent screen.

## Why
- On a phone with another Google account first, the sheet's sign-in page sees the wrong account and refuses; the fix it describes is too much for most people. Google's chooser lets you pick the right account.
- The script checks the token, so IronPulse still has no server and keeps no accounts.

## Checked
- Typecheck, `npm test` (330 pass, including `tests/security/googleSignIn.test.ts` and the header tests), build.
- Not yet tried in a browser with the real Google button, and the user's script isn't on version 5 yet.

## Follow-up: one-time codes and finding the sheet on a new browser (D1)

### What changed
- **Gap closed.** The script accepted any genuine IronPulse token for the owner's email, so a token sent to someone else's script (a fake phone link) could be replayed at yours. Now every Google sign-in carries one-time codes in the token's nonce: the script's (`signin-nonce`, single use, 10 minutes) and the site's (`/api/signin/code`, HMAC-signed, 15 minutes).
- **New browser.** Google sign-in alone didn't help a browser that doesn't know the script's address. Decided with the user: D1 over Drive's app data folder (smoother: no extra Drive permission), keeping the sign-in page as it is on main as the fallback if this still feels off.
  - `worker/signin.ts`: `/api/signin/code|find|save|forget`, table `sheet_links` (HMAC of the Google `sub`, script address, date) in the existing FEEDBACK database. Checks the token with Google's tokeninfo and the site's code.
  - App: Sign in always opens the pop-up. With no saved script it looks the sheet up, then asks for a second tap for the script. Saves the link after each Google sign-in. Settings → Sign in with Google → Forget my sheet.
  - Privacy policy, README, CLAUDE.md and the overview runbook now say the site keeps each Google account's script address.

### Setup needed
- `npx wrangler secret put SIGNIN_SECRET` (a random 32+ character value, e.g. `openssl rand -base64 48`). Without it the lookup is off and sign-in works only on browsers that know the script.
- The script must be updated (it now needs the code); older version 5 copies refuse every Google sign-in.

### Checked
- Typecheck, tests (new `tests/security/signinWorker.test.ts`, codes in `googleSignIn.test.ts`), build. Not tried in a browser.
