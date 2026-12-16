/* Body check numbers and test-day logic. */
import "../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bodyFatNavy, bodyNumbers, buildNotes, estimated1RM, latestBody, waistToHeight } from "../../src/lib/body";
import { TESTS, areaSummary, athleteNotes, compare, formatResult, hasResult, isLimited, latestMovement, nextTestWeek, parseTime, testById, testDue, testWeeks } from "../../src/lib/testDay";
import { sessionOffset } from "../../src/lib/plan";
import { createBlankProfile } from "../../src/lib/storage";
import type { TestDayRecord } from "../../src/types";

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

  it("tests at the start of each default phase", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    assert.deepEqual(testWeeks(p.quarterPlan), [1, 4, 8, 11]);
  });

  it("offers the baseline first, then only on test weeks", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.quarterPlan.currentWeek = 2;
    assert.deepEqual(testDue(p), { week: 2, baseline: true });
    const now = Date.parse("2026-12-16T12:00:00Z");
    p.testDays = [{ id: "a", date: "2026-12-14", week: 2, results: {} }];
    assert.equal(testDue(p, now), null);
    p.quarterPlan.currentWeek = 4;
    assert.deepEqual(testDue(p, now), { week: 4, baseline: false });
    p.testDays.push({ id: "b", date: "2026-12-16", week: 4, results: {} });
    assert.equal(testDue(p, now), null);
    assert.equal(nextTestWeek(p), 8);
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

  it("numbers sessions across the quarter", () => {
    const p = createBlankProfile("T");
    const day = (id: string) => ({ id, dayName: id, focus: "", exercises: [] });
    p.routineDays = [day("a"), day("b"), day("c")];
    assert.equal(sessionOffset(p.quarterPlan, p.routineDays, 1), 0);
    assert.equal(sessionOffset(p.quarterPlan, p.routineDays, 12), 33);
  });
});

