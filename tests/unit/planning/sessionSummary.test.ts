/* Phone day cards: a session's short name and about how long it takes. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sessionMinutes, shortDayName } from "../../../src/planning/weeks";
import type { PlannedExercise, RoutineDay } from "../../../src/types";

const ex = (targetSets: number, targetReps: string, restSeconds: number): PlannedExercise =>
  ({ uid: targetReps, exerciseId: "x", exerciseName: "x", block: "Compound", targetSets, targetReps, restSeconds, transitionRestSeconds: 60 }) as PlannedExercise;
const day = (exercises: PlannedExercise[]): RoutineDay => ({ id: "d", dayName: "d", focus: "", exercises });

describe("session summary", () => {
  it("drops the day number, weekday and track from the name", () => {
    assert.equal(shortDayName("Mon · Strength & Conditioning — Push (Chest, Shoulders, Triceps)"), "Push (Chest, Shoulders, Triceps)");
    assert.equal(shortDayName("Day 6: Thu · Injury Rehab & Prehab — Left Knee & Right Ankle (No Gym)"), "Left Knee & Right Ankle (No Gym)");
    assert.equal(shortDayName("Upper Body Power"), "Upper Body Power");
  });

  it("estimates minutes from sets, reps or time, and rest", () => {
    // 4 × (30 s of reps + 120 s rest) − one rest + 60 s to the next ≈ 8 min, rounded to 10.
    assert.equal(sessionMinutes(day([ex(4, "8-12", 120)])), 10);
    // Timed sets and "2x (6s + 20s)" holds count their seconds.
    // 3 × 60 s + 2 × 30 s rest + 60 s, then 2 × 52 s + 30 s + 60 s: about 8 min, rounded to 10.
    assert.equal(sessionMinutes(day([ex(3, "60s", 30), ex(2, "2x (6s contract + 20s stretch)", 30)])), 10);
    // A lighter phase takes a set off each movement.
    assert.ok(sessionMinutes(day(Array.from({ length: 6 }, () => ex(4, "10", 90))), -1) < sessionMinutes(day(Array.from({ length: 6 }, () => ex(4, "10", 90)))));
  });
});
