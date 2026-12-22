/* Muscle focus and coverage: which muscles the athlete wants more work for, how much each muscle gets in a week of
 * the plan (direct sets count in full, indirect ones half, stabiliser work is tracked on its own), where the plan
 * falls short, and days that load the same muscles back to back. Counts every track, so strength, cardio, rehab and
 * stretching days are judged together. Muscle detail comes from catalogue/muscles.ts. */
import type { ExerciseDBItem, MuscleFocus, RoutineDay, UserProfile, QuarterPhase } from "../types";
import { MUSCLES, STABILITY_MUSCLES, FOUNDATIONAL_STABILITY_MUSCLES, isMuscle, muscleLabel, muscleRegion, muscleUse, type Muscle } from "../catalogue/muscles";

export const DEFAULT_FOCUS: MuscleFocus = { emphasis: "balanced", muscles: [], stability: true };

/** The saved focus, with defaults and unknown muscles left out. Stability work is on when "Stabiliser work" is a goal. */
export function focusOf(p: Pick<UserProfile, "muscleFocus"> & { goals?: UserProfile["goals"] }): MuscleFocus {
  const f = { ...DEFAULT_FOCUS, ...(p.muscleFocus ?? {}) };
  return { ...f, muscles: (f.muscles ?? []).filter(isMuscle), stability: p.goals ? p.goals.includes("Stabiliser work") : f.stability };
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

const PREP = ["mobility", "stretch", "smr", "cardio"];

/** Direct sets plus half the indirect ones: the usual way to count weekly volume. */
export const effectiveSets = (l: MuscleLoad) => l.direct + l.indirect / 2;

const empty = (): Record<Muscle, MuscleLoad> =>
  Object.fromEntries(MUSCLES.map((m) => [m.id, { direct: 0, indirect: 0, stability: 0 }])) as Record<Muscle, MuscleLoad>;

/** Sets per muscle for the given days (one week of a phase). Warm-up stretches and tests don't count. */
export function weeklyLoad(days: RoutineDay[], exerciseMap: Map<string, ExerciseDBItem>, setsDelta = 0): Record<Muscle, MuscleLoad> {
  const out = empty();
  for (const d of days) {
    for (const e of d.exercises) {
      const ex = exerciseMap.get(e.exerciseId);
      if (!ex || e.testId) continue;
      const use = muscleUse(ex);
      if (PREP.includes(use.pattern)) continue;
      const sets = Math.max(1, (e.targetSets || 1) + setsDelta);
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

export type VolumeTargets = typeof TARGETS;

/** Conservative planning estimates, not a universal prescription or medical assessment. */
export function targetsFor(p: Pick<UserProfile, "experienceLevel" | "goals" | "injuries" | "quarterPlan">, phase?: Pick<QuarterPhase, "setsDelta">): VolumeTargets {
  const strength = (p.quarterPlan.tracks ?? []).filter((t) => t.enabled && t.type === "Strength & Conditioning");
  const days = strength.reduce((n, t) => n + (t.days?.length ?? t.daysPerWeek), 0);
  const goals = strength.length ? strength.flatMap((t) => t.goals) : p.goals;
  if (p.quarterPlan.tracks?.length && !strength.length) return { ...TARGETS, priority: 0, main: 0, maintain: 0, stability: 0 };
  let scale = 1;
  if (p.experienceLevel === "Beginner") scale = Math.min(scale, 0.7);
  if (!goals.includes("Hypertrophy")) scale = Math.min(scale, 0.8);
  if (days > 0 && days <= 2) scale = Math.min(scale, days === 1 ? 0.5 : 0.7);
  if (p.injuries.some((i) => i.active && i.severity !== "Mild")) scale = Math.min(scale, 0.6);
  if ((phase?.setsDelta ?? 0) < 0) scale *= 0.65;
  const adjust = (n: number) => Math.max(1, Math.round(n * scale));
  return { ...TARGETS, priority: adjust(TARGETS.priority), main: adjust(TARGETS.main), maintain: adjust(TARGETS.maintain) };
}

/** Why targetsFor lowered the weekly targets, in plain words (empty when they are the usual ones). */
export function targetReasons(p: Pick<UserProfile, "experienceLevel" | "goals" | "injuries" | "quarterPlan">, phase?: Pick<QuarterPhase, "setsDelta">): string[] {
  const strength = (p.quarterPlan.tracks ?? []).filter((t) => t.enabled && t.type === "Strength & Conditioning");
  const days = strength.reduce((n, t) => n + (t.days?.length ?? t.daysPerWeek), 0);
  const goals = strength.length ? strength.flatMap((t) => t.goals) : p.goals;
  const out: string[] = [];
  if (p.experienceLevel === "Beginner") out.push("you're a beginner");
  if (!goals.includes("Hypertrophy")) out.push("building muscle size isn't a goal");
  if (days > 0 && days <= 2) out.push(`you lift ${days === 1 ? "one day" : "two days"} a week`);
  if (p.injuries.some((i) => i.active && i.severity !== "Mild")) out.push("you have an injury");
  if ((phase?.setsDelta ?? 0) < 0) out.push("this is a lighter week");
  return out;
}

/** One target definition shared by the planner, coverage and educational explanations. */
export function muscleTarget(m: Muscle, f: MuscleFocus, targets = TARGETS): number {
  if (priorityMuscles(f).includes(m)) return STABILITY_MUSCLES.includes(m) ? Math.min(targets.priority, Math.max(targets.stability, targets.main)) : targets.priority;
  if (MAIN_MUSCLES.includes(m)) {
    const other = (f.emphasis === "upper" || f.emphasis === "lower") && muscleRegion(m) !== f.emphasis && muscleRegion(m) !== "core";
    return other ? targets.maintain : targets.main;
  }
  return f.stability && FOUNDATIONAL_STABILITY_MUSCLES.includes(m) ? targets.stability : 0;
}

/** Muscles below their weekly target. */
export function coverageGaps(load: Record<Muscle, MuscleLoad>, f: MuscleFocus, targets = TARGETS): CoverageGap[] {
  const prio = new Set(priorityMuscles(f));
  const gaps: CoverageGap[] = [];
  for (const m of new Set<Muscle>([...MAIN_MUSCLES, ...prio, ...(f.stability ? FOUNDATIONAL_STABILITY_MUSCLES : [])])) {
    const want = muscleTarget(m, f, targets);
    const have = effectiveSets(load[m]);
    const kind = prio.has(m) ? "priority" : MAIN_MUSCLES.includes(m) ? "main" : "stability";
    if (have < want && !(kind === "stability" && load[m].stability >= targets.stabilityBySteadying)) gaps.push({ muscle: m, have, want, kind });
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
export function backToBack(days: RoutineDay[], exerciseMap: Map<string, ExerciseDBItem>, setsDelta = 0): Clash[] {
  const byDay = new Map<number, Record<Muscle, MuscleLoad>>();
  // Sessions on the same weekday count together.
  const sameDay = new Map<number, RoutineDay[]>();
  for (const d of days) if (d.weekday !== undefined) sameDay.set(d.weekday, [...(sameDay.get(d.weekday) ?? []), d]);
  for (const [wd, list] of sameDay) byDay.set(wd, weeklyLoad(list, exerciseMap, setsDelta));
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
