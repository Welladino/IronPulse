/* Phase 2: finer muscles for every movement, muscle focus in the picked list and the prompt, and weekly coverage. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MUSCLES, STABILITY_MUSCLES, muscleUse, type Muscle } from "../../../src/catalogue/muscles";
import { exerciseTags } from "../../../src/catalogue/tags";
import { pickForRoutine } from "../../../src/planning/pick";
import { backToBack, coverageGaps, effectiveSets, focusOf, priorityMuscles, weeklyLoad, DEFAULT_FOCUS, muscleTarget, targetReasons, targetsFor } from "../../../src/planning/coverage";
import { focusText } from "../../../src/ai/prompts/routine";
import { createBlankProfile } from "../../../src/data/storage";
import type { ExerciseDBItem, MuscleFocus, PlannedExercise, RoutineDay } from "../../../src/types";

const library = [...JSON.parse(readFileSync(new URL("../../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[], ...(JSON.parse(readFileSync(new URL("../../../public/catalogue/exercises-v2.json", import.meta.url), "utf8")) as ExerciseDBItem[]).filter((e) => e.id.startsWith("ip_"))];
const byName = (n: string) => library.find((e) => e.name === n)!;
const map = new Map(library.map((e) => [e.id, e]));
const PREP = ["mobility", "stretch", "smr"];

describe("muscles for every movement", () => {
  it("gives every training movement at least one direct muscle", () => {
    const training = library.filter((e) => exerciseTags(e).tier !== "skip" && !PREP.includes(exerciseTags(e).family));
    const missing = training.filter((e) => !muscleUse(e).direct.length).map((e) => e.name);
    assert.deepEqual(missing, []);
  });

  it("lists each muscle once, in its strongest use", () => {
    for (const e of library) {
      const u = muscleUse(e);
      const all = [...u.direct, ...u.indirect, ...u.stabilisers];
      assert.equal(new Set(all).size, all.length, e.name);
    }
  });

  it("tells the shoulder heads and small stabilisers apart", () => {
    assert.deepEqual(muscleUse(byName("Side Lateral Raise")).direct, ["side-delts"]);
    assert.deepEqual(muscleUse(byName("Standing Military Press")).direct, ["front-delts"]);
    assert.ok(muscleUse(byName("Face Pull")).direct.includes("rotator-cuff"));
    assert.deepEqual(muscleUse(byName("External Rotation with Band")).direct, ["rotator-cuff"]);
    assert.deepEqual(muscleUse(byName("Monster Walk")).direct, ["glute-med"]);
    assert.deepEqual(muscleUse(byName("Pallof Press")).direct, ["obliques"]);
    assert.ok(muscleUse(byName("Dumbbell Lunges")).stabilisers.includes("glute-med"));
    assert.ok(muscleUse(byName("Barbell Bench Press - Medium Grip")).stabilisers.includes("rotator-cuff"));
  });

  it("has movements that train each muscle directly", () => {
    for (const m of MUSCLES) assert.ok(library.some((e) => muscleUse(e).direct.includes(m.id)), m.id);
  });
});

describe("muscle focus", () => {
  it("defaults to balanced with stability work, and drops unknown muscles", () => {
    assert.deepEqual(focusOf({}), DEFAULT_FOCUS);
    assert.deepEqual(focusOf({ muscleFocus: { emphasis: "custom", muscles: ["glute-med", "nonsense"], stability: false } }).muscles, ["glute-med"]);
  });

  it("puts the main muscles of the chosen half first", () => {
    const lower = priorityMuscles({ emphasis: "lower", muscles: ["rotator-cuff"], stability: true });
    assert.ok(lower.includes("glutes") && lower.includes("quads") && lower.includes("rotator-cuff"));
    assert.ok(!lower.includes("chest"));
  });

  it("adds movements for priority and stability muscles to the AI's list", () => {
    const base = { equipment: ["Full Gym" as const], experienceLevel: "Intermediate" as const, goals: ["Hypertrophy" as const], injuries: [], seed: "t" };
    const count = (list: ExerciseDBItem[], m: Muscle) => list.filter((e) => muscleUse(e).direct.includes(m) && !PREP.includes(muscleUse(e).pattern)).length;
    const plain = pickForRoutine(library, base);
    const focused = pickForRoutine(library, { ...base, focus: { emphasis: "custom", muscles: ["adductors"], stability: true } });
    assert.ok(count(focused, "adductors") >= Math.min(6, count(library, "adductors")));
    for (const m of STABILITY_MUSCLES) assert.ok(count(focused, m) >= 2, m);
    assert.ok(focused.length >= plain.length);
  });

  it("writes the focus into the prompt", () => {
    const text = focusText({ emphasis: "lower", priorities: ["Glute medius"], stability: true, stabilityMuscles: ["Rotator cuff", "Glute medius"], weeklySets: { priority: 10, main: 6, maintain: 4 } });
    assert.match(text, /Lower body first/);
    assert.match(text, /Priority muscles.*Glute medius/);
    assert.match(text, /Stability work/);
  });
});

describe("coverage", () => {
  const ex = (name: string, sets = 3): PlannedExercise => {
    const e = byName(name);
    return { uid: e.id, exerciseId: e.id, exerciseName: e.name, block: "Compound", targetSets: sets, targetReps: "8-12", restSeconds: 90, transitionRestSeconds: 90 };
  };
  const day = (id: string, weekday: number, list: PlannedExercise[]): RoutineDay => ({ id, dayName: id, focus: "", weekday, exercises: list });

  it("counts direct sets in full and helping sets as half", () => {
    const load = weeklyLoad([day("a", 0, [ex("Barbell Bench Press - Medium Grip", 4)])], map);
    assert.equal(load.chest.direct, 4);
    assert.equal(load.triceps.indirect, 4);
    assert.equal(effectiveSets(load.triceps), 2);
    assert.equal(load["rotator-cuff"].stability, 4);
  });

  it("finds priority muscles and stability muscles below target", () => {
    const f: MuscleFocus = { emphasis: "balanced", muscles: ["glute-med"], stability: true };
    const load = weeklyLoad([day("a", 0, [ex("Barbell Squat"), ex("Barbell Bench Press - Medium Grip")])], map);
    const gaps = coverageGaps(load, f);
    assert.ok(gaps.some((g) => g.muscle === "glute-med" && g.kind === "priority"));
    assert.ok(gaps.some((g) => g.muscle === "rotator-cuff" && g.kind === "stability"));
    const fixed = weeklyLoad([day("a", 0, [ex("Face Pull", 3)])], map);
    assert.ok(!coverageGaps(fixed, f).some((g) => g.muscle === "rotator-cuff"));
  });

  it("uses the same lower-body maintenance target in the UI and gap check, and lowers targets in a lighter phase", () => {
    const p = createBlankProfile("T", 30, ["Hypertrophy"]);
    const normal = { ...p, experienceLevel: "Intermediate" as const };
    const t = targetsFor(normal);
    const light = targetsFor(normal, { setsDelta: -1 });
    const beginner = targetsFor({ ...normal, experienceLevel: "Beginner" });
    assert.ok(light.priority < t.priority);
    assert.ok(beginner.priority < t.priority);
    const f: MuscleFocus = { emphasis: "lower", muscles: [], stability: false };
    const load = weeklyLoad([day("a", 0, [ex("Barbell Bench Press - Medium Grip", 4)])], map, -1);
    assert.equal(load.chest.direct, 3);
    assert.equal(muscleTarget("chest", f, t), t.maintain);
    const gap = coverageGaps(load, f, t).find((g) => g.muscle === "chest");
    if (gap) assert.equal(gap.want, t.maintain);
    assert.equal(muscleTarget("rotator-cuff", f, t), 0);
  });

  it("says why targets were lowered, and nothing when they weren't", () => {
    const p = { ...createBlankProfile("T", 30, ["Hypertrophy"]), experienceLevel: "Intermediate" as const };
    assert.deepEqual(targetReasons(p), []);
    assert.deepEqual(targetReasons({ ...p, experienceLevel: "Beginner" }, { setsDelta: -1 }), ["you're a beginner", "this is a lighter week"]);
  });

  it("flags the same muscles worked hard on back-to-back days", () => {
    const legs = [ex("Barbell Squat", 4), ex("Leg Press", 4)];
    const clash = backToBack([day("a", 0, legs), day("b", 1, legs), day("c", 3, legs)], map);
    assert.equal(clash.length, 1);
    assert.deepEqual(clash[0].days, [0, 1]);
    assert.ok(clash[0].muscles.includes("quads"));
  });
});

describe("Stabiliser work goal", () => {
  it("turns stability work on or off, whatever the saved focus says", () => {
    const saved = { emphasis: "balanced" as const, muscles: [], stability: true };
    assert.equal(focusOf({ goals: ["Strength", "Stabiliser work"], muscleFocus: { ...saved, stability: false } }).stability, true);
    assert.equal(focusOf({ goals: ["Strength"], muscleFocus: saved }).stability, false);
  });
});
