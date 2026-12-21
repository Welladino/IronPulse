/* The Workout page's session edits (src/pages/workout/sessionEdits.ts) and done days (doneInWeek). */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { ActiveSession, LoggedWorkout, RoutineDay } from "../../../src/types";
import {
  addSet, freestyleSession, lastLogged, removeSet, sessionFromDay, setValue, startClock, toggleSet, withLoggedEntries,
} from "../../../src/pages/workout/sessionEdits";
import { doneInWeek, restartQuarter } from "../../../src/planning/weeks";
import { createBlankProfile } from "../../../src/data/storage";

const session = (): ActiveSession => ({
  ...freestyleSession(3, "Phase 1"),
  exercises: [
    { uid: "a", exerciseId: "bench", exerciseName: "Bench Press", block: "Compound", primaryMuscles: ["chest"], equipment: null, restSeconds: 90, transitionRestSeconds: 150,
      sets: [{ id: "a1", weight: 60, reps: 8, completed: false }, { id: "a2", weight: 60, reps: 8, completed: false }] },
    { uid: "b", exerciseId: "row", exerciseName: "Row", block: "Targeted Isolation", primaryMuscles: ["lats"], equipment: null, restSeconds: 60, transitionRestSeconds: 90,
      sets: [{ id: "b1", weight: 40, reps: 10, completed: false }] },
  ],
} as ActiveSession);

describe("session edits", () => {
  it("a day opened to plan starts its clock only when started", () => {
    const opened = { ...session(), planning: true, startedAt: "2026-01-01T10:00:00.000Z" };
    const started = startClock(opened);
    assert.equal(started.planning, undefined);
    assert.ok(started.startedAt > opened.startedAt, "the clock starts now, not when the day was opened");
    assert.equal(startClock(started), started, "starting twice changes nothing");
  });

  it("ticking a set starts set rest, and the longer rest once the movement is done", () => {
    let s = session();
    const first = toggleSet(s, "a", "a1");
    assert.deepEqual(first.rest, { seconds: 90, label: "Set Rest" });
    s = first.session;
    const second = toggleSet(s, "a", "a2");
    assert.deepEqual(second.rest, { seconds: 150, label: "Next Exercise Rest" });
    assert.equal(toggleSet(second.session, "a", "a2").rest, null, "unticking starts no rest");
  });

  it("the last movement's final set uses normal rest", () => {
    assert.deepEqual(toggleSet(session(), "b", "b1").rest, { seconds: 60, label: "Set Rest" });
  });

  it("edits values, adds a copy of the last set and removes sets", () => {
    let s = setValue(session(), "a", "a1", "weight", "62.5");
    s = setValue(s, "a", "a1", "rpe", "8");
    assert.equal(s.exercises[0].sets[0].weight, 62.5);
    assert.equal(s.exercises[0].sets[0].rpe, 8);
    assert.equal(setValue(s, "a", "a1", "rpe", "").exercises[0].sets[0].rpe, undefined);
    s = addSet(s, "b");
    assert.equal(s.exercises[1].sets.length, 2);
    assert.equal(s.exercises[1].sets[1].weight, 40);
    assert.equal(removeSet(s, "b", "b1").exercises[1].sets.length, 1);
  });

  it("logged sets fill open sets first, then add more, all ticked", () => {
    const s = withLoggedEntries(session(), [
      { exerciseId: "bench", exerciseName: "Bench Press", sets: [{ weight: 65, reps: 6 }, { weight: 65, reps: 6 }, { weight: 65, reps: 5 }] },
    ] as never, { exerciseMap: new Map(), exercises: [], goals: [] });
    const sets = s.exercises[0].sets;
    assert.equal(sets.length, 3);
    assert.ok(sets.every((x) => x.completed && x.weight === 65));
  });

  it("builds a day's session with the phase's sets and last time's weight", () => {
    const history = [{ id: "w", date: "2026-12-01T10:00:00Z", dayName: "Push", weekNumber: 2, durationMinutes: 40, totalVolume: 0,
      exercises: [{ ...session().exercises[0], sets: [{ id: "x", weight: 70, reps: 5, completed: true }] }] }] as LoggedWorkout[];
    assert.equal(lastLogged(history, "bench", "Bench Press")?.weight, 70);
    const day = { id: "d1", dayName: "Push", exercises: [{ uid: "p", exerciseId: "bench", exerciseName: "Bench Press", targetSets: 3, targetReps: "8", restSeconds: 100, transitionRestSeconds: 120 }] } as unknown as RoutineDay;
    const s = sessionFromDay(day, { exerciseMap: new Map(), phase: { name: "Lighter", setsDelta: -1, restMultiplier: 1.5 }, week: 5, history });
    assert.equal(s.weekNumber, 5);
    assert.equal(s.exercises[0].sets.length, 2);
    assert.equal(s.exercises[0].sets[0].weight, 70);
    assert.equal(s.exercises[0].restSeconds, 150);
  });
});

describe("done days", () => {
  it("counts a day as done only for the week it was logged as", () => {
    const history = [{ dayName: "Push", weekNumber: 3, date: "2026-10-01T18:00:00Z" }];
    assert.equal(doneInWeek(history, 3, "Push"), true);
    assert.equal(doneInWeek(history, 4, "Push"), false);
    assert.equal(doneInWeek(history, 3, "Pull"), false);
  });

  it("after a restart, last round's workouts no longer count", () => {
    const history = [{ dayName: "Push", weekNumber: 1, date: "2026-09-08T18:00:00Z" }];
    assert.equal(doneInWeek(history, 1, "Push", "2026-12-14"), false);
    assert.equal(doneInWeek([{ ...history[0], date: "2026-12-14T07:00:00Z" }], 1, "Push", "2026-12-14"), true);
  });

  it("restarting starts week 1 on this week's Monday and keeps the routine", () => {
    const p = restartQuarter({ ...createBlankProfile("Me"), routineDays: [{ id: "d", dayName: "Push", exercises: [] }] as never,
      quarterPlan: { ...createBlankProfile("Me").quarterPlan, currentWeek: 12, weekMoves: { "12": { d: "skip" } } } }, new Date(2026, 11, 17));
    assert.equal(p.quarterPlan.startDate, "2026-12-14");
    assert.equal(p.quarterPlan.startedAt, "2026-12-14");
    assert.equal(p.quarterPlan.currentWeek, 1);
    assert.deepEqual(p.quarterPlan.weekMoves, {});
    assert.equal(p.routineDays.length, 1);
  });
});
