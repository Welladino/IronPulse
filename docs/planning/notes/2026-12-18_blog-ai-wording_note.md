# Implementation Note

## Topic
- blog-ai-wording

## Context
- Before making the repo public, the user noticed two problems in the blog:
  - list bullets and numbers didn't show;
  - several posts named Gemini as the AI, although OpenRouter is now a second provider.
- We agreed the changes in chat first. The README rewrite comes next, separately.

## Decision
- **Bullets:** the CSS reset removes list markers. `.ip-bl-list` now sets `list-style: disc` (`decimal` for numbered lists), with muted, bold markers.
- **"Why you bring your own AI key"** (was "…Gemini key"):
  - It keeps the `gemini-key` address, at the user's request, so existing links work.
  - It now covers both providers, with a table of what each costs and is good for.
  - The two keys are listed as "one of the two keys".
  - A new "Using both" section explains Settings → AI provider. With no choice made, the script uses OpenRouter.
  - The request path says "the AI", and the leak steps cover both keys.
- **Other posts:** "Gemini" became "the AI" or "AI provider (Google AI Studio or OpenRouter)" in:
  - How the AI builds your plan
  - A gym app with no server
  - Your sheet
  - How we test
- **Left as they are:**
  - Script property names such as `GEMINI_API_KEY`, which are the real names.
  - The form check's "Gemini, ChatGPT or Claude", which refers to the user's own chat app.
  - The key scan naming Gemini keys.
  - The cut-off story, now marked "this was on Gemini".
- The feedback page now says "Don't include your AI key".

## Impact
- Changed:
  - `src/styles/pages/blog.css`
  - five posts in `src/content/blog/`
  - `ProfileBackupModal.tsx`
- Typecheck, build and `npm test` pass (223).
- Not checked in the browser.

## Follow-Ups
- Rewrite the README for a public repo. The outline is agreed in chat, but contributions, screenshots and the live link are still to decide.
- `Code.gs` has a leftover comment ("OpenRouter wins when its key is set") above `aiProviders_`. Remove it in the next script change.

## Follow-up: Open on your phone, and the suggested OpenRouter model

- **Why:** after the move to Cloudflare, the user had to paste their script's address again in the same browser. The address is kept in browser storage per site address.
- **Options we discussed:**
  - **A sheet menu.** Dropped: custom menus don't show in the Sheets phone app, and it needs a script change.
  - **Emailing the link.** Dropped: it needs a "Send email as you" permission, and the Gmail app opens links in its own browser.
  - **A PWA.** Doesn't help: on iPhone it has its own storage. Possibly later, for full screen.
  - **A one-time card after first sign-in.** Not wanted.
- **Built:** Settings → **Open on your phone**, a card under the sheet section, shown when signed in. It opens a view with:
  - the QR code in the centre;
  - one line on how to use it;
  - **Copy link**, and **Share link** where the browser supports it;
  - a note that the link holds no password.
- **The link:** `<site>/#ip_script=<script address>`.
  - `bridge.ts` has `phoneLink` and `takeScriptFromUrl`. The second accepts only Apps Script web app addresses and clears the hash.
  - The QR code is drawn locally with `uqr` (MIT, no dependencies) in `ui/QrCode`. It's black on white in both themes.
- **Confirm before use.** The welcome page asks "Use this script?" with a shortened script id, then **Use it and sign in** (which shows the sign-in wait screen) or **Not mine**. Without this, a stranger's link could point your training at their sheet.
- **Setup page:** the optional `OPENROUTER_MODEL` value suggested is now `deepseek/deepseek-v4.1-flash-1214`. The script's default (`google/gemini-3.8-flash`) is unchanged.
- **Answered, not changed:**
  - `SESSION_SECRET` is still used: it signs sessions. Deleting it only signs out every device, and the script makes a new one on the next sign-in.
  - "Used an older IronPulse sheet?" imported from the first, URL-only script. The user chose to remove it; see below.
- **Checks:** typecheck, build and `npm test` pass (226, with 3 new link tests). Not checked in the browser or with a real phone scan.

## Follow-up: old-sheet import removed

- The setup page's "Used an older IronPulse sheet?" section is gone, with everything behind it:
  - `readOldSheet` in `sync.ts`;
  - `importOld` and its state in `Welcome.tsx`;
  - its props in `Setup.tsx`;
  - `handleImportOld` in `App.tsx`;
  - the `.ip-su-old` styles;
  - `sheetSyncUrl` in `AppStore`. An old value left in a browser is simply ignored.
- Only the earliest, pre-sign-in version of IronPulse used it.
- Typecheck, build and `npm test` pass (226).

## Follow-up: the link survives "Open in Safari"

- **Found on the user's iPhone:** the Code Scanner opened the link in its own viewer, and tapping Safari led to the setup page. The app had already cleared `#ip_script=` from the address bar on load, so Safari got the plain site address. The viewer also has its own storage.
- **Fix:** `readScriptFromUrl` leaves the address in place. `clearScriptFromUrl` runs only when the user answers **Use it and sign in** or **Not mine**, or when the link isn't needed (already saved, or already signed in). Opening in Safari now carries the address and asks again there.
- Tests updated. Not yet re-checked on the phone.

## Follow-up: landing glass buttons at night

- The landing hero's **Set up** and **Sign in** glass buttons took the new white-button text colour (dark) at night, over their dark see-through fill, so the text vanished. `.ip-btn.ip-lp-glass` now keeps the page text colour.
