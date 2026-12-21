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
