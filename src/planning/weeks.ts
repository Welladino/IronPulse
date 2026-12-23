/* What's on each week and day: a week's routine and rotation, day numbers, dates, "Can't train today" moves, and resets. */
import { classifyExerciseBlock, getDefaultRestForBlock } from "../catalogue/blocks";
import { uid } from "../data/storage";
import { ExerciseDBItem, FitnessGoal, PlannedExercise, QuarterPlanConfig, RoutineDay, UserProfile } from "../types";
import { applyRotation } from "./rotation";
import { isTestDay, withTestDay } from "./testDays";
import { SPREAD, weeklySessions } from "./schedule";

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const dayList = (days: number[]) => days.map((d) => WEEKDAYS[d]).join(", ");

/* ---------- Routine data ---------- */

/** The routine for a week: a week's own version, else its phase's days with that week's rotation (planning/rotation.ts),
 *  else the base days. */
export function routineForWeek(qp: QuarterPlanConfig, base: RoutineDay[], week: number): RoutineDay[] {
  const own = qp.weekRoutines?.[String(week)];
  if (own && own.length) return own;
  const phase = qp.phases.find((p) => week >= p.startWeek && week <= p.endWeek);
  const byPhase = phase ? qp.phaseRoutines?.[phase.id] : undefined;
  return byPhase && byPhase.length ? applyRotation(qp.rotation, byPhase, week) : base;
}

/**
 * Training days are numbered across the quarter: 3 days a week gives D1–D3 in week 1 and D34–D36 in week 12.
 * Sessions planned on the same weekday (strength, cardio and stretching on Monday) share one number. This is how many
 * training days come before the given week.
 */
export function dayOffset(qp: QuarterPlanConfig, base: RoutineDay[], week: number): number {
  let n = 0;
  for (let w = 1; w < week; w++) n += new Set(Object.values(weekdaysFor(qp, weekSessions(qp, base, w)))).size;
  return n;
}

/** Each session's day number within a week (plus `offset`): sessions on the same planned weekday share it, and
 *  days count in the plan's week order. */
export function dayNumbers(qp: QuarterPlanConfig, days: RoutineDay[], offset = 0): Record<string, number> {
  const wd = weekdaysFor(qp, days);
  const first = firstWeekday(qp);
  const order = [...new Set(days.map((d) => wd[d.id]))].sort((a, b) => dayInWeek(first, a) - dayInWeek(first, b));
  return Object.fromEntries(days.map((d) => [d.id, offset + order.indexOf(wd[d.id]) + 1]));
}

/** What's trained in a week: its routine days plus the test day on a test week. For showing and doing, not editing. */
/** True when a workout for this day was logged as this week of the quarter, in this round of 12 weeks
 *  (on or after `since`, the plan's `startedAt`, when it has one). */
export function doneInWeek(history: { dayName: string; weekNumber?: number; date: string }[], week: number, dayName: string, since?: string): boolean {
  return history.some((h) => h.weekNumber === week && h.dayName === dayName && (!since || h.date.slice(0, 10) >= since));
}

/** Start from scratch: the logged workouts, session in progress, test day results and everything built from the
 *  tracks (routine days, each phase's and week's days, rotation, calendar, moves, planned test days) go. The
 *  Profile answers, tracks, progression and phases stay, so the routine can be built again straight away. */
export function clearTraining(p: UserProfile): UserProfile {
  const { summary: _s, startDate: _d, startedAt: _a, dayWeekdays: _w, weekRoutines: _r, phaseRoutines: _p, weekMoves: _m, rotation: _o, ...qp } = p.quarterPlan;
  return {
    ...p,
    workoutHistory: [],
    activeSession: null,
    testDays: [],
    routineDays: [],
    quarterPlan: {
      ...qp,
      currentWeek: 1,
      setup: { ...qp.setup, calendar: false, routineStale: false },
      testing: qp.testing ? { ...qp.testing, days: undefined } : undefined,
    },
  };
}

/** Start the 12 weeks again at week 1, from the latest day the weeks start on (the old start date's weekday, so a
 *  Friday-to-Thursday plan stays one). One-week moves and own-week routines belong to the old round, so they go;
 *  the routine, tracks, phases and workout history stay. */
export function restartQuarter(p: UserProfile, now = new Date()): UserProfile {
  const first = new Date(now);
  first.setHours(0, 0, 0, 0);
  first.setDate(first.getDate() - dayInWeek(firstWeekday(p.quarterPlan), todayWeekday(first)));
  const start = isoDate(first);
  return { ...p, quarterPlan: { ...p.quarterPlan, startDate: start, startedAt: start, currentWeek: 1, weekMoves: {}, weekRoutines: {} } };
}

export function weekSessions(qp: QuarterPlanConfig, base: RoutineDay[], week: number): RoutineDay[] {
  const days = routineForWeek(qp, base, week);
  return withTestDay(qp, days, weekdaysFor(qp, days), week);
}

export function weeksWithOwnRoutine(qp: QuarterPlanConfig): number[] {
  return Object.entries(qp.weekRoutines ?? {}).filter(([, d]) => d.length).map(([w]) => Number(w)).sort((a, b) => a - b);
}

/** Sensible sets, reps and rest for a movement added by hand. */
export function plannedFromExercise(ex: ExerciseDBItem, goals: FitnessGoal[], byHand = true): PlannedExercise {
  const block = classifyExerciseBlock(ex);
  const rest = getDefaultRestForBlock(block, goals);
  const gentle = block === "Flexibility" || block === "Rehab & Mobility";
  const heavy = goals.includes("Strength") && block === "Compound";
  return {
    uid: uid("px"),
    exerciseId: ex.id,
    exerciseName: ex.name,
    block,
    targetSets: gentle ? 2 : heavy ? 4 : 3,
    targetReps: gentle ? "2x (6s contract + 20s stretch)" : block === "Stamina & Cardio" ? "45s / 15 reps" : heavy ? "5-6" : "8-12",
    restSeconds: rest.restSeconds,
    transitionRestSeconds: rest.transitionRestSeconds,
    byHand,
  };
}

/** Empty days to fill by hand, one per session. */
export function blankDays(p: UserProfile): RoutineDay[] {
  const sessions = weeklySessions(p.quarterPlan.tracks ?? []);
  if (!sessions.length) return [0, 2, 4].map((wd, i) => ({ id: uid("day"), dayName: `Day ${i + 1}`, focus: "", exercises: [], weekday: wd }));
  const shared = (wd: number) => sessions.filter((s) => s.weekday === wd).length > 1;
  return sessions.map((s) => ({
    id: uid("day"), dayName: shared(s.weekday) ? `${WEEKDAYS[s.weekday]} · ${s.track.name}` : s.track.name, focus: "", exercises: [], weekday: s.weekday, track: s.track.name,
  }));
}

/** The old day that is the same session as a new one: same weekday and track, else the same place in the list if
 *  it's for the same track. -1 when there's none, so an edit never lands in another track's session. */
function matchingDay(oldDays: RoutineDay[], d: RoutineDay, i: number, used: Set<number>): number {
  const track = (x: RoutineDay) => x.track ?? "";
  const at = oldDays.findIndex((x, k) => !used.has(k) && x.weekday !== undefined && x.weekday === d.weekday && track(x) === track(d));
  if (at >= 0) return at;
  const same = oldDays[i];
  return same && !used.has(i) && track(same) === track(d) && (same.weekday === undefined || d.weekday === undefined || same.weekday === d.weekday) ? i : -1;
}

/** Carry movements added or swapped by hand into the same session in the new days (planning/rebuildFrom.ts, Plan page). */
export function keepHandEdits(oldDays: RoutineDay[], newDays: RoutineDay[]): RoutineDay[] {
  const used = new Set<number>();
  return newDays.map((d, i) => {
    const k = matchingDay(oldDays, d, i, used);
    if (k < 0) return d;
    used.add(k);
    const kept = oldDays[k].exercises.filter((e) => e.byHand && !d.exercises.some((n) => n.exerciseId === e.exerciseId));
    return kept.length ? { ...d, exercises: [...d.exercises, ...kept] } : d;
  });
}

/* ---------- Calendar and this week ---------- */

/** Weekday for each day: its own, else spread across the week. */
export function weekdaysFor(qp: QuarterPlanConfig, days: RoutineDay[]): Record<string, number> {
  // The test day has its own weekday and doesn't count when spreading the others.
  const plain = days.filter((d) => !isTestDay(d));
  const spread = SPREAD[Math.min(7, Math.max(1, plain.length))] ?? SPREAD[3];
  const out: Record<string, number> = {};
  plain.forEach((d, i) => { out[d.id] = d.weekday ?? qp.dayWeekdays?.[d.id] ?? spread[i % spread.length]; });
  days.filter(isTestDay).forEach((d) => { out[d.id] = d.weekday ?? 0; });
  return out;
}

/** Where each day lands in a given week, after any "Can't train today" changes. */
export function scheduleForWeek(qp: QuarterPlanConfig, days: RoutineDay[], week: number): Record<string, number | "skip"> {
  const base = weekdaysFor(qp, days);
  const moves = qp.weekMoves?.[String(week)] ?? {};
  const out: Record<string, number | "skip"> = {};
  for (const d of days) out[d.id] = moves[d.id] ?? base[d.id];
  return out;
}

export type MoveOption = "tomorrow" | "push" | "pick" | "skip";

/** The week's new schedule for a "Can't train today" choice. `from` is the weekday being missed. */
export function applyMove(schedule: Record<string, number | "skip">, dayId: string, from: number, option: MoveOption, to?: number, first = 0): Record<string, number | "skip"> {
  // Moves stay inside the week, which runs from `first` (its first weekday) for 7 days.
  const pos = (wd: number) => dayInWeek(first, wd);
  const later = (wd: number) => (first + Math.min(6, pos(wd) + 1)) % 7;
  const next = { ...schedule };
  if (option === "skip") next[dayId] = "skip";
  else if (option === "tomorrow") next[dayId] = later(from);
  else if (option === "pick" && to !== undefined) next[dayId] = to;
  else if (option === "push") {
    for (const [id, wd] of Object.entries(schedule)) if (wd !== "skip" && pos(wd) >= pos(from)) next[id] = later(wd);
  }
  return next;
}

export function nextMonday(from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return isoDate(d);
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The first day of a week of the plan. Weeks start on the start date's weekday, whatever it is:
 *  a plan starting on Friday runs Friday to Thursday. */
export function weekStartDate(startDate: string, week: number): Date {
  const [y, m, d] = startDate.split("-").map(Number);
  const out = new Date(y, (m || 1) - 1, d || 1);
  out.setDate(out.getDate() + (week - 1) * 7);
  return out;
}

/* Weekdays stay real everywhere (0 = Mon … 6 = Sun: a day "on Mon" is on a Monday). Only the order of a
   week changes: it starts on the start date's weekday. */

/** The weekday a plan's weeks start on: the start date's (Monday when there's none yet). */
export function firstWeekday(qp: { startDate?: string }): number {
  return qp.startDate ? todayWeekday(weekStartDate(qp.startDate, 1)) : 0;
}

/** The weekdays in the order a week runs, e.g. [4, 5, 6, 0, 1, 2, 3] for Friday to Thursday. */
export const weekOrder = (first: number) => Array.from({ length: 7 }, (_, i) => (first + i) % 7);

/** How many days after the week's first day a weekday falls (0–6). */
export const dayInWeek = (first: number, weekday: number) => (((weekday - first) % 7) + 7) % 7;

/** The date of a weekday in a week of the plan. */
export function dateInWeek(startDate: string, week: number, weekday: number): Date {
  const d = weekStartDate(startDate, week);
  d.setDate(d.getDate() + dayInWeek(todayWeekday(d), weekday));
  return d;
}

/** Today as 0 = Monday … 6 = Sunday. */
export const todayWeekday = (d = new Date()) => (d.getDay() + 6) % 7;

export const shortDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

/* ---------- Session summaries ---------- */

/** Seconds of work in one set: a time ("60s", "30s hold", "2x (6s contract + 20s stretch)") or reps at about 3 s each,
 *  doubled for "/side". */
function setSeconds(reps: string): number {
  const times = [...reps.matchAll(/(\d+)\s*s\b/gi)].map((m) => Number(m[1]));
  const each = Number(/^\s*(\d+)\s*x\b/i.exec(reps)?.[1] ?? 1);
  if (times.length) return times.reduce((a, b) => a + b, 0) * each;
  const nums = [...reps.matchAll(/\d+/g)].map((m) => Number(m[0]));
  const count = nums.length ? nums.slice(0, 2).reduce((a, b) => a + b, 0) / Math.min(2, nums.length) : 10;
  return count * 3 * (/side|each/i.test(reps) ? 2 : 1);
}

/** About how long a session takes, in minutes rounded to 5: each set's work and rest, and the move to the next exercise. */
export function sessionMinutes(day: RoutineDay, setsDelta = 0): number {
  const secs = day.exercises.reduce((sum, e) => {
    const sets = Math.max(1, (e.targetSets || 1) + setsDelta);
    return sum + sets * setSeconds(e.targetReps || "") + (sets - 1) * (e.restSeconds || 0) + (e.transitionRestSeconds || 0);
  }, 0);
  return Math.max(5, Math.round(secs / 300) * 5);
}

/** A session's name without its day number, weekday and track: "Mon · Strength — Push (Chest)" becomes "Push (Chest)". */
export function shortDayName(name: string): string {
  const plain = name.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "").replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*·\s*/i, "").trim();
  const parts = plain.split(/\s+[—–]\s+/);
  return (parts.length > 1 ? parts.slice(1).join(" — ") : plain) || name;
}
