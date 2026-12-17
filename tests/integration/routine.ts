/* Build a routine the way the Plan page does ("Build my routine"), and report what Gemini sent back.
 * Run: npm run test:ai:routine -- --profile big   (profiles: tests/integration/fixtures/profiles.ts)
 * Saves the full Gemini reply and the app's result to tests/integration/output/. */
import { arg, calls, describeCall, requireKey, save, scriptConstants } from "./harness"; // first: sets up the browser shims
import { loadExerciseDatabase } from "../../src/lib/exerciseDb";
import { requestRoutine } from "../../src/lib/plan";
import { PROFILES } from "./fixtures/profiles";

requireKey();
const name = arg("profile", "big");
const make = PROFILES[name];
if (!make) {
  console.error(`No profile "${name}". Choose from: ${Object.keys(PROFILES).join(", ")}`);
  process.exit(2);
}
const runs = Math.max(1, Number(arg("runs", "1")) || 1);

const profile = make();
const tracks = (profile.quarterPlan.tracks ?? []).filter((t) => t.enabled);
console.log(`Profile "${name}": ${profile.goals.length} goals, ${profile.injuries.length} injuries, ${profile.quarterPlan.phases.length} phases`);
tracks.forEach((t) => console.log(`  · ${t.name}: ${t.scheduleMode === "dedicated_days" ? `${t.days?.length ?? t.daysPerWeek} days/week` : "add-on to every session"}`));
console.log(process.env.OPENROUTER_API_KEY
  ? `Script settings: OpenRouter, model ${process.env.OPENROUTER_MODEL || "google/gemini-3.8-flash"}\n`
  : `Script settings: model ${process.env.GEMINI_MODEL || scriptConstants.DEFAULT_MODEL}, max output ${scriptConstants.MAX_OUTPUT_TOKENS} tokens\n`);

const { exercises } = await loadExerciseDatabase(true);
const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
console.log(`Exercise catalogue: ${exercises.length} movements\n`);

let failures = 0;
for (let run = 1; run <= runs; run++) {
  const before = calls.length;
  let result: Awaited<ReturnType<typeof requestRoutine>> | null = null;
  let error: string | null = null;
  try {
    result = await requestRoutine(profile, exercises, exerciseMap);
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    failures++;
  }
  const call = calls[before];
  console.log(`Run ${run}/${runs}: ${error ? "FAILED" : "OK"}`);
  if (call) console.log(`  ${describeCall(call)}`);
  if (error) console.log(`  App error: ${error}`);
  if (result) {
    result.phaseDays.forEach((days, i) => {
      const ex = days.reduce((n, d) => n + d.exercises.length, 0);
      console.log(`  Phase ${i + 1}: ${days.length} days, ${ex} exercises`);
    });
  }
  const answer = (call?.raw as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (answer) console.log(`  Answer: ${answer.length.toLocaleString()} chars, ends with: …${JSON.stringify(answer.slice(-60))}`);
  const file = save(`routine-${name}-run${run}`, { profile: name, error, call, answer, result });
  console.log(`  Saved: ${file}\n`);
}

console.log(failures ? `${failures} of ${runs} run(s) failed.` : `All ${runs} run(s) passed.`);
process.exit(failures ? 1 : 0);
