/* Phase 1 planner fixes: phases use the track's splits, rehab work stays where the athlete put it, the AI's routine is
 * checked against their setup, and a test day that replaces a session moves its main lifts into the others. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PROGRESSIONS, draftWeeks, progressionDrafts } from "../../../src/planning/phases";
import { alignPhases } from "../../../src/planning/request";
import { dropWarmups, isAddon, warmupSessionTypes, weeklySessions } from "../../../src/planning/schedule";
import { placementRules } from "../../../src/ai/prompts/routine";
import { addonCap, checkDays, checkRoutine, routineProblems, type RoutineRules } from "../../../src/planning/check";
import { DEFAULT_TESTING, rebalance, withTestDay } from "../../../src/planning/testDays";
import { createBlankProfile } from "../../../src/data/storage";
import type { ExerciseDBItem, LiftingBlock, PlannedExercise, RoutineDay, TrainingTrack } from "../../../src/types";

const ex = (id: string, block: LiftingBlock, section: PlannedExercise["section"] = "main", track = "Strength", sets = 3): PlannedExercise => ({
  uid: id, exerciseId: id, exerciseName: id, block, targetSets: sets, targetReps: "8-12", restSeconds: 90, transitionRestSeconds: 120, section, track,
});
const day = (id: string, weekday: number, exercises: PlannedExercise[]): RoutineDay => ({ id, dayName: id, focus: "", weekday, exercises });
const track = (over: Partial<TrainingTrack>): TrainingTrack => ({
  id: over.name ?? "t", name: "Strength", type: "Strength & Conditioning", enabled: true, scheduleMode: "dedicated_days", daysPerWeek: 3,
  goals: [], splitStyles: ["Push / Pull / Legs"], trainingMethods: [], ...over,
});

describe("phases use the splits chosen on the strength track", () => {
  const chosen = ["Upper / Lower", "Push / Pull / Legs"];
  for (const prog of PROGRESSIONS.filter((p) => p.mode !== "custom" && p.mode !== "ai")) {
    it(`"${prog.name}" uses only the chosen splits and fills 12 weeks`, () => {
      const drafts = progressionDrafts({ mode: prog.mode }, chosen);
      assert.equal(draftWeeks(drafts), 12);
      for (const d of drafts) assert.ok(chosen.includes(d.split), `${d.name}: ${d.split}`);
    });
  }

  it("switches through every chosen split, not a made-up second one", () => {
    const three = ["Full Body", "Upper / Lower", "Push / Pull / Legs"];
    const splits = progressionDrafts({ mode: "switch" }, three).filter((d) => !d.light).map((d) => d.split);
    assert.deepEqual(splits, three);
  });

  it("never invents a second split and uses all selected switches within 12 weeks", () => {
    for (const mode of ["ease", "switch"] as const) {
      const single = progressionDrafts({ mode }, ["Push / Pull / Legs"]);
      assert.ok(single.every((d) => d.split === "Push / Pull / Legs"));
      const seven = ["Full Body", "Upper / Lower", "Athletic Hybrid", "Push / Pull / Legs", "Arnold Split", "Body-Part (Bro) Split", "Mobility & Rehab Focus"];
      const many = progressionDrafts({ mode }, seven);
      assert.equal(draftWeeks(many), 12);
      assert.ok(many.length <= 12);
      assert.deepEqual(new Set(many.filter((d) => !d.light).map((d) => d.split)), new Set(seven));
    }
  });

  it("eases in from the most general chosen split to the most focused", () => {
    const drafts = progressionDrafts({ mode: "ease" }, ["Push / Pull / Legs", "Full Body", "Upper / Lower"]);
    assert.deepEqual(drafts.map((d) => d.split), ["Full Body", "Upper / Lower", "Push / Pull / Legs", "Full Body"]);
  });

  it("has more phases when more splits are chosen", () => {
    const many = progressionDrafts({ mode: "ease" }, ["Full Body", "Upper / Lower", "Athletic Hybrid", "Push / Pull / Legs", "Arnold Split"]);
    assert.equal(many.length, 6);
    assert.equal(draftWeeks(many), 12);
  });
});

describe("rehab placement in the prompt", () => {
  const strength = track({});
  it("a warm-up mobility track rules out rehab finishers", () => {
    const rules = placementRules([strength, track({ name: "Mobility", type: "Injury Rehab & Mobility", scheduleMode: "daily_addon", addonWhen: "warmup", addonMinutes: 10 })]);
    assert.ok(rules.some((r) => r.includes('ONLY in the "warmup"')));
    assert.ok(rules.some((r) => r.startsWith("No rehab, mobility or stretching finisher")));
  });
  it("a finisher mobility track rules out rehab warm-ups", () => {
    const rules = placementRules([strength, track({ name: "Mobility", type: "Injury Rehab & Mobility", scheduleMode: "daily_addon", addonWhen: "finisher", addonMinutes: 10 })]);
    assert.ok(rules.some((r) => r.startsWith("No rehab or mobility warm-up drills")));
    assert.ok(!rules.some((r) => r.startsWith("No rehab, mobility or stretching finisher")));
  });
  it("a session warm-up is built per day, is part of every session and never has its own days", () => {
    const warm = track({ name: "Session warm-up", type: "Session Warm-up", scheduleMode: "dedicated_days", days: [1], addonWhen: "warmup", addonMinutes: 10 });
    assert.ok(isAddon(warm));
    assert.ok(weeklySessions([strength, warm]).every((s) => s.track.name === "Strength"));
    const rules = placementRules([strength, { ...warm, scheduleMode: "daily_addon" }]);
    assert.ok(rules.some((r) => r.includes("SESSION WARM-UP") && r.includes("ramp-up sets")));
    assert.ok(!rules.some((r) => r.startsWith("At most 2 general warm-up drills")));
  });
  it("the session warm-up goes only before the kinds of session the athlete picked", () => {
    const stretching = track({ name: "Stretching", type: "Stretching & Flexibility", days: [1] });
    const warm = track({ name: "Session warm-up", type: "Session Warm-up", scheduleMode: "daily_addon", addonWhen: "warmup", addonMinutes: 10, warmupFor: ["Strength & Conditioning"] });
    assert.deepEqual(warmupSessionTypes([strength, stretching, warm]), ["Strength & Conditioning", "Stretching & Flexibility"]);
    const rule = placementRules([strength, stretching, warm]).find((r) => r.includes("SESSION WARM-UP"))!;
    assert.match(rule, /sessions of "Strength" only\. Sessions of "Stretching" get NO session warm-up/);
    assert.ok(placementRules([strength, stretching, { ...warm, warmupFor: [] }]).some((r) => r.includes("goes in NO session")));
    assert.ok(placementRules([strength, stretching, { ...warm, warmupFor: undefined }]).some((r) => r.includes("of every session")));

    // Turning stretching off takes the warm-up out of stretching days only, straight away.
    const days = [
      { ...day("lift", 0, [ex("jacks", "Stamina & Cardio", "warmup", "Session warm-up"), ex("bench", "Compound")]), track: "Strength" },
      { ...day("stretch", 1, [ex("circles", "Rehab & Mobility", "warmup", "Session warm-up"), ex("pigeon", "Flexibility", "main", "Stretching")]), track: "Stretching" },
    ];
    const out = dropWarmups(days, [strength, stretching, warm]);
    assert.deepEqual(out.map((d) => d.exercises.map((e) => e.uid)), [["jacks", "bench"], ["pigeon"]]);
    assert.equal(out[0], days[0], "days that don't change are kept as they are");
    assert.equal(dropWarmups(days, [strength, stretching, { ...warm, warmupFor: undefined }]), days);

    // The check removes a warm-up the AI still put on a stretching session.
    const fixes: string[] = [];
    const checked = checkDays([days[0], days[1]], { sessions: [{ weekday: 0, track: strength }, { weekday: 1, track: stretching }], addons: [warm], equipment: ["Full Gym"], exerciseMap: new Map() }, fixes);
    assert.deepEqual(checked.find((d) => d.track === "Stretching")!.exercises.map((e) => e.uid), ["pigeon"]);
    assert.ok(checked.find((d) => d.track === "Strength")!.exercises.some((e) => e.uid === "jacks"));
    assert.ok(fixes.some((f) => f.includes("don't want the session warm-up before Stretching")));
  });
});

describe("checking the AI's routine", () => {
  const strength = track({ days: [0, 2, 4] });
  const mobility = track({ name: "Mobility", type: "Injury Rehab & Mobility", scheduleMode: "daily_addon", addonWhen: "warmup", addonMinutes: 6 });
  const rules = (over: Partial<RoutineRules> = {}): RoutineRules => ({
    sessions: [0, 2, 4].map((weekday) => ({ weekday, track: strength })), addons: [mobility], equipment: ["Full Gym"], exerciseMap: new Map(), ...over,
  });

  it("never relabels an explicit strength session as stretching to fill a missing slot", () => {
    const stretching = track({ name: "Stretching", type: "Stretching & Flexibility", days: [2] });
    const r = rules({ sessions: [{ weekday: 0, track: strength }, { weekday: 2, track: stretching }] });
    const out = checkDays([day("a", 0, [ex("bench", "Compound")]), day("b", 2, [ex("squat", "Compound")])], r, []);
    assert.equal(out.length, 1);
    assert.ok(routineProblems([out], r, ["Phase 1"]).some((p) => p.includes("missing Phase 1, Wed Stretching")));
  });

  it("rejects empty sessions and missing phases after filtering", () => {
    const r = rules({ sessions: [{ weekday: 0, track: strength }], allowedIds: new Set() });
    const out = checkDays([day("a", 0, [ex("unknown", "Compound")])], r, []);
    assert.equal(out[0].exercises.length, 0);
    const problems = routineProblems([out], r, ["Phase 1", "Phase 2"]);
    assert.ok(problems.some((p) => p.includes("no usable exercises")));
    assert.ok(problems.some((p) => p.includes("missing Phase 2")));
  });

  it("rejects a routine the AI cut short: a phase missing sessions, or a strength day with one movement", () => {
    const r = rules();
    const full = [day("a", 0, [ex("a1", "Compound"), ex("a2", "Compound")]), day("b", 2, [ex("b1", "Compound"), ex("b2", "Compound")]), day("c", 4, [ex("c1", "Compound"), ex("c2", "Compound")])];
    const checked = checkRoutine([full, [day("a", 0, [ex("x", "Compound")])]], r, ["Phase 1", "Phase 2"]).phaseDays;
    assert.deepEqual(routineProblems([checked[0]], r, ["Phase 1"]), []);
    const short = routineProblems(checked, r, ["Phase 1", "Phase 2"]);
    assert.ok(short.some((p) => p.includes("only 1 exercise in Phase 2, Mon")));
    assert.ok(short.some((p) => p.includes("missing Phase 2, Wed")));
  });

  it("rejects a session that checking emptied, comparing with what the AI sent", () => {
    const kept = (id: string) => [id, { id, name: id, equipment: "body only", primaryMuscles: [], secondaryMuscles: [], instructions: [], category: "strength", images: [], level: "beginner" } as ExerciseDBItem] as const;
    const r = rules({ sessions: [{ weekday: 0, track: strength }], allowedIds: new Set(["k1", "k2"]), exerciseMap: new Map([kept("k1"), kept("k2")]) });
    const sent = [[day("a", 0, ["k1", "k2", "x1", "x2", "x3"].map((id) => ex(id, "Compound")))]];
    const out = checkRoutine(sent, r, ["Phase 1"]).phaseDays;
    assert.equal(out[0][0].exercises.length, 2);
    assert.ok(routineProblems(out, r, ["Phase 1"], sent).some((p) => p.includes("most exercises removed from Phase 1, Mon Strength (2 of 5 left)")));
    // Half kept is fine.
    const half = [[day("a", 0, ["k1", "k2", "x1", "x2"].map((id) => ex(id, "Compound")))]];
    assert.ok(!routineProblems(checkRoutine(half, r, ["Phase 1"]).phaseDays, r, ["Phase 1"], half).some((p) => p.includes("most exercises")));
  });

  it("lines the AI's phases up by start week and ignores how it spells the split", () => {
    const planned = [{ startWeek: 1 }, { startWeek: 4 }, { startWeek: 8 }];
    const back = [{ startWeek: 4, splitName: "push/pull/legs", days: [] }, { startWeek: 1, splitName: "Full Body + Stretching", days: [] }, { startWeek: 8, days: [] }];
    assert.deepEqual(alignPhases(planned, back).map((p) => (p as { startWeek?: number }).startWeek), [1, 4, 8]);
    // Weeks that don't match one-to-one: fall back to the order sent, and a missing phase comes back empty.
    const odd = alignPhases(planned, [{ startWeek: 1, days: [] }, { startWeek: 5, days: [] }]);
    assert.equal(odd.length, 3);
    assert.equal((odd[1] as { startWeek?: number }).startWeek, 5);
    assert.equal(odd[2].days, undefined);
  });

  it("keeps two sessions on a weekday two tracks share, each for its own track", () => {
    const cardio = track({ name: "Cardio", type: "Stamina & Cardio", days: [0] });
    const stretching = track({ name: "Stretching", type: "Stretching & Flexibility", days: [0] });
    const sessions = weeklySessions([strength, stretching, cardio]);
    assert.deepEqual(sessions.map((s) => `${s.weekday}:${s.track.name}`), ["0:Strength", "0:Cardio", "0:Stretching", "2:Strength", "4:Strength"], "lifting, then cardio, then stretching");
    const fixes: string[] = [];
    const named = (id: string, wd: number, t: string) => ({ ...day(id, wd, [ex(`${id}-x`, t === "Stretching" ? "Flexibility" : "Compound", "main", t)]), track: t });
    const out = checkDays([named("y", 0, "Stretching"), named("s", 0, "Strength"), named("c", 0, "Cardio"), named("s2", 2, "Strength"), named("s3", 4, "Strength")], rules({ sessions, addons: [] }), fixes);
    assert.deepEqual(out.map((d) => `${d.weekday}:${d.track}`), ["0:Strength", "0:Cardio", "0:Stretching", "2:Strength", "4:Strength"]);
    assert.equal(out.find((d) => d.track === "Stretching")!.exercises.length, 1, "stretching work stays on the stretching session");
    assert.deepEqual(fixes, []);
  });

  it("keeps a no-gym day free of gym equipment and bikes, even on a lifting day, but not a gym day", () => {
    const cardio = track({ name: "Cardio", type: "Stamina & Cardio", days: [0, 3, 5], awayDays: [0, 5] });
    const sessions = weeklySessions([strength, cardio]);
    assert.deepEqual(sessions.filter((s) => s.track.name === "Cardio").map((s) => [s.weekday, !!s.away]), [[0, true], [3, false], [5, true]], "Monday is a lifting day but set to no gym (e.g. stretching before bed), Thursday is set to the gym");
    const item = (id: string, equipment: string) => ({ id, name: id, equipment, primaryMuscles: [], secondaryMuscles: [], instructions: [], category: "cardio", images: [], level: "beginner" }) as ExerciseDBItem;
    const exerciseMap = new Map([["rower", item("rower", "machine")], ["run", item("Trail_Running_Walking", "body only")], ["bike", item("Bicycling", "other")]]);
    const fixes: string[] = [];
    const sat = { ...day("c", 5, [ex("rower", "Stamina & Cardio", "main", "Cardio"), ex("run", "Stamina & Cardio", "main", "Cardio"), ex("bike", "Stamina & Cardio", "main", "Cardio")]), track: "Cardio" };
    const [d] = checkDays([sat], rules({ sessions: sessions.filter((s) => s.weekday === 5), addons: [], exerciseMap }), fixes);
    assert.deepEqual(d.exercises.map((e) => e.exerciseId), ["run"], "no rowing machine, and no cycling");
    assert.equal(fixes.filter((f) => /away from the gym/.test(f)).length, 2);
  });

  it("adds a track with its own days to the other sessions, but not on its own days", () => {
    const stretching = track({ name: "Stretching", type: "Stretching & Flexibility", days: [0], alsoEverySession: true, addonWhen: "finisher", addonMinutes: 5 });
    const sessions = weeklySessions([strength, stretching]);
    assert.ok(isAddon(stretching));
    const stretch = (id: string) => ({ ...ex(id, "Flexibility", "finisher", "Stretching") });
    const mon = { ...day("m", 0, [ex("bench", "Compound", "main", "Strength"), stretch("s1")]), track: "Strength" };
    const wed = { ...day("w", 2, [ex("row", "Compound", "main", "Strength"), stretch("s2")]), track: "Strength" };
    const fixes: string[] = [];
    const out = checkDays([mon, wed], rules({ sessions, addons: [stretching] }), fixes);
    assert.deepEqual(out.find((d) => d.id === "m")!.exercises.map((e) => e.exerciseId), ["bench"], "Monday has its own stretching session");
    assert.deepEqual(out.find((d) => d.id === "w")!.exercises.map((e) => e.exerciseId), ["row", "s2"], "Wednesday gets the stretching finisher");
  });

  it("lets a rehab track with its own days also be the warm-up of the other sessions, but never a strength track", () => {
    const rehab = track({ name: "Rehab", type: "Injury Rehab & Mobility", days: [1, 3], alsoEverySession: true, addonWhen: "warmup", addonMinutes: 10 });
    assert.ok(isAddon(rehab));
    assert.ok(!isAddon(track({ days: [0], alsoEverySession: true })));
  });

  it("gives a second day on a shared weekday to the session still free", () => {
    const cardio = track({ name: "Cardio", type: "Stamina & Cardio", days: [0] });
    const out = checkDays([day("a", 0, []), day("b", 0, [])], rules({ sessions: weeklySessions([track({ days: [0] }), cardio]), addons: [] }), []);
    assert.deepEqual(out.map((d) => [d.id, d.weekday, d.track]), [["a", 0, "Strength"], ["b", 0, "Cardio"]]);
  });

  it("puts days on training weekdays and drops days beyond them", () => {
    const fixes: string[] = [];
    const out = checkDays([day("a", 0, []), day("b", 1, []), day("c", 0, []), day("d", 4, [])], rules(), fixes);
    assert.deepEqual(out.map((d) => [d.id, d.weekday]), [["a", 0], ["b", 2], ["d", 4]]);
    assert.equal(fixes.length, 2);
  });

  it("removes rehab finishers when the athlete chose a warm-up, and keeps the warm-up to its minutes", () => {
    const fixes: string[] = [];
    const [d] = checkDays([day("a", 0, [
      ex("w1", "Rehab & Mobility", "warmup", "Mobility"), ex("w2", "Rehab & Mobility", "warmup", "Mobility"), ex("w3", "Rehab & Mobility", "warmup", "Mobility"),
      ex("squat", "Compound"), ex("stretch", "Flexibility", "finisher", "Mobility"),
    ])], rules(), fixes);
    assert.equal(addonCap(6), 2);
    assert.deepEqual(d.exercises.map((e) => e.exerciseId), ["w1", "w2", "squat"]);
    assert.equal(fixes.length, 2);
  });

  it("moves a rehab drill from the main part into the warm-up", () => {
    const [d] = checkDays([day("a", 0, [ex("squat", "Compound"), ex("drill", "Rehab & Mobility", "main")])], rules(), []);
    assert.equal(d.exercises.find((e) => e.exerciseId === "drill")?.section, "warmup");
  });

  it("removes movements that need equipment they don't have", () => {
    const item = { id: "bb", name: "bb", equipment: "barbell", primaryMuscles: [], secondaryMuscles: [], instructions: [], category: "strength", images: [], level: "beginner" } as ExerciseDBItem;
    const fixes: string[] = [];
    const [d] = checkDays([day("a", 0, [ex("bb", "Compound"), ex("x", "Compound")])], rules({ equipment: ["Dumbbells"], exerciseMap: new Map([["bb", item]]) }), fixes);
    assert.deepEqual(d.exercises.map((e) => e.exerciseId), ["x"]);
  });

  it("leaves a mobility track's own days alone", () => {
    const stretching = track({ name: "Stretching", type: "Stretching & Flexibility", days: [5] });
    const [d] = checkDays([day("y", 5, [ex("pose", "Flexibility", "finisher", "Stretching")])], rules({ sessions: [{ weekday: 5, track: stretching }], addons: [] }), []);
    assert.equal(d.exercises.length, 1);
  });
});

describe("test days", () => {
  const push = day("push", 0, [ex("bench", "Compound"), ex("ohp", "Compound"), ex("fly", "Targeted Isolation")]);
  const pull = day("pull", 2, [ex("row", "Compound"), ex("curl", "Targeted Isolation")]);
  const legs = day("legs", 4, [ex("squat", "Compound"), ex("calf", "Targeted Isolation")]);

  it("moves the replaced session's main lifts into the others, one set fewer", () => {
    const [p2, l2] = rebalance(push, [pull, legs]);
    const moved = [...p2.exercises, ...l2.exercises].filter((e) => e.notes?.startsWith("Moved from"));
    assert.deepEqual(moved.map((e) => e.exerciseId).sort(), ["bench", "ohp"]);
    assert.ok(moved.every((e) => e.targetSets === 2));
    assert.equal(p2.exercises[1].exerciseId, "bench", "after the day's own main lifts, before isolation work");
  });

  it("keeps every session in a push / pull / legs week and adds the test day on a spare day", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.quarterPlan.testing = { ...DEFAULT_TESTING, enabled: true, mode: "replace", days: { "1": { focus: "Strength", tests: ["squat5", "press5", "hinge5"] } } };
    const named = { ...push, exercises: push.exercises.map((e) => (e.exerciseId === "bench" ? { ...e, exerciseName: "Barbell Bench Press" } : e)) };
    const out = withTestDay(p.quarterPlan, [named, pull, legs], { push: 0, pull: 2, legs: 4 }, 1);
    assert.deepEqual(out.map((d) => d.id), ["push", "test_day", "pull", "legs"]);
    assert.equal(out[1].weekday, 1);
    const bench = out[0].exercises.find((e) => e.exerciseId === "bench")!;
    assert.equal(bench.targetSets, push.exercises.find((e) => e.exerciseId === "bench")!.targetSets - 1, "the press test lightens the bench press");
    assert.match(bench.notes ?? "", /One set fewer/);
    const iso = out[0].exercises.find((e) => e.block !== "Compound");
    if (iso) assert.equal(iso.targetSets, push.exercises.find((e) => e.uid === iso.uid)!.targetSets, "isolation work is unchanged");
  });

  it("leaves the sessions alone when the test day has no strength tests", () => {
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.quarterPlan.testing = { ...DEFAULT_TESTING, enabled: true, days: { "1": { focus: "Mobility", tests: ["ankle", "thomas"] } } };
    const out = withTestDay(p.quarterPlan, [push, pull, legs], { push: 0, pull: 2, legs: 4 }, 1);
    assert.deepEqual(out.filter((d) => d.id !== "test_day"), [push, pull, legs]);
  });
});
