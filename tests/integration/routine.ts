/* Build a routine the way the Plan page does ("Build my routine"), and report what the AI (DeepSeek) sent back.
 * Run: npm run test:ai:routine -- --profile big   (profiles: tests/integration/fixtures/profiles.ts)
 * Saves the full AI reply and the app's result to tests/integration/output/. */
import { TEST_MODEL, arg, calls, describeCall, requireKey, save, scriptConstants } from "./harness"; // first: sets up the browser shims
import { mergeCatalogue } from "../../src/lib/exerciseDb";
import { readFileSync } from "node:fs";
import type { ExerciseDBItem } from "../../src/types";
import { requestRoutine } from "../../src/lib/plan";
import { exerciseTags } from "../../src/lib/exerciseTags";
import { buildRotation } from "../../src/lib/rotation";
import type { MuscleEmphasis, RoutineDay } from "../../src/types";
import { backToBack, clashText, coverageGaps, focusOf, weeklyLoad } from "../../src/lib/coverage";
import { muscleLabel } from "../../src/lib/muscles";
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
// --focus lower:glute-med,adductors  sets the Profile's muscle focus (emphasis, then muscles to prioritise).
const focusArg = arg("focus", "");
if (focusArg) {
  const [emphasis, muscles = ""] = focusArg.split(":");
  profile.muscleFocus = { emphasis: emphasis as MuscleEmphasis, muscles: muscles.split(",").filter(Boolean), stability: arg("stability", "on") !== "off" };
  console.log(`Muscle focus: ${focusArg}${profile.muscleFocus.stability ? " + stability" : ""}`);
}
const tracks = (profile.quarterPlan.tracks ?? []).filter((t) => t.enabled);
console.log(`Profile "${name}": ${profile.goals.length} goals, ${profile.injuries.length} injuries, ${profile.quarterPlan.phases.length} phases`);
tracks.forEach((t) => console.log(`  · ${t.name}: ${t.scheduleMode === "dedicated_days" ? `${t.days?.length ?? t.daysPerWeek} days/week` : "add-on to every session"}`));
console.log(`Script settings: OpenRouter, model ${TEST_MODEL}, max output ${scriptConstants.MAX_OUTPUT_TOKENS} tokens\n`);

const snapshot = (name: string) => JSON.parse(readFileSync(new URL(`../../public/catalogue/${name}-v1.json`, import.meta.url), "utf8")) as ExerciseDBItem[];
const exercises = mergeCatalogue(snapshot("gym"), snapshot("yoga"));
const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
console.log(`Exercise catalogue: ${exercises.length} movements\n`);

/** Staples a plan for a full gym would normally draw on; before the even spread, the AI never saw most of them. */
const STAPLES = ["Barbell Squat", "Pullups", "Romanian Deadlift", "Standing Military Press", "Wide-Grip Lat Pulldown", "Seated Cable Rows", "Leg Press", "Lying Leg Curls", "Leg Extensions", "Plank", "Barbell Bench Press - Medium Grip", "Dumbbell Bench Press"];

/** How varied the picks are: distinct movements, how many start with A–F (34% of the library), and staples used. */
function reportVariety(names: string[]) {
  const distinct = [...new Set(names)];
  const early = distinct.filter((n) => /^[0-9a-f]/i.test(n)).length;
  const staples = STAPLES.filter((s) => distinct.includes(s));
  console.log(`  Variety: ${distinct.length} distinct of ${names.length} picks · A–F ${Math.round((100 * early) / Math.max(1, distinct.length))}% (library 34%)`);
  console.log(`  Staples used: ${staples.length}/${STAPLES.length}${staples.length ? ` (${staples.join(", ")})` : ""}`);
}

/** The weekly rotation built from this routine, as the app would: how much changes and how often it had to give in. */
function reportRotation(phaseDays: RoutineDay[][]) {
  const phases = profile.quarterPlan.phases;
  const phaseRoutines = Object.fromEntries(phases.map((ph, i) => [ph.id, phaseDays[i] ?? phaseDays[phaseDays.length - 1] ?? []]));
  const p = { ...profile, quarterPlan: { ...profile.quarterPlan, startDate: profile.quarterPlan.startDate ?? "2026-12-21", phaseRoutines } };
  const started = Date.now();
  const rot = buildRotation(p, exercises);
  if (!rot) return console.log("  Rotation: none (no slots)");
  const slots = Object.values(rot.weeks).reduce((n, w) => n + Object.keys(w).length, 0);
  let changed = 0, pairs = 0;
  for (let w = 2; w <= 12; w++) for (const [uid, i] of Object.entries(rot.weeks[String(w)] ?? {})) {
    const before = rot.weeks[String(w - 1)]?.[uid];
    if (before === undefined) continue;
    pairs++;
    if (before !== i) changed++;
  }
  console.log(`  Rotation: ${rot.ids.length} distinct movements over 12 weeks · ${Math.round((100 * changed) / Math.max(1, pairs))}% of slots change week to week · ${rot.repeats?.length ?? 0} early repeats, ${rot.blocked?.length ?? 0} blocked of ${slots} · built in ${Date.now() - started} ms`);
}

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
      if (i === 0) days.forEach((d) => console.log(`    ${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][d.weekday ?? 0]} · ${d.track ?? "?"} · "${d.dayName}" · ${d.exercises.length} exercises`));
    });
    result.phaseDays.forEach((days, i) => {
      const gaps = coverageGaps(weeklyLoad(days, exerciseMap), focusOf(profile));
      const clashes = backToBack(days, exerciseMap);
      console.log(`  Phase ${i + 1} coverage: ${gaps.length ? gaps.map((g) => `${muscleLabel(g.muscle)} ${g.have}/${g.want}${g.kind === "main" ? "" : ` (${g.kind})`}`).join(", ") : "every target met"}${clashes.length ? ` · back-to-back: ${clashes.map(clashText).join("; ")}` : ""}`);
    });
    console.log(`  Fixed to match the setup: ${result.fixes.length}${result.fixes.length ? ` (e.g. ${result.fixes.slice(0, 4).join(" | ")})` : ""}`);
    reportVariety(result.phaseDays.flat().flatMap((d) => d.exercises.map((e) => e.exerciseName)));
    reportRotation(result.phaseDays);
    const timed = result.phaseDays.flat().flatMap((d) => d.exercises).filter((e) => exerciseMap.has(e.exerciseId) && exerciseTags(exerciseMap.get(e.exerciseId)!).measure === "time");
    const asTime = timed.filter((e) => /\d\s*(s|sec|secs|seconds|min|mins|minutes)\b|\d+:\d\d/i.test(e.targetReps));
    console.log(`  Timed movements given a time: ${asTime.length}/${timed.length}${timed.length > asTime.length ? ` (e.g. ${timed.filter((e) => !asTime.includes(e)).slice(0, 3).map((e) => `${e.exerciseName}: "${e.targetReps}"`).join("; ")})` : ""}`);
  }
  const raw = call?.raw as { candidates?: { content?: { parts?: { text?: string }[] } }[]; choices?: { message?: { content?: string } }[] } | undefined;
  const answer = raw?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? raw?.choices?.[0]?.message?.content ?? "";
  if (answer) console.log(`  Answer: ${answer.length.toLocaleString()} chars, ends with: …${JSON.stringify(answer.slice(-60))}`);
  const file = save(`routine-${name}-run${run}`, { profile: name, error, call, answer, result });
  console.log(`  Saved: ${file}\n`);
}

console.log(failures ? `${failures} of ${runs} run(s) failed.` : `All ${runs} run(s) passed.`);
process.exit(failures ? 1 : 0);
