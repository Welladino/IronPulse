/* Body check numbers and test-day logic. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bodyFatNavy, bodyNumbers, buildNotes, estimated1RM, latestBody, waistToHeight } from "../../../src/training/body";
import { TESTS, areaSummary, athleteNotes, compare, formatResult, hasResult, isLimited, latestMovement, nextTestWeek, parseTime, recordFromSession, testById, testWeeks, withTestDay, DEFAULT_TESTING, FALLBACK_TEST_DAYS, isTestDay, testHistory, testPlanFor } from "../../../src/planning/testDays";
import { dayNumbers, dayOffset } from "../../../src/planning/weeks";
import { createBlankProfile } from "../../../src/data/storage";
import type { TestDayRecord } from "../../../src/types";

const near = (a: number | null, b: number, tol = 0.5) => assert.ok(a !== null && Math.abs(a - b) <= tol, `${a} not near ${b}`);

describe("body numbers", () => {
  it("works out waist to height", () => {
    near(waistToHeight(86, 178), 0.483, 0.001);
    assert.equal(waistToHeight(undefined, 178), null);
  });

  it("uses the Navy formula", () => {
    // 178 cm, waist 86, neck 38: about 17%.
    near(bodyFatNavy("male", 178, 86, 38), 17.3, 0.5);
    // Women need hips.
    assert.equal(bodyFatNavy("female", 165, 75, 33), null);
    near(bodyFatNavy("female", 165, 75, 33, 98), 29.7, 1);
    // Nonsense inputs give nothing rather than a wild number.
    assert.equal(bodyFatNavy("male", 178, 30, 38), null);
  });

  it("fills gaps from older entries and works out lean mass and FFMI", () => {
    const body = { heightCm: 178, sex: "male" as const, entries: [
      { id: "a", date: "2026-11-01", weightKg: 80, waistCm: 86, neckCm: 38 },
      { id: "b", date: "2026-12-01", weightKg: 82 },
    ] };
    assert.equal(latestBody(body)?.weightKg, 82);
    assert.equal(latestBody(body)?.neckCm, 38);
    const n = bodyNumbers(body);
    near(n.leanKg, 82 * (1 - n.bodyFat! / 100), 0.01);
    near(n.ffmi, n.leanKg! / 1.78 ** 2, 0.01);
  });

  it("turns build answers into notes", () => {
    assert.deepEqual(buildNotes(undefined), []);
    assert.ok(buildNotes({ entries: [], build: { thighs: "long" } })[0].startsWith("Long thighs"));
  });

  it("estimates a one-rep max", () => {
    near(estimated1RM(80, 5), 93.3, 0.1);
    assert.equal(estimated1RM(100, 1), 100);
    assert.equal(estimated1RM(0, 5), null);
  });
});

describe("test days", () => {
  it("has unique ids and steps for every test", () => {
    assert.equal(new Set(TESTS.map((t) => t.id)).size, TESTS.length);
    for (const t of TESTS) assert.ok(t.steps.length > 0, t.id);
  });

  it("has no test weeks until test days are turned on", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    assert.deepEqual(testWeeks(p.quarterPlan), []);
    p.quarterPlan.testing = { ...DEFAULT_TESTING, enabled: true };
    assert.deepEqual(testWeeks(p.quarterPlan), [1, 4, 8, 11]);
    p.quarterPlan.testing.when = "monthly";
    assert.deepEqual(testWeeks(p.quarterPlan), [1, 5, 9]);
    p.quarterPlan.currentWeek = 2;
    assert.equal(nextTestWeek(p), 5);
  });

  it("uses the AI's plan for a test week, else a default focus in turn", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.quarterPlan.testing = { ...DEFAULT_TESTING, enabled: true, days: { "4": { focus: "Mobility", tests: ["ankle", "thomas"] } } };
    assert.deepEqual(testPlanFor(p.quarterPlan, 4), { plan: { focus: "Mobility", tests: ["ankle", "thomas"] }, byAi: true });
    assert.equal(testPlanFor(p.quarterPlan, 1).byAi, false);
    assert.equal(testPlanFor(p.quarterPlan, 8).plan, FALLBACK_TEST_DAYS[2]);
    for (const d of FALLBACK_TEST_DAYS) for (const id of d.tests) assert.ok(testById.get(id), id);
  });

  it("follows each test over test days that differ", () => {
    const recs: TestDayRecord[] = [
      { id: "a", date: "2026-01-05", week: 1, results: { plank: { value: 60 } } },
      { id: "b", date: "2026-01-26", week: 4, results: { ankle: { left: 9, right: 9 } } },
      { id: "c", date: "2026-02-23", week: 8, results: { plank: { value: 75 } } },
    ];
    assert.deepEqual(testHistory(recs, "plank").map((h) => h.week), [1, 8]);
    assert.equal(testHistory(recs, "hang").length, 0);
  });

  it("takes each movement check's newest result", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.movement = { date: "2026-01-01", results: { ankle: { left: 8, right: 8 }, toetouch: { pass: false } } };
    p.testDays = [{ id: "x", date: "2026-02-01", week: 4, results: { ankle: { left: 11, right: 10 } } }];
    const m = latestMovement(p)!;
    assert.equal(m.date, "2026-02-01");
    assert.deepEqual(m.results.ankle, { left: 11, right: 10 });
    assert.deepEqual(m.results.toetouch, { pass: false });
  });

  it("adds the test day on a spare day, and only replaces a session when every day has one", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    const day = (id: string) => ({ id, dayName: id, focus: "", exercises: [] });
    const days = [day("a"), day("b"), day("c")];
    const wd = { a: 0, b: 2, c: 4 };
    p.quarterPlan.testing = { ...DEFAULT_TESTING, enabled: true };
    assert.equal(withTestDay(p.quarterPlan, days, wd, 2).length, 3, "not a test week");
    const added = withTestDay(p.quarterPlan, days, wd, 4);
    assert.deepEqual(added.map((d) => d.id), ["a", "test_day", "b", "c"]);
    assert.equal(added[1].weekday, 1);
    assert.equal(added[1].exercises.length, FALLBACK_TEST_DAYS[1].tests.length);
    assert.ok(added[1].exercises.every((e) => e.testId));
    p.quarterPlan.testing.mode = "replace";
    assert.deepEqual(withTestDay(p.quarterPlan, days, wd, 4).map((d) => d.id), ["a", "test_day", "b", "c"], "an old 'replace' setting still uses the spare day");
    const week = [0, 1, 2, 3, 4, 5, 6].map((w) => day(`d${w}`));
    const full = withTestDay(p.quarterPlan, week, Object.fromEntries(week.map((d, w) => [d.id, w])), 4);
    assert.equal(full.length, 7, "every day trained: the test takes one session's place");
    assert.ok(full.some(isTestDay));
  });

  it("saves a finished test session as a test day record", () => {
    const ex = (testId: string, test?: object) => ({ uid: testId, exerciseId: testId, exerciseName: testId, block: "Core" as const, primaryMuscles: [], equipment: null, restSeconds: 60, transitionRestSeconds: 60, sets: [], testId, test });
    const rec = recordFromSession({ id: "s", dayName: "Test day", startedAt: "", weekNumber: 4, exercises: [ex("plank", { value: 80 }), ex("hang")] } as never, "2026-12-16");
    assert.deepEqual(rec?.results, { plank: { value: 80 } });
    assert.equal(rec?.week, 4);
    assert.equal(recordFromSession({ id: "s", dayName: "Push", startedAt: "", exercises: [] } as never, "2026-12-16"), null);
  });

  it("compares results the right way round", () => {
    const row = testById.get("row1k")!;
    assert.equal(compare(row, { value: 260 }, { value: 250 }).change, "better");
    const squat = testById.get("squat5")!;
    assert.equal(compare(squat, { weight: 80, reps: 5 }, { weight: 85, reps: 5 }).change, "better");
    assert.equal(compare(squat, { weight: 80, reps: 5 }, {}).change, null);
    const ankle = testById.get("ankle")!;
    assert.equal(isLimited(ankle, { left: 11, right: 7 }), true);
    assert.equal(isLimited(ankle, { left: 11, right: 10 }), false);
  });

  it("summarises an area and lists limits for the AI", () => {
    const base: TestDayRecord = { id: "a", date: "2026-10-01", week: 1, results: { squat5: { weight: 80, reps: 5 }, press5: { weight: 60, reps: 5 } } };
    const latest: TestDayRecord = { id: "b", date: "2026-11-01", week: 4, results: { squat5: { weight: 85, reps: 5 }, press5: { weight: 60, reps: 5 }, thomas: { passLeft: false, passRight: true } } };
    assert.deepEqual(areaSummary("strength", base, latest), { better: 1, same: 1, worse: 0 });
    const p = createBlankProfile("T");
    p.testDays = [base, latest];
    assert.ok(athleteNotes(p).some((n) => n.includes("Thomas test")));
  });

  it("reads times and formats results", () => {
    assert.equal(parseTime("4:05"), 245);
    assert.equal(parseTime("90"), 90);
    assert.equal(parseTime(""), undefined);
    assert.equal(hasResult({}), false);
    assert.equal(hasResult({ pass: false }), true);
    assert.equal(formatResult(testById.get("ankle")!, { left: 10, right: 6 }, "kg"), "L 10 · R 6 cm");
  });

  it("only compares the same version of a test", () => {
    const hinge = testById.get("hinge5")!;
    const c = compare(hinge, { weight: 90, reps: 5 }, { weight: 100, reps: 5, variant: "Trap-bar deadlift" });
    assert.equal(c.change, null);
    assert.equal(c.otherVersion, true);
    assert.equal(compare(hinge, { weight: 90, reps: 5, variant: "Romanian deadlift" }, { weight: 95, reps: 5 }).change, "better");
    assert.ok(formatResult(hinge, { weight: 100, reps: 5, variant: "Trap-bar deadlift" }, "kg").startsWith("Trap-bar deadlift · "));
  });

  it("uses the newer of the movement check and the latest test day", () => {
    const p = createBlankProfile("T");
    assert.equal(latestMovement(p), null);
    p.testDays = [{ id: "a", date: "2026-11-01", week: 1, results: { ankle: { left: 8, right: 8 } } }];
    assert.equal(latestMovement(p)?.date, "2026-11-01");
    p.movement = { date: "2026-12-01", results: { ankle: { left: 11, right: 11 } } };
    assert.equal(latestMovement(p)?.results.ankle.left, 11);
    assert.deepEqual(athleteNotes(p), []);
  });

  it("numbers training days across the quarter", () => {
    const p = createBlankProfile("T");
    const day = (id: string) => ({ id, dayName: id, focus: "", exercises: [] });
    p.routineDays = [day("a"), day("b"), day("c")];
    assert.equal(dayOffset(p.quarterPlan, p.routineDays, 1), 0);
    assert.equal(dayOffset(p.quarterPlan, p.routineDays, 12), 33);
  });

  it("gives sessions on the same day one number", () => {
    const p = createBlankProfile("T");
    const day = (id: string, weekday: number) => ({ id, dayName: id, focus: "", exercises: [], weekday });
    const n = dayNumbers(p.quarterPlan, [day("push", 0), day("cardio", 0), day("stretch", 0), day("pull", 2), day("legs", 4)], 10);
    assert.deepEqual(n, { push: 11, cardio: 11, stretch: 11, pull: 12, legs: 13 });
  });
});

