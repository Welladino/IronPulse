/* Tags on the exercise library: the hand-picked lists match real names, and the rules put well-known movements
 * in the right family, tier, measure and role. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STAPLES, exerciseTags, type ExerciseTags } from "../../src/lib/exerciseTags";
import type { ExerciseDBItem } from "../../src/types";

const library = JSON.parse(readFileSync(new URL("../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const byName = new Map(library.map((e) => [e.name, e]));
const tags = (name: string): ExerciseTags => {
  const ex = byName.get(name);
  assert.ok(ex, `${name} is in the library`);
  return exerciseTags(ex);
};

describe("exercise tags", () => {
  it("lists only real movements as staples, once each", () => {
    for (const s of STAPLES) assert.ok(byName.has(s), `staple "${s}" is a library name`);
    assert.equal(new Set(STAPLES).size, STAPLES.length);
  });

  it("puts well-known lifts in the right family", () => {
    const expected: Record<string, string> = {
      "Barbell Squat": "squat", "Leg Press": "squat", "Front Squat (Clean Grip)": "squat", "Dumbbell Lunges": "lunge",
      "Split Squat with Dumbbells": "lunge", "Romanian Deadlift": "hinge", "Barbell Hip Thrust": "hinge", "One-Arm Kettlebell Swings": "hinge",
      "Barbell Bench Press - Medium Grip": "h-push", "Pushups": "h-push", "Machine Bench Press": "h-push", "Smith Machine Bench Press": "h-push",
      "Standing Military Press": "v-push", "Dips - Triceps Version": "v-push", "Pullups": "v-pull", "Wide-Grip Lat Pulldown": "v-pull",
      "Seated Cable Rows": "h-pull", "Bent Over Barbell Row": "h-pull", "Power Clean": "olympic", "Farmer's Walk": "carry",
      "Plank": "core", "Lying Leg Curls": "isolation", "Leg Extensions": "isolation", "Side Lateral Raise": "isolation",
      "Face Pull": "isolation", "Lying Triceps Press": "isolation", "Standing Calf Raises": "isolation", "Straight-Arm Pulldown": "isolation",
      "Quadriceps-SMR": "smr", "Hamstring Stretch": "stretch", "Arm Circles": "mobility", "Rowing, Stationary": "cardio", "Box Jump (Multiple Response)": "plyo",
    };
    for (const [name, family] of Object.entries(expected)) assert.equal(tags(name).family, family, name);
  });

  it("times stretches, foam rolling, holds, carries and cardio, and counts lifts in reps", () => {
    for (const n of ["Plank", "Side Bridge", "Quadriceps-SMR", "Hamstring Stretch", "Bicycling, Stationary", "Farmer's Walk", "Monster Walk"]) {
      assert.equal(tags(n).measure, "time", n);
    }
    for (const n of ["Barbell Squat", "Hang Clean", "Pullups", "Dead Bug", "Burpees", "Side Lateral Raise"]) assert.equal(tags(n).measure, "reps", n);
  });

  it("skips strongman gear, chains, pool cardio and behind-the-neck lifts", () => {
    for (const n of ["Atlas Stones", "Tire Flip", "Squat with Chains", "Swimming, Freestyle", "Standing Barbell Press Behind Neck", "Clean from Blocks"]) {
      assert.equal(tags(n).tier, "skip", n);
    }
    assert.equal(tags("Farmer's Walk").tier, "staple", "a staple strongman movement is kept");
    assert.equal(tags("Sled Push").tier, "staple");
  });

  it("gives every family at least a few staples, so rotation has room", () => {
    for (const family of ["squat", "lunge", "hinge", "h-push", "v-push", "h-pull", "v-pull", "core", "isolation", "cardio", "stretch", "smr", "mobility"]) {
      const n = library.filter((e) => exerciseTags(e).family === family && exerciseTags(e).tier === "staple").length;
      assert.ok(n >= 4, `${family} has ${n} staples`);
    }
  });

  it("lets only big compound lifts lead a session", () => {
    assert.equal(tags("Barbell Squat").role, "main");
    assert.equal(tags("Pullups").role, "main");
    assert.equal(tags("Dumbbell Lunges").role, "accessory");
    assert.equal(tags("Side Lateral Raise").role, "accessory");
    assert.equal(tags("Hamstring Stretch").role, "prep");
    assert.equal(tags("Rowing, Stationary").role, "conditioning");
  });

  it("marks joint load on the obvious lifts", () => {
    assert.ok(tags("Barbell Squat").joints.includes("knee"));
    assert.ok(tags("Barbell Deadlift").joints.includes("back"));
    assert.ok(tags("Standing Military Press").joints.includes("shoulder"));
    assert.ok(tags("Pushups").joints.includes("wrist"));
    assert.ok(tags("EZ-Bar Skullcrusher").joints.includes("elbow"));
    assert.deepEqual(tags("Leg Press").joints, ["knee"]);
  });

  it("tags yoga poses fetched at runtime", () => {
    const pose: ExerciseDBItem = { id: "yoga_1_boat", name: "Boat", level: "beginner", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: [], instructions: ["Yoga Focus: Core Yoga"], category: "yoga", images: [] };
    assert.deepEqual({ ...exerciseTags(pose), joints: [] }, { family: "yoga", muscle: "abdominals", tier: "staple", joints: [], measure: "time", role: "prep" });
  });
});
