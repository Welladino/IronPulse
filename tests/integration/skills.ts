/* Checks each skill's example file with the app's own importer, so the skill and the importer can't drift apart.
 * Run: npx tsx tests/integration/skills.ts (no API key or network needed). */
import { parseCSVToWorkouts } from "../../src/data/storage";
import { EXAMPLE_CSV } from "../../src/content/skills/workoutImport";

const workouts = parseCSVToWorkouts(EXAMPLE_CSV, new Map());
const sets = workouts.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.length, 0), 0);
const problems: string[] = [];
if (workouts.length !== 2) problems.push(`expected 2 sessions, got ${workouts.length}`);
if (sets !== 5) problems.push(`expected 5 sets, got ${sets}`);
const lower = workouts.find((w) => w.dayName === "Lower A");
if (lower?.jointComfort !== "Mild Tightness") problems.push(`joint comfort not read: ${lower?.jointComfort}`);
if (lower?.weekNumber !== 1) problems.push("week not read");
const squat = lower?.exercises.find((e) => e.exerciseName === "Barbell Squat");
if (squat?.sets[0].weight !== 80 || squat?.sets[0].rpe !== 7.5) problems.push("squat weight or RPE not read");
if (squat?.primaryMuscles.join("|") !== "quadriceps|glutes") problems.push(`muscles not read: ${squat?.primaryMuscles}`);
console.log(problems.length ? `FAILED\n- ${problems.join("\n- ")}` : `OK: example imports as ${workouts.length} sessions, ${sets} sets`);
process.exit(problems.length ? 1 : 0);
