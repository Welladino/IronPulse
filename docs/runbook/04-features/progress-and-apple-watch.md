# Progress and Apple Watch

## Progress page (`DashboardTab.tsx`)

- **Stat tiles:** sessions this week, total volume, active streak, and the share of pain-free sessions.
- **Test days** (`components/TestDays/TestDaysCard.tsx`): test days have different tests, so each test is compared with its own earlier result (`testHistory`): the first time or the time before, picked at the top. Two columns at most, so a year of test days doesn't clutter it. For each area, how many tests got better, stayed the same or didn't; new bests for strength and fitness; and a table of every test done, with dates. Body weight is shown but not judged.
- **Charts:** weekly volume by muscle group, and strength over time for a chosen exercise (Recharts).
- **Workout history:** every logged session. Sessions can be edited or deleted. Deleted ones are marked deleted in the sheet, not removed.

## Apple Watch card (`components/Health/`, `lib/health.ts`)

Brings in Apple Health data: workouts, sleep, resting heart rate and HRV.

1. On the iPhone: Health app → profile picture → Export All Health Data.
2. Move `export.zip` to the computer and pick it in the card.

How it works:

- The zip is read **in the browser**, with the browser's own `DecompressionStream`. Nothing is uploaded.
- The file is streamed, so even very large exports don't fill memory.
- Only a small summary of the last 120 days is kept (`KEEP_DAYS`), in the browser's store.
- It is **never written to the sheet** and never sent to the AI. Another device needs its own import.
- Heart rate is matched to logged sessions by time, and recovery signals feed the Workout page's "Ready?" section.
