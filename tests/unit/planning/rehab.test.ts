/* Rehab moves per joint: every id is in the catalogue, injuries and limited checks name the right joints, and the
 * stages follow severity (severe is range only, hops only once mild). */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REHAB_MOVES, rehabBrief, rehabMoveIds, rehabNeeds } from "../../../src/planning/rehab";
import { allowedForUser } from "../../../src/planning/pick";
import { exerciseTags } from "../../../src/catalogue/tags";
import type { ExerciseDBItem, Injury } from "../../../src/types";

const all = JSON.parse(readFileSync(new URL("../../../public/catalogue/exercises-v2.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const ids = new Set(all.map((e) => e.id));
const injury = (severity: Injury["severity"], details = "ATFL reconstruction a year ago, range still poor"): Injury =>
  ({ id: "i", area: "Right ankle", notes: "", details, severity, active: true }) as Injury;

describe("rehab moves", () => {
  it("are all in the catalogue", () => {
    const missing = Object.values(REHAB_MOVES).flatMap((s) => Object.values(s).flat()).filter((id) => !ids.has(id));
    assert.deepEqual(missing, []);
  });

  it("covers range, strength and balance for a moderate ankle, without hops", () => {
    const needs = rehabNeeds({ injuries: [injury("Moderate")] });
    assert.deepEqual(needs.map((n) => n.joint), ["ankle"]);
    const list = rehabMoveIds(needs);
    assert.ok(list.includes("ip_band_ankle_mobilisation") && list.includes("ip_band_ankle_eversion") && list.includes("Balance_Board"));
    assert.ok(!list.includes("Single-Leg_Hop_Progression"));
    assert.ok(list.indexOf("ip_band_ankle_mobilisation") < list.indexOf("ip_band_ankle_eversion"), "range comes before strength");
    assert.match(rehabBrief(needs)[0], /ankle \(Right ankle, moderate\): range, then strength, then control/);
  });

  it("keeps a severe injury to range work, and adds hops once mild", () => {
    const severe = rehabMoveIds(rehabNeeds({ injuries: [injury("Severe")] }));
    assert.ok(severe.every((id) => REHAB_MOVES.ankle.range.includes(id)));
    assert.ok(rehabMoveIds(rehabNeeds({ injuries: [injury("Mild")] })).includes("Single-Leg_Hop_Progression"));
  });

  it("adds ankle range work for a limited knee-to-wall check, and nothing for switched-off injuries", () => {
    const needs = rehabNeeds({ injuries: [{ ...injury("Moderate"), active: false }], movement: { date: "2026-12-01", results: { ankle: { left: 4, right: 12 } } } });
    assert.deepEqual(needs.map((n) => [n.joint, n.why]), [["ankle", "limited"]]);
    assert.ok(rehabMoveIds(needs).every((id) => REHAB_MOVES.ankle.range.includes(id)));
  });

  it("lets a moderate injury's rehab moves through the injury filter, and keeps a severe one to range work", () => {
    const allowed = (severity: Injury["severity"]) => new Set(allowedForUser(all, { equipment: ["Full Gym"], experienceLevel: "Intermediate", injuries: [injury(severity)] }).map((e) => e.id));
    const moderate = allowed("Moderate");
    for (const id of ["ip_band_ankle_mobilisation", "ip_band_ankle_eversion", "ip_band_ankle_inversion", "ip_standing_short_foot"]) assert.ok(moderate.has(id), `${id} with a moderate ankle`);
    assert.ok(!moderate.has("Single-Leg_Lateral_Hop"), "no hops while moderate");
    const rehab = new Set(rehabMoveIds(rehabNeeds({ injuries: [injury("Moderate")] })));
    const otherAnkle = all.filter((e) => !rehab.has(e.id) && exerciseTags(e).tier !== "staple" && exerciseTags(e).joints.includes("ankle"));
    assert.ok(otherAnkle.length > 0 && otherAnkle.every((e) => !moderate.has(e.id)), "other movements that load the ankle stay out");
    const severe = allowed("Severe");
    assert.ok(!severe.has("ip_band_ankle_eversion") && !severe.has("ip_standing_short_foot"), "severe blocks strength and balance work");
    assert.ok(severe.has("ip_band_ankle_mobilisation"), "severe keeps range work");
  });
});
