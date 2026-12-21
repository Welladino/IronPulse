/* The Library pop-up's filters: words match anywhere (name, muscles, gear), and the muscle filter keeps movements
 * that train that muscle directly. Checks the same helpers the pop-up uses. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { muscleUse } from "../../../src/catalogue/muscles";
import type { ExerciseDBItem } from "../../../src/types";

const all = JSON.parse(readFileSync(new URL("../../../public/catalogue/exercises-v2.json", import.meta.url), "utf8")) as ExerciseDBItem[];

describe("library muscle filter", () => {
  it("finds glute medius movements, including clamshells and the monster walk", () => {
    const ids = all.filter((e) => muscleUse(e).direct.includes("glute-med")).map((e) => e.id);
    assert.ok(ids.includes("ip_clamshell") && ids.includes("Monster_Walk"), ids.join(", "));
  });
});
