/* "From your next session on": done weeks and logged sessions stay, the rest of the plan takes the new days. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createBlankProfile } from "../../../src/data/storage";
import { rebuildFromNextSession } from "../../../src/planning/rebuildFrom";
import { routineForWeek } from "../../../src/planning/weeks";
import type { LoggedWorkout, RoutineDay, UserProfile } from "../../../src/types";

const day = (id: string, name: string, weekday: number, move: string): RoutineDay =>
  ({ id, dayName: name, focus: "", weekday, track: "Strength", exercises: [{ uid: `${id}-1`, exerciseId: move, exerciseName: move, targetSets: 3, targetReps: "8", restSeconds: 90, transitionRestSeconds: 120 }] }) as unknown as RoutineDay;

function plan(): UserProfile {
  const p = createBlankProfile("T", 30, ["Strength"]);
  const phases = [
    { ...p.quarterPlan.phases[0], id: "a", name: "Base", startWeek: 1, endWeek: 4 },
    { ...p.quarterPlan.phases[0], id: "b", name: "Build", startWeek: 5, endWeek: 12 },
  ];
  const old = [day("m", "Push", 0, "Bench"), day("w", "Pull", 2, "Row")];
  const history = [{ id: "h", date: "2026-12-22T10:00:00Z", dayName: "Push", weekNumber: 3, durationMinutes: 40, totalVolume: 0, exercises: [] }] as LoggedWorkout[];
  return {
    ...p,
    routineDays: old,
    workoutHistory: history,
    quarterPlan: { ...p.quarterPlan, phases, currentWeek: 3, startedAt: undefined, rotation: undefined, weekRoutines: {}, phaseRoutines: { a: old, b: old } },
  };
}

describe("rebuild from the next session", () => {
  const fresh = (i: number) => (i === 0 ? [day("m2", "New Push", 0, "Dips"), day("w2", "New Pull", 2, "Chin-up")] : [day("x", "Build Push", 0, "Press")]);

  it("keeps finished weeks and this week's logged session, and gives the rest the new days", () => {
    const next = rebuildFromNextSession(plan(), plan().quarterPlan.phases, fresh, false);
    const qp = next.quarterPlan;
    for (const w of [1, 2]) assert.deepEqual(routineForWeek(qp, next.routineDays, w).map((d) => d.dayName), ["Push", "Pull"], `week ${w}`);
    // Week 3: Monday's Push was logged and stays; Wednesday is new.
    assert.deepEqual(routineForWeek(qp, next.routineDays, 3).map((d) => d.dayName), ["Push", "New Pull"]);
    assert.deepEqual(routineForWeek(qp, next.routineDays, 4).map((d) => d.dayName), ["New Push", "New Pull"]);
    assert.deepEqual(routineForWeek(qp, next.routineDays, 6).map((d) => d.dayName), ["Build Push"]);
  });

  it("keeps a later week's own hand edits when asked to, on the new days", () => {
    const p = plan();
    const own = [day("m8", "Push", 0, "Bench"), { ...day("w8", "Pull", 2, "Row"), exercises: [...day("w8", "Pull", 2, "Row").exercises, { uid: "h", exerciseId: "Curl", exerciseName: "Curl", targetSets: 3, targetReps: "10", restSeconds: 60, transitionRestSeconds: 60, byHand: true }] }] as RoutineDay[];
    p.quarterPlan = { ...p.quarterPlan, weekRoutines: { "8": own } };
    const kept = rebuildFromNextSession(p, p.quarterPlan.phases, fresh, true);
    // Week 8 is in Build: its new Monday session, with nothing from Wednesday's hand edit moved into it.
    assert.deepEqual(routineForWeek(kept.quarterPlan, kept.routineDays, 8).map((d) => d.exercises.map((e) => e.exerciseId)), [["Press"]]);
    const twoDays = (i: number) => (i === 0 ? fresh(0) : [day("x", "Build Push", 0, "Press"), day("y", "Build Pull", 2, "Chin-up")]);
    const withPull = rebuildFromNextSession(p, p.quarterPlan.phases, twoDays, true);
    assert.deepEqual(routineForWeek(withPull.quarterPlan, withPull.routineDays, 8).map((d) => d.exercises.map((e) => e.exerciseId)), [["Press"], ["Chin-up", "Curl"]]);
    // Without "keep", the week follows its phase.
    const plain = rebuildFromNextSession(p, p.quarterPlan.phases, twoDays, false);
    assert.equal(plain.quarterPlan.weekRoutines?.["8"], undefined);
  });

  it("leaves earlier phases alone", () => {
    const p = plan();
    p.quarterPlan = { ...p.quarterPlan, currentWeek: 6 };
    const next = rebuildFromNextSession(p, p.quarterPlan.phases, fresh, false);
    assert.equal(next.quarterPlan.phaseRoutines?.a, p.quarterPlan.phaseRoutines?.a);
    assert.equal(routineForWeek(next.quarterPlan, next.routineDays, 2)[0].dayName, "Push");
    assert.equal(routineForWeek(next.quarterPlan, next.routineDays, 7)[0].dayName, "Build Push");
  });
});
