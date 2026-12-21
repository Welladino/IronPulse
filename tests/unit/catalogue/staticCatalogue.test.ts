import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CATALOGUE_URL, EXERCISE_DB_URL, loadExerciseDatabase } from "../../../src/catalogue/load";
import { STABILITY_MUSCLES, muscleUse } from "../../../src/catalogue/muscles";
import type { ExerciseDBItem } from "../../../src/types";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as ExerciseDBItem[];
const all = read("../../../public/catalogue/exercises-v2.json");
const gym = all.filter((e) => !e.id.startsWith("ip_"));
const ours = all.filter((e) => e.id.startsWith("ip_"));

describe("bundled exercise catalogue", () => {
  it("holds every free-exercise-db id once, plus our own image-free movements for stability", () => {
    const old = read("../../fixtures/exercise-library.json");
    assert.deepEqual(gym.map(e => e.id).sort(), old.map(e => e.id).sort());
    assert.equal(new Set(all.map(e => e.id)).size, all.length);
    assert.equal(gym.length, 887);
    assert.equal(ours.length, 23);
    assert.ok(ours.every(e => e.images.length === 0 && e.instructions.length && e.training));
    for (const m of STABILITY_MUSCLES) assert.ok(all.some(e => muscleUse(e).direct.includes(m)), m);
  });

  it("uses the combined file first, then the upstream list with our cached movements, then the cache", async () => {
    const originalFetch = globalThis.fetch;
    const calls: string[] = [];
    let mode = "static";
    localStorage.clear();
    globalThis.fetch = async (input) => {
      const url = String(input);
      calls.push(url);
      if (mode === "static" && url === CATALOGUE_URL) return Response.json(all);
      if (mode === "backup" && url === EXERCISE_DB_URL) return Response.json(gym);
      return new Response(null, { status: 503 });
    };
    try {
      const first = await loadExerciseDatabase();
      assert.equal(first.exercises.length, 910);
      assert.equal(first.fromCache, false);
      assert.deepEqual(calls, [CATALOGUE_URL]);
      calls.length = 0;
      mode = "backup";
      assert.equal((await loadExerciseDatabase()).exercises.length, 910);
      assert.ok(calls.includes(EXERCISE_DB_URL));
      mode = "offline";
      const offline = await loadExerciseDatabase();
      assert.equal(offline.fromCache, true);
      assert.equal(offline.exercises.length, 910);
    } finally {
      globalThis.fetch = originalFetch;
      localStorage.clear();
    }
  });
});
