import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSeconds, isTimed, parseSeconds, setText } from "../../../src/training/timedSets";
import { addSet, sessionFromDay, setValue, swapExercise } from "../../../src/pages/workout/sessionEdits";
import { exportProfileToCSV, parseCSVToWorkouts } from "../../../src/data/storage";
import { nextTarget } from "../../../src/training/readiness";
import type { ExerciseDBItem, RoutineDay, UserProfile } from "../../../src/types";

const item = (id: string, name: string, category: string, extra: Partial<ExerciseDBItem> = {}): ExerciseDBItem =>
  ({ id, name, category, equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: [], level: "beginner", instructions: [], images: [], ...extra }) as ExerciseDBItem;
const plank = item("Plank", "Plank", "strength");
const squat = item("Barbell_Squat", "Barbell Squat", "strength", { equipment: "barbell", primaryMuscles: ["quadriceps"], mechanic: "compound" } as Partial<ExerciseDBItem>);
const roll = item("Calves-SMR", "Calves-SMR", "stretching", { equipment: "foam roll", primaryMuscles: ["calves"] });

test("reads times out of targets", () => {
  assert.equal(parseSeconds("45s"), 45);
  assert.equal(parseSeconds("30-45 sec"), 45);
  assert.equal(parseSeconds("10 min"), 600);
  assert.equal(parseSeconds("1:30"), 90);
  assert.equal(parseSeconds("1 min 30s"), 90);
  assert.equal(parseSeconds("8-12"), null);
  assert.equal(parseSeconds("AMRAP"), null);
  assert.equal(parseSeconds(""), null);
});

test("a movement is timed by its target, then its tags", () => {
  assert.equal(isTimed(squat, "45s"), true);
  assert.equal(isTimed(plank, "12"), false, "a reps target wins");
  assert.equal(isTimed(plank), true);
  assert.equal(isTimed(roll), true);
  assert.equal(isTimed(squat), false);
});

test("formats times and sets", () => {
  assert.equal(formatSeconds(45), "45s");
  assert.equal(formatSeconds(90), "1:30");
  assert.equal(formatSeconds(600), "10 min");
  assert.equal(setText({ weight: 0, reps: 0, seconds: 60 }), "1 min");
  assert.equal(setText({ weight: 24, reps: 0, seconds: 40 }, "kg"), "24 kg × 40s");
  assert.equal(setText({ weight: 60, reps: 8 }, "kg"), "60 kg × 8");
  assert.equal(setText({ weight: 0, reps: 10 }), "10 reps");
});

const day: RoutineDay = {
  id: "d1", dayName: "Day 1", focus: "", exercises: [
    { uid: "a", exerciseId: "Plank", exerciseName: "Plank", targetSets: 3, targetReps: "45s", restSeconds: 60, transitionRestSeconds: 90 },
    { uid: "b", exerciseId: "Barbell_Squat", exerciseName: "Barbell Squat", targetSets: 3, targetReps: "5", restSeconds: 120, transitionRestSeconds: 120 },
  ],
} as RoutineDay;
const exerciseMap = new Map([plank, squat, roll].map((e) => [e.id, e]));
const phase = { name: "Build", setsDelta: 0, restMultiplier: 1 };

test("a session logs timed movements in seconds", () => {
  const s = sessionFromDay(day, { exerciseMap, phase, week: 1, history: [] });
  const [p, q] = s.exercises;
  assert.equal(p.timed, true);
  assert.deepEqual(p.sets.map((x) => [x.reps, x.seconds]), [[0, 45], [0, 45], [0, 45]]);
  assert.equal(q.timed, undefined);
  assert.equal(q.sets[0].reps, 5);
  assert.equal(q.sets[0].seconds, undefined);

  const edited = setValue(s, p.uid, p.sets[0].id, "seconds", "60");
  assert.equal(edited.exercises[0].sets[0].seconds, 60);
  const more = addSet(edited, p.uid);
  assert.equal(more.exercises[0].sets.at(-1)!.seconds, 45, "a new set copies the last set");
});

test("swapping between reps and time changes the open sets", () => {
  const s = sessionFromDay(day, { exerciseMap, phase, week: 1, history: [] });
  const toTime = swapExercise(s, s.exercises[1], roll, ["Hypertrophy"]);
  assert.equal(toTime.exercises[1].timed, true);
  assert.equal(toTime.exercises[1].sets[0].seconds, 30);
  const back = swapExercise(toTime, toTime.exercises[1], squat, ["Hypertrophy"]);
  assert.equal(back.exercises[1].timed, undefined);
  assert.equal(back.exercises[1].sets[0].seconds, undefined);
  assert.equal(back.exercises[1].sets[0].reps, 10);
});

test("last time's seconds carry into the next session and the target", () => {
  const s = sessionFromDay(day, { exerciseMap, phase, week: 1, history: [] });
  const done = { ...s.exercises[0], sets: s.exercises[0].sets.map((x) => ({ ...x, seconds: 50, completed: true })) };
  const history = [{ id: "w1", date: "2026-12-10T10:00:00Z", dayName: "Day 1", weekNumber: 1, durationMinutes: 30, totalVolume: 0, exercises: [done] }];
  const t = nextTarget({ weight: 0, reps: 0, seconds: 50 }, "45s", "kg");
  assert.equal(t?.was, "50s");
  assert.equal(t?.to, "45s");
  const noTarget = { ...day, exercises: [{ ...day.exercises[0], targetReps: "" }] } as RoutineDay;
  const next = sessionFromDay(noTarget, { exerciseMap, phase, week: 2, history: history as never });
  assert.equal(next.exercises[0].sets[0].seconds, 50);
});

test("seconds survive a CSV export and import", () => {
  const s = sessionFromDay(day, { exerciseMap, phase, week: 1, history: [] });
  const w = { id: "w1", date: "2026-12-10T10:00:00Z", dayName: "Day 1", weekNumber: 1, durationMinutes: 30, totalVolume: 0,
    exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, completed: true })) })) };
  const csv = exportProfileToCSV({ unit: "kg", workoutHistory: [w] } as unknown as UserProfile);
  assert.match(csv.split("\n")[0], /,Seconds$/);
  const back = parseCSVToWorkouts(csv, exerciseMap);
  const p = back[0].exercises.find((e) => e.exerciseName === "Plank")!;
  assert.equal(p.timed, true);
  assert.equal(p.sets[0].seconds, 45);
  const q = back[0].exercises.find((e) => e.exerciseName === "Barbell Squat")!;
  assert.equal(q.sets[0].seconds, undefined);
  assert.equal(q.sets[0].reps, 5);
});
