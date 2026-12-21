/* The week the Workout page shows: which day lands on which weekday (after moves), what's done, what's up next,
   and each day's sets, minutes and muscles for the current phase. */
import type { ExerciseDBItem, QuarterPhase, RoutineDay, UserProfile } from "../../types";
import { WEEKDAYS, dayInWeek, doneInWeek, firstWeekday, scheduleForWeek, dayNumbers, dayOffset, todayWeekday, weekSessions, weekdaysFor } from "../../planning/weeks";
import { weekStart as planWeekStart } from "../../training/readiness";

/** "Day 2: Pull A" → "Pull A". */
export const stripDayPrefix = (name: string) => name.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "").trim() || name;

export function weekView({ profile, week, otherWeek, exerciseMap, activePhase }: {
  profile: UserProfile;
  week: number;
  /** A week other than the current one, picked from the calendar or the pager. */
  otherWeek: boolean;
  exerciseMap: Map<string, ExerciseDBItem>;
  activePhase: Pick<QuarterPhase, "setsDelta" | "restMultiplier">;
}) {
  const routineDays = weekSessions(profile.quarterPlan, profile.routineDays, week);

  const tallyDay = (day: RoutineDay) => {
    const primary: Record<string, number> = {};
    const secondary: Record<string, number> = {};
    day.exercises.forEach((pe) => {
      const db = exerciseMap.get(pe.exerciseId);
      const sets = Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta);
      (db?.primaryMuscles ?? []).forEach((m) => (primary[m] = (primary[m] ?? 0) + sets));
      (db?.secondaryMuscles ?? []).forEach((m) => (secondary[m] = (secondary[m] ?? 0) + sets));
    });
    Object.keys(primary).forEach((m) => delete secondary[m]);
    return { primary, secondary };
  };

  const daySets = (day: RoutineDay) =>
    day.exercises.reduce((acc, pe) => acc + Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta), 0);

  const dayMinutes = (day: RoutineDay) =>
    Math.max(
      10,
      Math.round(
        day.exercises.reduce((acc, pe) => {
          if (pe.testId) return acc + 240; // about 4 minutes a test, with warm-up sets for the lifts
          const sets = Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta);
          return acc + sets * (40 + (pe.restSeconds || 90) * activePhase.restMultiplier);
        }, 0) / 60
      )
    );

  const lastDone = (day: RoutineDay) => {
    const w = profile.workoutHistory.find((h) => h.dayName === day.dayName);
    if (!w) return "Not done yet";
    const days = Math.floor((Date.now() - new Date(w.date).getTime()) / 86_400_000);
    return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
  };

  // Where each day lands this week, after any moves, and what's already done this week.
  const baseWeekdays = weekdaysFor(profile.quarterPlan, routineDays);
  const schedule = scheduleForWeek(profile.quarterPlan, routineDays, week);
  const today = todayWeekday();
  // The week runs from the start date's weekday (Friday to Thursday for a Friday start).
  const first = firstWeekday(profile.quarterPlan);
  const pos = (wd: number) => dayInWeek(first, wd);
  const weekStart = planWeekStart(new Date(), first).getTime();
  // Done: logged as this week of the quarter, or (this week only) done since the week started.
  const doneIds = new Set(
    routineDays.filter((d) => doneInWeek(profile.workoutHistory, week, d.dayName, profile.quarterPlan.startedAt)
      || (!otherWeek && profile.workoutHistory.some((h) => h.dayName === d.dayName && new Date(h.date).getTime() >= weekStart))).map((d) => d.id),
  );
  const whenOf = (day: RoutineDay): { text: string; tone: "today" | "moved" | "" } => {
    const at = schedule[day.id];
    if (at === "skip") return { text: "Skipped this week", tone: "moved" };
    if (at === undefined) return { text: "", tone: "" };
    const moved = at !== baseWeekdays[day.id];
    if (otherWeek) return { text: moved ? `Moved to ${WEEKDAYS[at]}` : WEEKDAYS[at], tone: moved ? "moved" : "" };
    const label = at === today ? `Today · ${WEEKDAYS[at]}` : pos(at) === pos(today) + 1 ? `Tomorrow · ${WEEKDAYS[at]}` : WEEKDAYS[at];
    return { text: moved ? `Moved to ${label}` : label, tone: at === today ? "today" : moved ? "moved" : "" };
  };
  const orderedDays = [...routineDays].sort((a, b) => {
    const x = schedule[a.id], y = schedule[b.id];
    return (x === "skip" ? 99 : x === undefined ? 50 : pos(x)) - (y === "skip" ? 99 : y === undefined ? 50 : pos(y));
  });
  const upNextId = (() => {
    if (routineDays.length === 0) return "free";
    const todays = orderedDays.find((d) => schedule[d.id] === today && !doneIds.has(d.id));
    if (todays) return todays.id;
    const recent = profile.workoutHistory.find((h) => routineDays.some((d) => d.dayName === h.dayName));
    if (!recent) return routineDays[0].id;
    const idx = routineDays.findIndex((d) => d.dayName === recent.dayName);
    return routineDays[(idx + 1) % routineDays.length].id;
  })();

  // Numbered by training day across the quarter (D1 … D36); sessions on the same day share a number.
  const numbers = dayNumbers(profile.quarterPlan, routineDays, dayOffset(profile.quarterPlan, profile.routineDays, week));
  const dayKey = (day: RoutineDay) => `D${numbers[day.id]}`;
  const weekPlan: string[][] = WEEKDAYS.map((_, i) => [...new Set(routineDays.filter((d) => schedule[d.id] === i).map(dayKey))]);

  return { routineDays, tallyDay, daySets, dayMinutes, lastDone, baseWeekdays, schedule, today, first, doneIds, whenOf, orderedDays, upNextId, dayKey, weekPlan };
}
