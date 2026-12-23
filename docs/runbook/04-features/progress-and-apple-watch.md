# Progress and Apple Watch

## Progress page (`DashboardTab.tsx`, sections in `pages/progress/`)

- **Overview:** stat tiles (sessions and sets done in the last 7 days, the sets tile with that week's volume under it in tonnes or thousands of lb, active streak, the share of pain-free sessions), the training days graph and one tile per section.
- **Training days** (`pages/progress/ActivityGraph.tsx`): the last 53 weeks, one column per week, Monday on top, shaded green by completed sets that day (under 10, 10–19, 20 or more). The line under the title counts days trained in the current calendar year, and how many weeks had training (`yearToDate`). It scrolls sideways on phones and starts at today; tapping a day shows what was done.
- **Test days** (`pages/progress/TestDaysCard.tsx`): test days have different tests, so each test is compared with its own earlier result (`testHistory`): the first time or the time before, picked at the top. Two columns at most, so a year of test days doesn't clutter it. For each area, how many tests got better, stayed the same or didn't; new bests for strength and fitness; and a table of every test done, with dates. Body weight is shown but not judged.
- **Trends** (`pages/progress/TrendsSection.tsx`): weekly volume by muscle group, and strength over time for a chosen exercise (Recharts).
- **History** (`pages/progress/HistorySection.tsx`): every logged session, five to a page. Each opens in a pop-up (a sheet on phones) where it can be edited or deleted. Deleted ones are marked deleted in the sheet, not removed.

## Apple Watch card (`pages/progress/`, `training/health.ts`)

Brings in Apple Health data: workouts, sleep, resting heart rate and HRV.

1. On the iPhone: Health app → profile picture → Export All Health Data.
2. Move `export.zip` to the computer and pick it in the card.

How it works:

- The zip is read **in the browser**, with the browser's own `DecompressionStream`. Nothing is uploaded.
- The file is streamed, so even very large exports don't fill memory.
- Only a small summary of the last 120 days is kept (`KEEP_DAYS`), in the browser's store.
- It is **never written to the sheet** and never sent to the AI. Another device needs its own import.
- Heart rate is matched to logged sessions by time, and recovery signals feed the Workout page's "Ready?" section.
