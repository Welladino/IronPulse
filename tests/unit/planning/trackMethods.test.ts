/* Each kind of track offers methods that suit it (methodOptionsFor, methodsOf in planning/tracks.ts). */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { methodOptionsFor, methodsOf, presetFor } from "../../../src/planning/tracks";
import type { TrainingTrack } from "../../../src/types";

const values = (type: TrainingTrack["type"]) => methodOptionsFor(type).map((o) => o.value);

describe("track methods", () => {
  it("rehab offers tempo work and straight sets; PNF belongs to stretching", () => {
    assert.deepEqual(values("Injury Rehab & Mobility").sort(), ["Slow Eccentric & Isometric", "Traditional Straight Sets"]);
    assert.ok(values("Stretching & Flexibility").includes("PNF Stretching (Contract-Relax)"));
    assert.notDeepEqual(values("Injury Rehab & Mobility").sort(), values("Stretching & Flexibility").sort());
  });

  it("drops PNF from a rehab track saved with it", () => {
    const saved: TrainingTrack = { ...presetFor("Injury Rehab & Mobility").defaults, id: "t", trainingMethods: ["PNF Stretching (Contract-Relax)", "Slow Eccentric & Isometric"] };
    assert.deepEqual(methodsOf(saved), ["Slow Eccentric & Isometric"]);
    assert.deepEqual(methodsOf({ ...saved, trainingMethods: ["PNF Stretching (Contract-Relax)"] }), ["Slow Eccentric & Isometric"]);
  });
});
