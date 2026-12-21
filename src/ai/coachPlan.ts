/* What the coach knows about the built plan: today, this week's sessions with their days and dates (after moves,
 * with what's done), and every week of the 12 with its phase and exercises (each phase's days, with that week's
 * rotation or the week's own version). Plain text for the coach prompt, capped in size. */
import type { UserProfile } from "../types";
import { getPhaseForWeek } from "../data/storage";
import { WEEKDAYS, dateInWeek, dayInWeek, doneInWeek, firstWeekday, scheduleForWeek, shortDate, todayWeekday, weekSessions, weekStartDate } from "../planning/weeks";

const MAX = 14_000;

export function coachPlanText(p: UserProfile, now = new Date()): string {
  const qp = p.quarterPlan;
  if (!p.routineDays.length && !Object.keys(qp.phaseRoutines ?? {}).length) return "No routine built yet.";
  const week = qp.currentWeek;
  const first = firstWeekday(qp);
  const lines: string[] = [];
  const name = (d: { dayName: string }) => d.dayName.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "").trim() || d.dayName;

  lines.push(`Today: ${WEEKDAYS[todayWeekday(now)]} ${shortDate(now)}.`);
  if (qp.startDate) {
    const end = weekStartDate(qp.startDate, 12);
    end.setDate(end.getDate() + 6);
    lines.push(`Week 1 started ${shortDate(weekStartDate(qp.startDate, 1))}; each week runs ${WEEKDAYS[first]} to ${WEEKDAYS[(first + 6) % 7]}; week 12 ends ${shortDate(end)}.`);
  } else lines.push("No start date set yet.");

  // This week, in the order it runs.
  const days = weekSessions(qp, p.routineDays, week);
  const sched = scheduleForWeek(qp, days, week);
  const placed = days
    .map((d) => ({ d, at: sched[d.id] }))
    .sort((a, b) => (a.at === "skip" || a.at === undefined ? 99 : dayInWeek(first, a.at)) - (b.at === "skip" || b.at === undefined ? 99 : dayInWeek(first, b.at)));
  lines.push("", `THIS WEEK (week ${week}, ${getPhaseForWeek(qp, week).name}):`);
  for (const { d, at } of placed) {
    const when = at === "skip" ? "skipped this week" : at === undefined ? "no day set" : `${WEEKDAYS[at]}${qp.startDate ? ` ${shortDate(dateInWeek(qp.startDate, week, at))}` : ""}`;
    const done = doneInWeek(p.workoutHistory, week, d.dayName, qp.startedAt) ? " — DONE" : "";
    const ex = d.exercises.map((e) => `${e.exerciseName} ${e.targetSets}x${e.targetReps}`).join(", ");
    lines.push(`- ${name(d)} (${when})${done}: ${ex || "no exercises"}`);
  }

  // All 12 weeks, exercise names only; weeks with the same sessions as the week before are folded together.
  lines.push("", "THE 12 WEEKS (each session's weekday, name and exercises; sets and reps as above unless the phase changes them):");
  let prev = "";
  let from = 1;
  const flush = (to: number) => { if (prev) lines.push(`- ${from === to ? `Week ${from}` : `Weeks ${from}–${to}`}${prev}`); };
  for (let w = 1; w <= 12; w++) {
    const ph = getPhaseForWeek(qp, w);
    const body = ` (${ph.name}${ph.splitName ? `, ${ph.splitName}` : ""}; ${ph.intensityGuidance}): ` +
      (() => {
        const ds = weekSessions(qp, p.routineDays, w);
        const at = scheduleForWeek(qp, ds, w);
        return ds
          .map((d) => ({ d, a: at[d.id] }))
          .sort((x, y) => (typeof x.a === "number" ? dayInWeek(first, x.a) : 99) - (typeof y.a === "number" ? dayInWeek(first, y.a) : 99))
          .map(({ d, a }) => `${typeof a === "number" ? `${WEEKDAYS[a]} ` : a === "skip" ? "(skipped) " : ""}${name(d)} = ${d.exercises.map((e) => e.exerciseName).join(", ")}`)
          .join(" | ");
      })();
    if (body !== prev) { flush(w - 1); prev = body; from = w; }
  }
  flush(12);

  const text = lines.join("\n");
  return text.length > MAX ? `${text.slice(0, MAX)}\n… (cut short)` : text;
}
