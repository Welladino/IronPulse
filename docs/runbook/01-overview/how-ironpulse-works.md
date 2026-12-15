# How IronPulse works

IronPulse is a free gym coach. It plans 12 weeks of training, runs each session set by set, tracks progress, and has an AI coach.

There is **no IronPulse server and no shared database**. The website is static files. Each user brings:

- **their own Google Sheet**, which stores their data, and
- **their own Gemini key**, which pays for their AI use.

They connect them with a small Apps Script (`apps-script/Code.gs`) that comes with the template sheet they copy (or that they paste into a blank sheet).

## What runs where

```
 ┌──────────────────────────────┐        ┌───────────────────────────────────┐        ┌──────────┐
 │ Browser: IronPulse website   │  HTTPS │ The user's Apps Script            │  HTTPS │  Gemini  │
 │ (static files from Netlify)  │ ─────► │ (inside their Google Sheet)       │ ─────► │   API    │
 │                              │        │ · checks the session              │        └──────────┘
 │ · all screens and logic      │        │ · reads and writes the sheet      │
 │ · builds every AI prompt     │        │ · holds GEMINI_API_KEY            │
 │ · keeps a copy of the data   │        │ · rate-limits AI and sync         │
 │   in localStorage            │        └───────────────────────────────────┘
 │ · reads Apple Health exports │
 └──────────────────────────────┘
        │ also fetches, read-only:
        ├─ exercise library (cdn.jsdelivr.net, free-exercise-db)
        ├─ yoga poses (yoga-api-nzy4.onrender.com)
        └─ fonts (Google Fonts)
```

- **The browser does almost everything.** It draws every page, builds the plan, runs the workout, writes every AI prompt and checks every AI answer.
- **The script is a thin bridge.** It only does what needs a secret or the sheet: checking who's signed in, saving and loading data, and calling Gemini with the key.
- **Netlify only serves files.** No code runs there, and it holds no data or keys.

## Where data lives

| Data | Where | Notes |
|---|---|---|
| Profiles, plan, workouts, chat | Browser (`localStorage`) **and** the user's sheet | Synced both ways. The sheet is the copy that survives a cleared browser. |
| Apple Watch / Health summary | Browser only | Read from the export file in the browser. Never uploaded, never in the sheet. |
| Gemini key | Script Properties of the user's script | Never stored in the browser or the sheet. Pasted in the app, it passes straight through to the script once. |
| Sign-in session | The browser tab (`sessionStorage`) | Lasts 12 hours. Signed with a secret in Script Properties. |
| Script address | Browser (`localStorage`) | So the user doesn't paste it again. |
| Exercise library | Browser cache (`localStorage`) | Downloaded once, refreshed now and then. |
| Guide articles, glossary, prompts, skills | The website's code | Ship with each deploy. Users never edit their script for these. |

## A typical day

1. The user opens the site. If they have no script address or session, they see the landing page and sign-in (`Welcome`).
2. Sign-in opens their script's page in Google. The script checks the visitor owns the sheet, then sends them back with a session (see [sign-in and security](../05-data-and-security/sign-in-and-security.md)).
3. The app loads their data from the sheet, merges it with what's on the device, and keeps the two in step from then on (see [storage and sync](../05-data-and-security/storage-and-sync.md)).
4. They build or follow their plan, log a workout, or ask the coach. AI requests go browser → script → Gemini and back (see [AI requests](../06-ai/ai-requests.md)).

## Demo mode

"Try the demo" loads a sample profile (`src/demo/`). Nothing is saved to a sheet, and the AI coach gives canned replies (`src/demo/coach.ts`). No sign-in or key needed.
