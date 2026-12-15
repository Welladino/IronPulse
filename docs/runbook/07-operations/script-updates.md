# Script updates

Changes to the website reach users on their next visit. Changes to `apps-script/Code.gs` don't: each user runs their own copy, so each must paste the new one in.

## Prefer changing the app

Most changes can live in the app: prompts, screens, how answers are checked. Change `Code.gs` only for what needs the key or the sheet: limits, the Gemini call, sign-in, the sheet layout.

## Shipping a script change

1. Change `Code.gs` and run `npm test` (the security tests load the real script).
2. If the app depends on the change, raise `BRIDGE_VERSION` in **both** `Code.gs` and `src/lib/bridge.ts`. Users with an older script then see an "Update your script" prompt.
3. Keep the app working with the previous script where you can, since users update at different times.
4. Update the template sheet (below), so new users get the new script.
5. Deploy the website.
6. Tell users what changed and how to update (steps in [the user's sheet and script](../03-user-setup/sheet-and-script.md#updating-the-script)): paste the code, then Manage deployments → edit → New version. Same address, no new sign-in.

## The template sheet

New users copy the template sheet, and the script comes with it. It's in the shared Drive at:

```
08_IronPulse/
├── 01_Starter_Pack/
│   └── IronPulse        the template: Anyone with the link can view
└── 99_Archive/          earlier templates, if ever needed
```

Its `/copy` link is `TEMPLATE_SHEET_COPY_URL` in `src/config.ts`. Keep the same file, so the link never changes.

When `Code.gs` changes:

1. Open the template → Extensions → Apps Script.
2. Replace all the code with the new `Code.gs` and save. Keep `appsscript.json` in step too (Project Settings → Show "appsscript.json").
3. Don't deploy it, run it, or add a key or any Script Properties. A copy takes the script's code, and the template must hold nothing private.

The template has no tabs of its own beyond the blank first one; the script makes them on first use.

## Script changes so far that users need

| Change | Why it matters | Bridge version |
|---|---|---|
| `MAX_OUTPUT_TOKENS` 32,768 → 100,000, and the `ai-cut-off` error | Large routines no longer get cut off | 2 (unchanged; the app works with either) |
| Details column on the Injuries tab | The user's injury description is readable in the sheet | 2 |
| `setkey` action: paste the Gemini key in the app | Optional for existing users; they already have a key. Older scripts get a message to use Script Properties | 2 (unchanged) |
| `redeem` action: one-time sign-in codes, for several Google accounts | Optional. Older scripts get a message to update or use the normal sign-in | 2 (unchanged) |

Add a row here whenever `Code.gs` changes.
