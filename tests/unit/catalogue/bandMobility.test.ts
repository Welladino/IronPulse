/* Our band mobility and stretching movements: tagged as warm-up or cool-down work, and offered to the routine AI
 * for someone with bands who wants more range. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickForRoutine } from "../../../src/planning/pick";
import { exerciseTags } from "../../../src/catalogue/tags";
import { fitsAwayFromGym } from "../../../src/catalogue/equipment";
import type { ExerciseDBItem } from "../../../src/types";

const all = JSON.parse(readFileSync(new URL("../../../public/catalogue/exercises-v2.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const band = all.filter((e) => e.id.startsWith("ip_band_") && ["mobility", "stretch"].includes(e.training?.family ?? ""));

describe("band mobility movements", () => {
  it("are mobility drills or stretches, done as warm-up or cool-down work, with no gym needed", () => {
    assert.ok(band.length >= 8, `found ${band.length}`);
    for (const e of band) {
      assert.equal(exerciseTags(e).role, "prep", e.name);
      assert.ok(fitsAwayFromGym(e), e.name);
      assert.ok(e.instructions.length >= 2 && e.images.length === 0, e.name);
    }
  });

  it("are offered for a flexibility goal with bands", () => {
    const list = pickForRoutine(all, { equipment: ["Bodyweight", "Bands"], experienceLevel: "Beginner", goals: ["Flexibility & Mobility"], injuries: [] });
    const offered = band.filter((e) => list.some((x) => x.id === e.id));
    assert.ok(offered.length >= band.length - 2, `offered ${offered.length} of ${band.length}: ${band.filter((e) => !offered.includes(e)).map((e) => e.name).join(", ")}`);
  });
});
