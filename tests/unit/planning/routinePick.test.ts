/* The routine's list of movements: equipment, level and injuries filter it, each family keeps a set number with
 * staples first, and goals add more of what they need. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { injuredJoints, pickForRoutine, type RoutinePickInput } from "../../../src/planning/pick";
import { STAPLES, exerciseTags } from "../../../src/catalogue/tags";
import type { ExerciseDBItem, Injury } from "../../../src/types";

const library = JSON.parse(readFileSync(new URL("../../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const fullGym: RoutinePickInput = { equipment: ["Full Gym"], experienceLevel: "Intermediate", goals: ["Hypertrophy"], injuries: [] };
const names = (list: ExerciseDBItem[]) => new Set(list.map((e) => e.name));
const injury = (area: string, severity: Injury["severity"]): Injury => ({ id: area, area, severity, notes: "", active: true });

describe("routine pick", () => {
  it("keeps every staple and drops skipped movements for a full gym with nothing else filled in", () => {
    const list = pickForRoutine(library, fullGym);
    const got = names(list);
    for (const s of STAPLES) assert.ok(got.has(s), s);
    assert.ok(list.every((e) => exerciseTags(e).tier !== "skip"));
    assert.ok(list.length < library.length * 0.6, `shorter than the library (${list.length})`);
  });

  it("keeps a set number per family, more for staples", () => {
    const list = pickForRoutine(library, fullGym);
    const squats = list.filter((e) => exerciseTags(e).family === "squat");
    assert.ok(squats.length >= 12 && squats.length <= 14, `squat: ${squats.length}`);
    const quadIso = list.filter((e) => exerciseTags(e).family === "isolation" && exerciseTags(e).muscle === "quadriceps");
    assert.ok(quadIso.length >= 1 && quadIso.length <= 9 + 2, `quad isolation: ${quadIso.length}`);
  });

  it("adds more conditioning for fat loss and more olympic lifts for strength", () => {
    const count = (goals: RoutinePickInput["goals"], fam: string) => pickForRoutine(library, { ...fullGym, goals }).filter((e) => exerciseTags(e).family === fam).length;
    assert.ok(count(["Fat Loss"], "cardio") > count(["Hypertrophy"], "cardio"));
    assert.ok(count(["Strength"], "olympic") > count(["Hypertrophy"], "olympic"));
  });

  it("leaves olympic lifts out for beginners", () => {
    const list = pickForRoutine(library, { ...fullGym, experienceLevel: "Beginner" });
    assert.ok(!list.some((e) => exerciseTags(e).family === "olympic"));
  });

  it("drops everything loading a severely injured knee, except warm-up and cool-down work", () => {
    const list = pickForRoutine(library, { ...fullGym, injuries: [injury("Right knee", "Severe")] });
    const got = names(list);
    assert.ok(!got.has("Barbell Squat") && !got.has("Leg Press") && !got.has("Dumbbell Lunges"));
    assert.ok(got.has("Romanian Deadlift") && got.has("Pullups"));
    assert.ok(list.every((e) => exerciseTags(e).role === "prep" || !exerciseTags(e).joints.includes("knee")));
  });

  it("keeps only staples on a moderately injured joint, and ignores inactive injuries", () => {
    const moderate = pickForRoutine(library, { ...fullGym, injuries: [injury("Lower back", "Moderate")] });
    assert.ok(moderate.filter((e) => exerciseTags(e).joints.includes("back")).every((e) => exerciseTags(e).tier === "staple"));
    assert.ok(names(moderate).has("Barbell Deadlift"), "staples stay; the AI is told about the injury");
    const healed = pickForRoutine(library, { ...fullGym, injuries: [{ ...injury("Lower back", "Severe"), active: false }] });
    assert.ok(names(healed).has("Barbell Deadlift"));
  });

  it("keeps recently done movements so they can carry on", () => {
    const niche = library.find((e) => exerciseTags(e).family === "squat" && exerciseTags(e).tier === "niche")!;
    const seeds = ["a", "b", "c", "d", "e", "f"];
    for (const seed of seeds) assert.ok(names(pickForRoutine(library, { ...fullGym, seed, recentIds: [niche.id] })).has(niche.name));
  });

  it("mixes the non-staples by seed, the same each time for the same seed", () => {
    const a1 = pickForRoutine(library, { ...fullGym, seed: "alex:2026-12-01" }).map((e) => e.id).join();
    const a2 = pickForRoutine(library, { ...fullGym, seed: "alex:2026-12-01" }).map((e) => e.id).join();
    const b = pickForRoutine(library, { ...fullGym, seed: "sam:2026-12-01" }).map((e) => e.id).join();
    assert.equal(a1, a2);
    assert.notEqual(a1, b);
  });

  it("only uses the user's equipment", () => {
    const list = pickForRoutine(library, { ...fullGym, equipment: ["Dumbbells"] });
    assert.ok(list.length > 0);
    assert.ok(list.every((e) => e.equipment === "dumbbell"), [...new Set(list.map((e) => e.equipment))].join());
  });

  it("reads joints from an injury's own words", () => {
    assert.deepEqual(injuredJoints({ area: "Left shoulder", notes: "Impingement" }), ["shoulder"]);
    assert.deepEqual(injuredJoints({ area: "Lower back", notes: "Lumbar strain" }), ["back"]);
    assert.deepEqual(injuredJoints({ area: "Arm", notes: "", details: "tennis elbow and sore wrist" }), ["wrist", "elbow"]);
    assert.deepEqual(injuredJoints({ area: "Right knee", notes: "Tender kneecap" }), ["knee"]);
  });

  it("a severe ankle or hip injury keeps jumping, running, lunges and hip work out of the library picks", () => {
    const tagged = (j: string) => library.filter((e) => exerciseTags(e).joints.includes(j as never)).map((e) => e.name);
    for (const n of ["Front Box Jump", "Running, Treadmill", "Standing Calf Raises", "Dumbbell Lunges"]) assert.ok(tagged("ankle").includes(n), `ankle: ${n}`);
    for (const n of ["Barbell Hip Thrust", "Barbell Squat", "Barbell Deadlift"]) assert.ok(tagged("hip").includes(n), `hip: ${n}`);
    // Words inside other words don't count: a crunch isn't a run, a wood chop isn't a hop, a slam isn't foot work.
    assert.ok(!tagged("ankle").some((n) => /crunch|chop|chest pass|slam/i.test(n)));
    const ankle = names(pickForRoutine(library, { ...fullGym, injuries: [injury("Left ankle", "Severe")] }));
    for (const n of ["Front Box Jump", "Running, Treadmill", "Standing Calf Raises", "Dumbbell Lunges"]) assert.ok(!ankle.has(n), n);
    assert.ok(ankle.has("Barbell Bench Press - Medium Grip"), "upper body stays");
    const hip = names(pickForRoutine(library, { ...fullGym, injuries: [injury("Right hip", "Severe")] }));
    assert.ok(!hip.has("Barbell Hip Thrust") && !hip.has("Barbell Squat"));
  });
});
