# pages/: one folder per tab

| Folder | The page |
|---|---|
| `workout/` | Workout: pick a day, then the live session set by set (`ActiveWorkoutTab.tsx`). |
| `plan/` | Plan builder: Profile, Tracks, Routine, Calendar (`PlanHome.tsx`, `PlanBuilder.tsx`). |
| `progress/` | Progress: overview, Trends, History, Apple Watch card, test days (`DashboardTab.tsx`). |
| `guide/` | Guide articles, glossary and the blog (`TrainingGuideTab.tsx`, `BlogPage.tsx`). |
| `coach/` | AI coach chat, AI provider settings, skills for the user's own AI (`AiCoachTab.tsx`). |
| `welcome/` | Landing page, set-up and sign-in. |

Pieces used by more than one page are in `components/`. Logic lives outside `pages/`: `planning/`, `training/`, `data/`.
