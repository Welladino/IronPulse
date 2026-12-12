# Storage and sync

## On the device

Everything the app shows comes from one store in the browser (`lib/storage.ts`).

| Key | Storage | What |
|---|---|---|
| `ironpulse_app_store_v1` | localStorage | All profiles: plan, workouts, chat, settings, Apple Watch summary. |
| `ironpulse_synced_v1` | localStorage | What the sheet held at the last sync, used to tell new from deleted (`lib/sync.ts`). |
| `ironpulse_bridge_url` | localStorage | The user's script address. |
| `ironpulse_session` | sessionStorage | The sign-in session. This tab only, gone when it closes. |
| `ironpulse_exercise_db_v2`, `…_ts_v2` | localStorage | The cached exercise library and when it was fetched. |
| `ironpulse-theme` | localStorage | Sun or Night. Read by the inline script in `index.html` before the page paints. |

## Syncing with the sheet

`lib/useSheetSync.ts` runs a sync:

- right after sign-in,
- 8 seconds after a change,
- when the tab is hidden with unsaved changes, and
- when the user comes back after 2 minutes or more.

One sync (`syncWithSheet`): pull everything from the sheet, merge it with the device, then push if the device had changes. Only new or changed workouts and new chat messages are sent.

### Merge rules (`mergeProfiles`)

Two devices can edit the same sheet, so the merge decides what's new, what was deleted and who wins. `tests/unit/sync.test.ts` checks each rule.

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

Settings can export a JSON backup (everything) or a CSV of workouts, and import either. The CSV puts a `'` in front of any text starting with `=`, `+`, `-` or `@`, so spreadsheet apps don't run it as a formula; the importer removes it again.
