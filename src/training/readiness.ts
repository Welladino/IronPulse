/*
  Day preview maths for the Workout "Pick a day" screen, all worked out from the
  workout history the app already saves:
  - how recovered each muscle is (days since it was last trained),
  - sets per muscle this week against a weekly target,
  - what you did last time on a day, and
  - a simple next target for each movement.
*/
import { ExerciseDBItem, LoggedWorkout, RoutineDay, SessionExercise, WeightUnit } from "../types";
import { setText } from "./timedSets";

export type Recovery = "ready" | "recover" | "tired";

/** Weekly working sets per muscle that this screen aims for. Secondary work counts as half a set. */
export const WEEKLY_SET_TARGET = 10;

const DAY_MS = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (from: Date, to: Date) => Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);

export function agoLabel(days: number) {
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

export function recoveryFor(daysAgo: number | undefined): Recovery {
  if (daysAgo === undefined) return "ready";
  return daysAgo <= 1 ? "tired" : daysAgo === 2 ? "recover" : "ready";
}

export const RECOVERY_LABEL: Record<Recovery, string> = { ready: "Ready", recover: "Recovering", tired: "Tired" };
const RANK: Record<Recovery, number> = { ready: 0, recover: 1, tired: 2 };
export const worstRecovery = (list: Recovery[]): Recovery => list.reduce<Recovery>((a, b) => (RANK[b] > RANK[a] ? b : a), "ready");

const musclesOf = (ex: SessionExercise, map: Map<string, ExerciseDBItem>) => {
  const db = map.get(ex.exerciseId);
  const primary = db?.primaryMuscles?.length ? db.primaryMuscles : ex.primaryMuscles.filter((m) => m !== "other");
  const secondary = (db?.secondaryMuscles ?? []).filter((m) => !primary.includes(m));
  return { primary, secondary };
};

/** Days since each muscle last had a completed set (primary or secondary). */
export function muscleLastTrained(history: LoggedWorkout[], map: Map<string, ExerciseDBItem>, now = new Date()) {
  const out: Record<string, number> = {};
  history.forEach((w) => {
    const ago = daysBetween(new Date(w.date), now);
    w.exercises.forEach((ex) => {
      if (!ex.sets.some((s) => s.completed)) return;
      const { primary, secondary } = musclesOf(ex, map);
      [...primary, ...secondary].forEach((m) => {
        if (out[m] === undefined || ago < out[m]) out[m] = ago;
      });
    });
  });
  return out;
}

/** Monday 00:00 of the week that contains `now`. */
/** The start of the plan week holding `now`; `first` is the weekday weeks start on (0 = Monday). */
export function weekStart(now = new Date(), first = 0) {
  const d = startOfDay(now);
  d.setDate(d.getDate() - ((((d.getDay() + 6) % 7) - first + 7) % 7));
  return d;
}

/** Completed sets per muscle since the week started. Primary sets count 1, secondary 0.5. */
export function weekSetsDone(history: LoggedWorkout[], map: Map<string, ExerciseDBItem>, now = new Date(), first = 0) {
  const from = weekStart(now, first).getTime();
  const out: Record<string, number> = {};
  history.forEach((w) => {
    if (new Date(w.date).getTime() < from) return;
    w.exercises.forEach((ex) => {
      const n = ex.sets.filter((s) => s.completed).length;
      if (!n) return;
      const { primary, secondary } = musclesOf(ex, map);
      primary.forEach((m) => (out[m] = (out[m] ?? 0) + n));
      secondary.forEach((m) => (out[m] = (out[m] ?? 0) + n / 2));
    });
  });
  return out;
}

/** Planned sets per muscle for a routine day (primary 1, secondary 0.5), and its main muscles. */
export function daySets(day: RoutineDay, map: Map<string, ExerciseDBItem>, setsDelta: number) {
  const all: Record<string, number> = {};
  const primary: Record<string, number> = {};
  day.exercises.forEach((pe) => {
    const db = map.get(pe.exerciseId);
    const sets = Math.max(1, (pe.targetSets || 3) + setsDelta);
    (db?.primaryMuscles ?? []).forEach((m) => {
      all[m] = (all[m] ?? 0) + sets;
      primary[m] = (primary[m] ?? 0) + sets;
    });
    (db?.secondaryMuscles ?? []).forEach((m) => {
      if (!db?.primaryMuscles.includes(m)) all[m] = (all[m] ?? 0) + sets / 2;
    });
  });
  return { all, primary };
}

/** Mon–Sun strip for this week: the workouts done each day. */
export function weekStrip(history: LoggedWorkout[], now = new Date(), first = 0) {
  const start = weekStart(now, first);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const done = history.filter((w) => daysBetween(new Date(w.date), date) === 0).map((w) => w.dayName);
    return {
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      date,
      done,
      isToday: daysBetween(date, now) === 0,
      isPast: daysBetween(date, now) > 0,
    };
  });
}

const e1rm = (w: number, r: number) => w * (1 + r / 30);

/** The last session of a routine day, with its best set and whether that set was a new best. */
export function lastTimeFor(day: RoutineDay, history: LoggedWorkout[], now = new Date()) {
  const idx = history.findIndex((w) => w.dayName === day.dayName);
  if (idx < 0) return null;
  const w = history[idx];
  let best: { name: string; weight: number; reps: number; exerciseId: string } | null = null;
  w.exercises.forEach((ex) =>
    ex.sets.filter((s) => s.completed && s.reps > 0).forEach((s) => {
      if (!best || e1rm(s.weight, s.reps) > e1rm(best.weight, best.reps)) best = { name: ex.exerciseName, weight: s.weight, reps: s.reps, exerciseId: ex.exerciseId };
    })
  );
  const b = best as { name: string; weight: number; reps: number; exerciseId: string } | null;
  const earlierTop = b
    ? Math.max(0, ...history.slice(idx + 1).flatMap((h) => h.exercises.filter((e) => e.exerciseId === b.exerciseId).flatMap((e) => e.sets.filter((s) => s.completed).map((s) => e1rm(s.weight, s.reps)))))
    : 0;
  return {
    workout: w,
    daysAgo: daysBetween(new Date(w.date), now),
    best: b,
    isNewBest: !!b && b.weight > 0 && earlierTop > 0 && e1rm(b.weight, b.reps) > earlierTop,
  };
}

/** Top of a rep range like "8-12", "8–12" or "10"; null for timed or open targets. */
const topReps = (target: string) => {
  const nums = target.match(/\d+/g);
  return nums && !/s|sec|min/i.test(target) ? Number(nums[nums.length - 1]) : null;
};

/**
 * Next target from the best set last time: reached the top of the rep range, add a small
 * step of weight; otherwise keep the weight and aim for one more rep.
 */
export function nextTarget(last: { weight: number; reps: number; seconds?: number } | null, targetReps: string, unit: WeightUnit) {
  if (!last) return null;
  const top = topReps(targetReps);
  const step = unit === "lbs" ? 5 : 2.5;
  const was = setText(last);
  // A timed movement: hold the planned time.
  if (last.seconds) return { was, to: targetReps, change: "Same", hold: true };
  if (top === null) return { was, to: last.weight > 0 ? `${last.weight} × ${targetReps}` : targetReps, change: "Same", hold: true };
  if (last.reps >= top) {
    return last.weight > 0
      ? { was, to: `${last.weight + step} × ${targetReps}`, change: `+${step}`, hold: false }
      : { was, to: `${last.reps + 2} reps`, change: "+2 reps", hold: false };
  }
  return { was, to: last.weight > 0 ? `${last.weight} × ${last.reps + 1}` : `${last.reps + 1} reps`, change: "+1 rep", hold: true };
}
