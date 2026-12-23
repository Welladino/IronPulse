import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAMILIES, LIFT_CUES, familyOf, formChecksFor, formGuide, parseFormReply, type FamilyId } from "../../../src/training/formCheck";
import { formPromptParts } from "../../../src/ai/prompts/formCheck";

const formPrompt = (input: Parameters<typeof formPromptParts>[0]) => formPromptParts(input).map((x) => x.text).join("");
import { createBlankProfile } from "../../../src/data/storage";
import type { ExerciseDBItem, LoggedWorkout } from "../../../src/types";

// A trimmed copy of the free-exercise-db library the app loads (id, name, category, mechanic, force, equipment, muscles).
const LIB = JSON.parse(readFileSync(new URL("../../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[];

describe("form check: movement families", () => {
  it("puts every library exercise in a family, with few left to the fallback", () => {
    const counts: Partial<Record<FamilyId, number>> = {};
    const general: string[] = [];
    for (const ex of LIB) {
      const f = familyOf(ex);
      assert.ok(FAMILIES[f], `${ex.name} has no family`);
      counts[f] = (counts[f] ?? 0) + 1;
      if (f === "general") general.push(ex.name);
    }
    // The fallback is fine for a handful; more means a rule is missing.
    assert.ok(general.length <= LIB.length * 0.02, `Too many in the fallback (${general.length}): ${general.join(", ")}`);
    // Every family except the fallback is used.
    for (const id of Object.keys(FAMILIES) as FamilyId[]) if (id !== "general") assert.ok((counts[id] ?? 0) > 0, `No exercise in ${id}`);
  });

  it("sorts the main lifts into the expected families", () => {
    const byId = new Map(LIB.map((e) => [e.id, e]));
    const expect: Record<string, FamilyId> = {
      Barbell_Squat: "squat", Leg_Press: "squat", Romanian_Deadlift: "hinge", Barbell_Hip_Thrust: "hinge", Split_Squat_with_Dumbbells: "lunge", Barbell_Lunge: "lunge",
      "Barbell_Bench_Press_-_Medium_Grip": "hpush", Pushups: "hpush", Standing_Military_Press: "vpush", Bent_Over_Barbell_Row: "hpull",
      Pullups: "vpull", "Wide-Grip_Lat_Pulldown": "vpull", Barbell_Curl: "isolation", Plank: "core", Rowing_Stationary: "cardio",
    };
    for (const [id, fam] of Object.entries(expect)) assert.equal(familyOf(byId.get(id)!), fam, id);
  });

  it("has cues for about 40 main lifts, all in the library", () => {
    const ids = new Set(LIB.map((e) => e.id));
    const cued = Object.keys(LIFT_CUES);
    assert.ok(cued.length >= 40, `only ${cued.length} lifts have cues`);
    for (const id of cued) {
      assert.ok(ids.has(id), `${id} isn't in the library`);
      assert.ok(LIFT_CUES[id].checklist.length >= 3, `${id} needs at least 3 cues`);
    }
    for (const f of Object.values(FAMILIES)) assert.ok(f.filming.length >= 2 && f.checklist.length >= 3, f.id);
  });
});

describe("form check: prompt and answer", () => {
  it("builds a prompt with the set, the last fix and the lift's checklist", () => {
    const p = createBlankProfile("T", 31, ["Strength"]);
    p.experienceLevel = "Intermediate";
    p.body = { entries: [], build: { thighs: "long" } };
    const ex = LIB.find((e) => e.id === "Barbell_Squat")!;
    const text = formPrompt({ profile: p, exerciseName: ex.name, guide: formGuide(ex.id, ex), set: "80 kg × 5 reps, RPE 8", lastFix: "keep heels down" });
    assert.match(text, /Barbell Squat/);
    assert.match(text, /31, intermediate/);
    assert.match(text, /long thighs/);
    assert.match(text, /80 kg × 5 reps/);
    assert.match(text, /"keep heels down"/);
    assert.match(text, /Heels staying down/);
    assert.match(text, /NEXT SET:/);
  });

  it("reads the answer format, with markdown and 'none'", () => {
    const r = parseFormReply("**GOOD:** Solid depth.\n- FIX 1: Heels lift. Cue: \"whole foot\".\nFIX 2: none\nSAFETY: none\nNEXT SET: Small plate under the heels.", "2026-12-16T10:00:00Z")!;
    assert.equal(r.good, "Solid depth.");
    assert.deepEqual(r.fixes, ["Heels lift. Cue: \"whole foot\"."]);
    assert.equal(r.safety, undefined);
    assert.equal(r.next, "Small plate under the heels.");
    assert.equal(r.note, undefined);
  });

  it("keeps an answer in another format as a note", () => {
    const r = parseFormReply("Looks good overall, maybe go a little deeper.")!;
    assert.equal(r.note, "Looks good overall, maybe go a little deeper.");
    assert.equal(parseFormReply("   "), null);
  });

  it("lists past form checks newest first", () => {
    const set = (at: string, fix: string) => ({ id: at, weight: 80, reps: 5, completed: true, form: { at, fixes: [fix] } });
    const w = (id: string, at: string, fix: string): LoggedWorkout => ({
      id, date: at, dayName: "Legs", weekNumber: 1, jointComfort: "Pain-Free", durationMinutes: 40, totalVolume: 0,
      exercises: [{ uid: id, exerciseId: "Barbell_Squat", exerciseName: "Barbell Squat", block: "Primary Strength" as never, primaryMuscles: [], equipment: null, restSeconds: 90, transitionRestSeconds: 90, sets: [set(at, fix)] }],
    });
    const list = formChecksFor([w("b", "2026-12-10T10:00:00Z", "newer"), w("a", "2026-12-01T10:00:00Z", "older")], undefined, "Barbell_Squat", "Barbell Squat");
    assert.deepEqual(list.map((e) => e.check.fixes[0]), ["newer", "older"]);
  });
});
