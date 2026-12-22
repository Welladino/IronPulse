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
