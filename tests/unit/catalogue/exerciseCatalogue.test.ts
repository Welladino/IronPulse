/* The movements the AI is offered: spread across the whole library, not the first letters of the alphabet,
 * and the routine's numbered catalogue maps back to real movements. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getCandidateExercisesForAI } from "../../../src/catalogue/candidates";
import { ROUTINE_CATALOGUE_MAX, routineCatalogue, routinePrompt } from "../../../src/ai/prompts/routine";
import { knownByNumber } from "../../../src/ai/client";
import type { ExerciseDBItem } from "../../../src/types";

const library = JSON.parse(readFileSync(new URL("../../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const STAPLES = ["Pullups", "Romanian Deadlift", "Standing Military Press", "Wide-Grip Lat Pulldown", "Seated Cable Rows", "Leg Press", "Lying Leg Curls", "Leg Extensions", "Plank"];

describe("movements offered to the AI", () => {
  it("lists every movement for a full gym when the routine asks for the whole list", () => {
    const all = getCandidateExercisesForAI(library, ["Full Gym"], undefined, [], ROUTINE_CATALOGUE_MAX);
    assert.equal(all.length, library.length);
    for (const name of STAPLES) assert.ok(all.some((c) => c.name === name), `${name} is offered`);
  });

  it("spreads a shortened list across the alphabet and every muscle", () => {
    const some = getCandidateExercisesForAI(library, ["Full Gym"]);
    assert.equal(some.length, 380);
    const early = some.filter((c) => /^[0-9a-f]/i.test(c.name)).length / some.length;
    const earlyInLibrary = library.filter((e) => /^[0-9a-f]/i.test(e.name)).length / library.length;
    assert.ok(early < earlyInLibrary + 0.1, `A–F share ${early.toFixed(2)} stays near the library's ${earlyInLibrary.toFixed(2)}`);
    const muscles = new Set(library.map((e) => e.primaryMuscles[0]).filter(Boolean));
    const offered = new Set(some.map((c) => c.primaryMuscles[0]));
    for (const m of muscles) assert.ok(offered.has(m), `${m} is in the list`);
  });

  it("includes powerlifting, olympic and strongman lifts, not only 'strength'", () => {
    const all = getCandidateExercisesForAI(library, ["Full Gym"], undefined, [], ROUTINE_CATALOGUE_MAX);
    for (const cat of ["powerlifting", "olympic weightlifting", "strongman"]) assert.ok(all.some((c) => c.category === cat), cat);
  });

  it("puts the target muscles first for a swap", () => {
    const list = getCandidateExercisesForAI(library, ["Full Gym"], ["lats"]);
    assert.ok(list[0].primaryMuscles.includes("lats"));
  });
});

describe("routine catalogue", () => {
  const candidates = getCandidateExercisesForAI(library, ["Full Gym"], undefined, [], ROUTINE_CATALOGUE_MAX);
  const catalogue = routineCatalogue(candidates);

  it("is grouped by movement family, staples first in each", () => {
    const fams = catalogue.map((c) => c.family);
    const changes = fams.filter((f, i) => i === 0 || f !== fams[i - 1]);
    assert.equal(changes.length, new Set(fams).size, "each family heading appears once");
    for (const f of new Set(fams)) {
      const tiers = catalogue.filter((c) => c.family === f).map((c) => c.tier === "staple");
      assert.ok(tiers.indexOf(false) === -1 || tiers.lastIndexOf(true) < tiers.indexOf(false), `${f}: staples come first`);
    }
  });

  it("marks staples and timed movements in the prompt", () => {
    const text = String(routinePrompt({ candidateExercises: candidates }).contents);
    assert.match(text, /\| Plank \| Abs \| body only \| staple, timed/);
    assert.match(text, /## Hinge \(block: Compound\)/);
  });

  it("numbers every movement in the prompt", () => {
    const text = String(routinePrompt({ candidateExercises: candidates }).contents);
    assert.ok(text.includes(`${catalogue.length} movements`));
    const legPress = catalogue.findIndex((c) => c.name === "Leg Press") + 1;
    assert.ok(text.includes(`\n${legPress} | Leg Press | Quads | machine | staple`));
  });

  it("maps numbers, ids and names back to real movements", () => {
    const find = knownByNumber(catalogue);
    const n = catalogue.findIndex((c) => c.name === "Romanian Deadlift") + 1;
    assert.equal(find(String(n), "Romanian Deadlift")?.name, "Romanian Deadlift");
    assert.equal(find(`#${n}`, undefined)?.name, "Romanian Deadlift");
    assert.equal(find(n, undefined)?.name, "Romanian Deadlift");
    assert.equal(find(catalogue[0].id, undefined)?.id, catalogue[0].id, "an id still works");
    assert.equal(find("1", "Leg Press")?.name, "Leg Press", "a real name wins over a number that disagrees");
    assert.equal(find(String(catalogue.length + 5), "Not a movement"), null);
  });
});
