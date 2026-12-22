/* The sessions the Watch shortcut can start: this week's and next week's days still to do, from today on, with
 * each set's planned weight and reps worked out exactly as the Workout page would (sessionFromDay). Saved in the
 * profile as watchPlan, so it reaches the user's sheet on the next sync; the script (watch_ in Code.gs) reads it. */
import type { ExerciseDBItem, UserProfile, WatchPlan, WatchPlanSession } from "../types";
import { getPhaseForWeek } from "../data/storage";
import { dateInWeek, dayNumbers, dayOffset, doneInWeek, isoDate, scheduleForWeek, weekSessions } from "../planning/weeks";
import { sessionFromDay } from "../pages/workout/sessionEdits";

/** At most this many sessions, so the profile stays small. */
const MAX_SESSIONS = 14;

export function buildWatchPlan(profile: UserProfile, exerciseMap: Map<string, ExerciseDBItem>, now = new Date()): WatchPlan {
  const qp = profile.quarterPlan;
  const sessions: WatchPlanSession[] = [];
  if (!qp.startDate || !exerciseMap.size) return { v: 1, sessions };
  const today = isoDate(now);
  const last = Math.max(...qp.phases.map((p) => p.endWeek), qp.currentWeek);
  for (const week of [qp.currentWeek, qp.currentWeek + 1]) {
    if (week < 1 || week > last) continue;
    const days = weekSessions(qp, profile.routineDays, week);
    const schedule = scheduleForWeek(qp, days, week);
    const numbers = dayNumbers(qp, days, dayOffset(qp, profile.routineDays, week));
    const phase = getPhaseForWeek(qp, week);
    for (const day of days) {
      const at = schedule[day.id];
      if (typeof at !== "number" || !day.exercises.length) continue;
      const date = isoDate(dateInWeek(qp.startDate, week, at));
      if (date < today || doneInWeek(profile.workoutHistory, week, day.dayName, qp.startedAt)) continue;
      const s = sessionFromDay(day, { exerciseMap, phase, week, history: profile.workoutHistory });
      // Tests record a result, not sets: they stay on the phone.
      const ex = s.exercises.filter((e) => !e.testId).map((e) => ({
        id: e.exerciseId,
        name: e.exerciseName,
        block: e.block,
        muscles: e.primaryMuscles,
        equipment: e.equipment,
        rest: e.restSeconds,
        change: e.transitionRestSeconds,
        ...(e.timed ? { timed: true } : {}),
        sets: e.sets.map((t) => [t.weight || 0, t.reps || 0, t.seconds || 0] as [number, number, number]),
      }));
      if (!ex.length) continue;
      const minutes = Math.max(10, Math.round(ex.reduce((a, e) => a + e.sets.length * (40 + (e.rest || 90)), 0) / 60));
      sessions.push({ id: `${day.id}:${week}`, dayId: day.id, key: `D${numbers[day.id]}`, name: day.dayName, week, date, weekday: at, minutes, ex });
    }
  }
  sessions.sort((a, b) => a.date.localeCompare(b.date));
  return { v: 1, sessions: sessions.slice(0, MAX_SESSIONS) };
}

/** The same plan, so saving it again would change nothing. */
export const samePlan = (a: WatchPlan | undefined, b: WatchPlan) => !!a && JSON.stringify(a) === JSON.stringify(b);
