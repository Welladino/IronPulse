/* The movement list sent to the AI, spread evenly over groups and muscles with each movement's tags, and prehab warm-ups for injuries. */
import type { CandidateExercise } from "../ai/types";
import { EquipmentOption, ExerciseDBItem, Injury } from "../types";
import { classifyExerciseBlock } from "./blocks";
import { filterExercisesByUserEquipment } from "./equipment";
import { muscleLabel, muscleUse } from "./muscles";
import { exerciseTags } from "./tags";

/** The kind of movement, for spreading the AI's list evenly. Mirrors classifyExerciseBlock, but every heavy category
 *  (strength, powerlifting, olympic weightlifting, strongman) counts as lifting. */
function candidateGroup(ex: ExerciseDBItem): string {
  const cat = (ex.category || "").toLowerCase();
  if (cat === "stretching") return "stretch";
  if (cat === "cardio" || cat === "plyometrics") return "cardio";
  if (ex.primaryMuscles.includes("abdominals")) return "core";
  return (ex.mechanic || "").toLowerCase() === "compound" ? "compound" : "isolation";
}

/** How many of each group come up per round when the list is spread out: lifting first, as plans need most of it. */
const GROUP_WEIGHTS: [string, number][] = [["compound", 3], ["isolation", 3], ["core", 1], ["stretch", 1], ["cardio", 1]];

/**
 * Take turns: one item from each list, then the next from each, and so on. Used so that cutting the result short
 * still leaves every list (muscle, kind of movement) represented, never the first letters of the alphabet only.
 */
function interleave<T>(lists: T[][], weights?: number[]): T[] {
  const out: T[] = [];
  const pos = lists.map(() => 0);
  let left = lists.reduce((n, l) => n + l.length, 0);
  while (left > 0) {
    lists.forEach((l, i) => {
      for (let k = 0; k < (weights?.[i] ?? 1) && pos[i] < l.length; k++) {
        out.push(l[pos[i]++]);
        left--;
      }
    });
  }
  return out;
}

/** A fixed number from an id (FNV-1a), for an order that is mixed but the same on every run. */
function idHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** One group's movements with each main muscle taking turns, so a cut keeps every muscle in. Within a muscle the
 *  order is mixed (the library is alphabetical), so a cut doesn't keep only the first letters. */
function spreadByMuscle(list: ExerciseDBItem[]): ExerciseDBItem[] {
  const byMuscle = new Map<string, ExerciseDBItem[]>();
  for (const ex of [...list].sort((a, b) => idHash(a.id) - idHash(b.id))) {
    const m = ex.primaryMuscles[0] ?? "other";
    if (!byMuscle.has(m)) byMuscle.set(m, []);
    byMuscle.get(m)!.push(ex);
  }
  return interleave([...byMuscle.values()]);
}

/** Every movement in an even mix of groups and muscles: any first part of it is a fair sample of the whole. */
function spreadEvenly(pool: ExerciseDBItem[]): ExerciseDBItem[] {
  const groups = GROUP_WEIGHTS.map(([g]) => spreadByMuscle(pool.filter((ex) => candidateGroup(ex) === g)));
  return interleave(groups, GROUP_WEIGHTS.map(([, w]) => w));
}

/**
 * The movements the AI may choose from, for the user's equipment. With target muscles, those come first (for swaps);
 * otherwise the whole list is spread evenly across kinds of movement and muscles, so cutting it at `limit` never
 * leaves out whole letters of the alphabet. The routine builder asks for the whole list.
 */
export function getCandidateExercisesForAI(
  exercises: ExerciseDBItem[],
  selectedEquipment: EquipmentOption[],
  targetMuscles?: string[],
  excludedEquipmentToday: string[] = [],
  limit = 380
) {
  const equipmentFiltered = filterExercisesByUserEquipment(
    exercises,
    selectedEquipment,
    excludedEquipmentToday
  );
  const pool = equipmentFiltered.length > 0 ? equipmentFiltered : exercises;

  let prioritized: ExerciseDBItem[];
  if (targetMuscles?.length) {
    const targets = targetMuscles.map((t) => t.toLowerCase());
    const hits = (ex: ExerciseDBItem) => ex.primaryMuscles.some((m) => targets.includes(m.toLowerCase()));
    prioritized = [...pool.filter(hits), ...spreadEvenly(pool.filter((ex) => !hits(ex)))];
  } else {
    prioritized = spreadEvenly(pool);
  }

  return prioritized.slice(0, limit).map(toCandidate);
}

/** A movement as the AI prompts list it, with its tags. */
export function toCandidate(ex: ExerciseDBItem): CandidateExercise {
  const t = exerciseTags(ex);
  return {
    id: ex.id,
    name: ex.name,
    primaryMuscles: ex.primaryMuscles,
    equipment: ex.equipment,
    level: ex.level,
    category: ex.category,
    mechanic: ex.mechanic ?? null,
    block: classifyExerciseBlock(ex),
    family: t.family,
    tier: t.tier,
    measure: t.measure,
    targets: muscleUse(ex).direct.map(muscleLabel),
  };
}

export function getPrehabWarmupForInjuries(
  exercises: ExerciseDBItem[],
  injuries: Injury[],
  equipment: EquipmentOption[]
): ExerciseDBItem[] {
  const active = injuries.filter((i) => i.active);
  if (active.length === 0 || exercises.length === 0) return [];

  const pool = filterExercisesByUserEquipment(exercises, equipment);
  const candidates = pool.filter(
    (ex) => ex.category === "stretching" || ex.level === "beginner"
  );

  const selected: ExerciseDBItem[] = [];
  const usedIds = new Set<string>();

  for (const inj of active) {
    const text = `${inj.area} ${inj.notes} ${inj.details ?? ""}`.toLowerCase();
    let muscleHints: string[] = [];
    if (text.includes("shoulder") || text.includes("rotator") || text.includes("pec")) {
      muscleHints = ["shoulders", "middle back", "chest"];
    } else if (text.includes("back") || text.includes("lumbar") || text.includes("spine")) {
      muscleHints = ["lower back", "hamstrings", "glutes"];
    } else if (text.includes("knee") || text.includes("quad")) {
      muscleHints = ["quadriceps", "hamstrings", "glutes", "calves"];
    } else if (text.includes("wrist") || text.includes("elbow")) {
      muscleHints = ["forearms", "biceps", "triceps"];
    } else {
      muscleHints = ["shoulders", "lower back"];
    }

    const match = candidates.find(
      (ex) =>
        !usedIds.has(ex.id) &&
        (ex.category === "stretching" || ex.name.toLowerCase().includes("band")) &&
        ex.primaryMuscles.some((m) => muscleHints.includes(m.toLowerCase()))
    );

    if (match) {
      usedIds.add(match.id);
      selected.push(match);
    }
    if (selected.length >= 2) break;
  }

  return selected;
}
