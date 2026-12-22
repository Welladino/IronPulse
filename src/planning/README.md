# planning/: building the 12 weeks

Everything between "here's who I am" and "here's this week's routine". Uses `catalogue/`; the pages in `pages/plan/` use this.

| File | What it does |
|---|---|
| `tracks.ts` | The choices on the Plan pages: goals, equipment, experience, splits, methods, and the kinds of track (presets, styles). |
| `steps.ts` | The Plan page's four steps: which are done, next or out of date. |
| `schedule.ts` | Which weekdays each track trains on, and the week's sessions. Depends only on types. |
| `phases.ts` | Progressions and phases: how the 12 weeks are split and which split each phase uses. |
| `pick.ts` | The shortlist of movements the AI may use: equipment, level, injuries, a set number per family. |
| `request.ts` | Asking the AI for the routine, the progression and test days, and turning its answer into routine days. |
| `check.ts` | Checks the AI's routine against the setup, fixes what it can and rejects what it can't. |
| `rotation.ts` | The weekly rotation: each slot gets a different movement each week. |
| `coverage.ts` | Muscle focus, weekly sets per muscle, targets and gaps. |
| `rationale.ts` | Why the plan looks the way it does, and what a swap changes, each tied to a glossary term. |
| `rehab.ts` | Rehab moves per joint (range, strength, control) for active injuries and limited movement checks, added to the AI's list with a brief on how to progress them. |
| `testDays.ts` | Movement checks and test days (strength, fitness, weigh-in). No AI calls. |
| `weeks.ts` | What's on each week and day: the week's routine, day numbers, dates, moved days, resets. |
| `weekChange.ts` | Changing one week from the Workout page: move, swap, push back or skip a day (a day's sessions move together), and the recovery check on the new order. |

The order things happen in: `tracks` → `schedule` → `phases` → `pick` → `request` (AI) → `check` → `rotation` → `weeks`.
