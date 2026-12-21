/* Training file: export → import with no edits changes nothing; edits show up in the preview and apply only to the
   routine and new workouts; unknown names and phases are flagged; the skill's example imports. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createBlankProfile, exportProfileToCSV } from "../../../src/data/storage";
import { applyTrainingImport, exportTrainingFile, isTrainingFile, parseTrainingFile, previewImport } from "../../../src/data/trainingFile";
import { EXAMPLE_TRAINING } from "../../../src/content/skills/trainingCoach";
import type { ExerciseDBItem, UserProfile } from "../../../src/types";

const item = (id: string, name: string, muscles = ["chest"]): ExerciseDBItem =>
  ({ id, name, level: "beginner", equipment: "barbell", primaryMuscles: muscles, secondaryMuscles: [], instructions: [], category: "strength", images: [] });
const lib = new Map([
  ["Bench", item("Bench", "Barbell Bench Press - Medium Grip")],
  ["Row", item("Row", "Bent Over Barbell Row", ["middle back"])],
  ["Squat", item("Squat", "Barbell Squat", ["quadriceps"])],
  ["Plank", item("Plank", "Plank", ["abdominals"])],
]);

function profile(): UserProfile {
  const p = createBlankProfile("Alex", 34, ["Strength"]);
  p.injuries = [{ id: "i1", area: "Left shoulder", severity: "Mild", notes: "No deep overhead, please", active: true }];
  p.quarterPlan = {
    ...p.quarterPlan,
    phases: [
      { id: "ph1", name: "Foundation", startWeek: 1, endWeek: 3, focus: "Learn", intensityGuidance: "RPE 6-7", setsDelta: 0, restMultiplier: 1 },
      { id: "ph2", name: "Build", startWeek: 4, endWeek: 12, focus: "Volume", intensityGuidance: "RPE 7-8", setsDelta: 1, restMultiplier: 1 },
    ],
    phaseRoutines: {
      ph2: [
        { id: "d1", dayName: "Upper A", focus: "Chest, back", weekday: 0, exercises: [
          { uid: "u1", exerciseId: "Bench", exerciseName: "Barbell Bench Press - Medium Grip", block: "Compound", targetSets: 4, targetReps: "6-8", restSeconds: 150, transitionRestSeconds: 120, section: "main", notes: "Pause, then press" },
          { uid: "u2", exerciseId: "Row", exerciseName: "Bent Over Barbell Row", block: "Compound", targetSets: 4, targetReps: "8-10", restSeconds: 120, transitionRestSeconds: 90, section: "main" },
        ] },
        { id: "d2", dayName: "Lower A", focus: "Legs", weekday: 2, exercises: [
          { uid: "u3", exerciseId: "Squat", exerciseName: "Barbell Squat", block: "Compound", targetSets: 4, targetReps: "5", restSeconds: 180, transitionRestSeconds: 120, section: "main", byHand: true },
        ] },
      ],
    },
  };
  p.routineDays = [{ id: "d0", dayName: "Full body", focus: "", weekday: 1, exercises: [
    { uid: "u0", exerciseId: "Squat", exerciseName: "Barbell Squat", block: "Compound", targetSets: 3, targetReps: "8", restSeconds: 120, transitionRestSeconds: 90 },
  ] }];
  p.workoutHistory = [{
    id: "w1", date: "2026-12-07T00:00:00.000Z", dayName: "Upper A", weekNumber: 5, jointComfort: "Pain-Free", durationMinutes: 50, totalVolume: 1050,
    exercises: [{ uid: "e1", exerciseId: "Bench", exerciseName: "Barbell Bench Press - Medium Grip", block: "Compound", primaryMuscles: ["chest"], equipment: "barbell", restSeconds: 150, transitionRestSeconds: 120,
      sets: [{ id: "s1", weight: 70, reps: 8, rpe: 7.5, completed: true }, { id: "s2", weight: 70, reps: 7, completed: true }] }],
  }];
  return p;
}

describe("training file", () => {
  it("has every section and is recognised", () => {
    const text = exportTrainingFile(profile());
    assert.ok(isTrainingFile(text));
    for (const s of ["[Profile]", "[Injuries]", "[Tracks]", "[Phases]", "[Routine]", "[Workouts]"]) assert.ok(text.includes(`\n${s}\n`), s);
    assert.match(text, /Phase: Build,Upper A,Mon,"Chest, back",Barbell Bench Press - Medium Grip,Bench,Compound,main,4,6-8,150,120,,"Pause, then press"/);
    assert.match(text, /^Default,Full body,Tue,/m);
  });

  it("imports its own export with nothing to change", () => {
    const p = profile();
    const imp = parseTrainingFile(exportTrainingFile(p), p, lib);
    assert.deepEqual(imp.problems, []);
    assert.deepEqual(imp.unmatched, []);
    assert.equal(imp.routines.length, 2);
    const pv = previewImport(p, imp);
    assert.deepEqual(pv.routines, []);
    assert.equal(pv.newWorkouts, 0);
    assert.equal(pv.skippedWorkouts, 1);
    assert.equal(pv.hasChanges, false);
  });

  it("previews and applies routine edits and new workouts only", () => {
    const p = profile();
    let text = exportTrainingFile(p)
      .replace("Phase: Build,Upper A,Mon,\"Chest, back\",Bent Over Barbell Row,Row,Compound,main,4,8-10,", "Phase: Build,Upper A,Thu,\"Chest, back\",Bent Over Barbell Row,Row,Compound,main,5,8-10,")
      .replace(/^Phase: Build,Upper A,Mon,/gm, "Phase: Build,Upper A,Thu,")
      .replace(/^Phase: Build,Lower A,.*$/m, (l) => `${l}\nPhase: Build,Lower A,Wed,Legs,Plank,,Core,finisher,3,45s,45,60,,\nPhase: Build,Lower A,Wed,Legs,Cossack Squat,,,main,2,8,,,,`)
      .replace("[Profile]\nField,Value\nName,Alex", "[Profile]\nField,Value\nName,Someone else");
    text += `2026-12-09,5,"Lower A","Pain-Free","Barbell Squat","Compound","quadriceps",1,100,kg,5,8,TRUE\n`;
    const imp = parseTrainingFile(text, p, lib);
    assert.deepEqual(imp.unmatched, ["Cossack Squat"]);
    const pv = previewImport(p, imp);
    assert.equal(pv.routines.length, 1);
    assert.equal(pv.routines[0].label, "Phase: Build");
    assert.deepEqual(pv.routines[0].lines, ["Upper A: changes Bent Over Barbell Row; moves to Thu", "Lower A: adds Plank, Cossack Squat"]);
    assert.equal(pv.newWorkouts, 1);

    const out = applyTrainingImport(p, imp);
    assert.equal(out.name, "Alex", "profile section is read-only");
    assert.deepEqual(out.routineDays, p.routineDays, "unchanged routine is left alone");
    const build = out.quarterPlan.phaseRoutines!.ph2;
    assert.deepEqual(build.map((d) => d.id), ["d1", "d2"], "day ids kept");
    assert.equal(build[0].weekday, 3);
    assert.equal(build[0].exercises[1].targetSets, 5);
    assert.equal(build[0].exercises[1].uid, "u2", "exercise uid kept");
    assert.equal(build[1].exercises[0].byHand, true, "hand-edit flag kept");
    assert.equal(build[1].exercises[1].exerciseId, "Plank", "matched by name");
    assert.equal(build[1].exercises[1].section, "finisher");
    assert.equal(build[1].exercises[2].exerciseName, "Cossack Squat");
    assert.equal(out.workoutHistory.length, 2);
    assert.equal(out.workoutHistory[0].date.slice(0, 10), "2026-12-09");
  });

  it("removes days and exercises dropped from the file", () => {
    const p = profile();
    const text = exportTrainingFile(p).split("\n").filter((l) => !l.startsWith("Phase: Build,Lower A") && !l.includes("Bent Over Barbell Row,Row")).join("\n");
    const pv = previewImport(p, parseTrainingFile(text, p, lib));
    assert.deepEqual(pv.routines[0].lines, ["Upper A: removes Bent Over Barbell Row", "Removes day: Lower A"]);
  });

  it("flags a phase that isn't in the plan and skips its rows", () => {
    const p = profile();
    const text = exportTrainingFile(p).replace(/^Phase: Build,Lower A/m, "Phase: Peak,Lower A");
    const imp = parseTrainingFile(text, p, lib);
    assert.equal(imp.problems.length, 1);
    assert.match(imp.problems[0], /"Phase: Peak" isn't a phase/);
  });

  it("survives a round trip through a spreadsheet (trailing commas on section lines, CRLF)", () => {
    const p = profile();
    const text = exportTrainingFile(p).split("\n").map((l) => (l.startsWith("[") ? `${l},,,,` : l)).join("\r\n");
    const imp = parseTrainingFile(text, p, lib);
    assert.equal(previewImport(p, imp).hasChanges, false);
    assert.equal(imp.workouts.length, 1);
  });

  it("still imports a workouts-only CSV", () => {
    const p = profile();
    const other = createBlankProfile("X");
    other.workoutHistory = [{ ...p.workoutHistory[0], date: "2026-12-01T00:00:00.000Z" }];
    const imp = parseTrainingFile(exportProfileToCSV(other), p, lib);
    assert.equal(imp.routines.length, 0);
    assert.equal(previewImport(p, imp).newWorkouts, 1);
  });

  it("keeps formula-looking text as text", () => {
    const p = profile();
    p.quarterPlan.phaseRoutines!.ph2[0].exercises[0].notes = "=HYPERLINK(\"x\")";
    const text = exportTrainingFile(p);
    assert.ok(text.includes(`"'=HYPERLINK(""x"")"`));
    const imp = parseTrainingFile(text, p, lib);
    assert.equal(imp.routines.find((r) => r.label === "Phase: Build")!.days[0].exercises[0].notes, "=HYPERLINK(\"x\")");
  });

  it("imports the training coach skill's example", () => {
    const p = profile();
    const imp = parseTrainingFile(EXAMPLE_TRAINING, p, lib);
    assert.deepEqual(imp.problems, []);
    assert.equal(imp.routines.length, 1);
    assert.equal(imp.routines[0].days.length, 2);
    assert.equal(imp.workouts.length, 1);
    assert.equal(imp.workouts[0].exercises[0].sets.length, 2);
  });
});
