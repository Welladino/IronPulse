# Storage and sync

## On the device

Everything the app shows comes from one store in the browser (`data/storage.ts`).

| Key | Storage | What |
|---|---|---|
| `ironpulse_app_store_v1` | localStorage | All profiles: plan, workouts, chat, settings, Apple Watch summary. |
| `ironpulse_synced_v1` | localStorage | What the sheet held at the last sync, used to tell new from deleted (`data/sync.ts`). |
| `ironpulse_bridge_url` | localStorage | The user's script address. |
| `ironpulse_session` | sessionStorage | The sign-in session. This tab only, gone when it closes. |
| `ironpulse_exercise_db_v3` (legacy v2 fallback) | localStorage | Last usable catalogue, a fallback for static assets and upstream APIs. |
| `ironpulse-theme` | localStorage | Sun or Night. Read by the inline script in `index.html` before the page paints. |

## Syncing with the sheet

`hooks/useSheetSync.ts` runs a sync:

- right after sign-in,
- 8 seconds after a change,
- when the tab is hidden with unsaved changes, and
- when the user comes back after 2 minutes or more.

One sync (`syncWithSheet`): pull everything from the sheet, merge it with the device, then push if the device had changes. Only new or changed workouts and new chat messages are sent.

While it waits on the sheet:

- **First sync on a device** (no `lastSheetSyncAt` yet): the pages are replaced by a "Loading your training" card with a spinner (`firstLoad` in `App.tsx`), so nobody edits an empty plan before their data arrives. If the sync fails or the device is offline, the pages come back with the usual warning.
- **Every later sync** runs in the background. The top bar shows a small "Syncing" badge with a spinner (`syncing` on `TopBar`); on phones it's the spinner alone.

Spinners use `ui/Spinner`. Its stylesheet also makes every lucide loader icon spin, including the ones inside buttons.

### Merge rules (`mergeProfiles`)

Two devices can edit the same sheet, so the merge decides what's new, what was deleted and who wins. `tests/unit/data/sync.test.ts` checks each rule.

- **A fresh device** with nothing on it takes the sheet.
- **Linking a sheet for the first time** never deletes anything; both sides are kept.
- **Plan and settings:** if this device has unsaved changes, its version wins; otherwise the sheet's does.
- **Workouts, by id:**
  - On the device but not the sheet: if the last sync had it and it's unchanged here, it was deleted elsewhere, so it's dropped. Otherwise it's new, so it's kept.
  - On the sheet but not the device: if the last sync had it, it was deleted here, so it stays deleted. Otherwise it's new, so it's added.
  - On both: the device's copy wins if it changed here; otherwise the sheet's.
- **Chat:** messages never change, so the same rules apply by id. Clearing the chat on one device clears it everywhere.
- **Apple Watch data** always stays from this device.
- Edits made while a sync was running win, and are synced next time (`applySync`).

## Backups

Settings → **Start your training again** clears one profile's training (`clearTraining` in `planning/weeks.ts`): logged workouts, the session in progress, test day results, the routine days, each phase's and week's days, the rotation, the start date and calendar, moves and planned test days. The Profile answers, tracks, progression and phases stay, so the Plan page opens at building the routine. Chat and Apple Watch data stay. The next save writes the emptied profile and marks those workouts deleted in the sheet.

Settings has two kinds of file:

- **Training file (CSV)**, `data/trainingFile.ts`: sections `[Profile]`, `[Injuries]`, `[Tracks]`, `[Phases]`, `[Routine]` and `[Workouts]`, each a header row then rows, for a spreadsheet or an AI. Routine rows say which routine they belong to: `Default` (the base days), `Phase: <name>` or `Week <n>`.
  - Importing shows a preview first: per routine, days and exercises added, removed, changed or moved; how many workouts are new and how many are skipped; exercise names not in the library; rows it couldn't use (for example an unknown phase).
  - It only changes routines that differ (each replaced whole, keeping day and exercise ids and hand-edit flags) and adds workouts not already present (same day and workout name). Profile, injuries, tracks and phases are never changed by an import.
  - An older workouts-only CSV still imports, as workouts.
- **Device backup (JSON)**: the whole profile, including chat and the Apple Watch summary, which aren't in the sheet or the training file. Restoring replaces the profile's data with the backup's.

The CSV puts a `'` in front of any text starting with `=`, `+`, `-` or `@`, so spreadsheet apps don't run it as a formula; the importer removes it again.
