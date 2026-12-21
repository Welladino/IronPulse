/* The weekly rotation: a different movement in each slot every week, main lifts back after 2 weeks or more,
 * accessories after 4, the same family and muscle, the user's equipment, past weeks kept, a new round fresh. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyRotation, buildRotation, rotates, rotationOutOfDate, withRotation, withSlots } from "../../../src/planning/rotation";
import { fitsAwayFromGym } from "../../../src/catalogue/equipment";
import { muscleUse } from "../../../src/catalogue/muscles";
import { exerciseTags } from "../../../src/catalogue/tags";
import { plannedFromExercise, routineForWeek } from "../../../src/planning/weeks";
import { syncPhases } from "../../../src/planning/phases";
import { createBlankProfile } from "../../../src/data/storage";
import type { ExerciseDBItem, ProgressionMode, RoutineDay, UserProfile } from "../../../src/types";

const library = JSON.parse(readFileSync(new URL("../../fixtures/exercise-library.json", import.meta.url), "utf8")) as ExerciseDBItem[];
const byName = new Map(library.map((e) => [e.name, e]));
const byId = new Map(library.map((e) => [e.id, e]));

/** A push / pull / legs week from staples, as if the AI built it. */
function days(): RoutineDay[] {
  const day = (name: string, moves: string[]): RoutineDay => ({
    id: `day-${name}`,
    dayName: name,
    focus: name,
    exercises: moves.map((m, i) => ({ ...plannedFromExercise(byName.get(m)!, ["Hypertrophy"], false), uid: `${name}-${i}`, section: "main" as const })),
  });
  return withSlots([
    day("Push", ["Barbell Bench Press - Medium Grip", "Standing Military Press", "Dumbbell Flyes", "Side Lateral Raise", "Triceps Pushdown", "Plank"]),
    day("Pull", ["Pullups", "Bent Over Barbell Row", "Face Pull", "Barbell Curl", "Hammer Curls", "Hanging Leg Raise"]),
    day("Legs", ["Barbell Squat", "Romanian Deadlift", "Leg Extensions", "Lying Leg Curls", "Standing Calf Raises", "Dumbbell Lunges"]),
  ], byId);
}

function profile(opts: { level?: UserProfile["experienceLevel"]; mode?: ProgressionMode; equipment?: UserProfile["equipment"] } = {}): UserProfile {
  const p = createBlankProfile("Test", 30, ["Hypertrophy"]);
  const qp = syncPhases({ ...p.quarterPlan, progression: { mode: opts.mode ?? "same" } });
  const phaseRoutines = Object.fromEntries(qp.phases.map((ph) => [ph.id, days()]));
  return { ...p, id: "test-profile", experienceLevel: opts.level ?? "Intermediate", equipment: opts.equipment ?? ["Full Gym"], quarterPlan: { ...qp, startDate: "2026-12-21", currentWeek: 1, phaseRoutines } };
}

/** Each slot's pick, week by week: uid → [week 1 id, week 2 id, …]. */
function picksBySlot(p: UserProfile) {
  const rot = buildRotation(p, library)!;
  const out = new Map<string, string[]>();
  for (let w = 1; w <= 12; w++) for (const [uid, i] of Object.entries(rot.weeks[String(w)] ?? {})) {
    if (!out.has(uid)) out.set(uid, []);
    out.get(uid)![w - 1] = rot.ids[i];
  }
  return { rot, out };
}

describe("weekly rotation", () => {
  const base = profile();
  const { rot, out } = picksBySlot(base);
  const isMain = (uid: string) => days().flatMap((d) => d.exercises).find((e) => e.uid === uid)!.slot!.main === true;

  it("marks the first two big lifts of each day as main", () => {
    const mains = days().flatMap((d) => d.exercises.filter((e) => e.slot?.main).map((e) => e.exerciseName));
    assert.deepEqual(mains, ["Barbell Bench Press - Medium Grip", "Standing Military Press", "Pullups", "Bent Over Barbell Row", "Barbell Squat", "Romanian Deadlift"]);
  });

  it("fills every slot in every week, and keeps the AI's own pick in week 1", () => {
    assert.equal(out.size, 18);
    for (const [uid, weeks] of out) assert.equal(weeks.filter(Boolean).length, 12, uid);
    for (const d of days()) for (const e of d.exercises) assert.equal(out.get(e.uid)![0], e.exerciseId, e.exerciseName);
  });

  it("puts a different movement in every slot each week", () => {
    for (const [uid, weeks] of out) for (let w = 1; w < 12; w++) {
      if (rot.repeats?.includes(`${w + 1}:${uid}`)) continue;
      assert.notEqual(weeks[w], weeks[w - 1], `${uid} week ${w + 1}`);
    }
  });

  it("brings main lifts back after 2 weeks or more and accessories after 4 or more, across all days", () => {
    const usedIn = new Map<string, { week: number; main: boolean }[]>();
    for (const [uid, weeks] of out) weeks.forEach((id, i) => {
      if (rot.repeats?.includes(`${i + 1}:${uid}`)) return;
      usedIn.set(id, [...(usedIn.get(id) ?? []), { week: i + 1, main: isMain(uid) }]);
    });
    for (const [id, uses] of usedIn) {
      const sorted = uses.sort((a, b) => a.week - b.week);
      for (let k = 1; k < sorted.length; k++) {
        const gap = sorted[k].week - sorted[k - 1].week;
        assert.ok(gap >= (sorted[k].main ? 2 : 4), `${byId.get(id)?.name}: weeks ${sorted[k - 1].week} and ${sorted[k].week}`);
      }
    }
  });

  it("lets warm-up and cool-down work come back sooner, without flagging it", () => {
    const p = profile();
    const pr = Object.fromEntries(Object.entries(p.quarterPlan.phaseRoutines!).map(([k, ds]) => [k, withSlots(ds.map((d) => ({
      ...d,
      exercises: [{ ...plannedFromExercise(byName.get("Calves-SMR")!, ["Hypertrophy"], false), uid: `${d.dayName}-roll`, section: "warmup" as const }, ...d.exercises],
    })), byId)]));
    const r = buildRotation({ ...p, quarterPlan: { ...p.quarterPlan, phaseRoutines: pr } }, library)!;
    const rolls = ["Push", "Pull", "Legs"].map((d) => `${d}-roll`);
    assert.ok(!(r.repeats ?? []).some((x) => rolls.some((u) => x.endsWith(`:${u}`))), "no repeats flagged for foam rolling");
    assert.ok(!(r.blocked ?? []).some((x) => rolls.some((u) => x.endsWith(`:${u}`))), "and never blocked while foam rolling exists");
    for (const u of rolls) for (let w = 1; w <= 12; w++) assert.equal(exerciseTags(byId.get(r.ids[r.weeks[String(w)][u]])!).family, "smr");
  });

  it("never uses a movement twice in one week", () => {
    for (let w = 1; w <= 12; w++) {
      const ids = Object.values(rot.weeks[String(w)]).map((i) => rot.ids[i]);
      assert.equal(new Set(ids).size, ids.length, `week ${w}`);
    }
  });

  it("keeps each slot's family, and the muscle for isolation work", () => {
    for (const d of days()) for (const e of d.exercises) for (const id of out.get(e.uid)!) {
      const t = exerciseTags(byId.get(id)!);
      assert.equal(t.family, e.slot!.family, `${e.exerciseName} → ${byId.get(id)!.name}`);
      if (e.slot!.family === "isolation") assert.equal(t.muscle, e.slot!.muscle, `${e.exerciseName} → ${byId.get(id)!.name}`);
    }
  });

  it("preserves refined direct muscles through all rotations", () => {
    for (const day of days()) for (const e of day.exercises) {
      if (e.slot?.family !== "isolation" && e.exerciseName !== "Face Pull") continue;
      const targets = muscleUse(byId.get(e.exerciseId)!).direct;
      for (const id of out.get(e.uid)!) assert.ok(targets.every((m) => muscleUse(byId.get(id)!).direct.includes(m)), e.exerciseName);
    }
  });

  it("rotates outdoor cardio only into no-gym movements", () => {
    const p = profile();
    const t = { ...p.quarterPlan.tracks![0], id: "cardio", name: "Cardio", type: "Stamina & Cardio" as const, days: [5], awayDays: [5], daysPerWeek: 1 };
    const exercise = plannedFromExercise(byId.get("Trail_Running_Walking")!, ["Stamina & Cardio"], false);
    const d = withSlots([{ id: "outdoor", dayName: "Outdoor", track: "Cardio", weekday: 5, focus: "", exercises: [{ ...exercise, uid: "run" }] }], byId);
    p.quarterPlan.tracks = [t];
    p.quarterPlan.phaseRoutines = Object.fromEntries(p.quarterPlan.phases.map((ph) => [ph.id, d]));
    const r = buildRotation(p, library)!;
    for (let w = 1; w <= 12; w++) {
      const [day] = applyRotation(r, d, w);
      assert.equal(day.exercises.length, 1);
      assert.ok(fitsAwayFromGym(byId.get(day.exercises[0].exerciseId)!));
    }
  });

  it("holds beginners' main lifts for two weeks at a time", () => {
    const { out: b } = picksBySlot(profile({ level: "Beginner" }));
    const bench = b.get("Push-0")!;
    for (const ph of base.quarterPlan.phases) {
      for (let w = ph.startWeek; w + 1 <= ph.endWeek; w += 2) assert.equal(bench[w], bench[w - 1], `weeks ${w} and ${w + 1}`);
    }
    assert.notEqual(b.get("Push-2")![1], b.get("Push-2")![0], "accessories still change weekly");
  });

  it("keeps the main lift through a strength block's later phases", () => {
    const p = profile({ mode: "block" });
    const { out: s } = picksBySlot(p);
    const squat = s.get("Legs-0")!;
    const [volume, ...later] = p.quarterPlan.phases;
    assert.notEqual(squat[1], squat[0], "rotates in the volume phase");
    for (const ph of later) for (let w = ph.startWeek + 1; w <= ph.endWeek; w++) assert.equal(squat[w - 1], squat[ph.startWeek - 1], `${ph.name} week ${w}`);
    assert.ok(volume.endWeek >= 2);
  });

  it("uses only the user's equipment, adding bodyweight when it runs out", () => {
    const p = profile({ equipment: ["Dumbbells"] });
    const { rot: r, out: o } = picksBySlot(p);
    for (const [uid, weeks] of o) weeks.forEach((id, i) => {
      if (i === 0) return; // week 1 is the AI's pick, made for the plan as it was asked
      const eq = byId.get(id)!.equipment ?? "body only";
      // A slot with no dumbbell or bodyweight option at all (leg extensions) keeps the planned movement and is flagged.
      assert.ok(["dumbbell", "body only"].includes(eq) || r.blocked?.includes(`${i + 1}:${uid}`), `${uid} week ${i + 1}: ${byId.get(id)!.name} (${eq})`);
    });
  });

  it("is the same every time for the same plan", () => {
    assert.deepEqual(buildRotation(base, library), rot);
  });

  it("keeps weeks behind the user when it is rebuilt", () => {
    const p = { ...base, quarterPlan: { ...base.quarterPlan, rotation: rot, currentWeek: 6 } };
    const changed = { ...p, injuries: [{ id: "k", area: "Right knee", severity: "Severe" as const, notes: "", active: true }] };
    assert.equal(rotationOutOfDate(changed), true);
    const again = buildRotation(changed, library)!;
    for (let w = 1; w <= 5; w++) {
      const before = Object.fromEntries(Object.entries(rot.weeks[String(w)]).map(([u, i]) => [u, rot.ids[i]]));
      const after = Object.fromEntries(Object.entries(again.weeks[String(w)]).map(([u, i]) => [u, again.ids[i]]));
      assert.deepEqual(after, before, `week ${w}`);
    }
    const kneeHeavy = Object.entries(again.weeks["8"]).filter(([, i]) => exerciseTags(byId.get(again.ids[i])!).joints.includes("knee") && exerciseTags(byId.get(again.ids[i])!).role !== "prep");
    assert.ok(kneeHeavy.length > 0, "the squat and lunge slots have nothing allowed");
    for (const [uid] of kneeHeavy) assert.ok(again.blocked?.includes(`8:${uid}`), `${uid} is listed as blocked, for a rebuild`);
    const hamCurl = byId.get(again.ids[again.weeks["8"]["Legs-3"]])!;
    assert.equal(exerciseTags(hamCurl).joints.includes("knee"), false, "other slots follow the new injury");
  });

  it("starts a new round without repeating the old round's last weeks", () => {
    const old = { ...base, quarterPlan: { ...base.quarterPlan, rotation: rot } };
    const next = { ...old, quarterPlan: { ...old.quarterPlan, startDate: "2027-03-15", startedAt: "2027-03-15" } };
    const fresh = buildRotation(next, library)!;
    const lastWeeks = new Set([11, 12].flatMap((w) => Object.entries(rot.weeks[String(w)]).filter(([u]) => !isMain(u)).map(([, i]) => rot.ids[i])));
    const week1 = Object.entries(fresh.weeks["1"]).filter(([u]) => !isMain(u) && !fresh.repeats?.includes(`1:${u}`)).map(([, i]) => fresh.ids[i]);
    assert.deepEqual(week1.filter((id) => lastWeeks.has(id)).map((id) => byId.get(id)!.name), []);
  });

  it("shows each week's movements in place, leaving movements added by hand alone", () => {
    const p = withRotation(base, library);
    const extra = { ...plannedFromExercise(byName.get("Cable Crossover")!, ["Hypertrophy"]), uid: "mine" };
    const pr = Object.fromEntries(Object.entries(p.quarterPlan.phaseRoutines!).map(([k, d]) => [k, d.map((day, i) => (i === 0 ? { ...day, exercises: [...day.exercises, extra] } : day))]));
    const qp = { ...p.quarterPlan, phaseRoutines: pr };
    const w1 = routineForWeek(qp, p.routineDays, 1)[0].exercises;
    const w2 = routineForWeek(qp, p.routineDays, 2)[0].exercises;
    assert.equal(w2.find((e) => e.uid === "mine")!.exerciseName, "Cable Crossover");
    assert.notEqual(w2[0].exerciseId, w1[0].exerciseId);
    assert.equal(w2[0].uid, w1[0].uid, "same slot");
    assert.equal(applyRotation(undefined, w1 && pr[qp.phases[0].id], 3), pr[qp.phases[0].id], "no rotation: days as they are");
  });

  it("leaves plans without slots alone", () => {
    const old = { ...base, quarterPlan: { ...base.quarterPlan, phaseRoutines: Object.fromEntries(Object.entries(base.quarterPlan.phaseRoutines!).map(([k, d]) => [k, d.map((day) => ({ ...day, exercises: day.exercises.map(({ slot: _slot, ...e }) => e) }))])) } };
    assert.equal(old.quarterPlan.phaseRoutines![old.quarterPlan.phases[0].id][0].exercises.some(rotates), false);
    assert.equal(withRotation(old, library), old);
  });
});
