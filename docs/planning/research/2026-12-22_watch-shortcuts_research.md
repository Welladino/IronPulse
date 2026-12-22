# Research Brief

## Topic
- watch-shortcuts

## Question
- Can an Apple Shortcut (run from the Watch or iPhone) log the day's session and send daily Apple Health numbers to IronPulse, without an IronPulse server and without breaking the sheet's security?

## Summary
- Yes, through the user's own Apps Script. A shortcut can POST JSON to the script's `/exec` address. The blocker is sign-in: today every request needs a 12-hour session made by a Google sign-in page, which a shortcut can't do. We'd add a separate **shortcut key** that only allows two narrow, write-only actions.
- **Logging a session** works best as "mark today's planned session done" from a list, sent to an inbox tab. The app turns it into a full logged workout the next time it opens, using the logic it already has (week, rotation, planned sets). Set-by-set logging on the Watch isn't practical in Shortcuts.
- **Daily Health** should run on the **iPhone**, as a daily automation, not on the Watch: reading Health samples from Shortcuts is documented on iPhone, and I found nothing confirming it works on watchOS. It means a policy change: today Health data is never written to the sheet. That's your call.

## Sources
- Apple: [Request your first API in Shortcuts](https://support.apple.com/guide/shortcuts/apd58d46713f/ios) (Get Contents of URL with POST and a JSON body).
- [Find Health Samples action](https://matthewcassinelli.com/actions/find-health-samples/) (filter by type and date; Shortcuts needs Health read permission per type).
- [Intervals.icu forum: wellness data from Apple Watch via Shortcuts](https://forum.intervals.icu/t/getting-wellness-data-from-your-apple-watch-via-apple-shortcuts/86164) and [Tredict: HRV, sleep and resting HR via Shortcuts](https://www.tredict.com/blog/apple_watch_hrv_sleep_resting_heart_rate_shortcuts/): the same pipeline (iPhone shortcut, daily automation, POST to an API). Tredict notes time-zone mistakes with fixed timestamps.
- [Developer forum on resting heart rate](https://developer.apple.com/forums/thread/759878): one resting heart rate value per day, computed by Apple.
- Code: `apps-script/Code.gs` (`doPost`, `checkSession_`, `SESSION_HOURS = 12`), `docs/runbook/05-data-and-security/sign-in-and-security.md`, `docs/runbook/04-features/progress-and-apple-watch.md` (Health is read in the browser, kept 120 days, never written to the sheet), `src/types.ts` (`HealthData`).

## Findings

### Getting past sign-in
- Sessions come from a Google sign-in page and last 12 hours, so a shortcut can't hold one.
- Option: a **shortcut key**, a random secret in Script Properties (`SHORTCUT_KEY`), shown once in Settings → Shortcuts with Copy, and a Reset button.
  - It allows only the new actions (`today`, `quicklog`, `health`), never `pull`, `push` or `ai`. So a leaked key can add an inbox row or a Health day, but can't read the plan or training, or spend the Gemini key.
  - Checked in constant time like sessions, refusals logged in Access, rate limited (say 60 an hour).
  - Exception: `today` returns the names of today's planned sessions (for the Watch to pick from). That's a small read; it could be dropped if the Watch just sends "today's session".
- The key sits inside the user's Shortcut, on their own phone. Same trust level as the script address, which already sits in their browser.
- Every user has to paste the new `Code.gs` (a script update, `BRIDGE_VERSION` bump), and the app should say when their script is too old.

### Logging the day's session
- Shortcuts can't run IronPulse's planning logic (weeks, phases, rotation, injuries, warm-up picks). Copying it into `Code.gs` would mean two versions to keep in step.
- So: the app, on each sync, writes a small **upcoming list** to the sheet (next 7 days: date, day id, name, minutes). The Watch shortcut:
  1. asks the script for today's entries (`today`),
  2. shows them with Choose from List (or skips this when there's one),
  3. optionally asks "How did it go?" (Easy / Normal / Hard → an RPE) and minutes,
  4. sends `quicklog` with the day id and date; the script appends a row to a new **Inbox** tab and replies "Logged Push A".
- The app, when it next pulls, turns each inbox row into a normal logged workout: the planned sets for that week, marked done, flagged "Logged from Watch" (so Progress and History show it, and the user can edit the weights later). Then it clears the row.
- Downside: it's not in History until the app is opened. Upside: one code path, and no planned-set logic in the script.
- Set-by-set logging on the Watch (weight and reps per set) would be many prompts per set in Shortcuts. Not worth it; that's what the Workout page on the phone is for.

### Daily Apple Health
- The current import is a whole Health export zip, by hand, kept only in that browser.
- A shortcut on the **iPhone**, run by a daily Personal Automation (for example 8:00, after the Watch has synced overnight data), can read yesterday's sleep, resting heart rate, HRV and workouts with Find Health Samples, and POST them as one small JSON (`health`, one day).
- Running it on the Watch itself: I couldn't confirm Find Health Samples works on watchOS, and automations run on the iPhone anyway. Recommend iPhone only.
- The script would write each day to a **Health** tab (one row a day, last 120 days kept). The app reads it on pull and merges it into the same `HealthData` the zip import fills, so Ready? and Progress use it with no other change. A bonus: every device gets it, not only the one that imported the zip.
- **Policy change:** today Health data is "never written to the sheet and never sent to the AI". Writing it to the sheet keeps it in the user's own Google account, but it's a change to what we promise. Not sending it to the AI can stay as is.
- Shortcuts gotchas: per-type Health permission prompts on first run; use local dates, not fixed timestamps (time zones); resting HR is one daily value; workouts might need a separate Find step per type.

### Setup for the user
- We'd publish two shortcuts (Log session, Daily Health) as iCloud links. The first run asks for the script address and the shortcut key (Import Questions). Settings → Shortcuts shows both, with Copy.
- The Watch shortcut can sit on a watch face as a complication.

## Recommendation
- Build in this order:
  1. **Shortcut key** in the script and Settings (key, reset, the three narrow actions, security tests).
  2. **Log session from the Watch** via the upcoming list and the Inbox tab, turned into logged workouts by the app.
  3. **Daily Health from the iPhone**, if you're happy for Health numbers to live in your sheet.
- Before building, I'd mock up Settings → Shortcuts and the Watch flow (screens of each prompt).

## Open Questions
- Are you OK with Health numbers being saved in the sheet (Health tab), instead of only in the browser? Still not sent to the AI.
- For a Watch log: just "done", or also ask how it felt and how long it took?
- Should a Watch log count the planned weights as lifted, or mark the session done without sets and volume until edited?
- Whether Shortcuts follows the Apps Script POST redirect (`script.google.com` → `script.googleusercontent.com`) with the JSON body intact. Needs a quick test with your script before building.
- Whether Find Health Samples runs on watchOS (check on your Watch).

## Update 2026-12-22: Watch session set by set (decided direction)

The user chose to start with the Watch shortcut, running a whole session set by set (not just "mark done"). Mockup: [2026-12-22_watch-shortcut.html](mockups/2026-12-22_watch-shortcut.html).

- **One tap per step.** Each run of the shortcut does one step and closes (start, then one set per tap, then finish). A shortcut that runs for the whole session would be stopped when the Watch screen sleeps.
- **The script drives it.** The shortcut is a thin loop: it POSTs `{action: "watch", key, choice, values}`, and the script replies with what to show: a title, a line of text, a list of options, or a number to ask for (weight, reps, seconds). So the shortcut never needs changing when the flow does; only `Code.gs` and the app do.
- **Plan for the Watch:** on each save the app writes the next 7 days' sessions as the Watch needs them (movements, planned weight and reps from `sessionFromDay`, rest), so the script never has to work out the plan.
- **During and after:** the script keeps the Watch session in a hidden tab, one row per set. The app turns a finished one into a logged workout ("Logged on Watch"); an unfinished one shows on the Workout page.
- **Setting up the shortcut itself:** we build it once in the Shortcuts app and share it as an iCloud link, with two Import Questions (script address, shortcut key) that each user answers when they add it. "Show on Apple Watch" is on, so it syncs to the Watch, where it can sit on a watch face. A signed `.shortcut` file (`shortcuts sign` on a Mac) is a fallback if we want it in the repo.

## Outcome

- Built, then dropped on 2026-12-22. See [the note](../notes/2026-12-22_watch-shortcut_note.md).
