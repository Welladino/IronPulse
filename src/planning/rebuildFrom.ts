/* "From your next session on": a rebuild that leaves what's done alone. Finished weeks keep the days they were trained
 * with, this week keeps the sessions already logged, and the current phase and every phase after it get the new days.
 * A week with its own version keeps its hand edits when the rebuild keeps them. Used after something changes
 * mid-quarter, like a new injury. */
import type { RoutineDay, UserProfile } from "../types";
import type { QuarterPlanConfig } from "../types";
import { doneInWeek, keepHandEdits, routineForWeek } from "./weeks";

/** The phase the current week falls in, as an index into `phases` (0 when none matches). */
export function currentPhaseIndex(qp: Pick<QuarterPlanConfig, "phases" | "currentWeek">): number {
  return Math.max(0, qp.phases.findIndex((ph) => qp.currentWeek >= ph.startWeek && qp.currentWeek <= ph.endWeek));
}

/** The same session in another version of the week: same weekday and track, else the same place in the list. */
function sameSession(days: RoutineDay[], d: RoutineDay, i: number): number {
  const at = days.findIndex((x) => x.weekday !== undefined && x.weekday === d.weekday && (x.track ?? "") === (d.track ?? ""));
  return at >= 0 ? at : i < days.length ? i : -1;
}

/**
 * The plan with new days from the current phase on. `phases` are the phases the rebuild used (synced with Tracks);
 * `fresh(i)` gives the AI's days for phase i, asked for only from the current phase on.
 */
export function rebuildFromNextSession(prev: UserProfile, phases: QuarterPlanConfig["phases"], fresh: (i: number) => RoutineDay[], keep: boolean): UserProfile {
  const qp = prev.quarterPlan;
  const week = qp.currentWeek;
  const from = currentPhaseIndex({ phases, currentWeek: week });
  const since = qp.startedAt;
  const history = prev.workoutHistory ?? [];

  // Finished weeks of the current phase would read the phase's new days: keep each as it was trained.
  const weekRoutines: Record<string, RoutineDay[]> = {};
  for (const [k, v] of Object.entries(qp.weekRoutines ?? {})) if (Number(k) < week) weekRoutines[k] = v;
  for (let w = phases[from].startWeek; w < week; w++) {
    if (!weekRoutines[String(w)]) weekRoutines[String(w)] = routineForWeek(qp, prev.routineDays, w);
  }

  const phaseRoutines = { ...(qp.phaseRoutines ?? {}) };
  phases.forEach((ph, i) => {
    if (i < from) return;
    const days = fresh(i);
    if (!days.length) return;
    const before = phaseRoutines[ph.id] ?? (i === 0 ? prev.routineDays : []);
    phaseRoutines[ph.id] = keep && before.length ? keepHandEdits(before, days) : days;
  });

  // This week and later weeks with their own version (a week edited on its own, or imported): with "keep", each
  // gets the new days of its phase plus its own hand edits, so those edits aren't lost; without, it follows its phase.
  const phaseOf = (w: number) => phases.find((ph) => w >= ph.startWeek && w <= ph.endWeek);
  const newDaysFor = (w: number) => {
    const ph = phaseOf(w);
    return ph ? phaseRoutines[ph.id] ?? [] : [];
  };
  if (keep) {
    for (const [k, own] of Object.entries(qp.weekRoutines ?? {})) {
      const w = Number(k);
      if (w < week || !own.length || !own.some((d) => d.exercises.some((e) => e.byHand))) continue;
      const days = newDaysFor(w);
      if (days.length) weekRoutines[k] = keepHandEdits(own, days);
    }
  }

  // This week: sessions already logged stay as they were, the rest are new.
  const thisWeek = routineForWeek(qp, prev.routineDays, week);
  const done = thisWeek.filter((d) => doneInWeek(history, week, d.dayName, since));
  if (done.length) {
    const next = [...(weekRoutines[String(week)] ?? phaseRoutines[phases[from].id] ?? [])];
    for (const d of done) {
      const at = sameSession(next, d, thisWeek.indexOf(d));
      if (at >= 0) next[at] = d;
      else next.push(d);
    }
    weekRoutines[String(week)] = next;
  }

  const routineDays = from === 0 ? phaseRoutines[phases[0].id] ?? prev.routineDays : prev.routineDays;
  return { ...prev, routineDays, quarterPlan: { ...qp, phases, phaseRoutines, weekRoutines } };
}
