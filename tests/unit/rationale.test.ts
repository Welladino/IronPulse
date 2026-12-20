/* Phase 3: explanations for the plan, exercise order, prescriptions and swaps, and the glossary terms behind them. */
import "../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLOSSARY } from "../../src/lib/glossary";
import { PRINCIPLES, orderReason, orderWarnings, planRationale, prescriptionReasons, repTop, termsFor, timesPerWeek } from "../../src/lib/rationale";
import { swapImpact } from "../../src/lib/swapImpact";
import { coachPrompt } from "../../src/ai/prompts/coach";
import { syncPhases } from "../../src/lib/plan";
import type { ExerciseDBItem, PlannedExercise, RoutineDay } from "../../src/types";
import { PROFILES } from "../integration/fixtures/profiles";

const library = JSON.parse(readFileSync(new URL("../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const map = new Map(library.map((e) => [e.id, e]));
const byName = (n: string) => library.find((e) => e.name === n)!;
const ex = (name: string, sets = 3, reps = "8-12", rest = 90, section: PlannedExercise["section"] = "main"): PlannedExercise => {
  const e = byName(name);
  return { uid: e.id, exerciseId: e.id, exerciseName: e.name, block: "Compound", targetSets: sets, targetReps: reps, restSeconds: rest, transitionRestSeconds: 90, section };
};
const day = (list: PlannedExercise[]): RoutineDay => ({ id: "d", dayName: "Push", focus: "", weekday: 0, exercises: list });

describe("glossary terms behind the reasons", () => {
  it("every principle points to a glossary term that exists", () => {
    const ids = new Set(GLOSSARY.map((g) => g.id));
    for (const [p, id] of Object.entries(PRINCIPLES)) if (id) assert.ok(ids.has(id), `${p} → ${id}`);
  });
  it("gives the coach the glossary and no studies", () => {
    const sys = String(coachPrompt({ message: "Why rest 3 minutes?", history: [], context: { profileName: "T" } } as never).system);
    assert.match(sys, /never make up a reference/);
    assert.ok(sys.includes("Rest between sets:"));
    assert.ok(!/doi\.org|et al\./i.test(sys));
  });
});

describe("why this plan", () => {
  for (const [name, make] of Object.entries(PROFILES)) {
    it(`explains the split, phases and sets (${name} profile)`, () => {
      const p = make();
      p.quarterPlan = syncPhases(p.quarterPlan);
      const sections = planRationale(p);
      assert.ok(sections.some((s) => s.heading === "Your 12 weeks"));
      assert.ok(sections.some((s) => s.heading === "How much work"));
      assert.ok(termsFor(sections.flatMap((s) => s.reasons)).length >= 3);
    });
  }
  it("counts how often a split trains each muscle", () => {
    assert.equal(timesPerWeek("Full Body", 3), 3);
    assert.equal(timesPerWeek("Upper / Lower", 4), 2);
    assert.equal(timesPerWeek("Push / Pull / Legs", 3), 1);
  });
});

describe("exercise order and prescription", () => {
  const push = day([ex("Barbell Bench Press - Medium Grip", 4, "5-6", 180), ex("Dumbbell Flyes", 3, "10-15", 60), ex("Plank", 3, "45s", 45)]);

  it("puts the big lift first and explains the fly after the press", () => {
    assert.equal(orderReason(push, 0, map).principle, "bigFirst");
    const fly = orderReason(push, 1, map);
    assert.match(fly.text, /After Barbell Bench Press/);
    assert.equal(orderReason(push, 2, map).principle, "corePractice");
  });

  it("warns when a small exercise comes before a big lift for the same muscle, unless it's a priority", () => {
    const flipped = day([push.exercises[1], push.exercises[0]]);
    assert.equal(orderWarnings(flipped, map).length, 1);
    assert.equal(orderWarnings(flipped, map, { emphasis: "custom", muscles: ["chest"], stability: false }).length, 0);
  });

  it("explains reps, sets, rest and how to progress", () => {
    const reasons = prescriptionReasons(push.exercises[0], [push], map);
    const text = reasons.map((r) => r.text).join(" ");
    assert.match(text, /maximum strength/);
    assert.match(text, /4 sets here/);
    assert.match(text, /minutes' rest/);
    assert.match(text, /add a little weight/);
    assert.equal(repTop("8-12"), 12);
    assert.equal(repTop("45s"), null);
  });
});

describe("what a swap changes", () => {
  it("calls a like-for-like swap the same", () => {
    assert.equal(swapImpact(byName("Barbell Bench Press - Medium Grip"), byName("Dumbbell Bench Press")).match, "same");
  });
  it("says what's lost and gained when the muscles change", () => {
    const r = swapImpact(byName("Seated Cable Rows"), byName("Pullups"));
    const text = r.reasons.map((x) => x.text).join(" ");
    assert.match(text, /upper back only helps/);
    assert.match(text, /Adds direct work for your lats/);
  });
  it("notes less load and a change of pattern going from a press to a fly", () => {
    const text = swapImpact(byName("Barbell Bench Press - Medium Grip"), byName("Dumbbell Flyes")).reasons.map((x) => x.text).join(" ");
    assert.match(text, /can't be loaded as heavily/);
    assert.match(text, /single-joint/);
  });
});
