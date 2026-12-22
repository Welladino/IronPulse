# How IronPulse works

IronPulse is a free gym coach. It plans 12 weeks of training, runs each session set by set, tracks progress, and has an AI coach.

There is **no IronPulse server for training data and no shared training database**. The worker keeps only feedback and, for Sign in with Google, each account's script address (`worker/signin.ts`). The website is static files. Each user brings:

- **their own Google Sheet**, which stores their data, and
- **their own Gemini key**, which pays for their AI use.

They connect them with a small Apps Script (`apps-script/Code.gs`) that they paste into their sheet.

## What runs where

```
 ┌──────────────────────────────┐        ┌───────────────────────────────────┐        ┌──────────┐
 │ Browser: IronPulse website   │  HTTPS │ The user's Apps Script            │  HTTPS │  Gemini  │
 │ (static files, Cloudflare)   │ ─────► │ (inside their Google Sheet)       │ ─────► │   API    │
 │                              │        │ · checks the session              │        └──────────┘
 │ · all screens and logic      │        │ · reads and writes the sheet      │
 │ · builds every AI prompt     │        │ · holds GEMINI_API_KEY            │
 │ · keeps a copy of the data   │        │ · rate-limits AI and sync         │
 │   in localStorage            │        └───────────────────────────────────┘
 │ · reads Apple Health exports │
 └──────────────────────────────┘
        │ also fetches, read-only:
        ├─ exercise catalogue (same-origin static files)
        ├─ backup catalogue APIs / existing remote demo photos
        └─ fonts (Google Fonts)
```

- **The browser does almost everything.** It draws every page, builds the plan, runs the workout, writes every AI prompt and checks every AI answer.
- **The script is a thin bridge.** It only does what needs a secret or the sheet: checking who's signed in, saving and loading data, and calling Gemini with the key.
- **Cloudflare only serves files.** The one piece of code there stores Settings feedback (what the person types, nothing else). It holds no user data or keys.

## Where data lives

| Data | Where | Notes |
|---|---|---|
| Profiles, plan, workouts, chat | Browser (`localStorage`) **and** the user's sheet | Synced both ways. The sheet is the copy that survives a cleared browser. |
| Apple Watch / Health summary | Browser only | Read from the export file in the browser. Never uploaded, never in the sheet. |
| Gemini key | Script Properties of the user's script | Never in the browser or the sheet. |
| Sign-in session | The browser tab (`sessionStorage`) | Lasts 12 hours. Signed with a secret in Script Properties. |
| Script address | Browser (`localStorage`) | So the user doesn't paste it again. |
| Exercise library | One static file (`public/catalogue/exercises-v2.json`) + browser cache (`localStorage`) | The upstream free-exercise-db list only if the file fails. |
| Guide articles, glossary, prompts, skills | The website's code | Ship with each deploy. Users never edit their script for these. |

## A typical day

1. The user opens the site. If they have no script address or session, they see the landing page and sign-in (`Welcome`).
2. Sign-in opens their script's page in Google. The script checks the visitor owns the sheet, then sends them back with a session (see [sign-in and security](../05-data-and-security/sign-in-and-security.md)).
3. The app loads their data from the sheet, merges it with what's on the device, and keeps the two in step from then on (see [storage and sync](../05-data-and-security/storage-and-sync.md)).
4. They build or follow their plan, log a workout, or ask the coach. AI requests go browser → script → Gemini and back (see [AI requests](../06-ai/ai-requests.md)).

## Demo mode

"Try the demo" loads a sample profile (`src/demo/`): Push / Pull / Legs on Monday, Wednesday and Friday, with Cardio and Stretching as their own sessions on Monday too (three sessions on one day), a 5-minute stretching finisher on Pull and Legs (Stretching is also part of the other sessions), a no-gym cardio session on Saturday (a run and bodyweight work), test days on Tuesday in weeks 1, 5, 8 and 11, and six weeks of history with test days in weeks 1 and 5. The calendar says it's an example: the demo's days are fixed, so editing its tracks doesn't change them. Nothing is saved to a sheet, and the AI coach gives canned replies (`src/demo/coach.ts`). No sign-in or key needed. A lime **Demo** chip sits beside the IronPulse wordmark in the top bar (`DemoChip` in `components/frame/TopBar.tsx`). Tapping it opens the menu, which explains the demo and has **Set up your own** and **Leave demo**. It replaced a full-width banner above the top bar, which took room on phones.
