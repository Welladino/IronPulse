# Implementation Note

## Topic
- watch-shortcut

## What changed
- A Watch shortcut that runs a session one tap per set, from the research brief [2026-12-22_watch-shortcuts_research.md](../research/2026-12-22_watch-shortcuts_research.md). The user chose this over "mark the day done", and over a mockup ("no need for mockup").
- Script (`apps-script/Code.gs`, bridge version 5): `watchkey` (signed in) makes or replaces `SHORTCUT_KEY`; `watch` (shortcut key only) runs the steps; hidden WatchState tab for the session, Watch tab with each set; a finished session is saved as a workout with `source: "watch"`; `push_` keeps it for 15 minutes so a device that hasn't pulled yet doesn't delete it.
- App: `training/watchPlan.ts` builds `profile.watchPlan` (this and next week's days left, planned sets via `sessionFromDay`) when `profile.watchShortcut` is on, kept in step in `App.tsx`. Settings → Watch shortcut (`components/WatchShortcut/WatchShortcutView.tsx`). History marks "Logged on Watch". `BRIDGE_VERSION` 5.
- The shortcut file is generated, not hand-built: `scripts/watch-shortcut.ts` writes the plist (35 actions: a thin loop that shows what the script replies), checks it with `plutil` and signs it with `shortcuts sign --mode anyone`. Output: `public/shortcuts/IronPulse.shortcut`, served by the site.

## Why
- Each tap is one short run, because a shortcut running for a whole session would be stopped when the Watch screen sleeps, and each set is in the sheet as soon as it's tapped.
- The flow lives in the script (the shortcut just shows menus, number pads and messages it's told to), so it can change without reinstalling the shortcut.
- The plan comes from the app (`sessionFromDay`), so the script never repeats the week, phase, rotation and weight logic.
- A separate key, because the shortcut can't do the Google sign-in, and it's limited to the Watch steps.

## Checked
- Typecheck, `npm test` (318 pass, including `tests/security/watchShortcut.test.ts` and `tests/unit/training/watchPlan.test.ts`), build. The unsigned shortcut passes `plutil -lint`; signing succeeded.
- Not yet checked on a real iPhone and Watch: import and the two questions, showing on the Watch, the POST surviving Google's redirect, and the conditionals and Ask action keys in the generated file (Apple doesn't document the format).

## Docs
- New runbook page `docs/runbook/04-features/watch-shortcut.md`; `script-updates.md` (version 5), `sign-in-and-security.md` (shortcut key).

## Follow-up: If steps blank on iOS

- First try on the iPhone: the shortcut imported and asked its questions, but each If showed "Kind is" with the value missing ("Please choose a value for each parameter"). Newer Shortcuts read the condition from `WFConditions` (a `WFContentPredicateTableTemplate` filter), with the compared text as a token string. `scripts/watch-shortcut.ts` now writes that, and keeps the older keys too. Re-signed and pushed; still to be checked on the phone.

## Dropped

- Decided by the user after the second try on the iPhone: the If steps still imported blank, and getting the undocumented shortcut format right meant more rounds of guessing and testing on the phone. "I feel the short cut is a bit hard."
- The two commits (ec55b91, b8084e3) were undone: the script's `watch` and `watchkey` steps, `watchPlan`, Settings → Watch shortcut, the shortcut file and its generator, their tests and the runbook page are gone. `BRIDGE_VERSION` is back to 4; a version 5 script still works with the app (its Watch steps are never called), and the user is rolling theirs back.
- Kept for the record: the research brief, the mockup and this note.
- If it comes back: copy the If step format from a shortcut built on the phone (read from the Mac's synced Shortcuts library) instead of guessing; everything else in the design held up in tests.
