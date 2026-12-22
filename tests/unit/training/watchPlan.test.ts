/* What the app saves for the Watch shortcut: days still to do from today on, with planned weights and reps. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createBlankProfile } from "../../../src/data/storage";
import { buildWatchPlan, samePlan } from "../../../src/training/watchPlan";
import type { ExerciseDBItem, LoggedWorkout, RoutineDay, UserProfile } from "../../../src/types";

const day = (id: string, name: string, weekday: number, move: string): RoutineDay =>
  ({ id, dayName: name, focus: "", weekday, track: "Strength", exercises: [{ uid: `${id}-1`, exerciseId: move, exerciseName: move, targetSets: 3, targetReps: "8", restSeconds: 90, transitionRestSeconds: 120 }] }) as unknown as RoutineDay;

const map = new Map<string, ExerciseDBItem>(
  ["bench", "row"].map((id) => [id, { id, name: id === "bench" ? "Bench Press" : "Row", primaryMuscles: ["chest"], secondaryMuscles: [], equipment: "barbell", category: "strength" } as unknown as ExerciseDBItem]),
);

function profile(history: LoggedWorkout[] = []): UserProfile {
  const p = createBlankProfile("T", 30, ["Strength"]);
  const days = [day("m", "Push", 0, "bench"), day("w", "Pull", 2, "row")];
  const phases = [{ ...p.quarterPlan.phases[0], id: "a", name: "Base", startWeek: 1, endWeek: 12, setsDelta: 0, restMultiplier: 1 }];
  // Week 1 starts Monday 2026-12-21.
  return { ...p, routineDays: days, workoutHistory: history, quarterPlan: { ...p.quarterPlan, phases, currentWeek: 1, startDate: "2026-12-21", startedAt: "2026-12-21", rotation: undefined, weekRoutines: {}, phaseRoutines: { a: days } } };
}

describe("Watch plan", () => {
  it("lists the days from today on, this week and next, with last time's weight", () => {
    const history = [{ id: "h", date: "2026-12-10T10:00:00Z", dayName: "Old", weekNumber: 0, durationMinutes: 40, totalVolume: 0, exercises: [{ exerciseId: "row", exerciseName: "Row", sets: [{ weight: 30, reps: 10, completed: true }] }] }] as unknown as LoggedWorkout[];
    const plan = buildWatchPlan(profile(history), map, new Date(2026, 11, 22, 9));
    assert.deepEqual(plan.sessions.map((s) => [s.name, s.date, s.week]), [["Pull", "2026-12-23", 1], ["Push", "2026-12-28", 2], ["Pull", "2026-12-30", 2]]);
    const pull = plan.sessions[0];
    assert.equal(pull.id, "w:1");
    assert.deepEqual(pull.ex[0].sets, [[30, 8, 0], [30, 8, 0], [30, 8, 0]]);
    assert.equal(pull.ex[0].name, "Row");
  });

  it("leaves out a day already logged this week", () => {
    const done = [{ id: "d", date: "2026-12-23T08:00:00Z", dayName: "Pull", weekNumber: 1, durationMinutes: 40, totalVolume: 0, exercises: [] }] as unknown as LoggedWorkout[];
    const plan = buildWatchPlan(profile(done), map, new Date(2026, 11, 22, 9));
    assert.ok(!plan.sessions.some((s) => s.id === "w:1"));
  });

  it("is the same plan when nothing changed, so it isn't saved again", () => {
    const now = new Date(2026, 11, 22, 9);
    assert.ok(samePlan(buildWatchPlan(profile(), map, now), buildWatchPlan(profile(), map, now)));
  });
});
