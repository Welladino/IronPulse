/* Plan test days the way the Tracks step does ("Plan with AI"), and check the answer.
 * Run: npm run test:ai:testdays -- --profile big   (profiles: tests/integration/fixtures/profiles.ts)
 * Saves the full Gemini reply and the app's result to tests/integration/output/. */
import { arg, calls, describeCall, requireKey, save } from "./harness"; // first: sets up the browser shims
import { requestTestPlan } from "../../src/planning/request";
import { testById, testWeeksFor } from "../../src/planning/testDays";
import { PROFILES } from "./fixtures/profiles";

requireKey();
const name = arg("profile", "big");
const make = PROFILES[name];
if (!make) {
  console.error(`No profile "${name}". Choose from: ${Object.keys(PROFILES).join(", ")}`);
  process.exit(2);
}
const profile = make();
const weeks = testWeeksFor(profile.quarterPlan, "phase");
console.log(`Profile "${name}": test weeks ${weeks.join(", ")}\n`);

const problems: string[] = [];
let result: Awaited<ReturnType<typeof requestTestPlan>> | null = null;
let error: string | null = null;
try {
  result = await requestTestPlan(profile, "phase");
} catch (err) {
  error = err instanceof Error ? err.message : String(err);
  problems.push(`App error: ${error}`);
}
if (calls[0]) console.log(describeCall(calls[0]));
if (result) {
  for (const w of weeks) {
    const d = result[String(w)];
    if (!d) { problems.push(`No test day for week ${w}`); continue; }
    console.log(`Week ${w} · ${d.focus}: ${d.tests.map((t) => testById.get(t)?.name).join(", ")}\n  ${d.why ?? ""}`);
    if (d.tests.length < 2 || d.tests.length > 8) problems.push(`Week ${w}: ${d.tests.length} tests`);
  }
  const focuses = new Set(Object.values(result).map((d) => d.focus.toLowerCase()));
  if (focuses.size < 2) problems.push("Every test day has the same focus");
  const used = Object.values(result).flatMap((d) => d.tests);
  const once = [...new Set(used)].filter((t) => used.filter((x) => x === t).length === 1);
  if (once.length) console.log(`\nUsed only once: ${once.join(", ")}`);
}
const file = save(`testdays-${name}`, { profile: name, error, call: calls[0], result });
console.log(`\nSaved: ${file}`);
console.log(problems.length ? `\nFAILED:\n- ${problems.join("\n- ")}` : "\nPassed.");
process.exit(problems.length ? 1 : 0);
