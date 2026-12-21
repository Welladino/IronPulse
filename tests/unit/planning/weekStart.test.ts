import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMove, dateInWeek, dayInWeek, firstWeekday, isoDate, restartQuarter, weekOrder, weekStartDate } from "../../../src/planning/weeks";
import { weekStart } from "../../../src/training/readiness";
import { createBlankProfile } from "../../../src/data/storage";

// 18 Dec 2026 is a Friday.
const FRI = "2026-12-18";

test("weeks start on the start date's weekday, whatever it is", () => {
  assert.equal(isoDate(weekStartDate(FRI, 1)), "2026-12-18");
  assert.equal(isoDate(weekStartDate(FRI, 2)), "2026-12-25");
  assert.equal(firstWeekday({ startDate: FRI }), 4);
  assert.equal(firstWeekday({}), 0, "Monday before a start date is set");
  assert.deepEqual(weekOrder(4), [4, 5, 6, 0, 1, 2, 3]);
});

test("a weekday keeps its real date inside a Friday-to-Thursday week", () => {
  assert.equal(isoDate(dateInWeek(FRI, 1, 4)), "2026-12-18", "Friday is the first day");
  assert.equal(isoDate(dateInWeek(FRI, 1, 0)), "2026-12-21", "Monday comes after the weekend");
  assert.equal(isoDate(dateInWeek(FRI, 1, 3)), "2026-12-24", "Thursday is the last day");
  assert.equal(dayInWeek(4, 3), 6);
});

test("moves stay inside the week and follow its order", () => {
  // Friday start: a Monday session moved to tomorrow lands on Tuesday; Thursday is the last day.
  assert.deepEqual(applyMove({ a: 0 }, "a", 0, "tomorrow", undefined, 4), { a: 1 });
  assert.deepEqual(applyMove({ a: 3 }, "a", 3, "tomorrow", undefined, 4), { a: 3 });
  // Sunday (day 3 of the week) pushes back to Monday, which is later in a Friday week.
  assert.deepEqual(applyMove({ a: 6, b: 0, c: 4 }, "a", 6, "push", undefined, 4), { a: 0, b: 1, c: 4 });
});

test("the plan week holding a date starts on the plan's first weekday", () => {
  assert.equal(isoDate(weekStart(new Date(2026, 11, 22), 4)), "2026-12-18", "Tuesday 22 Dec is in the week from Friday 18");
  assert.equal(isoDate(weekStart(new Date(2026, 11, 22))), "2026-12-21", "Monday weeks by default");
});

test("starting again keeps a Friday-to-Thursday plan on Fridays", () => {
  const blank = createBlankProfile("Me");
  const p = restartQuarter({ ...blank, quarterPlan: { ...blank.quarterPlan, startDate: FRI } }, new Date(2027, 2, 16));
  assert.equal(p.quarterPlan.startDate, "2027-03-12", "the latest Friday on or before Tuesday 16 March");
});

test("clearing training removes what was built and logged, and keeps the Profile answers and tracks", async () => {
  const { clearTraining } = await import("../../../src/planning/weeks");
  const blank = createBlankProfile("Me", 30, ["Strength"]);
  const day = { id: "d", dayName: "Push", exercises: [] } as never;
  const p = clearTraining({
    ...blank,
    equipment: ["Barbell"] as never,
    routineDays: [day],
    workoutHistory: [{ id: "w" }] as never,
    testDays: [{}] as never,
    quarterPlan: { ...blank.quarterPlan, startDate: FRI, currentWeek: 5, weekRoutines: { "2": [day] }, phaseRoutines: { a: [day] }, weekMoves: { "3": { d: "skip" } }, setup: { you: true, tracks: true, calendar: true } },
  });
  assert.equal(p.routineDays.length, 0);
  assert.equal(p.workoutHistory.length, 0);
  assert.equal(p.testDays?.length, 0);
  assert.equal(p.quarterPlan.startDate, undefined);
  assert.equal(p.quarterPlan.weekRoutines, undefined);
  assert.equal(p.quarterPlan.phaseRoutines, undefined);
  assert.equal(p.quarterPlan.currentWeek, 1);
  assert.deepEqual(p.quarterPlan.setup, { you: true, tracks: true, calendar: false, routineStale: false });
  assert.deepEqual(p.equipment, ["Barbell"]);
  assert.equal(p.quarterPlan.tracks?.length, blank.quarterPlan.tracks?.length);
});
