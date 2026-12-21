import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { routinePrompt } from "../../../src/ai/prompts/routine";
import { dayLines } from "../../../src/planning/request";

const phasePlan = [
  { name: "Foundation", startWeek: 1, endWeek: 3, splitName: "Full Body" },
  { name: "Build", startWeek: 4, endWeek: 7, splitName: "Upper / Lower" },
  { name: "Peak", startWeek: 8, endWeek: 10, splitName: "Push / Pull / Legs" },
];
const text = (extra: Partial<Parameters<typeof routinePrompt>[0]>) => String(routinePrompt({ candidateExercises: [], phasePlan, ...extra }).contents);

describe("routine scope", () => {
  it("asks for every phase by default", () => {
    const t = text({});
    assert.match(t, /Return exactly 3 phases/);
    assert.doesNotMatch(t, /Return ONLY/);
  });

  it("asks for only the phases named, with the built days as context", () => {
    const t = text({ buildPhases: [1], builtContext: ["Foundation, Mon Strength \"Day 1\": Back Squat, Bench Press"] });
    assert.match(t, /Return ONLY this phase: "Build" \(startWeek 4, endWeek 7\)/);
    assert.match(t, /ALREADY BUILT/);
    assert.match(t, /carry the main lifts on/);
    assert.match(t, /Back Squat, Bench Press/);
  });

  it("asks for one session for a day rebuild", () => {
    const t = text({ buildPhases: [2], onlyDay: { phase: 2, weekday: 3, track: "Strength" } });
    assert.match(t, /exactly 1 day: "weekday": 3 \(Thu\), "track": "Strength"/);
    assert.match(t, /"Peak"/);
  });

  it("lists days one line each, main movements first", () => {
    const lines = dayLines([{ id: "d", dayName: "Day 1", focus: "", weekday: 0, track: "Strength", exercises: [
      { exerciseName: "Band Pull-Apart", section: "warmup" },
      { exerciseName: "Back Squat", section: "main" },
    ] } as never], "Foundation");
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^Foundation, Mon Strength "Day 1": Back Squat, Band Pull-Apart$/);
  });
});
