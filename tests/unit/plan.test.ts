/* Plan logic: which days each track trains, the 12-week phases, and which routine a week uses. */
import "../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PROGRESSIONS, hasOwnDays, keepHandEdits, looksCutShort, routineForWeek, syncPhases, trackDays, withTrackDays } from "../../src/lib/plan";
import { createBlankProfile, getPhaseForWeek } from "../../src/lib/storage";
import type { RoutineDay } from "../../src/types";
import { PROFILES } from "../integration/fixtures/profiles";

const everyProfile = Object.entries(PROFILES).map(([name, make]) => [name, make()] as const);

describe("track days", () => {
  for (const [name, p] of everyProfile) {
    it(`gives dedicated tracks separate weekdays (${name} profile)`, () => {
      const tracks = (p.quarterPlan.tracks ?? []).filter(hasOwnDays);
      const map = trackDays(tracks);
      const all = tracks.flatMap((t) => map[t.id]);
      // The "shared" fixture puts tracks on the same days on purpose; days picked automatically never overlap.
      if (name !== "shared") assert.equal(new Set(all).size, all.length, "no weekday used twice");
      for (const t of tracks) {
        assert.equal(map[t.id].length, t.daysPerWeek, t.name);
        assert.ok(map[t.id].every((d) => d >= 0 && d <= 6));
      }
    });
  }

  it("keeps days the user picked", () => {
    const [t] = withTrackDays(createBlankProfile("T", 30, ["Strength"]).quarterPlan.tracks ?? []);
    const again = withTrackDays([{ ...t, days: [1, 3] }]);
    assert.deepEqual(again[0].days, [1, 3]);
    assert.equal(again[0].daysPerWeek, 2);
  });
});

describe("12-week phases", () => {
  for (const prog of PROGRESSIONS) {
    it(`"${prog.name}" covers weeks 1–12 with no gaps or overlaps`, () => {
      const p = createBlankProfile("T", 30, ["Strength", "Hypertrophy"]);
      const qp = syncPhases({ ...p.quarterPlan, progression: { ...(p.quarterPlan.progression ?? {}), mode: prog.mode } as never });
      const weeks = qp.phases.flatMap((ph) => Array.from({ length: ph.endWeek - ph.startWeek + 1 }, (_, i) => ph.startWeek + i));
      assert.deepEqual(weeks, Array.from({ length: 12 }, (_, i) => i + 1));
      for (let w = 1; w <= 12; w++) assert.ok(getPhaseForWeek(qp, w).startWeek <= w);
    });
  }
});

describe("routine for a week", () => {
  const day = (id: string, names: string[], byHand = false): RoutineDay =>
    ({ id, dayName: id, focus: "", exercises: names.map((n) => ({ uid: n, exerciseId: n, exerciseName: n, byHand })) }) as unknown as RoutineDay;

  it("uses the week's own version, else its phase's, else the base days", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    const qp = syncPhases(p.quarterPlan);
    const base = [day("base", ["a"])];
    const phase1 = [day("p1", ["b"])];
    const own = [day("own", ["c"])];
    const withPhase = { ...qp, phaseRoutines: { [qp.phases[0].id]: phase1 } };
    assert.equal(routineForWeek(qp, base, 1)[0].id, "base");
    assert.equal(routineForWeek(withPhase, base, 1)[0].id, "p1");
    assert.equal(routineForWeek({ ...withPhase, weekRoutines: { "1": own } }, base, 1)[0].id, "own");
    assert.equal(routineForWeek({ ...withPhase, weekRoutines: { "1": own } }, base, 2)[0].id, qp.phases[0].endWeek >= 2 ? "p1" : "base");
  });

  it("keeps movements added by hand when the AI rebuilds", () => {
    const before = [day("d", ["mine"], true)];
    const after = [day("d", ["ai1", "ai2"])];
    assert.deepEqual(keepHandEdits(before, after)[0].exercises.map((e) => e.exerciseId), ["ai1", "ai2", "mine"]);
    // Not doubled when the AI picked it too.
    assert.equal(keepHandEdits(before, [day("d", ["mine"])])[0].exercises.length, 1);
  });
});

describe("cut-short routines", () => {
  const day = (n: number): RoutineDay => ({ id: `d${n}`, dayName: `Day ${n}`, focus: "", exercises: Array.from({ length: n }, (_, i) => ({ uid: `x${i}`, exerciseId: `e${i}`, exerciseName: `E${i}`, block: "Compound", targetSets: 3, targetReps: "8", restSeconds: 60, transitionRestSeconds: 60 })) });
  it("flags one day with one movement when six days were planned", () => {
    assert.equal(looksCutShort([[day(1)], [day(1)]], 6), true);
  });
  it("accepts full phases, and a short phase when another is full", () => {
    assert.equal(looksCutShort([[day(5), day(6), day(4)]], 3), false);
    assert.equal(looksCutShort([[day(5), day(6), day(4)], [day(1)]], 3), false);
  });
  it("flags days with almost nothing in them", () => {
    assert.equal(looksCutShort([[day(1), day(1), day(1)]], 3), true);
  });
});
