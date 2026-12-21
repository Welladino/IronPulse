/* Tests: movement checks (done from the Profile) and test days (strength, fitness and a weigh-in),
 * which are routine days added by the Testing card on the Tracks page. Each test is compared with the first one. */
import type { ActiveSession, PlannedExercise, QuarterPlanConfig, RoutineDay, TestDayPlan, TestDayRecord, TestResult, TestingPlan, UserProfile } from "../types";
import { bodyNumbers, buildNotes, estimated1RM, fromLengthUnit, fromWeightUnit } from "../training/body";

export type TestArea = "movement" | "strength" | "fitness" | "body";
type TestKind =
  | "sided-cm" // a distance per side
  | "sided-pass" // pass or not, per side
  | "pass" // pass or not
  | "reps"
  | "seconds"
  | "time" // minutes and seconds, lower is better
  | "strength" // one hard set: weight × reps
  | "weighin"; // body weight and waist

export interface TestDef {
  id: string;
  area: TestArea;
  name: string;
  /** What it shows, in a few words. */
  what: string;
  kind: TestKind;
  /** For pass checks: what counts as a pass. */
  passIf?: string;
  /** For sided-cm: this many cm or more is enough. */
  okFrom?: number;
  /** Other versions for people who can't do the first. The first is the default. */
  variants?: string[];
  /** Demo photos: an exercise-library id, or one per version. Left out where the library has no true match. */
  demo?: string | Record<string, string>;
  /** YouTube search for how to do it, when it isn't just the version's name. */
  video?: string;
  steps: string[];
}

export const AREA_LABEL: Record<TestArea, string> = { movement: "Movement", strength: "Strength", fitness: "Fitness", body: "Body" };

export const TESTS: TestDef[] = [
  // Movement checks
  { id: "ankle", area: "movement", name: "Ankle · knee to wall", what: "How far your knee travels over your toes", kind: "sided-cm", okFrom: 10, video: "knee to wall ankle dorsiflexion test", steps: [
    "Face a wall, toes a few centimetres from it.",
    "Bend the knee to touch the wall, keeping the heel down.",
    "Slide the foot back until the knee only just touches.",
    "Measure from your big toe to the wall. Do both sides.",
  ] },
  { id: "overhead", area: "movement", name: "Shoulders · overhead reach", what: "Lats and shoulders for overhead work", kind: "pass", passIf: "Thumbs touch the wall overhead with your low back flat", video: "shoulder flexion wall test overhead mobility", steps: [
    "Lie on your back, knees bent, low back pressed flat to the floor.",
    "Lift both arms overhead, straight, thumbs up.",
    "Pass if your thumbs touch the floor without your back arching.",
  ] },
  { id: "backscratch", area: "movement", name: "Shoulders · back scratch", what: "Shoulder rotation", kind: "sided-pass", passIf: "Fingertips meet or overlap behind your back", video: "apley back scratch shoulder test", steps: [
    "Reach one hand over the shoulder and down your back, the other up from below.",
    "Pass if the fingertips touch or overlap.",
    "The side is the arm on top. Swap and check the other side.",
  ] },
  { id: "turn", area: "movement", name: "Upper back · seated turn", what: "Rotation through the upper back", kind: "sided-pass", passIf: "Shoulders turn 45° or more with the hips still", video: "seated thoracic rotation test", steps: [
    "Sit on a bench, a ball or rolled towel between your knees.",
    "Hold a bar or stick across your chest.",
    "Turn as far as you can without the knees moving.",
    "Pass if the stick turns 45° or more. Do both sides.",
  ] },
  { id: "thomas", area: "movement", name: "Hip flexors · Thomas test", what: "Tight hip flexors pull on the low back", kind: "sided-pass", passIf: "The hanging thigh stays down on the bench", video: "modified Thomas test hip flexors", steps: [
    "Sit on the end of a bench and roll back, hugging one knee to your chest.",
    "Let the other leg hang off the end, relaxed.",
    "Pass if the back of that thigh stays down on the bench.",
    "If it lifts, that hip flexor is tight. Do both sides.",
  ] },
  { id: "slr", area: "movement", name: "Hamstrings · straight-leg raise", what: "Hamstring length for hinges", kind: "sided-pass", passIf: "Leg lifts to 70° or more with the knee straight", video: "active straight leg raise hamstring test", steps: [
    "Lie on your back, both legs straight.",
    "Lift one leg, knee locked, the other leg flat on the floor.",
    "Pass if it reaches about 70°: the ankle above the other knee's height when seated.",
    "Do both sides.",
  ] },
  { id: "hips9090", area: "movement", name: "Hips · 90/90 sit", what: "Hip rotation both ways", kind: "sided-pass", passIf: "You can sit tall for 10 seconds without your hands", video: "90 90 hip sit test", steps: [
    "Sit with the front leg bent at 90° in front of you and the back leg bent at 90° to the side.",
    "Sit tall, hands off the floor, for 10 seconds.",
    "The side is the front leg. Swap and check the other side.",
  ] },
  { id: "groin", area: "movement", name: "Groin · side squat", what: "Inner-thigh length for squats, lunges and wide stances", kind: "sided-pass", passIf: "Thigh reaches parallel with the heel down and the other leg straight", video: "cossack squat side squat mobility", steps: [
    "Stand with your feet about twice shoulder width apart, toes slightly out.",
    "Shift your weight to one side and sit down into that hip. Keep the other leg straight with its toes up.",
    "Hold on to something for balance if you need to. Stop if you feel a pinch in the groin.",
    "The side is the bent leg. Swap and check the other side.",
  ] },
  { id: "toetouch", area: "movement", name: "Back of legs · toe touch", what: "Hamstrings and low back together", kind: "pass", passIf: "Fingertips reach your toes with the knees straight", demo: "Standing_Toe_Touches", video: "toe touch test hamstring flexibility", steps: [
    "Stand tall, feet together, knees straight.",
    "Reach down slowly, no bouncing.",
    "Pass if your fingertips reach your toes.",
  ] },
  { id: "deepsquat", area: "movement", name: "Squat · deep hold", what: "Ankles, hips and upper back together", kind: "pass", passIf: "Thighs below parallel, heels down, for 30 seconds", demo: "Bodyweight_Squat", video: "deep squat hold mobility test", steps: [
    "Feet shoulder-width, toes slightly out, arms out in front.",
    "Sit as deep as you can, heels on the floor.",
    "Pass if you can hold below parallel for 30 seconds without the heels lifting.",
  ] },
  // Strength
  { id: "squat5", area: "strength", name: "Squat · set of 5", what: "Estimated 1RM for your squat", kind: "strength", variants: ["Back squat", "Front squat", "Goblet squat", "Leg press", "Split squat (per leg)"], demo: { "Back squat": "Barbell_Squat", "Front squat": "Front_Barbell_Squat", "Goblet squat": "Goblet_Squat", "Leg press": "Leg_Press", "Split squat (per leg)": "Split_Squat_with_Dumbbells" }, steps: [
    "Warm up with 2–3 lighter sets.",
    "Pick a weight you can do 5 times with 1–2 reps left in the tank.",
    "Log the weight and the reps you did. Pick the version you did: it's only compared with the same version.",
  ] },
  { id: "press5", area: "strength", name: "Press · set of 5", what: "Estimated 1RM for your press", kind: "strength", variants: ["Bench press", "Dumbbell bench press", "Machine chest press", "Overhead press"], demo: { "Bench press": "Barbell_Bench_Press_-_Medium_Grip", "Dumbbell bench press": "Dumbbell_Bench_Press", "Machine chest press": "Leverage_Chest_Press", "Overhead press": "Standing_Military_Press" }, steps: [
    "Warm up with 2–3 lighter sets.",
    "One hard set of about 5, stopping with 1–2 reps left.",
    "Can't bench? Pick another press below. It's only compared with the same press.",
  ] },
  { id: "hinge5", area: "strength", name: "Hinge · set of 5", what: "Estimated 1RM for your hinge", kind: "strength", variants: ["Romanian deadlift", "Deadlift", "Trap-bar deadlift", "Dumbbell Romanian deadlift", "Hip thrust"], demo: { "Romanian deadlift": "Romanian_Deadlift", "Deadlift": "Barbell_Deadlift", "Trap-bar deadlift": "Trap_Bar_Deadlift", "Dumbbell Romanian deadlift": "Stiff-Legged_Dumbbell_Deadlift", "Hip thrust": "Barbell_Hip_Thrust" }, steps: [
    "Warm up with 2–3 lighter sets.",
    "One hard set of about 5, back flat, stopping with 1–2 reps left.",
    "Can't do a Romanian deadlift? Pick another hinge below. It's only compared with the same one.",
  ] },
  // Fitness
  { id: "pushups", area: "fitness", name: "Push-ups", what: "Upper-body endurance", kind: "reps", variants: ["Push-ups", "Knee push-ups", "Incline push-ups (hands on a bench)"], demo: { "Push-ups": "Pushups", "Incline push-ups (hands on a bench)": "Incline_Push-Up" }, steps: [
    "Hands under the shoulders, body in a straight line.",
    "Chest to a fist's height off the floor each rep.",
    "As many as you can with good form. Too hard? Pick knee or incline push-ups below.",
  ] },
  { id: "plank", area: "fitness", name: "Plank", what: "Trunk endurance", kind: "seconds", demo: "Plank", steps: [
    "Forearms down, body in a straight line, glutes squeezed.",
    "Hold until your hips sag or lift. Log the seconds.",
  ] },
  { id: "hang", area: "fitness", name: "Dead hang", what: "Grip and shoulders", kind: "seconds", video: "dead hang from a pull-up bar", steps: [
    "Hang from a pull-up bar, arms straight, shoulders gently pulled down.",
    "Hold until you let go. Log the seconds.",
  ] },
  { id: "row1k", area: "fitness", name: "Cardio · 1 km row", what: "Fitness: heart and lungs", kind: "time", variants: ["Row 1 km", "Run 1.6 km", "Bike 4 km"], demo: { "Row 1 km": "Rowing_Stationary", "Run 1.6 km": "Running_Treadmill", "Bike 4 km": "Bicycling_Stationary" }, steps: [
    "Damper about 5. Warm up for 2–3 minutes.",
    "Row 1,000 m as fast as you can hold an even pace.",
    "Log the time. No rower? Pick a run or bike below.",
  ] },
  // Body
  { id: "weighin", area: "body", name: "Weigh-in", what: "Body weight and waist", kind: "weighin", steps: [
    "Weigh yourself first, before eating.",
    "Measure your waist at the belly button, relaxed, after breathing out.",
    "These are also saved to Body and build on your profile.",
  ] },
];

export const testById = new Map(TESTS.map((t) => [t.id, t]));

/** A test has an answer once any of its fields is filled in. */
export function hasResult(r?: TestResult): boolean {
  if (!r) return false;
  return [r.value, r.left, r.right, r.weight, r.reps].some((n) => typeof n === "number" && Number.isFinite(n)) || [r.pass, r.passLeft, r.passRight].some((b) => typeof b === "boolean");
}

/** One number per test, so two test days can be compared. Higher is better unless lowerIsBetter. */
export function testScore(def: TestDef, r?: TestResult): number | null {
  if (!r || !hasResult(r)) return null;
  switch (def.kind) {
    case "sided-cm": return (r.left ?? 0) + (r.right ?? 0);
    case "sided-pass": return Number(!!r.passLeft) + Number(!!r.passRight);
    case "pass": return Number(!!r.pass);
    case "reps":
    case "seconds":
    case "time": return r.value ?? null;
    case "strength": return estimated1RM(r.weight, r.reps);
    case "weighin": return r.value ?? null; // waist
  }
}

const lowerIsBetter = (def: TestDef) => def.kind === "time" || def.kind === "weighin";

/** Whether a movement check shows a limit: a side under the mark, or a failed check. */
export function isLimited(def: TestDef, r?: TestResult): boolean | null {
  if (!r || !hasResult(r) || def.area !== "movement") return null;
  if (def.kind === "sided-cm") return Math.min(r.left ?? Infinity, r.right ?? Infinity) < (def.okFrom ?? 0);
  if (def.kind === "sided-pass") return r.passLeft === false || r.passRight === false;
  return r.pass === false;
}

export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

/** "1:42" or "102" → seconds. */
export function parseTime(text: string): number | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const m = t.match(/^(\d+):(\d{1,2})$/);
  const n = m ? Number(m[1]) * 60 + Number(m[2]) : Number(t);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const side = (pass?: boolean) => (pass === undefined ? "–" : pass ? "OK" : "Limited");

/** A short line for a result, e.g. "L 10 · R 6 cm" or "80 kg × 5 · est. 93". */
export function formatResult(def: TestDef, r: TestResult | undefined, unit: string, lengthUnit = "cm"): string {
  if (!r || !hasResult(r)) return "Not done";
  const v = r.variant && r.variant !== def.variants?.[0] ? `${r.variant} · ` : "";
  return v + formatValue(def, r, unit, lengthUnit);
}

function formatValue(def: TestDef, r: TestResult, unit: string, lengthUnit: string): string {
  switch (def.kind) {
    case "sided-cm": return `L ${r.left ?? "–"} · R ${r.right ?? "–"} ${lengthUnit}`;
    case "sided-pass": return `L ${side(r.passLeft)} · R ${side(r.passRight)}`;
    case "pass": return r.pass ? "OK" : "Limited";
    case "reps": return `${r.value} reps`;
    case "seconds": return `${r.value} s`;
    case "time": return r.value ? mmss(r.value) : "–";
    case "strength": {
      const e = estimated1RM(r.weight, r.reps);
      return `${r.weight ?? "–"} ${unit} × ${r.reps ?? "–"}${e ? ` · est. ${Math.round(e)}` : ""}`;
    }
    case "weighin": return [r.weight !== undefined ? `${r.weight} ${unit}` : null, r.value !== undefined ? `waist ${r.value} ${lengthUnit}` : null].filter(Boolean).join(" · ") || "–";
  }
}

/* ---------- When tests happen ---------- */

export const DEFAULT_TESTING: TestingPlan = { enabled: false, when: "phase", mode: "add" };

/** Test weeks: none unless test days are on. "phase": the first week of each phase (1, 4, 8, 11 by default). */
export function testWeeks(qp: QuarterPlanConfig): number[] {
  const t = qp.testing;
  if (!t?.enabled) return [];
  return testWeeksFor(qp, t.when);
}

export function testWeeksFor(qp: QuarterPlanConfig, when: TestingPlan["when"]): number[] {
  if (when === "monthly") return [1, 5, 9];
  return [...new Set(qp.phases.map((p) => p.startWeek))].filter((w) => w >= 1 && w <= 12).sort((a, b) => a - b);
}

export function nextTestWeek(p: UserProfile): number | null {
  return testWeeks(p.quarterPlan).find((w) => w > p.quarterPlan.currentWeek) ?? null;
}

const TEST_DAY_ID = "test_day";
export const isTestDay = (d: { id: string }) => d.id === TEST_DAY_ID;

/** Used until the AI plans the test days: each one has its own focus, in turn. */
export const FALLBACK_TEST_DAYS: TestDayPlan[] = [
  { focus: "Strength", tests: ["squat5", "press5", "hinge5", "weighin"] },
  { focus: "Mobility", tests: ["ankle", "deepsquat", "overhead", "thomas", "hips9090"] },
  { focus: "Fitness", tests: ["pushups", "plank", "hang", "row1k"] },
  { focus: "Flexibility", tests: ["toetouch", "slr", "backscratch", "turn", "groin"] },
];

/** The plan for a test week: the AI's if it made one, else the default focus for that place in the order. */
export function testPlanFor(qp: QuarterPlanConfig, week: number): { plan: TestDayPlan; byAi: boolean } {
  const own = qp.testing?.days?.[String(week)];
  if (own?.tests.length) return { plan: own, byAi: true };
  const i = Math.max(0, testWeeks(qp).indexOf(week));
  return { plan: FALLBACK_TEST_DAYS[i % FALLBACK_TEST_DAYS.length], byAi: false };
}

const blockOf = (t: TestDef): PlannedExercise["block"] =>
  t.area === "strength" ? "Compound" : t.area === "movement" ? "Rehab & Mobility" : t.kind === "time" ? "Stamina & Cardio" : "Core";

/** A test day as a routine day: one movement per test, with its demo where the library has one. */
export function testRoutineDay(plan: TestDayPlan, weekday: number): RoutineDay {
  const exercises: PlannedExercise[] = plan.tests.flatMap((id) => {
    const t = testById.get(id);
    if (!t) return [];
    return [{
      uid: `test_${t.id}`,
      exerciseId: demoIdFor(t) ?? `test_${t.id}`,
      exerciseName: t.name,
      block: blockOf(t),
      targetSets: 1,
      targetReps: "test",
      restSeconds: t.area === "strength" ? 180 : t.area === "movement" ? 30 : 120,
      transitionRestSeconds: 120,
      section: "main",
      testId: t.id,
    }];
  });
  return { id: TEST_DAY_ID, dayName: `Test day · ${plan.focus}`, focus: plan.why ?? `${plan.focus} tests, compared with the last time you did each one`, exercises, weekday };
}

/** The track a day mostly serves, from its main movements (the AI marks each with its track). */
const dayTrack = (d: RoutineDay) => {
  const n = new Map<string, number>();
  for (const e of d.exercises) if ((e.section ?? "main") === "main" && e.track) n.set(e.track, (n.get(e.track) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
};

/**
 * The session a test day takes the place of: the earliest one of the track with the most sessions that week, so
 * the track that loses a day still has others to carry its work.
 */
function sessionToReplace(sorted: RoutineDay[]): RoutineDay {
  const count = new Map<string, number>();
  for (const d of sorted) count.set(dayTrack(d), (count.get(dayTrack(d)) ?? 0) + 1);
  const most = Math.max(...count.values());
  return sorted.find((d) => count.get(dayTrack(d)) === most) ?? sorted[0];
}

/**
 * The week's other sessions, with the replaced session's main lifts (its first two compound lifts) shared out
 * among the sessions of the same track, one set fewer, so that week still trains what the lost session did.
 */
export function rebalance(replaced: RoutineDay, others: RoutineDay[]): RoutineDay[] {
  const track = dayTrack(replaced);
  const same = others.filter((d) => dayTrack(d) === track && d.exercises.some((e) => (e.section ?? "main") === "main"));
  if (!same.length) return others;
  const lifts = replaced.exercises.filter((e) => (e.section ?? "main") === "main" && e.block === "Compound").slice(0, 2);
  const out = new Map(others.map((d) => [d.id, d]));
  for (const lift of lifts) {
    const target = same
      .map((d) => out.get(d.id)!)
      .filter((d) => !d.exercises.some((e) => e.exerciseId === lift.exerciseId))
      .sort((a, b) => a.exercises.length - b.exercises.length)[0];
    if (!target) continue;
    const moved: PlannedExercise = {
      ...lift,
      uid: `${lift.uid}_moved`,
      targetSets: Math.max(2, lift.targetSets - 1),
      notes: `Moved from ${replaced.dayName} for the test day`,
      section: "main",
    };
    // After the day's own main lifts, before its smaller work.
    const at = target.exercises.findIndex((e) => (e.section ?? "main") === "main" && e.block !== "Compound");
    const list = [...target.exercises];
    list.splice(at < 0 ? list.filter((e) => e.section !== "finisher").length : at, 0, moved);
    out.set(target.id, { ...target, exercises: list });
  }
  return others.map((d) => out.get(d.id)!);
}

/** The movement families each strength test works hard (from catalogue/tags.ts). */
const TEST_FAMILIES: Record<string, string[]> = { squat5: ["squat"], press5: ["h-push", "v-push"], hinge5: ["hinge"] };

/** A lift's movement family: its rotation slot's, or a quick guess from its name for the main barbell patterns. */
function familyGuess(e: PlannedExercise): string {
  if (e.slot?.family) return e.slot.family;
  const n = e.exerciseName;
  if (/deadlift|good morning|romanian|hip thrust/i.test(n)) return "hinge";
  if (/lunge|split squat|step.?up/i.test(n)) return "lunge";
  if (/squat|leg press|hack/i.test(n)) return "squat";
  if (/overhead press|military press|shoulder press|push press|arnold/i.test(n)) return "v-push";
  if (/press|push-?up|\bdips?\b/i.test(n)) return "h-push";
  return "";
}

/**
 * The week's sessions around a test day: compound lifts that a strength test already works hard (squat, press,
 * hinge) do one set fewer that week (never under 2), so the test adds to the week without piling on.
 */
export function lightenForTests(days: RoutineDay[], tests: string[]): RoutineDay[] {
  const families = new Set(tests.flatMap((id) => TEST_FAMILIES[id] ?? []));
  if (!families.size) return days;
  return days.map((d) => ({
    ...d,
    exercises: d.exercises.map((e) =>
      (e.section ?? "main") === "main" && e.block === "Compound" && !e.testId && e.targetSets > 2 && families.has(familyGuess(e))
        ? { ...e, targetSets: e.targetSets - 1, notes: [e.notes, "One set fewer this week: the test day works this lift hard"].filter(Boolean).join(". ") }
        : e,
    ),
  }));
}

/**
 * A week's days with its test day. The test goes on the first weekday you don't train, so no session is lost, and
 * the other sessions are lightened where the tests overlap them (lightenForTests). Only when every weekday has a
 * session does the test take one's place (sessionToReplace), with that session's main lifts moved into the others
 * (rebalance).
 */
export function withTestDay(qp: QuarterPlanConfig, days: RoutineDay[], weekdays: Record<string, number>, week: number): RoutineDay[] {
  const t = qp.testing;
  if (!t?.enabled || !testWeeks(qp).includes(week)) return days;
  const { plan } = testPlanFor(qp, week);
  const used = new Set(days.map((d) => weekdays[d.id]));
  const free = [0, 1, 2, 3, 4, 5, 6].find((w) => !used.has(w));
  if (free === undefined && days.length) {
    const sorted = [...days].sort((a, b) => (weekdays[a.id] ?? 0) - (weekdays[b.id] ?? 0));
    const out = sessionToReplace(sorted);
    const kept = rebalance(out, days.filter((d) => d.id !== out.id));
    const test = testRoutineDay(plan, weekdays[out.id] ?? 0);
    const at = days.findIndex((d) => d.id === out.id);
    return [...kept.slice(0, at), test, ...kept.slice(at)];
  }
  const day = free ?? 0;
  const kept = lightenForTests(days, plan.tests);
  const at = kept.findIndex((d) => (weekdays[d.id] ?? 0) > day);
  const test = testRoutineDay(plan, day);
  return at < 0 ? [...kept, test] : [...kept.slice(0, at), test, ...kept.slice(at)];
}

/* ---------- Saving a test day ---------- */

/** The test results of a finished session, as a test day record (null if it had no tests with a result). */
export function recordFromSession(session: ActiveSession, date: string): TestDayRecord | null {
  const results: Record<string, TestResult> = {};
  for (const ex of session.exercises) if (ex.testId && hasResult(ex.test)) results[ex.testId] = ex.test!;
  if (!Object.keys(results).length) return null;
  return { id: `test_${Date.now().toString(36)}`, date, week: session.weekNumber ?? 1, results };
}

/** Adds a test day's weigh-in to the body check, merged into that day's entry if there is one. */
export function withWeighIn(p: UserProfile, record: TestDayRecord): UserProfile {
  const w = record.results.weighin;
  if (!w || !(w.weight || w.value)) return p;
  const body = p.body ?? { entries: [] };
  const same = body.entries.find((e) => e.date === record.date);
  const entry = { ...(same ?? { id: `body_${Date.now().toString(36)}`, date: record.date }) };
  if (w.weight) entry.weightKg = fromWeightUnit(w.weight, p.unit);
  if (w.value) entry.waistCm = fromLengthUnit(w.value, p.unit);
  return { ...p, body: { ...body, entries: [...body.entries.filter((e) => e.date !== record.date), entry].sort((a, b) => a.date.localeCompare(b.date)) } };
}

/* ---------- Comparing ---------- */

export type Change = "better" | "same" | "worse";

/** The exercise-library id for a test's demo photos, for the version being done. */
export function demoIdFor(def: TestDef, variant?: string): string | undefined {
  if (!def.demo) return undefined;
  if (typeof def.demo === "string") return def.demo;
  return def.demo[variant ?? def.variants?.[0] ?? ""];
}

/** A YouTube search showing how to do a test. */
export function testVideoUrl(def: TestDef, variant?: string): string {
  const v = variant ?? def.variants?.[0];
  const q = def.video ?? `${v ?? def.name} proper form`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

/** The version a result was done with: its own, or the test's default. */
const variantOf = (def: TestDef, r?: TestResult) => r?.variant ?? def.variants?.[0];

export function compare(def: TestDef, before?: TestResult, after?: TestResult): { before: number | null; after: number | null; change: Change | null; otherVersion?: boolean } {
  if (hasResult(before) && hasResult(after) && variantOf(def, before) !== variantOf(def, after)) {
    return { before: testScore(def, before), after: testScore(def, after), change: null, otherVersion: true };
  }
  const a = testScore(def, before);
  const b = testScore(def, after);
  if (a === null || b === null) return { before: a, after: b, change: null };
  const d = lowerIsBetter(def) ? a - b : b - a;
  const tol = def.kind === "strength" ? 0.5 : 0;
  return { before: a, after: b, change: d > tol ? "better" : d < -tol ? "worse" : "same" };
}

/** Better / same / worse counts for one area, between the baseline and the latest test day. */
/** Each test's results over time, oldest first (only test days that have it). */
export function testHistory(records: TestDayRecord[], id: string): { date: string; week: number; r: TestResult }[] {
  return records.filter((rec) => hasResult(rec.results[id])).map((rec) => ({ date: rec.date, week: rec.week, r: rec.results[id] }));
}

export function areaSummary(area: TestArea, base: TestDayRecord, latest: TestDayRecord) {
  const out = { better: 0, same: 0, worse: 0 };
  for (const def of TESTS.filter((t) => t.area === area)) {
    const c = compare(def, base.results[def.id], latest.results[def.id]).change;
    if (c) out[c]++;
  }
  return out;
}

export const MOVEMENT_TESTS = TESTS.filter((t) => t.area === "movement");

/** The newest movement results, per check: from the Profile step's own check or a test day. */
export function latestMovement(p: UserProfile): { date: string; results: Record<string, TestResult> } | null {
  // Each check's newest result, from the Profile's own check or a test day that included it. The date is the newest.
  const sources = [...(p.movement ? [p.movement] : []), ...(p.testDays ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  let date = "";
  const results: Record<string, TestResult> = {};
  for (const s of sources) {
    for (const t of MOVEMENT_TESTS) {
      if (hasResult(s.results[t.id])) { results[t.id] = s.results[t.id]; if (s.date > date) date = s.date; }
    }
  }
  return date ? { date, results } : null;
}

/** Movement checks that showed a limit most recently, for the profile and AI prompts. */
export function movementLimits(p: UserProfile): string[] {
  const latest = latestMovement(p);
  if (!latest) return [];
  return MOVEMENT_TESTS.filter((t) => isLimited(t, latest.results[t.id])).map((t) => t.name);
}

/** Body check and test-day notes for AI prompts: build, appetite, measurements and limited movement. Empty when nothing is known. */
export function athleteNotes(p: UserProfile): string[] {
  const out = [...buildNotes(p.body)];
  const n = bodyNumbers(p.body);
  if (n.whtr) out.push(`Waist-to-height ratio ${n.whtr.toFixed(2)}`);
  if (n.bodyFat) out.push(`Body fat about ${Math.round(n.bodyFat)}% (tape estimate)`);
  const limits = movementLimits(p);
  if (limits.length) out.push(`Limited in the latest movement check: ${limits.join(", ")}`);
  return out;
}
