/* Changing one week from the Workout page: a day's sessions move together, swaps trade places, done sessions stay,
 * and the recovery check only speaks up about problems the change makes. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { changeWeek, checkWeek, dayGroup, hardMuscles, pushedOff } from "../../../src/planning/weekChange";
import type { ExerciseDBItem, RoutineDay } from "../../../src/types";

// Mon push + stretch, Wed pull + stretch, Thu zone 2, Fri lower, Sat rehab. Positions are days from the week's start.
const week = { push: 0, pushS: 0, pull: 2, pullS: 2, z2: 3, lower: 4, rehab: 5 };
const none = new Set<string>();
const M: Record<string, string[]> = { push: ["chest", "shoulders"], pull: ["lats", "middle back"], lower: ["hamstrings", "glutes"], squat: ["quadriceps", "glutes"] };
const muscles = (id: string) => M[id] ?? [];
const name = (id: string) => id;
const L = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

describe("changing a week", () => {
  it("moves a day's stretching with it", () => {
    assert.deepEqual(dayGroup(week, none, 0).sort(), ["push", "pushS"]);
    const next = changeWeek(week, none, 0, "move", 1);
    assert.equal(next.push, 1);
    assert.equal(next.pushS, 1);
    assert.equal(next.pull, 2);
  });

  it("swaps two days, stretching and all", () => {
    const next = changeWeek(week, none, 2, "swap", 3);
    assert.deepEqual([next.pull, next.pullS, next.z2], [3, 3, 2]);
  });

  it("swapping with a rest day is a move", () => {
    const next = changeWeek(week, none, 0, "swap", 1);
    assert.deepEqual([next.push, next.pushS, next.pull], [1, 1, 2]);
  });

  it("never moves a session that's done", () => {
    const done = new Set(["push"]);
    const next = changeWeek(week, done, 0, "move", 1);
    assert.equal(next.push, 0);
    assert.equal(next.pushS, 1);
    const pushed = changeWeek(week, done, 0, "push");
    assert.equal(pushed.push, 0);
    assert.equal(pushed.rehab, 6);
  });

  it("pushing back skips what was on the last day instead of stacking it", () => {
    const w = { push: 4, lift: 5, cardio: 6 };
    const next = changeWeek(w, none, 5, "push");
    assert.deepEqual([next.push, next.lift, next.cardio], [4, 6, "skip"]);
    assert.deepEqual(pushedOff(w, next), ["cardio"]);
    // Nothing on the last day: nothing skipped.
    assert.deepEqual(pushedOff(week, changeWeek(week, none, 2, "push")), []);
  });

  it("skips the whole day", () => {
    const next = changeWeek(week, none, 2, "skip");
    assert.deepEqual([next.pull, next.pullS], ["skip", "skip"]);
  });
});

describe("recovery check", () => {
  it("is fine when the swap keeps muscle groups apart", () => {
    const after = changeWeek(week, none, 2, "swap", 3);
    assert.equal(checkWeek(week, after, muscles, name, L).ok, true);
  });

  it("warns when the change puts the same muscles on back-to-back days", () => {
    const w2 = { push: 0, squat: 2, z2: 3, lower: 4 };
    const after2 = changeWeek(w2, none, 3, "swap", 4); // lower to Thu, right after Wed's squat day
    const c = checkWeek(w2, after2, muscles, name, L);
    assert.equal(c.ok, false);
    assert.match(c.text, /same muscles \(glutes\)/);
  });

  it("warns about two strength sessions on one day", () => {
    const after = changeWeek(week, none, 0, "move", 2);
    const c = checkWeek(week, after, muscles, name, L);
    assert.equal(c.ok, false);
    assert.match(c.text, /Two strength sessions on Wed/);
  });

  it("warns about a run of strength days the change makes", () => {
    const w = { push: 0, squat: 1, pull: 2, z2: 3, lower: 4 };
    const c = checkWeek(w, changeWeek(w, none, 3, "swap", 4), muscles, name, L);
    assert.equal(c.ok, false);
    assert.match(c.text, /4 strength days in a row, ending Thu/);
  });

  it("says nothing about what the plan already had", () => {
    const w = { push: 0, pull: 1, lower: 2, z2: 5 };
    const after = changeWeek(w, none, 5, "move", 6);
    assert.equal(checkWeek(w, after, muscles, name, L).ok, true);
  });
});

describe("hard muscles", () => {
  const map = new Map<string, ExerciseDBItem>([
    ["bench", { id: "bench", category: "strength", primaryMuscles: ["chest"] } as unknown as ExerciseDBItem],
    ["press", { id: "press", category: "strength", primaryMuscles: ["shoulders", "abdominals"] } as unknown as ExerciseDBItem],
    ["stretch", { id: "stretch", category: "stretching", primaryMuscles: ["chest"] } as unknown as ExerciseDBItem],
  ]);
  const day = (ids: string[]) => ({ id: "d", dayName: "D", exercises: ids.map((exerciseId) => ({ exerciseId })) }) as unknown as RoutineDay;
  it("counts main strength lifts, not stretching or the core", () => {
    assert.deepEqual(hardMuscles(day(["bench", "press", "stretch"]), map).sort(), ["chest", "shoulders"]);
  });
  it("a stretching day isn't hard", () => {
    assert.deepEqual(hardMuscles(day(["stretch", "stretch"]), map), []);
  });
});
