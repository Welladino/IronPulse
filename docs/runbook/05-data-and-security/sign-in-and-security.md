# Sign-in and security

The user's script is deployed to "Anyone", so anyone who learns its address can send it requests. Everything below is what stops them. `tests/security/appsScript.test.ts` checks it against the real `Code.gs`.

## Sign-in

1. The app opens `<script address>?mode=signin&return=<app address>` in Google.
2. Google runs the script **as the owner**, and the script asks Google who's looking. If the viewer isn't the owner, it refuses and logs it in the Access tab.
3. The return address must start with the IronPulse address (`APP_ORIGIN` in `Code.gs`) or one in the `ALLOWED_ORIGIN` script property. Anything else, including look-alikes like `…netlify.app.evil.com`, is refused.
4. The script makes a session: the expiry time (12 hours), signed with HMAC-SHA256 using `SESSION_SECRET`.
5. It sends the user back to the app with the session in the URL fragment (`#ip_session=…`), which browsers don't send to servers. The app takes it out of the URL and keeps it in `sessionStorage`, for that tab only.

## Signing in with a code (several Google accounts)

Google opens the sign-in page as the browser's main (first signed-in) Google account. If that isn't the owner, step 2 refuses. Only sign-in needs the right account: later requests carry the session and no Google cookies, so they work in any window.

1. In the app, **Sign in with a code** (landing page, setup screen, or **Use a code** in the "session ended" banner) gives a **Copy sign-in link** button. The user opens that link in a browser profile or window where the owner is the main account.
2. After the same owner and address checks as above, the page also shows an 8-character code (`K7PM-Q2XD`), with a warning to type it only into IronPulse.
3. The user types the code in the app. The app sends it to the `redeem` action, which needs no session, and gets a normal 12-hour session back.

Why it's safe:

- Only the owner's sign-in page makes a code, from 40 random bits (an HMAC of two UUIDs). That's about a trillion possibilities.
- The script keeps only an HMAC of the code, in the script cache, for 5 minutes (`CODE_MINUTES`).
- `redeem` deletes the code under the script lock before making a session, so it works once.
- `redeem` allows 10 tries an hour (`CODE_PER_HOUR`), right codes included. Wrong, used and expired codes are logged in the Access tab.
- A code from one sheet's script means nothing to another sheet's.

## Every request

- Every action except `ping` and `redeem` (see above) needs a valid session. The script checks the signature (in constant time) and the expiry. A made-up, edited, expired, oversized or other-sheet session is refused, and the refusal is logged (at most 60 an hour, so the sheet can't be flooded).
- `ping` only says the script is IronPulse, its version, and whether a key is set, never the key.
- Rate limits per hour: AI requests 60 (change with `AI_PER_HOUR`), sync 600, saving a key 10, sign-in codes 10.
- Signing out forgets the session on the device. Changing `SESSION_SECRET` in Script Properties signs out every device at once.

## The Gemini key

- It lives only in Script Properties. The page's security policy doesn't allow the browser to contact Gemini.
- The user can paste it in the app after signing in (the `setkey` action). It then passes through the browser once, over HTTPS, straight to their own script, and isn't stored on the device. `setkey` needs a session, so nobody else can swap the owner's key. The script asks Google whether the key works (a models list call, key in a header) and saves it only if it does. The reply never contains the key. Refused keys, odd-looking keys and an unreachable Google all leave the old key in place.
- The user can still add or change `GEMINI_API_KEY` in Script Properties by hand.
- The script sends it to Google in a header (`x-goog-api-key`), never in the URL.
- Error messages from Gemini have the key masked before they're returned.
- The model name from `GEMINI_MODEL` is checked (letters, digits, dots and dashes), so it can't change the address the key is sent to.
- Requests over 400,000 characters are refused before calling Gemini. Only text, user and model turns, and the last 30 messages are passed on; system instructions are cut at 20,000 characters.

## The website

Security headers are set in `netlify.toml`:

- **Content Security Policy:** scripts only from the site itself, plus the one inline theme script allowed by its exact hash. No `unsafe-inline` or `unsafe-eval`. Connections only to the script hosts, the exercise and yoga catalogues, and fonts. No frames, no plugins, and the site can't be framed.
- HSTS, `nosniff`, a strict referrer policy, and camera, microphone, location and payment turned off.

If the app needs a new host, add it to the right CSP directive. `tests/security/app.test.ts` checks the hosts the code fetches from are allowed, and that the theme script's hash matches.

A console message about an `about:srcdoc` script being blocked comes from Netlify's injected "Powered by Netlify" badge (or a browser extension); the policy is doing its job.

## Feedback

The Settings feedback page sends only what the person types (message and an optional email) to Netlify Forms on this site. No sheet data, profile or key is attached. `tests/unit/feedback.test.ts` checks the fields sent.

## Text from outside

- AI replies are rendered as text (`RichText`), never as HTML.
- Exercise names come from third-party catalogues. In the sheet, text cells are stored as plain text, so they can't run as formulas. In exported CSVs, risky cells get a leading `'`.
- The sign-in page escapes the sheet's name.

## Secrets in the repo

- `.env` (for the AI tests) is git-ignored. `.env.example` shows the names only.
- `npm test` scans tracked files for Gemini, OpenAI-style and private keys.
