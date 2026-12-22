/* Steady-cardio warm-ups are at least one set of 5 minutes; drills and main work are left alone. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lengthenWarmupCardio, targetSeconds } from "../../../src/planning/warmupCardio";
import type { RoutineDay } from "../../../src/types";

const mv = (exerciseName: string, targetReps: string, section: "warmup" | "main" = "warmup", targetSets = 1) =>
  ({ uid: exerciseName, exerciseId: exerciseName, exerciseName, targetSets, targetReps, section, restSeconds: 30, transitionRestSeconds: 30 });

describe("warm-up cardio", () => {
  it("reads time targets", () => {
    assert.equal(targetSeconds("60s"), 60);
    assert.equal(targetSeconds("1 min"), 60);
    assert.equal(targetSeconds("1:30"), 90);
    assert.equal(targetSeconds("2-3 min"), 120);
    assert.equal(targetSeconds("8-12"), null);
  });

  it("makes a minute on the treadmill or bike five, and leaves the rest", () => {
    const day = { id: "d", dayName: "Push", focus: "", exercises: [
      mv("Walking, Treadmill", "60s"), mv("Bicycling, Stationary", "2 min", "warmup", 2), mv("Rope Jumping", "60s"),
      mv("Rowing, Stationary", "6 min"), mv("Running, Treadmill", "60s", "main"),
    ] } as unknown as RoutineDay;
    const [out] = lengthenWarmupCardio([day]);
    assert.deepEqual(out.exercises.map((e) => `${e.targetSets}x${e.targetReps}`), ["1x5 min", "1x5 min", "1x60s", "1x6 min", "1x60s"]);
    assert.equal(lengthenWarmupCardio([out])[0], out, "already fine: unchanged");
  });
});
