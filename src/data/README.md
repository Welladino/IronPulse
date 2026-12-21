# data/: saving and syncing

The user's data lives in their own Google Sheet, behind the Apps Script they deploy (`apps-script/Code.gs`). This folder keeps the device copy and the sheet in step.

| File | What it does |
|---|---|
| `storage.ts` | The local store, blank profiles and loading saved profiles. |
| `bridge.ts` | Talking to the user's script: address, session, sign-in, `callBridge()`. |
| `sync.ts` | Combining this device with the sheet. The React hook is `hooks/useSheetSync.ts`. |
| `trainingFile.ts` | The training file: one CSV to export, import and preview. |
| `feedback.ts` | Settings feedback, sent to this site's `/api/feedback` (`worker/index.ts`). |
