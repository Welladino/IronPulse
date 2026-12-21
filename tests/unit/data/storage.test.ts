/* Workout CSV: what Settings exports must import back the same, and files from other tools should import too. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createBlankProfile, exportProfileToCSV, parseCSVToWorkouts } from "../../../src/data/storage";
import type { LoggedWorkout } from "../../../src/types";

const workout = (over: Partial<LoggedWorkout> = {}): LoggedWorkout => ({
  id: "w1", date: "2026-03-02T00:00:00.000Z", dayName: "Upper, heavy", weekNumber: 3, jointComfort: "Mild Tightness", durationMinutes: 50, totalVolume: 0,
  exercises: [{
    uid: "e1", exerciseId: "x", exerciseName: 'Bench "paused"', block: "Compound", primaryMuscles: ["chest", "triceps"], equipment: null, restSeconds: 120, transitionRestSeconds: 60,
    sets: [{ id: "s1", weight: 60, reps: 8, rpe: 7.5, completed: true }, { id: "s2", weight: 62.5, reps: 6, completed: false }],
  }],
  ...over,
});

describe("workout CSV", () => {
  it("imports what it exports", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.workoutHistory = [workout()];
    const [w] = parseCSVToWorkouts(exportProfileToCSV(p), new Map());
    assert.equal(w.dayName, "Upper, heavy");
    assert.equal(w.weekNumber, 3);
    assert.equal(w.jointComfort, "Mild Tightness");
    assert.equal(w.date.slice(0, 10), "2026-03-02");
    const ex = w.exercises[0];
    assert.equal(ex.exerciseName, 'Bench "paused"');
    assert.deepEqual(ex.primaryMuscles, ["chest", "triceps"]);
    assert.deepEqual(ex.sets.map((s) => [s.weight, s.reps, s.rpe, s.completed]), [[60, 8, 7.5, true], [62.5, 6, undefined, false]]);
  });

  it("groups rows into sessions by date and workout name, newest first", () => {
    const csv = `Date,Week,Workout,JointComfort,Exercise,Block,PrimaryMuscles,SetNumber,Weight,Unit,Reps,RPE,Completed
2026-03-02,1,A,Pain-Free,Squat,Compound,quadriceps,1,80,kg,5,,TRUE
2026-03-04,1,B,Pain-Free,Row,Compound,lats,1,50,kg,8,,TRUE
2026-03-02,1,A,Pain-Free,Squat,Compound,quadriceps,2,80,kg,5,,TRUE`;
    const out = parseCSVToWorkouts(csv, new Map());
    assert.deepEqual(out.map((w) => w.dayName), ["B", "A"]);
    assert.equal(out[1].exercises[0].sets.length, 2);
  });

  it("matches names to the exercise library, ignoring case", () => {
    const lib = new Map([["Barbell_Squat", { id: "Barbell_Squat", name: "Barbell Squat", primaryMuscles: ["quadriceps"], equipment: "barbell" } as never]]);
    const csv = `Date,Week,Workout,JointComfort,Exercise,Block,PrimaryMuscles,SetNumber,Weight,Unit,Reps,RPE,Completed
2026-03-02,1,A,Pain-Free,barbell squat,Compound,,1,80,kg,5,,TRUE`;
    const ex = parseCSVToWorkouts(csv, lib)[0].exercises[0];
    assert.equal(ex.exerciseId, "Barbell_Squat");
    assert.equal(ex.exerciseName, "Barbell Squat");
  });

  it("skips empty and short lines instead of failing", () => {
    assert.deepEqual(parseCSVToWorkouts("", new Map()), []);
    assert.deepEqual(parseCSVToWorkouts("Date,Week\n\n1,2", new Map()), []);
  });
});
