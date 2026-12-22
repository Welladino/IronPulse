/* A steady-cardio warm-up (treadmill, walk, bike, rower and the like) is one set of at least 5 minutes: 1 × 60s on a
 * treadmill is too short to warm anything up. Applied to the AI's days and, on load, to plans built before this. */
import type { RoutineDay } from "../types";

/** Shortest steady-cardio warm-up, in seconds. */
export const WARMUP_CARDIO_MIN = 300;

/** Machines and steady movement; not jumping or skipping drills, which are fine short. */
const STEADY = /treadmill|walk|jog|running|\brun\b|bike|bicycl|cycl|elliptical|row(ing|er)\b|stair|step ?mill|ski ?erg|air ?dyne|assault|recumbent|march/i;

/** Seconds in a time target like "60s", "90 sec", "1 min", "1:30" or "2-3 min" (the low end); null for reps. */
export function targetSeconds(t: string | undefined): number | null {
  const s = (t ?? "").trim().toLowerCase();
  const clock = s.match(/^(\d+):(\d{2})$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?\s*)?(s|sec|secs|second|seconds|m|min|mins|minute|minutes)\b/);
  if (!m) return null;
  return Math.round(Number(m[1]) * (m[2].startsWith("m") ? 60 : 1));
}

/** The days with each too-short steady-cardio warm-up made one set of 5 minutes. Unchanged days are kept as they are. */
export function lengthenWarmupCardio(days: RoutineDay[]): RoutineDay[] {
  let changed = false;
  const out = days.map((d) => {
    let dayChanged = false;
    const exercises = d.exercises.map((e) => {
      if (e.section !== "warmup" || !STEADY.test(e.exerciseName)) return e;
      const secs = targetSeconds(e.targetReps);
      if (secs === null || secs * Math.max(1, e.targetSets || 1) >= WARMUP_CARDIO_MIN) return e;
      dayChanged = true;
      return { ...e, targetSets: 1, targetReps: "5 min" };
    });
    if (!dayChanged) return d;
    changed = true;
    return { ...d, exercises };
  });
  return changed ? out : days;
}
