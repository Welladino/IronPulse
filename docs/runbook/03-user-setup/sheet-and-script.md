# A user's sheet and script

The landing page's set-up screen walks users through this. This page is the same steps, for support.

The setup page itself is `components/Welcome/Setup.tsx`. It shows one step at a time on the full screen:
- a stage bar of the five steps under the top bar, with ticks;
- numbered instructions on the left;
- on the right, a drawing of the Google screen for that step (`SetupVisuals.tsx`), with the same numbers on the things to click.

Phones stack the drawing above the instructions. The drawings are HTML, not screenshots. If Google moves a button that a step depends on, update the drawing and the step's wording together.

The landing page (`components/Welcome/Landing.tsx`) covers setup in two places:

- **Setup** shows what you need (`NEEDS`) and the five steps (`STEPS`), each in one line.
- **FAQ**, at the bottom (`FAQ`), answers whether it's free and whether it works on a phone, then the usual setup snags:
  - the unverified-app warning;
  - a sign-in refused because several Google accounts are signed in;
  - whether "Anyone" access is safe;
  - a missing Gemini key;
  - finding the Web app URL;
  - redeploying after a script change.

When the setup flow or the script's refusal messages change, update those answers too.

## Set up

1. **Make the sheet.** Copy the template sheet (if `TEMPLATE_SHEET_COPY_URL` is set in `src/config.ts`). New visitors see a **Set up** button (it copies the sheet) on the landing page, between Try the demo (lime) and Sign in; it opens the copy in a new tab and moves the page on to these steps. A "What's the difference?" tip under the buttons explains copy, sign in and demo. Without the template link, the landing page shows "Set up your own" and setup says to make a blank Google Sheet and paste `apps-script/Code.gs` into Extensions → Apps Script.
2. **Add an AI key.** The setup page has a Google AI Studio / OpenRouter switch, and each side shows its own steps and drawing. For Google AI Studio (free), get a key at <https://aistudio.google.com/apikey> and add `GEMINI_API_KEY` in Apps Script → Project Settings → Script Properties. For OpenRouter (paid credits), get a key at <https://openrouter.ai/settings/keys>, add `OPENROUTER_API_KEY`, and optionally add `OPENROUTER_MODEL` (the page suggests `deepseek/deepseek-v4.1-flash-1214`; the script's own default is `google/gemini-3.8-flash`). Both can be set; Settings → AI provider then picks one. The Connect step's check shows which keys the script found.
3. **Run `setup` once.** In the editor, choose `setup` and Run. Google asks for permission. This creates the tabs and the session secret.
4. **Deploy as a web app.** Deploy → New deployment → Web app. Execute as: **Me**. Who has access: **Anyone**.
   - "Anyone" is needed so the website can reach the script. The script itself refuses everything without a valid session, and only the sheet's owner can get one.
5. **Paste the web app address** (`https://script.google.com/macros/s/…/exec`) into IronPulse and sign in, in a browser signed in to Google with the owner's account. With several Google accounts signed in, the owner's must be the first, so a private window or a browser profile with only that account is safest.

## Script properties

| Property | Needed | What it does |
|---|---|---|
| `GEMINI_API_KEY` | For AI, unless OpenRouter is used | The user's Gemini key. Never leaves the script except to Google. |
| `SESSION_SECRET` | Made by `setup` | Signs sessions. Changing it signs everyone out. |
| `GEMINI_MODEL` | No | Use a different model from `DEFAULT_MODEL` in `Code.gs`. Letters, digits, dots and dashes only. |
| `OPENROUTER_API_KEY` | No | An OpenRouter key. When set, AI goes through OpenRouter instead of Gemini, and `GEMINI_API_KEY` isn't needed. Delete it to go back. Needs script version 3. With both keys set, Settings → AI provider picks which one this device uses (script version 4). |
| `OPENROUTER_MODEL` | No | An OpenRouter model id. Default `google/gemini-3.8-flash`. Letters, digits, `.` `_` `-` `/` `:` only. |
| `AI_PER_HOUR` | No | AI requests allowed per hour. Default 60. |
| `ALLOWED_ORIGIN` | No | Extra app addresses to sign in to, comma separated, e.g. `http://localhost:3000`. |
| `OWNER_EMAIL` | Saved by `setup` or the first sign-in | The only account that can sign in. Delete it if the sheet changes owner. |

## The sheet's tabs

| Tab | One row per | Notes |
|---|---|---|
| Profiles | profile | A readable summary, then hidden columns the app reads. |
| Workouts | logged workout | Same: readable summary, hidden data. |
| Chat | coach message | |
| Sets, Routine, Injuries | set, planned exercise, injury | Readable copies, rebuilt on every save. Injuries include the user's own description (Details). |
| Access | sign-in or refused request | Newest first, last 500 kept. |

The app only reads the hidden columns. Everything else is rewritten on each save, so changes must be made in the app. Nothing is hard-deleted: deleted items stay as rows marked Deleted. Text cells are stored as plain text, so nothing typed in the app can turn into a formula.

## Updating the script

When `Code.gs` changes (see [script updates](../07-operations/script-updates.md)):

1. Replace all the code in the editor with the new `Code.gs`. Save.
2. Deploy → **Manage deployments** → edit (pencil) → Version: **New version** → Deploy.

Editing the existing deployment keeps the same address, so the user doesn't paste a new one or sign in again. A **new** deployment gets a new address.
