/* The Plan page's four steps (you, tracks, routine, calendar): which are done, next or out of date. */
import { PlanSetup, UserProfile } from "../types";

/* ---------- Step progress ---------- */

export type StepId = "you" | "tracks" | "routine" | "calendar";
export type StepState = "done" | "next" | "open" | "locked" | "stale";
export const STEP_ORDER: StepId[] = ["you", "tracks", "routine", "calendar"];

export const hasRoutine = (p: UserProfile) =>
  p.routineDays.length > 0 || Object.values(p.quarterPlan.phaseRoutines ?? {}).some((d) => d.length > 0);

/** Saved progress; a profile that had a routine before the steps existed counts as finished. */
export function planSetup(p: UserProfile): PlanSetup {
  return p.quarterPlan.setup ?? (hasRoutine(p) ? { you: true, tracks: true, calendar: true } : {});
}

export function stepStates(p: UserProfile): Record<StepId, StepState> {
  const s = planSetup(p);
  const done: Record<StepId, boolean> = { you: !!s.you, tracks: !!s.tracks, routine: hasRoutine(p), calendar: !!s.calendar };
  const unlocked: Record<StepId, boolean> = { you: true, tracks: done.you, routine: done.you && done.tracks, calendar: done.you && done.tracks && done.routine };
  const firstOpen = STEP_ORDER.find((id) => unlocked[id] && !done[id]);
  const out = {} as Record<StepId, StepState>;
  for (const id of STEP_ORDER) {
    if (!unlocked[id]) out[id] = "locked";
    else if (s.routineStale && (id === "routine" || id === "calendar") && done.routine) out[id] = "stale";
    else if (done[id]) out[id] = "done";
    else out[id] = id === firstOpen ? "next" : "open";
  }
  return out;
}

export function patchSetup(prev: UserProfile, patch: PlanSetup): UserProfile {
  return { ...prev, quarterPlan: { ...prev.quarterPlan, setup: { ...planSetup(prev), ...patch } } };
}
