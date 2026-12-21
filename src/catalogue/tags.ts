/* Tags for every movement in the library: what kind of movement it is, how common it is in real gyms, which joints
 * it loads, whether it is counted in reps or time, and what part of a session it can play. The free library has none
 * of this. Tags come from rules (category, mechanic, force, muscle and name) plus the hand-picked lists below, so they
 * also cover anything the library adds later. Plan: docs/planning/research/
 * 2026-12-18_exercise-selection-and-rotation_research.md. Report for review: npm run tags:report. */
import type { ExerciseDBItem } from "../types";

/** The movement pattern: a slot in a plan asks for one of these (plus a muscle for "isolation"). */
export type MovementFamily =
  | "squat" | "lunge" | "hinge" | "h-push" | "v-push" | "h-pull" | "v-pull" | "olympic" | "carry"
  | "core" | "isolation" | "plyo" | "cardio" | "mobility" | "stretch" | "smr";

/** staple: common in real gyms, plans lean on these. niche: fine now and then. skip: never offered to the AI. */
export type Tier = "staple" | "niche" | "skip";
export type Joint = "knee" | "back" | "shoulder" | "wrist" | "elbow" | "hip" | "ankle" | "foot";
/** reps: sets × reps. time: held or done for seconds or minutes (stretches, foam rolling, planks, cardio, carries). */
export type Measure = "reps" | "time";
/** main: can lead a session as its big lift. accessory: supporting lift. prep: warm-up and cool-down. conditioning: cardio and power work. */
export type Role = "main" | "accessory" | "prep" | "conditioning";

export interface ExerciseTags {
  family: MovementFamily;
  muscle: string;
  tier: Tier;
  joints: Joint[];
  measure: Measure;
  role: Role;
}

/* ---------- Hand-picked lists (exact library names) ---------- */

/** The movements most gyms and coaches use. Everything not listed and not skipped is "niche". */
export const STAPLES: string[] = [
  // Squat and lunge
  "Barbell Squat", "Barbell Full Squat", "Front Barbell Squat", "Front Squat (Clean Grip)", "Goblet Squat", "Dumbbell Squat",
  "Hack Squat", "Leg Press", "Smith Machine Squat", "Box Squat", "Bodyweight Squat",
  "Barbell Lunge", "Barbell Walking Lunge", "Dumbbell Lunges", "Dumbbell Rear Lunge", "Bodyweight Walking Lunge",
  "Split Squat with Dumbbells", "Split Squats", "Dumbbell Step Ups", "Barbell Step Ups",
  // Hinge
  "Barbell Deadlift", "Romanian Deadlift", "Stiff-Legged Dumbbell Deadlift", "Stiff-Legged Barbell Deadlift", "Sumo Deadlift",
  "Trap Bar Deadlift", "Rack Pulls", "Good Morning", "Barbell Hip Thrust", "Barbell Glute Bridge", "Single Leg Glute Bridge",
  "Butt Lift (Bridge)", "Hyperextensions (Back Extensions)", "Kettlebell One-Legged Deadlift", "One-Arm Kettlebell Swings",
  "Pull Through", "Glute Ham Raise", "Natural Glute Ham Raise", "Reverse Hyperextension",
  // Horizontal push
  "Barbell Bench Press - Medium Grip", "Barbell Incline Bench Press - Medium Grip", "Decline Barbell Bench Press",
  "Dumbbell Bench Press", "Incline Dumbbell Press", "Decline Dumbbell Bench Press", "Machine Bench Press", "Leverage Chest Press",
  "Smith Machine Bench Press", "Smith Machine Incline Bench Press", "Cable Chest Press", "Pushups", "Incline Push-Up",
  "Push-Ups With Feet Elevated", "Close-Grip Barbell Bench Press", "Floor Press", "Dumbbell Floor Press",
  "Push-Ups - Close Triceps Position",
  // Vertical push
  "Standing Military Press", "Seated Barbell Military Press", "Barbell Shoulder Press", "Dumbbell Shoulder Press",
  "Seated Dumbbell Press", "Standing Dumbbell Press", "Arnold Dumbbell Press", "Machine Shoulder (Military) Press",
  "Leverage Shoulder Press", "Smith Machine Overhead Shoulder Press", "Push Press", "Handstand Push-Ups",
  "Two-Arm Kettlebell Military Press", "Dips - Chest Version", "Dips - Triceps Version", "Parallel Bar Dip", "Bench Dips",
  // Vertical pull
  "Pullups", "Chin-Up", "Weighted Pull Ups", "Band Assisted Pull-Up", "Wide-Grip Lat Pulldown", "Close-Grip Front Lat Pulldown",
  "V-Bar Pulldown", "Underhand Cable Pulldowns", "One Arm Lat Pulldown", "Full Range-Of-Motion Lat Pulldown",
  // Horizontal pull
  "Bent Over Barbell Row", "Bent Over Two-Dumbbell Row", "One-Arm Dumbbell Row", "Seated Cable Rows",
  "Seated One-arm Cable Pulley Rows", "T-Bar Row with Handle", "Lying T-Bar Row", "Inverted Row", "Dumbbell Incline Row",
  "Reverse Grip Bent-Over Rows", "Leverage High Row", "Leverage Iso Row", "One-Arm Kettlebell Row", "Suspended Row",
  // Chest and shoulder isolation
  "Dumbbell Flyes", "Incline Dumbbell Flyes", "Cable Crossover", "Low Cable Crossover", "Butterfly", "Flat Bench Cable Flyes",
  "Incline Cable Flye", "Straight-Arm Dumbbell Pullover", "Side Lateral Raise", "Seated Side Lateral Raise",
  "Cable Seated Lateral Raise", "One-Arm Side Laterals", "Front Dumbbell Raise", "Front Cable Raise", "Front Plate Raise",
  "Reverse Flyes", "Reverse Machine Flyes", "Cable Rear Delt Fly", "Seated Bent-Over Rear Delt Raise", "Face Pull",
  "Band Pull Apart", "External Rotation with Band", "External Rotation with Cable", "Lateral Raise - With Bands",
  "Straight-Arm Pulldown", "Rope Straight-Arm Pulldown",
  // Traps
  "Barbell Shrug", "Dumbbell Shrug", "Cable Shrugs", "Scapular Pull-Up",
  // Arms
  "Barbell Curl", "EZ-Bar Curl", "Dumbbell Bicep Curl", "Dumbbell Alternate Bicep Curl", "Hammer Curls", "Alternate Hammer Curl",
  "Incline Dumbbell Curl", "Preacher Curl", "Machine Preacher Curls", "Concentration Curls", "Cable Hammer Curls - Rope Attachment",
  "Standing Biceps Cable Curl", "Spider Curl", "Cable Preacher Curl", "Reverse Barbell Curl",
  "Triceps Pushdown", "Triceps Pushdown - Rope Attachment", "Triceps Pushdown - V-Bar Attachment", "Reverse Grip Triceps Pushdown",
  "EZ-Bar Skullcrusher", "Lying Triceps Press", "Cable Rope Overhead Triceps Extension", "Triceps Overhead Extension with Rope",
  "Standing Dumbbell Triceps Extension", "Seated Triceps Press", "Tricep Dumbbell Kickback", "Machine Triceps Extension",
  "Close-Grip Dumbbell Press", "Seated Dumbbell Palms-Up Wrist Curl", "Seated Dumbbell Palms-Down Wrist Curl",
  // Leg isolation
  "Leg Extensions", "Lying Leg Curls", "Seated Leg Curl", "Standing Leg Curl", "Ball Leg Curl", "Standing Calf Raises",
  "Seated Calf Raise", "Standing Dumbbell Calf Raise", "Calf Press On The Leg Press Machine", "Smith Machine Calf Raise",
  "Thigh Adductor", "Thigh Abductor", "Cable Hip Adduction", "One-Legged Cable Kickback", "Glute Kickback", "Monster Walk",
  "Band Hip Adductions",
  // Core
  "Plank", "Side Bridge", "Dead Bug", "Hanging Leg Raise", "Cable Crunch", "Ab Roller", "Barbell Ab Rollout - On Knees",
  "Pallof Press", "Russian Twist", "Reverse Crunch", "Crunches", "Air Bike", "Standing Cable Wood Chop", "Flat Bench Lying Leg Raise",
  "Decline Crunch", "Ab Crunch Machine", "Exercise Ball Crunch", "Superman", "Knee/Hip Raise On Parallel Bars",
  // Carries, cardio and power
  "Farmer's Walk", "Sled Push", "Bicycling, Stationary", "Rowing, Stationary", "Running, Treadmill", "Walking, Treadmill",
  "Jogging, Treadmill", "Elliptical Trainer", "Stairmaster", "Fan Bike", "Recumbent Bike", "Rope Jumping", "Jumping Jacks",
  "Burpees", "Battling Ropes", "Step Mill", "Box Jump (Multiple Response)", "Front Box Jump", "Mountain Climbers",
  "Standing Long Jump", "Split Jump", "Lateral Bound", "Overhead Slam", "Medicine Ball Chest Pass", "Knee Tuck Jump", "Star Jump",
  "Freehand Jump Squat", "Plyo Push-up", "One-Arm Medicine Ball Slam",
  // Olympic lifts
  "Power Clean", "Hang Clean", "Clean and Jerk", "Snatch", "Hang Snatch", "Power Snatch",
  // Warm-up and cool-down
  "World's Greatest Stretch", "Inchworm", "Arm Circles", "Standing Hip Circles", "Ankle Circles", "Shoulder Circles", "Cat Stretch",
  "Child's Pose", "Kneeling Hip Flexor", "90/90 Hamstring", "Hamstring Stretch", "Quad Stretch", "Calf Stretch Hands Against Wall",
  "Chest And Front Of Shoulder Stretch", "Dynamic Chest Stretch", "Dynamic Back Stretch", "Upper Back Stretch", "Standing Hip Flexors",
  "Triceps Stretch", "Shoulder Stretch", "Adductor/Groin", "Hug Knees To Chest", "Runner's Stretch", "Pelvic Tilt Into Bridge",
  "Lying Glute", "Seated Hamstring", "Spinal Stretch",
  // Foam rolling
  "Quadriceps-SMR", "Hamstring-SMR", "Calves-SMR", "Iliotibial Tract-SMR", "Latissimus Dorsi-SMR", "Piriformis-SMR",
  "Rhomboids-SMR", "Adductor",
];

/** Never offered: special equipment (chains, reverse bands, blocks, strongman gear), outdoor or pool cardio, neck harness work. */
const SKIP_NAMES = new Set([
  "Atlas Stone Trainer", "Atlas Stones", "Axle Deadlift", "Keg Load", "Backward Drag", "Bear Crawl Sled Drags", "Car Deadlift",
  "Conan's Wheel", "Rickshaw Deadlift", "Rickshaw Carry", "Sandbag Load", "Sled Drag - Harness", "Tire Flip", "Yoke Walk",
  "Circus Bell", "Log Lift", "Crucifix", "Forward Drag with Press", "Power Stairs", "Sled Overhead Backward Walk", "Sled Reverse Flye",
  "Sled Overhead Triceps Extension", "Sled Row", "Swimming, Breaststroke", "Swimming, Backstroke", "Swimming, Butterfly",
  "Swimming, Freestyle", "Kickboard Swimming", "Aqua Jogging", "Rowing, On Water", "Skating", "Seated Head Harness Neck Resistance",
  "Lying Face Down Plate Neck Resistance", "Lying Face Up Plate Neck Resistance", "Kipping Muscle Up", "Rack Delivery",
  "Heaving Snatch Balance", "Jerk Balance", "Frankenstein Squat", "Anti-Gravity Press", "Barbell Guillotine Bench Press",
  "Neck Press", "Standing Barbell Press Behind Neck", "Wide-Grip Pulldown Behind The Neck", "Push Press - Behind the Neck",
  "Car Drivers", "Gorilla Chin/Crunch", "Otis-Up", "Spell Caster", "Linear 3-Part Start Technique", "Linear Acceleration Wall Drill",
  "Moving Claw Series",
]);
const SKIP_PATTERN = /chains?\b|reverse band|from blocks|\bboard press\b/i;

/** Family where the rules would guess wrong. */
const FAMILY_OVERRIDES: Record<string, MovementFamily> = {
  "Straight-Arm Pulldown": "isolation", "Rope Straight-Arm Pulldown": "isolation", "Cable Incline Pushdown": "isolation",
  "Face Pull": "isolation", "Weighted Sissy Squat": "isolation", "Kettlebell Thruster": "squat", "Battling Ropes": "cardio",
  "Farmer's Walk": "carry", "Sled Push": "cardio", "Prowler Sprint": "cardio", "Kettlebell Turkish Get-Up (Lunge style)": "core",
  "Kettlebell Turkish Get-Up (Squat style)": "core", "Freehand Jump Squat": "plyo", "Weighted Jump Squat": "plyo",
  "Kneeling Jump Squat": "plyo", "Squat Jerk": "olympic", "Clean Deadlift": "hinge", "Snatch Deadlift": "hinge",
  "Romanian Deadlift from Deficit": "hinge", "Wide Stance Stiff Legs": "hinge", "Inchworm": "mobility",
  "World's Greatest Stretch": "mobility", "Superman": "core", "Air Bike": "core", "Mountain Climbers": "plyo",
  "Rope Climb": "v-pull", "Kettlebell Pirate Ships": "isolation", "Iron Cross": "isolation", "Upright Barbell Row": "isolation",
  "Front Squat (Clean Grip)": "squat", "Around The Worlds": "isolation", "Flutter Kicks": "core", "Hip Flexion with Band": "isolation",
  "Scapular Pull-Up": "isolation", "Kettlebell Halo": "isolation", "Kettlebell Halo with Overhead Extension": "isolation",
  "Dip Machine": "v-push",
};

/** Counted in time though the rules would say reps (and the other way round). */
const TIMED_OVERRIDES: Record<string, Measure> = {
  "Farmer's Walk": "time", "Sled Push": "time", "Monster Walk": "time", "Battling Ropes": "time", "Mountain Climbers": "time",
  "Jumping Jacks": "time", "Rope Jumping": "time", "Burpees": "reps", "Wall Sit": "time", "One Handed Hang": "time",
  "Dead Bug": "reps", "Pallof Press": "reps", "Inchworm": "reps", "World's Greatest Stretch": "reps", "Superman": "reps",
  "Isometric Wipers": "time", "Isometric Chest Squeezes": "time",
};

/* ---------- Rules ---------- */

const has = (name: string, re: RegExp) => re.test(name);

function familyOf(ex: ExerciseDBItem): MovementFamily {
  const over = FAMILY_OVERRIDES[ex.name];
  if (over) return over;
  const n = ex.name;
  const cat = (ex.category || "").toLowerCase();
  const muscle = (ex.primaryMuscles[0] || "").toLowerCase();
  const compound = (ex.mechanic || "").toLowerCase() === "compound";
  const force = (ex.force || "").toLowerCase();

  if (has(n, /-SMR\b/) || (muscle === "adductors" && ex.equipment === "foam roll")) return "smr";
  if (cat === "stretching") return has(n, /circles?\b|rotations?\b|dynamic|groiners|leg swing/i) ? "mobility" : "stretch";
  if (cat === "cardio") return "cardio";
  if (cat === "plyometrics") return "plyo";
  if (has(n, /farmer|carry|yoke|suitcase/i)) return "carry";
  if (has(n, /sled (push|drag)|prowler|tire flip/i)) return "cardio";
  if (cat === "olympic weightlifting" || has(n, /\b(snatch|clean|jerk)\b|high pull\b/i)) return has(n, /deadlift|shrug/i) ? (has(n, /shrug/i) ? "isolation" : "hinge") : "olympic";
  if (muscle === "abdominals") return "core";
  if (has(n, /tricep|tate press|jm press/i) && !has(n, /bench press|push-?up|dip/i)) return "isolation";
  if (has(n, /calf|wrist|shrug|curl\b|curls\b|extension\b|kickback|raise\b|raises\b|fly\b|flye|flyes|crossover|pullover|pushdown|adduct|abduct/i) && !has(n, /hip raise|leg raise/i)) {
    // Isolation by name, except leg curls and calf work that the library marks compound are still isolation.
    if (!has(n, /good morning|deadlift|glute ham|back extension|hyperextension/i)) return "isolation";
  }
  if (has(n, /deadlift|good morning|romanian|hip thrust|glute bridge|\bbridge\b|hyperextension|back extension|pull through|rack pull|glute.?ham|swing/i)) return "hinge";
  if (has(n, /lunge|step.?up|split squat|split squats|pistol|single-leg high box|one leg barbell squat/i)) return "lunge";
  if (has(n, /squat|leg press|hack/i)) return "squat";
  if (has(n, /pulldown|pull-?ups?\b|pullups|\bchin|muscle up/i)) return "v-pull";
  if (has(n, /\brows?\b/i) && !has(n, /upright|row to neck|rows to neck/i)) return "h-pull";
  if (has(n, /\bdips?\b|handstand/i)) return "v-push";
  if (has(n, /bench press|push-?ups?|pushups|floor press|chest press|svend|jm press|pin press|bench with/i)) return "h-push";
  if (has(n, /press|jammer/i)) return muscle === "chest" || muscle === "triceps" ? "h-push" : "v-push";
  if (compound) {
    if (muscle === "chest") return "h-push";
    if (muscle === "shoulders" && force === "push") return "v-push";
    if (muscle === "lats") return "v-pull";
    if (muscle === "middle back") return "h-pull";
    if (muscle === "quadriceps") return "squat";
    if (muscle === "hamstrings" || muscle === "glutes" || muscle === "lower back") return "hinge";
  }
  return "isolation";
}

function measureOf(ex: ExerciseDBItem, family: MovementFamily): Measure {
  const over = TIMED_OVERRIDES[ex.name];
  if (over) return over;
  if (["stretch", "smr", "cardio", "carry"].includes(family)) return "time";
  if (family === "mobility") return has(ex.name, /circles?\b|rotations?\b/i) ? "reps" : "time";
  if ((ex.force || "").toLowerCase() === "static" && !has(ex.name, /press|squeeze|pinch|crunch/i) && family !== "isolation") return "time";
  if (has(ex.name, /plank|side bridge|\bhold\b|isometric|vacuum|wall sit/i) && family !== "hinge") return "time";
  return "reps";
}

function tierOf(ex: ExerciseDBItem): Tier {
  if (SKIP_NAMES.has(ex.name) || SKIP_PATTERN.test(ex.name) || (ex.category || "").toLowerCase() === "strongman") {
    return STAPLE_SET.has(ex.name) ? "staple" : "skip";
  }
  if (STAPLE_SET.has(ex.name)) return "staple";
  return "niche";
}

function jointsOf(ex: ExerciseDBItem, family: MovementFamily): Joint[] {
  const n = ex.name;
  const j = new Set<Joint>();
  const barbell = ex.equipment === "barbell";
  if (["squat", "lunge"].includes(family) || family === "plyo" && ex.primaryMuscles.some((m) => /quad|hamstring|calves|adductor|glute/.test(m))) j.add("knee");
  if (has(n, /leg extension|sissy|jump|hop|bound|box/i)) j.add("knee");
  if (family === "hinge" || family === "olympic") j.add("back");
  if (barbell && (family === "squat" || has(n, /bent over|good morning|t-bar/i))) j.add("back");
  if (family === "v-push" || family === "olympic" || has(n, /behind (the )?neck|upright|handstand|muscle up|kipping|dip/i)) j.add("shoulder");
  if (family === "h-push" && (barbell || has(n, /dip|decline/i))) j.add("shoulder");
  if (has(n, /push-?up|pushups|front squat|clean|snatch|wrist|plank|handstand|burpee|mountain climber/i)) j.add("wrist");
  if (has(n, /skull|triceps? extension|lying triceps|jm press|close-grip|chin-up|preacher|dip/i)) j.add("elbow");
  // Hip: squats, lunges, hinges and work aimed at the hip muscles.
  if (["squat", "lunge", "hinge", "olympic"].includes(family) || has(n, /hip thrust|glute bridge|adduct|abduct|sumo|good morning|kickback|leg raise|knee raise|fire hydrant/i)) j.add("hip");
  // Ankle and foot: jumping, running, calf raises and single-leg stepping.
  const lowerPlyo = family === "plyo" && ex.primaryMuscles.some((m) => /quad|hamstring|calves|adductor|glute/.test(m));
  const impact = lowerPlyo || has(n, /jump|\bhops?\b|\bbound|\bskip|sprint|\brun|\bjog|burpee|calf raise|calf press|toe raise/i);
  if (impact || family === "lunge" || has(n, /step.?up|ankle|tibialis/i)) j.add("ankle");
  if (impact || has(n, /\bfoot\b|\btoes?\b/i)) j.add("foot");
  return [...j];
}

function roleOf(ex: ExerciseDBItem, family: MovementFamily): Role {
  if (["mobility", "stretch", "smr"].includes(family)) return "prep";
  if (["cardio", "plyo", "carry"].includes(family)) return "conditioning";
  const loadable = ["barbell", "dumbbell", "machine", "cable", "kettlebells", "body only", "e-z curl bar", "other"].includes(ex.equipment ?? "body only");
  const big = ["squat", "hinge", "h-push", "v-push", "h-pull", "v-pull", "olympic"].includes(family);
  if (big && loadable && (ex.mechanic || "").toLowerCase() === "compound") return "main";
  return "accessory";
}

/* ---------- Public ---------- */

const STAPLE_SET = new Set(STAPLES);
const cache = new Map<string, ExerciseTags>();

/** The tags for one movement, worked out once and kept. */
export function exerciseTags(ex: ExerciseDBItem): ExerciseTags {
  if (ex.training) return { family: ex.training.family, muscle: (ex.primaryMuscles[0] || "other").toLowerCase(), tier: "staple", joints: ex.training.joints, measure: ex.training.measure, role: roleOf(ex, ex.training.family) };
  const hit = cache.get(ex.id);
  if (hit) return hit;
  const family = familyOf(ex);
  const tags: ExerciseTags = {
    family,
    muscle: (ex.primaryMuscles[0] || "other").toLowerCase(),
    tier: tierOf(ex),
    joints: jointsOf(ex, family),
    measure: measureOf(ex, family),
    role: roleOf(ex, family),
  };
  cache.set(ex.id, tags);
  return tags;
}
