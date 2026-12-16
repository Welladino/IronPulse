/* Form check: what to look for in a video of a lift, and how to read the AI's answer.
 * Every library exercise falls into one movement family (by rules, so 800+ are covered without a list).
 * The main lifts also have their own checklist. The prompt itself is in src/ai/prompts/formCheck.ts. */
import type { ExerciseDBItem, FormCheck, LoggedWorkout, SessionExercise } from "../types";

export type FamilyId =
  | "squat" | "hinge" | "lunge" | "hpush" | "vpush" | "hpull" | "vpull"
  | "isolation" | "machine" | "core" | "carry" | "olympic" | "jump" | "mobility" | "cardio" | "general";

export interface Family {
  id: FamilyId;
  label: string;
  /** Where to put the phone. */
  view: string;
  /** How to film it, shown in the right panel. */
  filming: string[];
  /** What the AI should look for when the lift has no list of its own. */
  checklist: string[];
  /** A note added to the prompt, e.g. to get a coach for Olympic lifts. */
  note?: string;
}

const SET = "One working set, 10–30 seconds";

export const FAMILIES: Record<FamilyId, Family> = {
  squat: {
    id: "squat", label: "Squat", view: "from the side",
    filming: ["Side on, phone at hip height, 2–3 m away", "Whole body and the bar in view, feet included", SET],
    checklist: ["Depth: hip crease at or below the knee, if the lift calls for it", "Knees tracking over the toes, not caving in", "Heels staying down", "Back angle steady, no rounding at the bottom", "Weight over mid-foot the whole way"],
  },
  hinge: {
    id: "hinge", label: "Hinge", view: "from the side",
    filming: ["Side on, phone at hip height, 2–3 m away", "Whole body and the weight in view", SET],
    checklist: ["Back flat from start to lockout, no rounding", "Hips move back first, knees only slightly bent", "Weight close to the legs the whole way", "Lockout with the glutes, not by leaning back", "Neck in line with the back"],
  },
  lunge: {
    id: "lunge", label: "Lunge and single leg", view: "from the front, then the side",
    filming: ["Front on for knee tracking, or side on for depth", "Phone at hip height, whole body in view", "Film one leg's set"],
    checklist: ["Front knee tracks over the toes, not caving in", "Torso steady, no twisting or leaning to one side", "Front heel stays down", "Controlled depth, back knee close to the floor if the lift calls for it", "Hips level"],
  },
  hpush: {
    id: "hpush", label: "Horizontal push", view: "from the side or at 45°",
    filming: ["Side on or at 45°, phone at bench height", "Bar or hands and elbows in view", SET],
    checklist: ["Elbows about 45–70° from the body, not flared to 90°", "Shoulder blades pulled back and down", "Full range: touch point steady each rep", "Wrists stacked over the elbows", "Body or hips steady, no bouncing"],
  },
  vpush: {
    id: "vpush", label: "Vertical push", view: "from the side",
    filming: ["Side on, phone at chest height", "Whole body and the weight in view", SET],
    checklist: ["Ribs down, no big lean back", "Bar or hands path close to the face, finishing over the mid-foot", "Full lockout overhead with the head through", "Glutes and trunk tight", "Wrists stacked over the elbows"],
  },
  hpull: {
    id: "hpull", label: "Horizontal pull", view: "from the side",
    filming: ["Side on, phone at hip height", "Torso, arms and the weight in view", SET],
    checklist: ["Torso angle steady, no swinging up", "Pull with the back: shoulder blades move, not just the arms", "Elbows travel toward the hips", "Full stretch at the bottom without rounding", "Neck in line"],
  },
  vpull: {
    id: "vpull", label: "Vertical pull", view: "from the front or behind",
    filming: ["Front or behind, phone at chest height", "Whole body and the bar in view", SET],
    checklist: ["Full hang or full stretch at the top", "Shoulders pulled down before the elbows bend", "Chest up toward the bar, no shrugging", "No kipping or swinging, unless meant", "Both arms working evenly"],
  },
  isolation: {
    id: "isolation", label: "Arms and isolation", view: "from the side",
    filming: ["Side on, phone at chest height", "The working joint and the weight in view", SET],
    checklist: ["Only the working joint moves; no swinging", "Full range at both ends", "Controlled lowering, 2–3 seconds", "Shoulders and wrists steady", "Same tempo on every rep"],
  },
  machine: {
    id: "machine", label: "Machine and cable", view: "from the side",
    filming: ["Side on, phone level with the seat or handle", "Body and the moving part of the machine in view", SET],
    checklist: ["Seat and pads set so the joint lines up with the machine's pivot", "Full range, no short reps", "Controlled lowering, weight stack doesn't slam", "Back stays against the pad", "Same tempo on every rep"],
  },
  core: {
    id: "core", label: "Core", view: "from the side",
    filming: ["Side on, phone at floor or hip height", "Whole body in view", "One set, or 20–30 seconds of a hold"],
    checklist: ["Lower back stays neutral, no sagging or arching", "Ribs down, glutes tight", "Movement comes from the trunk, not swinging legs or arms", "Breathing steady", "Neck relaxed and in line"],
  },
  carry: {
    id: "carry", label: "Carries and strongman", view: "from the side",
    filming: ["Side on, phone at hip height, far enough to see a few steps", "Whole body in view", "One carry or one set"],
    checklist: ["Tall posture, no leaning to one side", "Shoulders down and back", "Short, quick steps", "Back flat when picking up and putting down", "Grip and trunk tight"],
  },
  olympic: {
    id: "olympic", label: "Olympic and power", view: "from the side",
    filming: ["Side on, phone at hip height, 3 m away", "Whole body and the bar from floor to overhead", "One or two reps"],
    checklist: ["Back flat off the floor", "Bar stays close to the body", "Full hip extension before the pull under", "Fast, stable catch with the elbows up", "Feet land flat"],
    note: "These lifts are technical. Suggest a session with a qualified coach if the form needs more than one fix.",
  },
  jump: {
    id: "jump", label: "Jumps and plyometrics", view: "from the front",
    filming: ["Front on, phone at knee height", "Whole body and the landing spot in view", "One short set"],
    checklist: ["Knees track over the toes on take-off and landing, no caving in", "Soft, quiet landing with bent knees and hips", "Arms help the jump", "Stable landing before the next rep", "Height or distance kept the same across reps"],
  },
  mobility: {
    id: "mobility", label: "Stretch, mobility and yoga", view: "from the side",
    filming: ["Side on, phone at hip height", "Whole body in view", "Hold the position for 10–20 seconds"],
    checklist: ["Range reached for this stretch or pose", "Where the body cheats to get there (arching back, hips turning, bent knee)", "Breathing relaxed, no straining", "Both sides compared, if both are shown"],
  },
  cardio: {
    id: "cardio", label: "Cardio", view: "from the side",
    filming: ["Side on, phone at hip height", "Whole body and the machine in view", "20–30 seconds at your usual pace"],
    checklist: ["Posture tall, no slumping", "Smooth, even rhythm", "On a rower: legs, then body, then arms; reverse on the way back", "Running: landing under the body, not far in front"],
  },
  general: {
    id: "general", label: "General strength", view: "from the side",
    filming: ["Side on, phone at hip height", "Whole body and the weight in view", SET],
    checklist: ["Back neutral, no rounding", "Joints tracking in line", "Full, controlled range", "No swinging or bouncing", "Same form on the last rep as the first"],
  },
};

/** Lifts with their own checklist (exercise-library ids). Everything else uses its family's. */
export const LIFT_CUES: Record<string, { view?: string; checklist: string[] }> = {
  // Squat
  Barbell_Squat: { checklist: ["Depth: hip crease at or below the knee", "Knees tracking over the toes, not caving in", "Heels staying down", "Back angle steady, no rounding at the bottom (\"butt wink\")", "Bar over mid-foot the whole way"] },
  Front_Barbell_Squat: { checklist: ["Elbows high, bar resting on the shoulders", "Torso upright through the whole rep", "Knees forward over the toes, heels down", "Depth below parallel without the upper back rounding", "Bar over mid-foot"] },
  Goblet_Squat: { checklist: ["Weight held close to the chest", "Elbows inside the knees at the bottom", "Heels down, knees over the toes", "Chest up, back flat", "Full depth with control"] },
  Box_Squat: { checklist: ["Sits back to the box with shins near vertical", "Stays tight on the box, no relaxing or rocking", "Drives up through the heels", "Knees push out", "Bar over mid-foot"] },
  Leg_Press: { checklist: ["Lower back stays on the pad at the bottom", "Knees track over the toes", "Depth without the hips lifting", "No locking the knees hard at the top", "Feet flat on the plate"] },
  Hack_Squat: { checklist: ["Back and hips stay on the pad", "Knees track over the toes", "Heels down", "Controlled depth", "No locking the knees hard at the top"] },
  // Hinge
  Barbell_Deadlift: { checklist: ["Bar over mid-foot at the start, shins close", "Back flat before the bar leaves the floor", "Hips and shoulders rise together", "Bar stays in contact with the legs", "Lockout by squeezing the glutes, no leaning back"] },
  Romanian_Deadlift: { checklist: ["Hips push back, knees soft and fixed", "Back flat, no rounding at the bottom", "Bar slides down the thighs, close to the body", "Stops where the hamstrings are stretched, before the back rounds", "Stands up by driving the hips forward"] },
  Sumo_Deadlift: { checklist: ["Knees pushed out over the toes", "Chest up, back flat at the start", "Hips not shooting up first", "Bar close, over mid-foot", "Full lockout with the glutes"] },
  Trap_Bar_Deadlift: { checklist: ["Centred in the frame", "Back flat, chest up", "Pushes the floor away; hips and shoulders rise together", "Knees track over the toes", "Stands tall, no leaning back"] },
  "Stiff-Legged_Dumbbell_Deadlift": { checklist: ["Hips push back, knees soft", "Back flat throughout", "Dumbbells close to the legs", "Stops at a hamstring stretch, before rounding", "Hips drive forward to stand"] },
  Barbell_Hip_Thrust: { checklist: ["Upper back on the bench edge, below the shoulder blades", "Shins vertical at the top", "Chin tucked, ribs down: no arching the low back at the top", "Full hip lockout, squeezing the glutes", "Controlled lowering"] },
  Barbell_Glute_Bridge: { checklist: ["Feet flat, heels under the knees", "Ribs down, no low-back arch", "Full hip lockout", "Pause at the top", "Controlled lowering"] },
  Good_Morning: { checklist: ["Bar sits on the upper back, not the neck", "Hips push back, knees soft", "Back flat, no rounding", "Stops before the back rounds", "Controlled tempo"] },
  "One-Arm_Kettlebell_Swings": { checklist: ["Hinge, not a squat: hips back, shins near vertical", "Bell travels high between the legs", "Power from a hip snap, not the arm lifting", "Stands tall at the top, no leaning back", "Trunk resists twisting"] },
  // Lunge and single leg
  Barbell_Lunge: { checklist: ["Front knee over the toes, not caving in", "Torso upright", "Back knee lowers close to the floor", "Front heel down", "Steady balance, hips level"] },
  Dumbbell_Lunges: { checklist: ["Front knee over the toes, not caving in", "Torso upright, dumbbells steady", "Back knee lowers close to the floor", "Front heel down", "Pushes back up through the front foot"] },
  Split_Squats: { checklist: ["Stance long enough that the front heel stays down", "Front knee tracks over the toes", "Torso upright", "Straight down and up, no rocking", "Back knee close to the floor"] },
  Split_Squat_with_Dumbbells: { checklist: ["Front knee tracks over the toes", "Torso upright, dumbbells hanging still", "Front heel down", "Back knee close to the floor", "Hips level"] },
  Dumbbell_Step_Ups: { checklist: ["Whole foot on the box", "Drives up with the top leg, not pushing off the bottom foot", "Knee tracks over the toes", "Stands tall at the top", "Controlled step down"] },
  // Horizontal push
  "Barbell_Bench_Press_-_Medium_Grip": { view: "from the side or at 45°", checklist: ["Shoulder blades pulled back and down, upper back tight", "Feet planted, glutes on the bench", "Bar touches the lower chest, same spot each rep", "Elbows about 45–70°, not flared", "Wrists stacked over the elbows, bar path slightly back toward the face on the way up"] },
  "Barbell_Incline_Bench_Press_-_Medium_Grip": { view: "from the side or at 45°", checklist: ["Shoulder blades back and down", "Bar touches the upper chest", "Elbows under the bar, not flared", "Glutes stay on the bench", "Controlled lowering"] },
  "Close-Grip_Barbell_Bench_Press": { view: "from the side or at 45°", checklist: ["Hands about shoulder width, not narrower", "Elbows tucked close to the body", "Bar touches the lower chest", "Wrists straight", "Shoulder blades back"] },
  Dumbbell_Bench_Press: { view: "from the side or at 45°", checklist: ["Shoulder blades back and down", "Dumbbells lower to the chest line", "Elbows about 45°", "Wrists stacked over the elbows", "Dumbbells move together, no drifting"] },
  Incline_Dumbbell_Press: { view: "from the side or at 45°", checklist: ["Bench at about 30°", "Dumbbells lower to the upper chest", "Elbows under the wrists", "Shoulder blades back", "Controlled at the bottom"] },
  Pushups: { checklist: ["Body in one straight line, no sagging hips", "Hands under or just outside the shoulders", "Elbows about 45°, not flared", "Chest close to the floor each rep", "Full lockout at the top"] },
  "Dips_-_Chest_Version": { view: "from the side", checklist: ["Slight forward lean", "Shoulders down, away from the ears", "Depth to about upper arm parallel, no deeper if the shoulder hurts", "Elbows track back, not out", "No swinging"] },
  // Vertical push
  Standing_Military_Press: { checklist: ["Glutes and trunk tight, no big lean back", "Bar starts on the front of the shoulders", "Head moves back, then through as the bar passes", "Finishes over the mid-foot with the arms locked", "Wrists stacked over the elbows"] },
  Dumbbell_Shoulder_Press: { checklist: ["Ribs down, back not arching", "Dumbbells start at about ear height", "Press up and slightly in", "Full lockout overhead", "Both arms move together"] },
  Arnold_Dumbbell_Press: { checklist: ["Starts palms facing in at chin height", "Rotates smoothly while pressing", "Ribs down, no arching", "Full lockout", "Controlled return"] },
  // Horizontal pull
  Bent_Over_Barbell_Row: { checklist: ["Torso about 30–45° from the floor and steady", "Back flat", "Bar pulled to the lower ribs or belly", "No jerking up with the hips", "Full stretch at the bottom"] },
  "One-Arm_Dumbbell_Row": { checklist: ["Back flat, parallel to the bench", "Pulls the elbow toward the hip", "No twisting the torso to lift", "Full stretch at the bottom", "Shoulder stays down, no shrugging"] },
  Seated_Cable_Rows: { checklist: ["Sits tall, small lean only", "Pulls to the belly", "Shoulder blades squeeze at the end", "No rocking back and forth", "Full stretch forward without rounding the low back"] },
  Inverted_Row: { checklist: ["Body in one straight line", "Chest to the bar", "Shoulder blades squeeze at the top", "Hips don't sag", "Controlled lowering"] },
  "T-Bar_Row_with_Handle": { checklist: ["Back flat, chest up", "Pulls to the chest", "Torso angle stays the same", "No jerking with the legs", "Full stretch at the bottom"] },
  // Vertical pull
  Pullups: { view: "from behind or the front", checklist: ["Starts from a full hang", "Shoulders pull down before the elbows bend", "Chin clears the bar", "No kipping or swinging", "Controlled lowering to a full hang"] },
  "Chin-Up": { view: "from the side", checklist: ["Starts from a full hang", "Chest up toward the bar", "Chin clears the bar", "No swinging", "Controlled lowering"] },
  "Wide-Grip_Lat_Pulldown": { view: "from behind or the side", checklist: ["Small lean back, chest up", "Bar pulled to the upper chest, not behind the neck", "Elbows drive down and back", "No rocking the body to move the weight", "Full stretch at the top"] },
  "Close-Grip_Front_Lat_Pulldown": { view: "from the side", checklist: ["Chest up, small lean back", "Pulls to the upper chest", "Elbows drive down to the ribs", "No rocking", "Full stretch at the top"] },
  // Arms and isolation
  Barbell_Curl: { checklist: ["Elbows stay by the sides", "No swinging the body", "Full range: arms straight at the bottom", "Wrists neutral", "Slow lowering"] },
  Dumbbell_Bicep_Curl: { checklist: ["Elbows stay by the sides", "No swinging", "Turns the palm up as it lifts", "Full range", "Slow lowering"] },
  Triceps_Pushdown: { checklist: ["Elbows fixed by the sides", "Only the forearms move", "Full lockout at the bottom", "Shoulders down", "Controlled return to about 90°"] },
  Side_Lateral_Raise: { view: "from the front", checklist: ["Raises to about shoulder height, no higher", "Leads with the elbows, slight bend", "No shrugging the shoulders up", "No swinging the body", "Slow lowering"] },
  Face_Pull: { checklist: ["Rope pulled toward the face, hands apart", "Elbows high, at shoulder height", "Ends with the upper arms turned out", "No leaning back", "Controlled return"] },
  Leg_Extensions: { checklist: ["Knee lined up with the machine's pivot", "Full lockout with a squeeze", "Controlled lowering", "Hips stay in the seat", "No kicking the weight up"] },
  Lying_Leg_Curls: { checklist: ["Hips stay down on the pad", "Full range: heels toward the glutes", "Controlled lowering", "No jerking", "Pad sits just above the heels"] },
  Standing_Calf_Raises: { checklist: ["Full stretch at the bottom", "Rises onto the big toe, not rolling out", "Pause at the top", "Knees straight but not locked", "No bouncing"] },
  // Core and carries
  Plank: { checklist: ["Body in one straight line from head to heels", "Hips don't sag or pike up", "Elbows under the shoulders", "Glutes and trunk tight", "Breathing steady"] },
  Ab_Roller: { checklist: ["Lower back doesn't sag as it rolls out", "Ribs down, slight round in the upper back", "Only goes as far as the trunk can control", "Hips and shoulders move together", "Pulls back with the abs, not the hips"] },
  Hanging_Leg_Raise: { checklist: ["No swinging", "Pelvis curls up at the top, not just the legs lifting", "Shoulders active, not hanging loose", "Controlled lowering", "Legs as straight as the hamstrings allow"] },
  Farmers_Walk: { checklist: ["Tall posture, shoulders down", "No leaning to one side", "Short, quick steps", "Grip tight", "Back flat when lifting and putting down"] },
};

const has = (re: RegExp, s: string) => re.test(s);

/** The family of an exercise, by rules: category first, then the name, then force and muscles. */
export function familyOf(ex: Pick<ExerciseDBItem, "name" | "category"> & Partial<Pick<ExerciseDBItem, "mechanic" | "force" | "equipment" | "primaryMuscles">>): FamilyId {
  const n = ex.name.toLowerCase();
  const cat = (ex.category ?? "").toLowerCase();
  const eq = (ex.equipment ?? "").toLowerCase();
  const m = ex.primaryMuscles ?? [];
  if (cat === "cardio" || has(/\b(treadmill|elliptical|rowing|bicycling|stairmaster|jogging|running|walking, treadmill|recumbent|step mill|jump rope|rope jumping|battling ropes)\b/, n)) return "cardio";
  if (cat === "stretching" || cat === "yoga" || has(/stretch|-smr\b|\bsmr\b|mobility|circles?\b/, n)) return "mobility";
  if (cat === "olympic weightlifting" || has(/\b(clean|snatch|jerk)\b/, n)) return "olympic";
  if (cat === "strongman" || has(/\b(carry|farmer|yoke|atlas|sled|tire flip|log lift|walk)\b/, n)) return "carry";
  if (cat === "plyometrics" || has(/\b(jump|bound|hop|skip|depth drop|plyo)/, n)) return "jump";
  if (has(/lunge|split squat|step-?up|bulgarian|pistol|single[- ]leg squat|one leg .*squat|skater|lateral squat|side split/, n)) return "lunge";
  if (has(/squat|leg press|hack/, n)) return "squat";
  if (has(/deadlift|good ?morning|hip thrust|glute bridge|bridge|hyperextension|back extension|swing|pull[- ]through|rack pull|romanian|glute ham/, n)) return "hinge";
  if (has(/plank|crunch|sit-?up|roll-?out|ab roller|twist|leg raise|knee raise|wood ?chop|pallof|dead bug|bird dog|hollow|v-?up|jackknife|flutter|russian|oblique|side bend|l-sit|toes to bar|pike/, n) || m.includes("abdominals")) return "core";
  if (has(/pull-?up|chin-?up|pulldown|lat pull|muscle-?up|rope climb/, n)) return "vpull";
  if (has(/\brows?\b|rowing|face pull|inverted|pull-?over|bench pull/, n)) return has(/upright/, n) ? "isolation" : "hpull";
  // Raises, flyes, curls and the like before presses, so "rear delt raise with head on bench" isn't a bench press.
  if (has(/\braise\b|\bfly\b|flyes?\b|curl|kickback|skull ?crusher|cross ?over|pec deck/, n)) {
    return /machine|cable/.test(eq) ? "machine" : "isolation";
  }
  if (has(/(overhead|shoulder|military|arnold|push|z) press|handstand|landmine press|press behind|bradford|seated barbell .*press|clean and press/, n)) return "vpush";
  if (has(/bench|chest press|push-?up|\bdips?\b|floor press|board press|pin press|svend|guillotine/, n)) return "hpush";
  const iso = (ex.mechanic ?? "").toLowerCase() === "isolation";
  if (iso && /machine|cable/.test(eq)) return "machine";
  if (iso) return "isolation";
  if (/machine|cable/.test(eq) && has(/fly|flye|pec deck|crossover|extension|curl|raise|kickback|abduct|adduct/, n)) return "machine";
  if (has(/curl|extension|raise|fly|flye|kickback|shrug|pushdown|skullcrusher|crossover|pec deck|calf|wrist|reverse fly/, n)) return "isolation";
  // Fall back on the force and the main muscle.
  const force = (ex.force ?? "").toLowerCase();
  if (force === "push" && m.some((x) => x === "chest" || x === "triceps")) return "hpush";
  if (force === "push" && m.includes("shoulders")) return "vpush";
  if (force === "push" && m.some((x) => x === "quadriceps")) return "squat";
  if (force === "pull" && m.includes("lats")) return "vpull";
  if (force === "pull" && m.some((x) => x === "middle back" || x === "traps")) return "hpull";
  if (m.some((x) => x === "hamstrings" || x === "glutes" || x === "lower back")) return "hinge";
  if (force === "static") return "core";
  return "general";
}

export interface FormGuide {
  family: Family;
  view: string;
  checklist: string[];
  /** True when the lift has its own checklist rather than its family's. */
  ownCues: boolean;
}

export function formGuide(exerciseId: string, ex: Pick<ExerciseDBItem, "name" | "category"> & Partial<ExerciseDBItem>): FormGuide {
  const family = FAMILIES[familyOf(ex)];
  const own = LIFT_CUES[exerciseId];
  return { family, view: own?.view ?? family.view, checklist: own?.checklist ?? family.checklist, ownCues: !!own };
}

/* ---------- Reading the answer ---------- */

const LABELS: [RegExp, "good" | "fix" | "safety" | "next"][] = [
  [/^good\b/i, "good"],
  [/^fix(\s*\d)?\b/i, "fix"],
  [/^safety\b/i, "safety"],
  [/^next(\s*set)?\b/i, "next"],
];
const NONE = /^(none|n\/a|nothing|no(ne)? (issues?|concerns?))\.?$/i;
const MAX = 400;

/** Reads GOOD / FIX 1 / FIX 2 / SAFETY / NEXT SET from a pasted answer. Without any of those, keeps the text as a note. */
export function parseFormReply(text: string, at = new Date().toISOString()): FormCheck | null {
  const clean = text.trim();
  if (!clean) return null;
  const out: FormCheck = { at, fixes: [] };
  let found = false;
  for (const raw of clean.split(/\r?\n/)) {
    // Allow markdown: "**FIX 1:** …", "- GOOD: …".
    const line = raw.replace(/^[\s\-*•#>]+/, "").replace(/\*\*/g, "").trim();
    const m = line.match(/^([a-z ]+\d?)\s*[:\-–]\s*(.+)$/i);
    if (!m) continue;
    const hit = LABELS.find(([re]) => re.test(m[1].trim()));
    if (!hit) continue;
    const value = m[2].trim().slice(0, MAX);
    found = true;
    if (NONE.test(value) || /^["“]?none["”]?\.?$/i.test(value)) continue;
    if (hit[1] === "fix") out.fixes.push(value);
    else if (!out[hit[1]]) out[hit[1]] = value;
  }
  if (!found) out.note = clean.slice(0, 1500);
  return out;
}

/** The last fix the user was told for this exercise, to check again next time. */
export function lastFormFix(history: LoggedWorkout[], current: SessionExercise[] | undefined, exerciseId: string, name: string): string | null {
  return formChecksFor(history, current, exerciseId, name)[0]?.check.fixes[0] ?? null;
}

export interface FormEntry {
  check: FormCheck;
  weight: number;
  reps: number;
  week?: number;
  /** True for a check saved in the session that's running now. */
  now?: boolean;
}

/** Past form checks for an exercise, newest first: this session's, then logged workouts'. */
export function formChecksFor(history: LoggedWorkout[], current: SessionExercise[] | undefined, exerciseId: string, name: string, week?: number): FormEntry[] {
  const same = (e: { exerciseId: string; exerciseName: string }) => e.exerciseId === exerciseId || e.exerciseName.toLowerCase() === name.toLowerCase();
  const out: FormEntry[] = [];
  (current ?? []).filter(same).forEach((e) => e.sets.forEach((s) => s.form && out.push({ check: s.form, weight: s.weight, reps: s.reps, week, now: true })));
  for (const w of history) {
    w.exercises.filter(same).forEach((e) => e.sets.forEach((s) => s.form && out.push({ check: s.form, weight: s.weight, reps: s.reps, week: w.weekNumber })));
  }
  return out.sort((a, b) => b.check.at.localeCompare(a.check.at));
}
