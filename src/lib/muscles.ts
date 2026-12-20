/* Muscles in more detail than the free library gives. The library names 17 broad muscles ("shoulders", "abductors");
 * training choices need finer ones (side delts, rotator cuff, glute medius) and need to know how a movement works a
 * muscle: directly (it is the target), indirectly (it helps), or as a stabiliser (it holds a joint still).
 * Worked out from the library's muscles, the movement's tags (lib/exerciseTags.ts) and its name, with a hand list
 * for movements the rules get wrong. Review: npm run muscles:report. Plan: docs/planning/notes/2026-12-20_muscle-focus_note.md. */
import type { ExerciseDBItem } from "../types";
import { exerciseTags, type MovementFamily } from "./exerciseTags";

export type MuscleRegion = "upper" | "lower" | "core";

export const MUSCLES = [
  { id: "chest", label: "Chest", region: "upper" },
  { id: "front-delts", label: "Front shoulders", region: "upper" },
  { id: "side-delts", label: "Side shoulders", region: "upper" },
  { id: "rear-delts", label: "Rear shoulders", region: "upper" },
  { id: "rotator-cuff", label: "Rotator cuff", region: "upper", stability: true },
  { id: "upper-back", label: "Upper back", region: "upper" },
  { id: "lats", label: "Lats", region: "upper" },
  { id: "serratus-anterior", label: "Serratus anterior", region: "upper", stability: true },
  { id: "lower-traps", label: "Lower trapezius", region: "upper", stability: true },
  { id: "traps", label: "Traps", region: "upper" },
  { id: "biceps", label: "Biceps", region: "upper" },
  { id: "triceps", label: "Triceps", region: "upper" },
  { id: "forearms", label: "Forearms and grip", region: "upper" },
  { id: "neck", label: "Neck", region: "upper" },
  { id: "abs", label: "Abs", region: "core" },
  { id: "obliques", label: "Obliques", region: "core", stability: true },
  { id: "deep-core", label: "Deep core", region: "core", stability: true },
  { id: "lower-back", label: "Lower back", region: "core" },
  { id: "glutes", label: "Glutes", region: "lower" },
  { id: "glute-med", label: "Glute medius", region: "lower", stability: true },
  { id: "adductors", label: "Hip adductors", region: "lower", stability: true },
  { id: "hip-rotators", label: "Hip rotators", region: "lower", stability: true },
  { id: "hip-flexors", label: "Hip flexors", region: "lower" },
  { id: "quads", label: "Quads", region: "lower" },
  { id: "hamstrings", label: "Hamstrings", region: "lower" },
  { id: "calves", label: "Calves", region: "lower" },
  { id: "tibialis-anterior", label: "Tibialis anterior", region: "lower", stability: true },
  { id: "fibularis", label: "Fibularis (peroneals)", region: "lower", stability: true },
  { id: "posterior-tibialis", label: "Posterior tibialis", region: "lower", stability: true },
  { id: "intrinsic-foot", label: "Intrinsic foot muscles", region: "lower", stability: true },
] as const satisfies readonly { id: string; label: string; region: MuscleRegion; stability?: boolean }[];

export type Muscle = (typeof MUSCLES)[number]["id"];

const INFO = new Map<Muscle, { label: string; region: MuscleRegion; stability: boolean }>(
  MUSCLES.map((m) => [m.id, { label: m.label, region: m.region, stability: "stability" in m && !!m.stability }]),
);
export const muscleLabel = (m: Muscle) => INFO.get(m)?.label ?? m;
export const muscleRegion = (m: Muscle) => INFO.get(m)?.region ?? "upper";
/** Small muscles that keep joints steady and are often left out: what "stability work" covers. */
export const STABILITY_MUSCLES: Muscle[] = MUSCLES.filter((m) => "stability" in m && m.stability).map((m) => m.id);
/** Default weekly targets stay small. The additional areas are available as explicit priorities or optional accessories. */
export const FOUNDATIONAL_STABILITY_MUSCLES: Muscle[] = ["rotator-cuff", "obliques", "glute-med", "adductors"];
export const isMuscle = (s: string): s is Muscle => INFO.has(s as Muscle);

/** How a movement works each muscle. A muscle appears in one list only, the strongest. */
export interface MuscleUse {
  direct: Muscle[];
  indirect: Muscle[];
  stabilisers: Muscle[];
  /** The movement pattern (lib/exerciseTags.ts). */
  pattern: MovementFamily;
}

/* ---------- Rules ---------- */

const has = (name: string, re: RegExp) => re.test(name);
const PUSH: MovementFamily[] = ["h-push", "v-push"];
const PULL: MovementFamily[] = ["h-pull", "v-pull"];

/** The finer muscle a library muscle means for this movement. */
function fine(lib: string, ex: ExerciseDBItem, family: MovementFamily): Muscle[] {
  const n = ex.name;
  switch (lib.toLowerCase()) {
    case "chest": return ["chest"];
    case "shoulders":
      if (has(n, /external rotation|internal rotation/i)) return ["rotator-cuff"];
      if (has(n, /rear|reverse fl|face pull|pull apart|back fl/i)) return ["rear-delts"];
      if (has(n, /lateral raise|side raise|upright|scaption|\by.raise/i) && !has(n, /rear lateral/i)) return ["side-delts"];
      if (has(n, /front raise|front plate|front dumbbell raise|front cable raise|front two/i)) return ["front-delts"];
      if (PULL.includes(family)) return ["rear-delts"];
      if (PUSH.includes(family) || (ex.force || "").toLowerCase() === "push") return ["front-delts"];
      if ((ex.force || "").toLowerCase() === "pull") return ["rear-delts"];
      return ["side-delts"];
    case "middle back": return ["upper-back"];
    case "lats": return ["lats"];
    case "traps": return ["traps"];
    case "biceps": return ["biceps"];
    case "triceps": return ["triceps"];
    case "forearms": return ["forearms"];
    case "neck": return ["neck"];
    case "abdominals":
      if (has(n, /oblique|side bend|side bridge|side plank|twist|russian|rotation|wood ?chop|pallof|windmill|saxon|cross.?body|bicycle|landmine 180|torso rotation/i)) return ["obliques"];
      return ["abs"];
    case "lower back": return ["lower-back"];
    case "glutes": return ["glutes"];
    case "abductors": return ["glute-med"];
    case "adductors": return ["adductors"];
    case "quadriceps": return ["quads"];
    case "hamstrings": return ["hamstrings"];
    case "calves": return ["calves"];
    default: return [];
  }
}

/** Muscles that hold a joint or the trunk still during this kind of movement. */
function stabilisersOf(ex: ExerciseDBItem, family: MovementFamily): Muscle[] {
  const n = ex.name;
  const out: Muscle[] = [];
  const singleLeg = family === "lunge" || has(n, /single.?leg|one.?leg|one-legged|pistol|step.?up|split squat|skater|lateral lunge/i);
  const oneArm = has(n, /one.?arm|single.?arm|alternat|unilateral/i);
  const standing = !has(n, /seated|lying|bench|incline|decline|machine|smith|leverage|kneeling/i);
  if (family === "squat") out.push("abs", "lower-back");
  if (singleLeg) out.push("glute-med", "adductors", "obliques");
  if (family === "hinge") out.push("abs", "upper-back", "lats", "forearms");
  if (family === "h-push") out.push("rotator-cuff");
  if (family === "v-push") out.push("rotator-cuff", ...(standing ? (["abs", "obliques"] as Muscle[]) : []));
  if (PULL.includes(family)) out.push("rotator-cuff", "forearms");
  if (family === "carry") out.push("obliques", "glute-med", "abs");
  if (family === "olympic") out.push("rotator-cuff", "abs", "lower-back");
  if (oneArm && family !== "carry") out.push("obliques");
  if (family === "core" && has(n, /plank|bridge|hold|hollow|bird dog/i)) out.push("abs", ...(has(n, /side/i) ? (["glute-med"] as Muscle[]) : []));
  return out;
}

/** Movements the rules get wrong, by exact library name. */
const OVERRIDES: Record<string, Partial<Omit<MuscleUse, "pattern">>> = {
  "Face Pull": { direct: ["rear-delts", "rotator-cuff"], indirect: ["upper-back", "traps"] },
  "Band Pull Apart": { direct: ["rear-delts", "upper-back"], stabilisers: ["rotator-cuff"] },
  "Reverse Flyes With External Rotation": { direct: ["rear-delts", "rotator-cuff"], indirect: ["upper-back"] },
  "Dumbbell Scaption": { direct: ["side-delts", "front-delts"], stabilisers: ["rotator-cuff", "traps"] },
  "Scapular Pull-Up": { direct: ["upper-back", "lats"], stabilisers: ["rotator-cuff"] },
  "Monster Walk": { direct: ["glute-med"], indirect: ["glutes"] },
  "Thigh Abductor": { direct: ["glute-med"], indirect: ["glutes"] },
  "Side Leg Raises": { direct: ["glute-med"], indirect: ["adductors"] },
  "Pallof Press": { direct: ["obliques"], indirect: ["abs"], stabilisers: ["glute-med"] },
  "Pallof Press With Rotation": { direct: ["obliques"], indirect: ["abs"], stabilisers: ["glute-med"] },
  "Side Bridge": { direct: ["obliques"], stabilisers: ["glute-med", "abs"] },
  "Push Up to Side Plank": { direct: ["obliques", "chest"], indirect: ["triceps"], stabilisers: ["rotator-cuff", "glute-med"] },
  "Dead Bug": { direct: ["abs"], indirect: ["hip-flexors"], stabilisers: ["lower-back"] },
  "Plank": { direct: ["abs"], indirect: ["obliques"], stabilisers: ["front-delts", "glutes"] },
  "Farmer's Walk": { direct: ["forearms", "traps"], indirect: ["upper-back"], stabilisers: ["obliques", "glute-med", "abs"] },
  "Kettlebell Turkish Get-Up (Lunge style)": { direct: ["abs", "obliques"], indirect: ["front-delts", "glutes"], stabilisers: ["rotator-cuff", "glute-med"] },
  "Kettlebell Turkish Get-Up (Squat style)": { direct: ["abs", "obliques"], indirect: ["front-delts", "quads"], stabilisers: ["rotator-cuff", "glute-med"] },
  "Hip Flexion with Band": { direct: ["hip-flexors"], stabilisers: ["abs"] },
  "Hanging Leg Raise": { direct: ["abs", "hip-flexors"], stabilisers: ["forearms", "lats"] },
  "Flat Bench Lying Leg Raise": { direct: ["abs", "hip-flexors"] },
  "Knee/Hip Raise On Parallel Bars": { direct: ["abs", "hip-flexors"], stabilisers: ["triceps"] },
  "Sumo Deadlift": { direct: ["glutes", "hamstrings", "adductors"], indirect: ["quads", "lower-back"], stabilisers: ["upper-back", "lats", "forearms", "abs"] },
  "Cable Hip Adduction": { direct: ["adductors"] },
  "Band Hip Adductions": { direct: ["adductors"] },
  "Thigh Adductor": { direct: ["adductors"] },
};

/* ---------- Public ---------- */

const cache = new Map<string, MuscleUse>();

/** How a movement works each muscle, worked out once and kept. */
export function muscleUse(ex: ExerciseDBItem): MuscleUse {
  if (ex.training) return { direct: ex.training.direct, indirect: ex.training.indirect, stabilisers: ex.training.stabilisers, pattern: ex.training.family };
  const hit = cache.get(ex.id);
  if (hit) return hit;
  const family = exerciseTags(ex).family;
  const over = OVERRIDES[ex.name];
  let direct = over?.direct ?? (ex.primaryMuscles ?? []).flatMap((m) => fine(m, ex, family));
  let indirect = over?.indirect ?? (ex.secondaryMuscles ?? []).flatMap((m) => fine(m, ex, family));
  let stabilisers = over?.stabilisers ?? stabilisersOf(ex, family);
  if (!over) {
    // Rules that add a muscle the library leaves out.
    if (["squat", "lunge"].includes(family)) indirect = [...indirect, "adductors", "glutes"];
    if (has(ex.name, /leg raise|knee raise|knee\/hip raise|flutter|mountain climber/i)) indirect = [...indirect, "hip-flexors"];
    if (has(ex.name, /hip thrust|glute bridge|\bbridge\b/i) && !has(ex.name, /side/i)) stabilisers = [...stabilisers, "glute-med"];
  }
  // Each muscle once, in its strongest use.
  direct = [...new Set(direct)];
  indirect = [...new Set(indirect)].filter((m) => !direct.includes(m));
  stabilisers = [...new Set(stabilisers)].filter((m) => !direct.includes(m) && !indirect.includes(m));
  const use: MuscleUse = { direct, indirect, stabilisers, pattern: family };
  cache.set(ex.id, use);
  return use;
}
