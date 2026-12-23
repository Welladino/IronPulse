/* Changing one week: move a day, swap two days, push the rest back, or skip a day, then check the new order for
 * recovery. Used by the Workout page's move pop-up (pages/workout/MoveSessionModal.tsx).
 *
 * Positions here are days from the week's first day (0–6), not weekdays: the pop-up turns them back. Everything on
 * a day that isn't trained yet moves as one, so a strength session and the stretching session on the same day stay
 * together. Sessions already trained this week never move. */
import type { ExerciseDBItem, RoutineDay } from "../types";

export type WeekAction = "move" | "swap" | "push" | "skip";
export type WeekSchedule = Record<string, number | "skip">;

/** The sessions on a day that can still move (not trained yet). */
export function dayGroup(schedule: WeekSchedule, done: Set<string>, at: number): string[] {
  return Object.keys(schedule).filter((id) => schedule[id] === at && !done.has(id));
}

/** The week after the change. `from` is where the day is now; `to` is where it goes (move) or which day it trades
 *  places with (swap). Push moves every day from `from` on a day later; what was on the last day has nowhere to go
 *  in this week, so it's skipped rather than piled onto another session (pushedOff lists it). */
export function changeWeek(schedule: WeekSchedule, done: Set<string>, from: number, action: WeekAction, to?: number): WeekSchedule {
  const next = { ...schedule };
  const group = dayGroup(schedule, done, from);
  if (action === "skip") for (const id of group) next[id] = "skip";
  else if (action === "move" && to !== undefined) for (const id of group) next[id] = to;
  else if (action === "swap" && to !== undefined) {
    for (const id of dayGroup(schedule, done, to)) next[id] = from;
    for (const id of group) next[id] = to;
  } else if (action === "push") {
    for (const [id, at] of Object.entries(schedule)) if (at !== "skip" && at >= from && !done.has(id)) next[id] = at >= 6 ? "skip" : at + 1;
  }
  return next;
}

/** Sessions a push skipped because they were already on the week's last day. */
export function pushedOff(before: WeekSchedule, after: WeekSchedule): string[] {
  return Object.keys(after).filter((id) => after[id] === "skip" && before[id] === 6);
}

// Small muscles and the core are trained often and recover fast: they don't count as "the same muscles".
const LIGHT = new Set(["abdominals", "forearms", "neck", "calves", "abductors", "adductors"]);
const HARD_KINDS = new Set(["strength", "powerlifting", "olympic weightlifting", "strongman", "plyometrics"]);

/** The big muscles a day trains hard: primary muscles of its main strength movements (not warm-ups, stretching or
 *  cardio). Empty for a stretching, mobility or easy cardio day. */
export function hardMuscles(day: RoutineDay, map: Map<string, ExerciseDBItem>): string[] {
  const out = new Set<string>();
  let lifts = 0;
  for (const pe of day.exercises) {
    if (pe.testId || (pe.section && pe.section !== "main")) continue;
    const ex = map.get(pe.exerciseId);
    if (!ex || !HARD_KINDS.has(ex.category)) continue;
    lifts++;
    for (const m of ex.primaryMuscles) if (!LIGHT.has(m)) out.add(m);
  }
  return lifts >= 2 ? [...out] : [];
}

export type WeekCheck = { ok: boolean; text: string };

/** Whether the new order is fine for recovery. Only problems the change makes are reported, never ones the plan
 *  already had. `muscles(id)` is hardMuscles for that session; `names` are the days' short names; `labels` the week's
 *  weekday names in order. */
export function checkWeek(
  before: WeekSchedule,
  after: WeekSchedule,
  muscles: (id: string) => string[],
  name: (id: string) => string,
  labels: string[],
): WeekCheck {
  const changed = new Set(Object.keys(after).filter((id) => after[id] !== before[id]));
  const on = (p: number) => Object.keys(after).filter((id) => after[id] === p);
  const hardOn = (p: number) => on(p).filter((id) => muscles(id).length > 0);
  const touched = (ids: string[]) => ids.some((id) => changed.has(id));

  for (let p = 0; p < 7; p++) {
    const hard = hardOn(p);
    if (hard.length > 1 && touched(hard)) return { ok: false, text: `Two strength sessions on ${labels[p]}. Fine if you have the time for both; otherwise pick a rest day.` };
  }
  for (let p = 0; p < 6; p++) {
    const a = hardOn(p), b = hardOn(p + 1);
    if (!a.length || !b.length || !touched([...a, ...b])) continue;
    const mb = new Set(b.flatMap(muscles));
    const same = [...new Set(a.flatMap(muscles))].filter((m) => mb.has(m));
    if (same.length) {
      return {
        ok: false,
        text: `${name(a[0])} on ${labels[p]}, then ${name(b[0])} on ${labels[p + 1]}: the same muscles (${same.slice(0, 3).join(", ")}) two days running. They recover better with a day in between. Pick another day, or go lighter on the second.`,
      };
    }
  }
  let run: string[] = [];
  for (let p = 0; p < 7; p++) {
    const hard = hardOn(p);
    run = hard.length ? [...run, ...hard] : [];
    if (hard.length && run.length >= 3 && touched(run) && (p === 6 || !hardOn(p + 1).length)) {
      const days = new Set(run.map((id) => after[id] as number)).size;
      if (days >= 3) return { ok: false, text: `${days} strength days in a row, ending ${labels[p]}. Doable, but the last one will feel harder.` };
    }
  }
  return { ok: true, text: "Looks fine: no big muscle group is trained hard two days running." };
}
