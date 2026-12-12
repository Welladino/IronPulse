import {
  EquipmentOption,
  ExerciseDBItem,
  FitnessGoal,
  Injury,
  LiftingBlock,
} from "../types";

export const EXERCISE_DB_URL =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json";
export const EXERCISE_IMAGE_BASE =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/";
export const YOGA_CATEGORIES_URL =
  "https://yoga-api-nzy4.onrender.com/v1/categories";

const CACHE_KEY = "ironpulse_exercise_db_v2";
const CACHE_TIME_KEY = "ironpulse_exercise_db_ts_v2";
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/** GitHub serves the same photos; the CDN refuses a few of them (e.g. the bench press ones). */
export const EXERCISE_IMAGE_FALLBACK_BASE =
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
      if (pose.pose_description) instructions.push(pose.pose_description.trim());
      if (pose.pose_benefits) instructions.push(`Benefits: ${pose.pose_benefits.trim()}`);
      if (categoryNames.length) instructions.push(`Yoga Focus: ${categoryNames.join(", ")}`);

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

export async function loadExerciseDatabase(forceRefresh = false): Promise<{
  exercises: ExerciseDBItem[];
  fromCache: boolean;
}> {
  if (!forceRefresh) {
    try {
      const cachedRaw = localStorage.getItem(CACHE_KEY);
      const cachedTs = Number(localStorage.getItem(CACHE_TIME_KEY) || "0");
      if (cachedRaw && Date.now() - cachedTs < CACHE_TTL_MS) {
        const parsed = JSON.parse(cachedRaw) as ExerciseDBItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { exercises: parsed, fromCache: true };
        }
      }
    } catch {
      // Ignore cache read error and fetch remotely
    }
  }

  try {
    const [gymRes, yogaExercises] = await Promise.all([
      fetch(EXERCISE_DB_URL),
      fetchYogaAsExercises(),
    ]);

    if (!gymRes.ok) {
      throw new Error(`HTTP ${gymRes.status}`);
    }
    const gymData = (await gymRes.json()) as ExerciseDBItem[];
    if (!Array.isArray(gymData) || gymData.length === 0) {
      throw new Error("Empty exercise database response");
    }

    const merged = [...gymData, ...yogaExercises];

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
      localStorage.setItem(CACHE_TIME_KEY, String(Date.now()));
    } catch {
      // localStorage quota exceeded — keep in memory
    }

    return { exercises: merged, fromCache: false };
  } catch (err) {
    try {
      const stale = localStorage.getItem(CACHE_KEY);
      if (stale) {
        const parsed = JSON.parse(stale) as ExerciseDBItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { exercises: parsed, fromCache: true };
        }
      }
    } catch {
      // ignore
    }
    throw err instanceof Error ? err : new Error("Failed to load exercise database");
  }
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

export function getCandidateExercisesForAI(
  exercises: ExerciseDBItem[],
  selectedEquipment: EquipmentOption[],
  targetMuscles?: string[],
  excludedEquipmentToday: string[] = []
) {
  const equipmentFiltered = filterExercisesByUserEquipment(
    exercises,
    selectedEquipment,
    excludedEquipmentToday
  );
  const pool = equipmentFiltered.length > 0 ? equipmentFiltered : exercises;

  let prioritized: ExerciseDBItem[];
  if (targetMuscles?.length) {
    prioritized = [
      ...pool.filter((ex) =>
        ex.primaryMuscles.some((m) =>
          targetMuscles.some((t) => m.toLowerCase() === t.toLowerCase())
        )
      ),
      ...pool.filter(
        (ex) =>
          !ex.primaryMuscles.some((m) =>
            targetMuscles.some((t) => m.toLowerCase() === t.toLowerCase())
          )
      ),
    ];
  } else {
    // Ensure balanced mix of strength, stretching/PNF mobility, yoga poses, cardio/plyo, and core
    const compounds = pool.filter((e) => e.mechanic === "compound" && e.category === "strength");
    const isolations = pool.filter((e) => e.mechanic !== "compound" && e.category === "strength");
    const stretches = pool.filter((e) => e.category === "stretching");
    const yogaPoses = pool.filter((e) => e.category === "yoga");
    const cardioPlyo = pool.filter((e) => e.category === "cardio" || e.category === "plyometrics");
    const abs = pool.filter((e) => e.primaryMuscles.includes("abdominals"));

    const picked = new Map<string, ExerciseDBItem>();
    [
      ...compounds.slice(0, 110),
      ...isolations.slice(0, 110),
      ...stretches.slice(0, 50),
      ...yogaPoses.slice(0, 48),
      ...cardioPlyo.slice(0, 35),
      ...abs.slice(0, 27),
      ...pool,
    ].forEach((ex) => {
      if (picked.size < 380 && !picked.has(ex.id)) {
        picked.set(ex.id, ex);
      }
    });
    prioritized = Array.from(picked.values());
  }

  return prioritized.slice(0, 380).map((ex) => ({
    id: ex.id,
    name: ex.name,
    primaryMuscles: ex.primaryMuscles,
    equipment: ex.equipment,
    level: ex.level,
    category: ex.category,
    mechanic: ex.mechanic ?? null,
    block: classifyExerciseBlock(ex),
  }));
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
