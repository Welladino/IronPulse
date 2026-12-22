# IronPulse

**A free AI gym coach that keeps your training in your own Google Sheet.**

IronPulse plans 12 weeks of training around your goals, gear and injuries, runs each session set by set, tracks your progress, and has an AI coach that knows your plan. Everything you log is saved to a Google Sheet that only you own, and the AI runs on your own key. There is no IronPulse server for your training and no account with us. The only thing kept per person is your script's address, if you sign in with Google, so a new browser can find your sheet.

**[Open IronPulse](https://ironpulse.ironpulse-b51.workers.dev)**: press **Try the demo** to look around with sample data, no sign-in needed. The **Blog** in the site's top menu explains how it works.

<p align="center">
  <img src="docs/images/plan-desktop.png" alt="The Plan page on a computer: the 12-week plan with profile, training tracks, routine and calendar" />
</p>

## What it does

- **Plan.** A 12-week block in phases, built by the AI from your goals, training days, equipment and injuries. It picks from a library of about 900 exercises, and changes them week by week so you don't do the same session for three months. You can edit any of it.
- **Train.** Each session set by set: weight, reps and effort, rest timers, form demos, quick swaps when the gym is busy, and an AI quick log ("3x8 bench at 60").
- **Coach.** Ask questions in plain words. The coach sees your whole plan, recent sessions and injuries, and answers for you, not in general.
- **Progress.** Volume, best lifts, a year of training days, and test days to measure strength over time. Import your Apple Watch data for sleep and recovery; it stays on your device.
- **Guide.** Plain-language articles and a glossary. Gym words in the app link to it.

It works on a phone at the gym and on a computer for planning, in a light and a dark theme.

## How it works

```mermaid
flowchart LR
    A["<b>Your browser</b><br/>the IronPulse website<br/><br/>every screen and all the logic:<br/>plans, sessions, charts, AI prompts<br/>keeps a copy on your device"]
    B["<b>Your Google Sheet + Apps Script</b><br/>in your own Google Drive<br/><br/>checks it's really you<br/>saves and loads your data<br/>holds your AI key<br/>limits AI use per hour"]
    C["<b>Your AI provider</b><br/>Google AI Studio or OpenRouter<br/><br/>answers AI requests<br/>with your own key"]
    D["<b>Cloudflare</b><br/>hosts the website's files<br/>stores Settings → Feedback messages"]
    A <-->|HTTPS| B
    B <-->|HTTPS| C
    D -.->|static files only| A
```

- **The website does almost everything.** It's static files: it draws every page, builds the plan, runs the session, writes every AI prompt and checks every AI answer.
- **Your script is a thin bridge.** It's a short Apps Script that each person copies into their own sheet. It only does what needs your sheet or a secret: signing you in, saving and loading, and calling the AI with your key.
- **Cloudflare only serves the files.** The one piece of code there stores feedback messages. It never sees your training data or your key.

### Your data

| What | Where it lives |
|---|---|
| Profiles, plan, every set, coach chat | Your Google Sheet (and a copy in your browser) |
| Your AI key | Your script's settings (Script Properties). Never in the browser or the sheet's cells. |
| Apple Watch data | Your browser only. Never uploaded or sent to the AI. |
| Your sign-in | A 12-hour pass, signed by your script, kept for the open tab only |

Only the Google account that owns the sheet can sign in. Nothing is ever hard-deleted: deleted items stay in the sheet, marked as deleted. The website's security policy only lets it talk to your script and a few read-only catalogues.

More detail, written for users, is on the site's Blog: "A gym app with no server", "Your training lives in a Google Sheet you own" and "Why you bring your own AI key". The sheet's tabs are listed in [the runbook](docs/runbook/03-user-setup/sheet-and-script.md).

## Use it

Setup takes about ten minutes, once, on a computer. The app walks you through it:

1. **Make your sheet.** Copy the IronPulse sheet into your Google Drive. It comes with the script.
2. **Add an AI key.** A free key from [Google AI Studio](https://aistudio.google.com/apikey), or an [OpenRouter](https://openrouter.ai/settings/keys) key if you have credits. Paste it into the script's settings.
3. **Deploy the script** as a web app (Execute as: Me, Who has access: Anyone). Only you can still sign in.
4. **Connect.** Paste the script's address into IronPulse. It checks the script and your key.
5. **Sign in** with the Google account that owns the sheet.

To use it on your phone too, open **Settings → Open on your phone** on your computer and scan the code.

## Run your own copy

```bash
npm install
npm run dev        # http://localhost:3000
```

In development you can skip sign-in ("Development: continue without a sheet"). To sign in locally, add the script property `ALLOWED_ORIGIN` = `http://localhost:3000` to your sheet's script.

| Command | What it does |
|---|---|
| `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` | Typecheck |
| `npm test` | Unit and security tests, offline, a few seconds. The security tests run the real `Code.gs` in a sandbox. |
| `npm run build` | Build to `dist/`. Fails if the inline theme script no longer matches its hash in the security policy. |
| `npm run test:ai:coach` (and `:routine`, `:testdays`) | Real AI calls, with a key in `.env`. Run after changing a prompt, the model or the script. |

**Deploying:** the site runs on Cloudflare Workers with static files. Pushing to `main` builds and deploys (`npm test && npm run build`, then `npx wrangler deploy`). If you host your own copy, set `APP_ORIGIN` at the top of `apps-script/Code.gs` to your site's address. Full steps, including the feedback database: [deploy runbook](docs/runbook/07-operations/deploy.md). No environment variables are needed.

## Project layout

| Path | What's there |
|---|---|
| `src/pages/` | One folder per tab: Workout, Plan, Progress, Guide, Coach, and the landing and setup screens |
| `src/components/` | Pieces shared between pages: the app frame and the UI kit |
| `src/catalogue/` | Where exercises come from: the bundled catalogue, our own movements, tags and muscles |
| `src/planning/` | Building the 12 weeks: tracks, phases, the AI request and its checks, the weekly rotation |
| `src/training/` | Doing and recording workouts, body and form checks, Apple Health import |
| `src/data/` | Saving and syncing with your sheet, and the bridge to the script |
| `src/ai/prompts/` | The AI prompts. They ship with the app, so users never edit their script for them. |
| `src/content/` | Guide articles, Blog posts and the glossary, one file each |
| `apps-script/` | `Code.gs`, the script each user copies into their sheet |
| `worker/` | The Cloudflare Worker that stores feedback |
| `tests/` | Unit, security and AI tests |
| `docs/runbook/` | How everything works, and how to run, test, deploy and support it |
| `docs/planning/` | Research briefs, decisions and implementation notes |

## Contributing

Bug reports and ideas are welcome as issues, or through **Settings → Feedback** in the app. For a bigger change, open an issue first so we can talk about it.

## Licence and credits

IronPulse is open source under the [MIT License](LICENSE).

- Exercise metadata and instructions: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (JSON under the Unlicense), shipped in one catalogue file with our own movements. Existing photos are externally linked, not bundled; their separate rights have not been verified.
- Original IronPulse stabiliser movements ship without photos. See [catalogue maintenance](docs/runbook/04-features/exercise-catalogue.md).
- Fonts: Barlow Condensed and Plus Jakarta Sans, from Google Fonts.

IronPulse gives training suggestions, not medical advice. If something hurts, stop and see a professional.
