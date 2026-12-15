# A user's sheet and script

The landing page's set-up screen walks users through this. This page is the same steps, for support.

## Set up

1. **Make the sheet.** Copy the template sheet with **Make a copy** (the `/copy` link in `TEMPLATE_SHEET_COPY_URL`, `src/config.ts`). The script comes with it. Without a template link, the setup screen instead says to make a blank sheet and paste `apps-script/Code.gs` into Extensions → Apps Script.
2. **Deploy as a web app.** In the copy: Extensions → Apps Script → Deploy → New deployment → Web app. Execute as: **Me**. Who has access: **Anyone**. Google asks for permission here; it may say the app isn't verified, which is expected for your own script (Advanced → Go to IronPulse).
   - "Anyone" is needed so the website can reach the script. The script itself refuses everything without a valid session, and only the sheet's owner can get one.
3. **Paste the web app address** (`https://script.google.com/macros/s/…/exec`) into IronPulse and sign in.
   - Signed into several Google accounts? Google opens the sign-in page as the browser's main account. Use **Sign in with a code**: open the copied link in a browser profile where the owner is the main account, then type the 8-character code in IronPulse. See `05-data-and-security/sign-in-and-security.md`.
4. **Add the Gemini key.** Get one at <https://aistudio.google.com/apikey>. After sign-in, a banner asks for it (it's also in Settings → Your IronPulse sheet). The script checks it with Google and saves it as `GEMINI_API_KEY`. Adding it in Script Properties by hand works too.

The tabs and `SESSION_SECRET` are made on first use, so there's no `setup` to run. (`setup` still exists in the editor, and is safe to run.)

## Script properties

| Property | Needed | What it does |
|---|---|---|
| `GEMINI_API_KEY` | Yes, for AI | The user's Gemini key. Never leaves the script except to Google. |
| `SESSION_SECRET` | Made by `setup` | Signs sessions. Changing it signs everyone out. |
| `GEMINI_MODEL` | No | Use a different model from `DEFAULT_MODEL` in `Code.gs`. Letters, digits, dots and dashes only. |
| `AI_PER_HOUR` | No | AI requests allowed per hour. Default 60. |
| `ALLOWED_ORIGIN` | No | Extra app addresses to sign in to, comma separated, e.g. `http://localhost:3000`. |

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
