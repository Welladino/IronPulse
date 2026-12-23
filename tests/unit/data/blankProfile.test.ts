/* A new profile starts empty: the person picks goals, gear and experience on the Profile step. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createBlankProfile, normalizeProfile } from "../../../src/data/storage";
import { stepStates } from "../../../src/planning/steps";

describe("blank profile", () => {
  it("picks nothing for a new person", () => {
    const p = createBlankProfile("Me");
    assert.deepEqual(p.goals, []);
    assert.deepEqual(p.equipment, []);
    assert.equal(p.experienceLevel, undefined);
    assert.deepEqual(p.routineDays, []);
    assert.equal(stepStates(p).you, "next");
    assert.equal(stepStates(p).tracks, "locked");
  });

  it("stays empty after a save and reload", () => {
    const p = normalizeProfile(JSON.parse(JSON.stringify(createBlankProfile("Me"))));
    assert.deepEqual(p.goals, []);
    assert.deepEqual(p.equipment, []);
    assert.equal(p.experienceLevel, undefined);
  });

  it("treats an empty experience from the sheet as not chosen", () => {
    const p = normalizeProfile({ ...createBlankProfile("Me"), experienceLevel: "" as never });
    assert.equal(p.experienceLevel, undefined);
  });

  it("keeps what an existing person chose", () => {
    const p = normalizeProfile({ ...createBlankProfile("Me", 40, ["Strength"]), experienceLevel: "Advanced", equipment: ["Barbell"] });
    assert.deepEqual(p.goals, ["Strength"]);
    assert.deepEqual(p.equipment, ["Barbell"]);
    assert.equal(p.experienceLevel, "Advanced");
  });
});

describe("new profiles", () => {
  it("start with a Stretching track, not yoga", () => {
    const tracks = normalizeProfile(JSON.parse(JSON.stringify(createBlankProfile("Me")))).quarterPlan.tracks ?? [];
    assert.ok(tracks.some((t) => t.type === "Stretching & Flexibility"));
    assert.ok(!JSON.stringify(tracks).toLowerCase().includes("yoga"));
  });
});

describe("saved tracks of a kind that no longer exists", () => {
  const ex = (id: string, track?: string, section: "warmup" | "main" | "finisher" = "main") =>
    ({ uid: id, exerciseId: id, exerciseName: id, block: "Compound", targetSets: 3, targetReps: "8", restSeconds: 90, transitionRestSeconds: 90, section, track });
  const yogaProfile = () => {
    const raw = JSON.parse(JSON.stringify(createBlankProfile("Me")));
    const strength = { ...raw.quarterPlan.tracks[0], id: "s", name: "Strength", type: "Strength & Conditioning", days: [0, 2] };
    const yoga = { ...raw.quarterPlan.tracks[0], id: "y", name: "Yoga, PNF & Stretching", type: "Yoga & Flexibility", days: [0, 3] };
    raw.quarterPlan.tracks = [strength, yoga];
    const days = [
      // A lifting session with a yoga finisher: the finisher goes, the session stays.
      { id: "d1", dayName: "Push", focus: "Push", weekday: 0, track: "Strength", exercises: [ex("bench", "Strength"), ex("yoga_10_child_s_pose", "Yoga, PNF & Stretching", "finisher")] },
      // The yoga track's own session goes.
      { id: "d2", dayName: "Yoga", focus: "Yoga", weekday: 0, track: "Yoga, PNF & Stretching", exercises: [ex("yoga_7_cat", "Yoga, PNF & Stretching")] },
      // An older session with no track label, holding only yoga moves: nothing left, so it goes.
      { id: "d3", dayName: "Flow", focus: "Flow", weekday: 3, exercises: [ex("yoga_8_cow", "Yoga, PNF & Stretching")] },
      { id: "d4", dayName: "Pull", focus: "Pull", weekday: 2, track: "Strength", exercises: [ex("row", "Strength")] },
    ];
    raw.routineDays = days;
    raw.quarterPlan.phaseRoutines = { [raw.quarterPlan.phases[0].id]: days };
    raw.quarterPlan.weekRoutines = { "1": days };
    return raw;
  };

  it("are dropped, and the other tracks are kept", () => {
    const tracks = normalizeProfile(yogaProfile()).quarterPlan.tracks!;
    assert.deepEqual(tracks.map((t) => t.name), ["Strength"]);
  });

  it("take their sessions, warm-ups and finishers with them, in every saved routine", () => {
    const p = normalizeProfile(yogaProfile());
    const routines = [p.routineDays, ...Object.values(p.quarterPlan.phaseRoutines ?? {}), ...Object.values(p.quarterPlan.weekRoutines ?? {})];
    assert.equal(routines.length, 3);
    for (const days of routines) {
      assert.deepEqual(days.map((d) => d.id), ["d1", "d4"]);
      assert.deepEqual(days[0].exercises.map((e) => e.exerciseId), ["bench"]);
      assert.ok(!JSON.stringify(days).includes("yoga_"));
    }
  });

  it("fall back to the starting tracks when nothing else is left", () => {
    const raw = yogaProfile();
    raw.quarterPlan.tracks = raw.quarterPlan.tracks.slice(1);
    const tracks = normalizeProfile(raw).quarterPlan.tracks!;
    assert.ok(tracks.length > 0);
    assert.ok(tracks.every((t) => t.type !== ("Yoga & Flexibility" as never)));
  });

  it("leave a kept track's sessions alone when it has the same name", () => {
    const raw = yogaProfile();
    raw.quarterPlan.tracks.push({ ...raw.quarterPlan.tracks[1], id: "st", type: "Stretching & Flexibility" });
    const p = normalizeProfile(raw);
    assert.deepEqual(p.routineDays.map((d) => d.id), ["d1", "d2", "d3", "d4"]);
  });
});
