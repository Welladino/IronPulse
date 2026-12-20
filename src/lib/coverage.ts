/* Muscle focus and coverage: which muscles the athlete wants more work for, how much each muscle gets in a week of
 * the plan (direct sets count in full, indirect ones half, stabiliser work is tracked on its own), where the plan
 * falls short, and days that load the same muscles back to back. Counts every track, so strength, cardio, rehab and
 * yoga days are judged together. Muscle detail comes from lib/muscles.ts. */
import type { ExerciseDBItem, MuscleFocus, RoutineDay, UserProfile } from "../types";
import { MUSCLES, STABILITY_MUSCLES, isMuscle, muscleLabel, muscleRegion, muscleUse, type Muscle } from "./muscles";

export const DEFAULT_FOCUS: MuscleFocus = { emphasis: "balanced", muscles: [], stability: true };

/** The saved focus, with defaults and unknown muscles left out. */
export function focusOf(p: Pick<UserProfile, "muscleFocus">): MuscleFocus {
  const f = { ...DEFAULT_FOCUS, ...(p.muscleFocus ?? {}) };
  return { ...f, muscles: (f.muscles ?? []).filter(isMuscle) };
}

/** The muscles every plan should train: the big ones, plus abs. */
export const MAIN_MUSCLES: Muscle[] = ["chest", "side-delts", "rear-delts", "upper-back", "lats", "biceps", "triceps", "abs", "glutes", "quads", "hamstrings", "calves"];

/** Muscles that get extra work: the picked ones, plus the main muscles of the half chosen for upper or lower. */
export function priorityMuscles(f: MuscleFocus): Muscle[] {
  const picked = f.muscles.filter(isMuscle);
  const half = f.emphasis === "upper" || f.emphasis === "lower" ? MAIN_MUSCLES.filter((m) => muscleRegion(m) === f.emphasis) : [];
  return [...new Set([...half, ...picked])];
}

/** A short description of the focus, for cards and the AI. */
export function focusSummary(f: MuscleFocus): string {
  const picked = f.muscles.filter(isMuscle).map(muscleLabel);
  const head = f.emphasis === "upper" ? "Upper body first" : f.emphasis === "lower" ? "Lower body first" : f.emphasis === "custom" ? "Your muscles" : "Balanced";
  return [head, picked.length ? picked.join(", ") : "", f.stability ? "stability work" : ""].filter(Boolean).join(" · ");
}

/* ---------- Coverage ---------- */

export interface MuscleLoad {
  /** Sets where it is the target. */
  direct: number;
  /** Sets where it helps. */
  indirect: number;
  /** Sets where it holds a joint steady. */
  stability: number;
}

const PREP = ["mobility", "stretch", "smr", "yoga"];

/** Direct sets plus half the indirect ones: the usual way to count weekly volume. */
export const effectiveSets = (l: MuscleLoad) => l.direct + l.indirect / 2;

const empty = (): Record<Muscle, MuscleLoad> =>
  Object.fromEntries(MUSCLES.map((m) => [m.id, { direct: 0, indirect: 0, stability: 0 }])) as Record<Muscle, MuscleLoad>;

/** Sets per muscle for the given days (one week of a phase). Warm-up stretches, yoga poses and tests don't count. */
export function weeklyLoad(days: RoutineDay[], exerciseMap: Map<string, ExerciseDBItem>): Record<Muscle, MuscleLoad> {
  const out = empty();
  for (const d of days) {
    for (const e of d.exercises) {
      const ex = exerciseMap.get(e.exerciseId);
      if (!ex || e.testId) continue;
      const use = muscleUse(ex);
      if (PREP.includes(use.pattern)) continue;
      const sets = Math.max(1, e.targetSets || 1);
      use.direct.forEach((m) => (out[m].direct += sets));
      use.indirect.forEach((m) => (out[m].indirect += sets));
      use.stabilisers.forEach((m) => (out[m].stability += sets));
    }
  }
  return out;
}

export interface CoverageGap {
  muscle: Muscle;
  /** Effective sets a week now. */
  have: number;
  /** Effective sets a week the plan aims for. */
  want: number;
  kind: "priority" | "main" | "stability";
}

/** Weekly targets in effective sets: extra work for priorities, a working minimum for the rest, and a little for the
 *  stabilising muscles (or plenty of single-leg and pressing work that holds them steady). */
export const TARGETS = { priority: 10, main: 6, maintain: 4, stability: 2, stabilityBySteadying: 6 };

/** Muscles below their weekly target. */
export function coverageGaps(load: Record<Muscle, MuscleLoad>, f: MuscleFocus): CoverageGap[] {
  const prio = new Set(priorityMuscles(f));
  const gaps: CoverageGap[] = [];
  for (const m of new Set<Muscle>([...MAIN_MUSCLES, ...prio])) {
    const other = (f.emphasis === "upper" || f.emphasis === "lower") && muscleRegion(m) !== f.emphasis && muscleRegion(m) !== "core";
    const want = prio.has(m) ? TARGETS.priority : other ? TARGETS.maintain : TARGETS.main;
    const have = effectiveSets(load[m]);
    if (have < want) gaps.push({ muscle: m, have, want, kind: prio.has(m) ? "priority" : "main" });
  }
  if (f.stability) {
    for (const m of STABILITY_MUSCLES) {
      if (prio.has(m)) continue;
      const l = load[m];
      if (effectiveSets(l) < TARGETS.stability && l.stability < TARGETS.stabilityBySteadying) gaps.push({ muscle: m, have: effectiveSets(l), want: TARGETS.stability, kind: "stability" });
    }
  }
  return gaps;
}

/* ---------- Workload across days ---------- */

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface Clash {
  days: [number, number];
  muscles: Muscle[];
}

/** Hard work for the same muscles on back-to-back days: 4 or more direct sets of a main muscle on both. */
export function backToBack(days: RoutineDay[], exerciseMap: Map<string, ExerciseDBItem>): Clash[] {
  const byDay = new Map<number, Record<Muscle, MuscleLoad>>();
  // Sessions on the same weekday count together.
  const sameDay = new Map<number, RoutineDay[]>();
  for (const d of days) if (d.weekday !== undefined) sameDay.set(d.weekday, [...(sameDay.get(d.weekday) ?? []), d]);
  for (const [wd, list] of sameDay) byDay.set(wd, weeklyLoad(list, exerciseMap));
  const out: Clash[] = [];
  for (const [wd, load] of byDay) {
    const next = byDay.get((wd + 1) % 7);
    if (!next) continue;
    const muscles = MAIN_MUSCLES.filter((m) => load[m].direct >= 4 && next[m].direct >= 4);
    if (muscles.length) out.push({ days: [wd, (wd + 1) % 7], muscles });
  }
  return out.sort((a, b) => a.days[0] - b.days[0]);
}

export const clashText = (c: Clash) => `${c.muscles.map(muscleLabel).join(", ")} hard on ${WD[c.days[0]]} and ${WD[c.days[1]]}`;
