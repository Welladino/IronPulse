# IronPulse — AI gym coach and workout tracker

Plan 12 weeks of training, log every set, and ask an AI coach for help. Each person's data lives in **their own Google Sheet**, and the AI runs on **their own Gemini key**. There is no server and no shared database.

## How it fits together

```
Browser (IronPulse website, static)  ──►  the user's own Apps Script (in their Google Sheet)  ──►  Gemini or OpenRouter
                                         · holds GEMINI_API_KEY (or OPENROUTER_API_KEY) in Script Properties
                                         · stores profiles, workouts and chat in the sheet
                                         · only the sheet's owner can sign in
```

- `apps-script/` — the script each user puts in their sheet (`Code.gs`, `appsscript.json`).
- `src/ai/prompts/` — the AI prompts. They live in the app, so changing one is a normal app update; users never touch their script.
- `src/lib/bridge.ts` — sign-in and requests to the user's script. `src/lib/sync.ts` — keeping the device and the sheet in step.

### Sign-in

The script's sign-in page only creates a session when Google confirms the visitor owns the sheet. It sends the session (valid 12 hours, signed with a secret in Script Properties) back to the address in `APP_ORIGIN` / `ALLOWED_ORIGIN`. Every other request must carry it. The app keeps the session for the current tab only.

### What's in your sheet

| Tab | One row per | Notes |
|---|---|---|
| Profiles | profile | Readable summary, then hidden `profileId` / `parts` / `json` columns the app reads |
| Workouts | logged workout | Readable summary, then hidden `workoutId` / `profileId` / `json` |
| Chat | coach message | Readable time, role and text, then hidden ids and `timestamp` |
| Sets | logged set | Readable copy, rebuilt when workouts change |
| Routine | planned exercise | Readable copy of each phase's days |
| Injuries | injury | Readable copy |
| Access | sign-in or refused request | Newest first, last 500 kept; refusals capped at 60 an hour |

The app only reads the hidden columns. Everything else is rewritten on each save, so make changes in the app. Each tab warns before a hand edit. Nothing is ever hard-deleted: deleted profiles, workouts and chat stay as rows marked Deleted. Apple Watch data, the Gemini key and the sign-in session are never written to the sheet.

A sheet made with an earlier version of the script converts to this layout on its next save.

## Docs

Planning notes, research briefs, mockups and templates live in [`docs/`](docs/planning/planning_documents.md).

## Running it locally

```bash
npm install
npm run dev
```

Opens on <http://localhost:3000>. In development you can skip sign-in ("Development: continue without a sheet"); AI features need a signed-in sheet. To sign in locally, add the script property `ALLOWED_ORIGIN` = `http://localhost:3000` to your sheet's script.

## Deploying (Cloudflare)

1. Set `APP_ORIGIN` at the top of `apps-script/Code.gs` to your site's address, e.g. `https://ironpulse.ironpulse-b51.workers.dev`.
2. Optional: make a template Google Sheet containing the script, share it as "Anyone with the link can view", and put its `/copy` link in `TEMPLATE_SHEET_COPY_URL` in `src/config.ts`.
3. In Cloudflare, import the repository as a Worker (build command `npm test && npm run build`, deploy command `npx wrangler deploy`). `wrangler.jsonc` serves `dist/` as a one-page app and runs `worker/index.ts` for `/api/*`, which stores feedback in a D1 database; `public/_headers` sets the security headers. The theme script inline in `index.html` is allowed by its hash in that policy; `npm run build` fails if the two stop matching. Full steps: `docs/runbook/07-operations/deploy.md`.

No environment variables are needed.

## Setting up as a user

The app's landing page walks through it: make the sheet, add an AI key in Script Properties (`GEMINI_API_KEY` for Google AI Studio, or `OPENROUTER_API_KEY` for OpenRouter), deploy the script as a web app (Execute as: Me, Who has access: Anyone), paste its URL, and sign in.

## License

IronPulse is open source under the [MIT License](LICENSE).

The exercise library and its pictures come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is in the public domain (the Unlicense). They are loaded from that project, not copied into this repo.
