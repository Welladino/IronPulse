import "../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EXERCISE_DB_URL, GYM_CATALOGUE_URL, YOGA_CATALOGUE_URL, loadExerciseDatabase, mergeCatalogue } from "../../src/lib/exerciseDb";
import { FUNCTIONAL_EXERCISES } from "../../src/data/functionalExercises";
import { STABILITY_MUSCLES, muscleUse } from "../../src/lib/muscles";
import type { ExerciseDBItem } from "../../src/types";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as ExerciseDBItem[];
const gym = read("../../public/catalogue/gym-v1.json");
const yoga = read("../../public/catalogue/yoga-v1.json");

describe("bundled exercise catalogue", () => {
  it("preserves all legacy gym IDs and adds unique, image-free movements for stability", () => {
    const old = read("../fixtures/exercise-library.json");
    assert.deepEqual(gym.map(e => e.id).sort(), old.map(e => e.id).sort());
    const all = mergeCatalogue(gym, yoga);
    assert.equal(all.length, gym.length + yoga.length + FUNCTIONAL_EXERCISES.length);
    assert.equal(gym.length, 887);
    assert.equal(yoga.length, 47);
    assert.equal(FUNCTIONAL_EXERCISES.length, 23);
    assert.ok(FUNCTIONAL_EXERCISES.every(e => e.images.length === 0 && e.instructions.length && e.training));
    for (const m of STABILITY_MUSCLES) assert.ok(all.some(e => muscleUse(e).direct.includes(m)), m);
  });

  it("uses static assets first, then the gym API on asset failure, then cache", async () => {
    const originalFetch = globalThis.fetch;
    const calls: string[] = [];
    let mode = "static";
    localStorage.clear();
    globalThis.fetch = async (input) => {
      const url = String(input);
      calls.push(url);
      if (mode === "static" && url === GYM_CATALOGUE_URL) return Response.json(gym);
      if (mode !== "offline" && url === YOGA_CATALOGUE_URL) return Response.json(yoga);
      if (mode === "backup" && url === EXERCISE_DB_URL) return Response.json(gym);
      return new Response(null, { status: 503 });
    };
    try {
      const first = await loadExerciseDatabase();
      assert.equal(first.exercises.length, 957);
      assert.equal(first.fromCache, false);
      assert.deepEqual(calls.sort(), [GYM_CATALOGUE_URL, YOGA_CATALOGUE_URL].sort());
      calls.length = 0;
      mode = "backup";
      assert.equal((await loadExerciseDatabase()).exercises.length, 957);
      assert.ok(calls.includes(EXERCISE_DB_URL));
      mode = "offline";
      const offline = await loadExerciseDatabase();
      assert.equal(offline.fromCache, true);
      assert.equal(offline.exercises.length, 957);
    } finally {
      globalThis.fetch = originalFetch;
      localStorage.clear();
    }
  });
});
