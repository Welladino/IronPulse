/* Which movements the AI may build a routine from: the user's equipment, minus skipped movements, movements above
 * their level, and movements that load an injured joint; then a set number per movement family (and per muscle for
 * isolation work and stretches), staples first. Step 3 of docs/planning/research/
 * 2026-12-18_exercise-selection-and-rotation_research.md. */
import type { EquipmentOption, ExerciseDBItem, ExperienceLevel, FitnessGoal, Injury, MuscleFocus } from "../types";
import { priorityMuscles } from "./coverage";
import { STABILITY_MUSCLES, muscleUse, type Muscle } from "../catalogue/muscles";
import { filterExercisesByUserEquipment } from "../catalogue/equipment";
import { exerciseTags, type Joint, type MovementFamily } from "../catalogue/tags";
import { rehabMoveIds } from "./rehab";

export interface RoutinePickInput {
  equipment: EquipmentOption[];
  experienceLevel?: ExperienceLevel;
  goals: FitnessGoal[];
  injuries: Injury[];
  /** Movements done in recent weeks: kept in the list so lifts that are moving can carry on. */
  recentIds?: string[];
  /** Mixes the order of the non-staples, so two people with the same answers don't get the same list. */
  seed?: string;
  /** Muscles to prioritise and whether to include stability work (planning/coverage.ts). */
  focus?: MuscleFocus;
}

/** Movements kept for each prioritised muscle, and for each stability muscle, on top of the family budgets. */
const PER_PRIORITY = 6;
const PER_STABILITY = 4;
const UPPER_FAMILIES: MovementFamily[] = ["h-push", "v-push", "h-pull", "v-pull"];
const LOWER_FAMILIES: MovementFamily[] = ["squat", "lunge", "hinge"];

/** How many of each family the list keeps before adding staples beyond it. Isolation and stretch count per muscle. */
const BASE: Record<MovementFamily, number> = {
  squat: 12, lunge: 8, hinge: 12, "h-push": 12, "v-push": 10, "h-pull": 10, "v-pull": 8, olympic: 6, carry: 3, core: 14,
  isolation: 6, plyo: 8, cardio: 10, mobility: 10, stretch: 4, smr: 8,
};
const MAIN_FAMILIES: MovementFamily[] = ["squat", "lunge", "hinge", "h-push", "v-push", "h-pull", "v-pull"];

/** Goals shift the mix: more of what the goal needs, never less of anything. */
const GOAL_EXTRA: Partial<Record<FitnessGoal, Partial<Record<MovementFamily, number>>>> = {
  Strength: { olympic: 4, ...Object.fromEntries(MAIN_FAMILIES.map((f) => [f, 2])) },
  Hypertrophy: { isolation: 3 },
  "Fat Loss": { cardio: 6, plyo: 6 },
  "Stamina & Cardio": { cardio: 6, plyo: 6, carry: 2 },
  "Flexibility & Mobility": { stretch: 3, mobility: 5 },
  "Core Stability": { core: 8 },
  "Injury Rehab": { mobility: 5, stretch: 2, smr: 4 },
};

/** Which joints an injury's own words point to. */
export function injuredJoints(inj: Pick<Injury, "area" | "notes" | "details">): Joint[] {
  const text = `${inj.area} ${inj.notes} ${inj.details ?? ""}`.toLowerCase();
  const out: Joint[] = [];
  if (/knee|patella|kneecap|acl|mcl|meniscus|quad tendon|patellar/.test(text)) out.push("knee");
  if (/back|spine|spinal|lumbar|disc|sciatica|si joint/.test(text)) out.push("back");
  if (/shoulder|rotator|impinge|delt|labrum|ac joint/.test(text)) out.push("shoulder");
  if (/wrist|carpal|hand/.test(text)) out.push("wrist");
  if (/elbow|tennis|golfer|epicondyl/.test(text)) out.push("elbow");
  if (/\bhip\b|groin|adductor|glute/.test(text)) out.push("hip");
  if (/ankle|atfl|cfl|achilles|tibialis|peroneal|fibularis/.test(text)) out.push("ankle");
  if (/\bfoot\b|\bfeet\b|toe|plantar/.test(text)) out.push("foot");
  return out;
}

/** A fixed number from a string (FNV-1a), for a mixed order that is the same each time for the same seed. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The family, or family and muscle for isolation and stretches, that a movement counts against. */
const groupOf = (ex: ExerciseDBItem) => {
  const t = exerciseTags(ex);
  return t.family === "isolation" || t.family === "stretch" ? `${t.family}:${t.muscle}` : t.family;
};

/** Movements this person may do at all: their equipment (or bodyweight only, with `bodyweight`), not skipped, not
 *  above their level, nothing on a severely injured joint and only staples on a moderately injured one. */
export function allowedForUser(exercises: ExerciseDBItem[], input: Omit<RoutinePickInput, "goals" | "recentIds" | "seed">, bodyweight = false): ExerciseDBItem[] {
  const filtered = bodyweight ? exercises.filter((e) => !e.equipment || e.equipment === "body only") : filterExercisesByUserEquipment(exercises, input.equipment);
  const pool = filtered;
  const level = input.experienceLevel ?? "Intermediate";

  // Joints to protect: severe means nothing loading it (warm-up and cool-down work is fine); moderate keeps only staples,
  // plus the rehab moves for a moderate injury (planning/rehab.ts): they are the work for that joint, not a risk to it.
  const severe = new Set<Joint>();
  const moderate = new Set<Joint>();
  const needs: Parameters<typeof rehabMoveIds>[0] = [];
  for (const inj of input.injuries.filter((i) => i.active)) {
    for (const j of injuredJoints(inj)) {
      (inj.severity === "Severe" ? severe : inj.severity === "Moderate" ? moderate : new Set<Joint>()).add(j);
      if (inj.severity === "Moderate") needs.push({ joint: j, why: "Moderate", source: inj.area });
    }
  }
  const rehab = new Set(rehabMoveIds(needs));

  return pool.filter((ex) => {
    const t = exerciseTags(ex);
    if (t.tier === "skip") return false;
    const lvl = (ex.level || "").toLowerCase();
    if (level === "Beginner" && (t.family === "olympic" || lvl === "expert" || (ex.training && lvl === "intermediate"))) return false;
    if (level === "Intermediate" && lvl === "expert" && t.tier !== "staple") return false;
    if (t.role !== "prep" && t.joints.some((j) => severe.has(j))) return false;
    if ((t.tier !== "staple" || ex.training) && !rehab.has(ex.id) && t.joints.some((j) => moderate.has(j))) return false;
    return true;
  });
}

export function pickForRoutine(exercises: ExerciseDBItem[], input: RoutinePickInput): ExerciseDBItem[] {
  const allowed = allowedForUser(exercises, input);
  const recent = new Set(input.recentIds ?? []);
  const emphasis = input.focus?.emphasis;
  const half = emphasis === "upper" ? UPPER_FAMILIES : emphasis === "lower" ? LOWER_FAMILIES : [];
  const budget = (family: MovementFamily, muscle?: string) =>
    BASE[family] + input.goals.reduce((n, g) => n + (GOAL_EXTRA[g]?.[family] ?? 0), 0) +
    (half.includes(family) ? 3 : 0) +
    // Isolation work for the emphasised half: a few more per muscle.
    (family === "isolation" && muscle && (emphasis === "upper" || emphasis === "lower") && regionOfLibraryMuscle(muscle) === emphasis ? 2 : 0);

  const groups = new Map<string, ExerciseDBItem[]>();
  for (const ex of allowed) {
    const k = groupOf(ex);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(ex);
  }

  const seed = input.seed ?? "";
  const out: ExerciseDBItem[] = [];
  for (const list of groups.values()) {
    const family = exerciseTags(list[0]).family;
    const staples = list.filter((ex) => exerciseTags(ex).tier === "staple");
    const kept = list.filter((ex) => exerciseTags(ex).tier !== "staple" && recent.has(ex.id));
    const rest = list
      .filter((ex) => exerciseTags(ex).tier !== "staple" && !recent.has(ex.id))
      .sort((a, b) => hash(seed + a.id) - hash(seed + b.id));
    const room = Math.max(0, budget(family, exerciseTags(list[0]).muscle) - staples.length - kept.length);
    out.push(...staples, ...kept, ...rest.slice(0, room));
  }

  // Make sure each prioritised muscle, and each stability muscle when that's on, has movements that train it directly.
  const want = new Map<Muscle, number>();
  if (input.focus) {
    for (const m of priorityMuscles(input.focus)) want.set(m, PER_PRIORITY);
    if (input.focus.stability) for (const m of STABILITY_MUSCLES) want.set(m, Math.max(want.get(m) ?? 0, PER_STABILITY));
  }
  const inList = new Set(out.map((e) => e.id));
  for (const [m, n] of want) {
    const direct = allowed
      .filter((e) => muscleUse(e).direct.includes(m) && !["mobility", "stretch", "smr"].includes(muscleUse(e).pattern))
      .sort((a, b) => Number(exerciseTags(b).tier === "staple") - Number(exerciseTags(a).tier === "staple") || hash(seed + a.id) - hash(seed + b.id));
    let have = direct.filter((e) => inList.has(e.id)).length;
    for (const e of direct) {
      if (have >= n) break;
      if (inList.has(e.id)) continue;
      out.push(e);
      inList.add(e.id);
      have++;
    }
  }
  return out;
}

/** The half of the body a library muscle belongs to. */
function regionOfLibraryMuscle(m: string): "upper" | "lower" | "core" {
  if (/quadriceps|hamstrings|glutes|calves|adductors|abductors/.test(m)) return "lower";
  if (/abdominals|lower back/.test(m)) return "core";
  return "upper";
}
