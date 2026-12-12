# Workout

`components/ActiveWorkoutTab.tsx` and `components/Workout/`.

## Before the session: the day preview

- **Today's plan:** the planned exercises, with what was lifted last time next to today's targets.
- **Ready?:** recovery for the muscles today trains, from when each was last worked (`lib/readiness.ts`) and, if imported, Apple Watch sleep, resting heart rate and HRV. "Tired" suggests going lighter.
- **This week:** sessions done, and sets per muscle against a weekly target (`WEEKLY_SET_TARGET`).
- **Last time:** the last time this day was done.
- **Gym crowded:** skips gear for this session only, without changing the plan.

## During the session

- Each set has weight, reps and RPE (effort, 1–10). Ticking a set starts the rest timer: the exercise's rest between sets, or a longer change-over rest after its last set.
- Sections: warm-up, main work, finisher. Add-on tracks like prehab appear as their own block.
- **Swap** an exercise (`SwapExerciseModal.tsx`): pick from the library or ask the AI (`aiSwapExercise`), which knows the gear and injuries. "Skip this gear for the rest of today's session" keeps that gear (say, a busy bench or rack) out of the rest of the session.
- **Form demo** shows the exercise's pictures and instructions (`FormDemoModal.tsx`).
- **Log in words:** type what was done ("3x8 at 60kg, last set hard") and the AI fills in the sets (`aiParseLog`).
- At the end: how the joints felt (Pain-Free, Mild Tightness, Flared Up), then save. The workout goes into the history and syncs to the sheet.

## Units

Weights are in the profile's unit (kg or lbs). Changing the unit doesn't convert old numbers.
