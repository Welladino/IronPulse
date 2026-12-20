import { FUNCTIONAL_EXERCISES } from "../data/functionalExercises";
import type { CandidateExercise } from "../ai/types";
import { exerciseTags } from "./exerciseTags";
import { muscleLabel, muscleUse } from "./muscles";
import {
  EquipmentOption,
  ExerciseDBItem,
  FitnessGoal,
  Injury,
  LiftingBlock,
} from "../types";

export const EXERCISE_DB_URL =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json";
const EXERCISE_IMAGE_BASE =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/";
const YOGA_CATEGORIES_URL =
  "https://yoga-api-nzy4.onrender.com/v1/categories";

export const GYM_CATALOGUE_URL = "/catalogue/gym-v1.json";
export const YOGA_CATALOGUE_URL = "/catalogue/yoga-v1.json";
const CACHE_KEY = "ironpulse_exercise_db_v3";
const OLD_CACHE_KEY = "ironpulse_exercise_db_v2";

/** GitHub serves the same photos; the CDN refuses a few of them (e.g. the bench press ones). */
const EXERCISE_IMAGE_FALLBACK_BASE =
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

/** The GitHub copy of a CDN photo URL, or null when there is no other copy to try. */
export function getExerciseImageFallbackUrl(url: string): string | null {
  return url.startsWith(EXERCISE_IMAGE_BASE)
    ? EXERCISE_IMAGE_FALLBACK_BASE + url.slice(EXERCISE_IMAGE_BASE.length)
    : null;
}

export function getExerciseImageUrl(relativePath: string | undefined): string | null {
  if (!relativePath) return null;
  if (relativePath.startsWith("http://") || relativePath.startsWith("https://")) {
    return relativePath;
  }
  const cleaned = relativePath.replace(/^\/+/, "");
  return `${EXERCISE_IMAGE_BASE}${cleaned}`;
}

interface RawYogaPose {
  id: number;
  english_name: string;
  sanskrit_name_adapted?: string;
  pose_description?: string;
  pose_benefits?: string;
  url_png?: string;
  url_svg?: string;
}

interface RawYogaCategory {
  id: number;
  category_name: string;
  poses?: RawYogaPose[];
}

function mapYogaCategoryToMuscles(categoryNames: string[]): string[] {
  const joined = categoryNames.join(" ").toLowerCase();
  const muscles = new Set<string>();
  if (joined.includes("core")) muscles.add("abdominals");
  if (joined.includes("hip")) {
    muscles.add("glutes");
    muscles.add("hamstrings");
  }
  if (joined.includes("chest")) {
    muscles.add("chest");
    muscles.add("shoulders");
  }
  if (joined.includes("backbend")) {
    muscles.add("lower back");
    muscles.add("chest");
  }
  if (joined.includes("forward bend")) {
    muscles.add("hamstrings");
    muscles.add("lower back");
  }
  if (joined.includes("arm balance")) {
    muscles.add("shoulders");
    muscles.add("triceps");
    muscles.add("abdominals");
  }
  if (joined.includes("standing") || joined.includes("balancing")) {
    muscles.add("quadriceps");
    muscles.add("glutes");
  }
  if (joined.includes("restorative")) {
    muscles.add("lower back");
    muscles.add("shoulders");
  }
  if (muscles.size === 0) {
    muscles.add("lower back");
    muscles.add("hamstrings");
  }
  return Array.from(muscles);
}

async function fetchYogaAsExercises(): Promise<ExerciseDBItem[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(YOGA_CATEGORIES_URL, { signal: controller.signal });
    if (!res.ok) return [];
    const categories = (await res.json()) as RawYogaCategory[];
    if (!Array.isArray(categories)) return [];

    const poseMap = new Map<
      number,
      { pose: RawYogaPose; categoryNames: string[] }
    >();

    for (const cat of categories) {
      for (const pose of cat.poses ?? []) {
        if (!pose || !pose.english_name) continue;
        const existing = poseMap.get(pose.id);
        if (existing) {
          existing.categoryNames.push(cat.category_name);
        } else {
          poseMap.set(pose.id, { pose, categoryNames: [cat.category_name] });
        }
      }
    }

    return Array.from(poseMap.values()).map(({ pose, categoryNames }) => {
      const slug = pose.english_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      const img = pose.url_png || pose.url_svg;
      const instructions: string[] = [];
      if (categoryNames.length) instructions.push(`Yoga focus: ${categoryNames.join(", ")}. See the tutorial link for the movement.`);

      const muscles = mapYogaCategoryToMuscles(categoryNames);
      const isHard = categoryNames.some(
        (c) => c.includes("Arm Balance") || c.includes("Inversion")
      );

      return {
        id: `yoga_${pose.id}_${slug}`,
        name: pose.sanskrit_name_adapted
          ? `${pose.english_name} (${pose.sanskrit_name_adapted})`
          : pose.english_name,
        level: isHard ? "intermediate" : "beginner",
        mechanic: "isolation",
        equipment: "body only",
        primaryMuscles: muscles.slice(0, 2),
        secondaryMuscles: muscles.slice(2),
        instructions,
        category: "yoga",
        images: img ? [img] : [],
      };
    });
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeout);
  }
}

/** Prefer static versioned assets on the app's own origin; APIs are used only on failure.
 * A previously downloaded copy is the last resort. Our own exercises never depend on network access. */
export function mergeCatalogue(gym: ExerciseDBItem[], yoga: ExerciseDBItem[]): ExerciseDBItem[] {
  const byId = new Map<string, ExerciseDBItem>();
  for (const ex of [...gym, ...yoga, ...FUNCTIONAL_EXERCISES]) byId.set(ex.id, ex);
  return [...byId.values()];
}

function validCatalogue(data: unknown): data is ExerciseDBItem[] {
  return Array.isArray(data) && data.length > 0 && data.every((e) => e && typeof e.id === "string" && typeof e.name === "string" && Array.isArray(e.primaryMuscles) && Array.isArray(e.secondaryMuscles) && Array.isArray(e.instructions) && Array.isArray(e.images));
}

async function fetchCatalogue(url: string, force: boolean): Promise<ExerciseDBItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: force ? "reload" : "default" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!validCatalogue(data)) throw new Error("Invalid exercise catalogue");
    return data;
  } finally { clearTimeout(timeout); }
}

function cachedCatalogue(): ExerciseDBItem[] {
  for (const key of [CACHE_KEY, OLD_CACHE_KEY]) {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (validCatalogue(data)) return data;
    } catch { /* storage unavailable */ }
  }
  return [];
}

export async function loadExerciseDatabase(forceRefresh = false): Promise<{ exercises: ExerciseDBItem[]; fromCache: boolean }> {
  const cached = cachedCatalogue();
  const cachedGym = cached.filter((e) => e.category !== "yoga" && !e.id.startsWith("ip_"));
  const cachedYoga = cached.filter((e) => e.category === "yoga");
  let fromCache = false;
  const gymPromise = fetchCatalogue(GYM_CATALOGUE_URL, forceRefresh).catch(async () => {
    try { return await fetchCatalogue(EXERCISE_DB_URL, forceRefresh); }
    catch { fromCache = true; return cachedGym; }
  });
  const yogaPromise = fetchCatalogue(YOGA_CATALOGUE_URL, forceRefresh).catch(async () => {
    const yoga = await fetchYogaAsExercises();
    if (yoga.length) return yoga;
    if (cachedYoga.length) fromCache = true;
    return cachedYoga;
  });
  const [gym, yoga] = await Promise.all([gymPromise, yogaPromise]);
  if (!gym.length) throw new Error("Exercise catalogue unavailable. Try again when connected.");
  const exercises = mergeCatalogue(gym, yoga);
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(exercises)); } catch { /* quota or privacy settings */ }
  return { exercises, fromCache };
}

const EQUIPMENT_MAP: Record<Exclude<EquipmentOption, "Full Gym">, string[]> = {
  Barbell: ["barbell"],
  Dumbbells: ["dumbbell"],
  Cables: ["cable"],
  Machines: ["machine"],
  Bodyweight: ["body only"],
  Kettlebells: ["kettlebells"],
  Bands: ["bands"],
  "EZ Curl Bar": ["e-z curl bar"],
};

/** Cardio that needs no gym and no bike (the library files these under "other"). */
const OUTDOOR_CARDIO = new Set(["Rope_Jumping", "Trail_Running_Walking"]);

/** True for movements done away from the gym: bodyweight, resistance bands, running or skipping. No cycling. */
export function fitsAwayFromGym(ex: ExerciseDBItem): boolean {
  const eq = (ex.equipment ?? "body only").toLowerCase();
  return eq === "body only" || eq === "bands" || OUTDOOR_CARDIO.has(ex.id);
}

export function filterExercisesByUserEquipment(
  exercises: ExerciseDBItem[],
  selectedEquipment: EquipmentOption[],
  excludedNamesOrEquipment: string[] = []
): ExerciseDBItem[] {
  let pool = exercises;

  if (selectedEquipment.length > 0 && !selectedEquipment.includes("Full Gym")) {
    const allowedSet = new Set<string>();
    for (const eq of selectedEquipment) {
      if (eq === "Full Gym") continue;
      const mapped = EQUIPMENT_MAP[eq];
      if (mapped) {
        mapped.forEach((item) => allowedSet.add(item));
      }
    }

    pool = pool.filter((ex) => {
      const normalized = (ex.equipment ?? "body only").toLowerCase();
      if (selectedEquipment.includes("Bodyweight") && (!ex.equipment || normalized === "body only")) {
        return true;
      }
      return allowedSet.has(normalized);
    });
  }

  if (excludedNamesOrEquipment.length > 0) {
    const excludedLower = excludedNamesOrEquipment.map((s) => s.toLowerCase());
    pool = pool.filter((ex) => {
      const eq = (ex.equipment ?? "body only").toLowerCase();
      const name = ex.name.toLowerCase();
      return !excludedLower.some((token) => {
        if (token === "bench") return name.includes("bench");
        if (token === "rack") return name.includes("barbell") && name.includes("squat");
        return eq.includes(token) || name.includes(token);
      });
    });
  }

  return pool;
}

export function classifyExerciseBlock(ex?: ExerciseDBItem | null): LiftingBlock {
  if (!ex) return "Targeted Isolation";
  const cat = (ex.category || "").toLowerCase();
  const name = ex.name.toLowerCase();
  const muscles = ex.primaryMuscles.map((m) => m.toLowerCase());

  if (cat === "yoga") {
    return "Yoga";
  }
  if (cat === "stretching") {
    if (
      name.includes("shoulder") ||
      name.includes("rotator") ||
      name.includes("band") ||
      name.includes("scap") ||
      name.includes("rehab")
    ) {
      return "Rehab & Mobility";
    }
    return "Flexibility";
  }
  if (cat === "cardio" || cat === "plyometrics") {
    return "Stamina & Cardio";
  }
  if (muscles.includes("abdominals")) {
    return "Core";
  }
  if ((ex.mechanic || "").toLowerCase() === "compound") {
    return "Compound";
  }
  return "Targeted Isolation";
}

export function getDefaultRestForBlock(
  block: LiftingBlock,
  goals: FitnessGoal[] = []
): { restSeconds: number; transitionRestSeconds: number } {
  const isStrength = goals.includes("Strength");
  const isFatLossOrStamina =
    goals.includes("Fat Loss") || goals.includes("Stamina & Cardio");

  switch (block) {
    case "Compound":
      return {
        restSeconds: isStrength ? 150 : isFatLossOrStamina ? 90 : 120,
        transitionRestSeconds: isStrength ? 150 : 120,
      };
    case "Targeted Isolation":
      return {
        restSeconds: isStrength ? 90 : isFatLossOrStamina ? 45 : 75,
        transitionRestSeconds: 90,
      };
    case "Core":
      return { restSeconds: 45, transitionRestSeconds: 60 };
    case "Stamina & Cardio":
      return { restSeconds: 30, transitionRestSeconds: 60 };
    case "Rehab & Mobility":
    case "Flexibility":
      return { restSeconds: 30, transitionRestSeconds: 45 };
    case "Yoga":
      return { restSeconds: 20, transitionRestSeconds: 20 };
  }
}

/** The kind of movement, for spreading the AI's list evenly. Mirrors classifyExerciseBlock, but every heavy category
 *  (strength, powerlifting, olympic weightlifting, strongman) counts as lifting. */
function candidateGroup(ex: ExerciseDBItem): string {
  const cat = (ex.category || "").toLowerCase();
  if (cat === "yoga") return "yoga";
  if (cat === "stretching") return "stretch";
  if (cat === "cardio" || cat === "plyometrics") return "cardio";
  if (ex.primaryMuscles.includes("abdominals")) return "core";
  return (ex.mechanic || "").toLowerCase() === "compound" ? "compound" : "isolation";
}

/** How many of each group come up per round when the list is spread out: lifting first, as plans need most of it. */
const GROUP_WEIGHTS: [string, number][] = [["compound", 3], ["isolation", 3], ["core", 1], ["stretch", 1], ["cardio", 1], ["yoga", 1]];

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

export function formatMuscleName(m: string): string {
  return m
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
