/* Asking the AI (through the user's script) for the routine and the 12-week progression, and checking what comes back. */
import { aiGenerateRoutine, aiPlanProgression, aiPlanTestDays } from "../ai/client";
import { classifyExerciseBlock, getDefaultRestForBlock } from "../catalogue/blocks";
import { filterExercisesByUserEquipment, fitsAwayFromGym } from "../catalogue/equipment";
import { toCandidate } from "../catalogue/candidates";
import { FOUNDATIONAL_STABILITY_MUSCLES, STABILITY_MUSCLES, muscleLabel } from "../catalogue/muscles";
import { exerciseTags } from "../catalogue/tags";
import { uid } from "../data/storage";
import { trainingSummary } from "../training/trainingSummary";
import { lengthenWarmupCardio } from "./warmupCardio";
import { ExerciseDBItem, LiftingBlock, PhaseDraft, PlannedExercise, QuarterPhase, RoutineDay, TestDayPlan, TestingPlan, TrainingTrack, UserProfile } from "../types";
import { type RoutineRules, checkRoutine, routineProblems } from "./check";
import { focusOf, priorityMuscles, targetsFor } from "./coverage";
import { D, MAX_PHASES, draftWeeks, strengthSplitsOf } from "./phases";
import { allowedForUser, pickForRoutine } from "./pick";
import { withSlots } from "./rotation";
import { DEFAULT_TESTING, TESTS, athleteNotes, hasResult, testWeeksFor } from "./testDays";
import { methodsOf, stylesOf } from "./tracks";
import { rehabBrief, rehabMoveIds, rehabNeeds } from "./rehab";
import { dayList } from "./weeks";
import { hasOwnDays, isAddon, isWarmupTrack, trackDays, trainingWeekdays, weeklySessions } from "./schedule";

/* ---------- AI ---------- */

export type BuiltRoutine = { phaseDays: RoutineDay[][]; title?: string; summary?: string; fixes: string[] };

/** What to build: every phase (the default), some phases by index, or one session of one phase. `context` lists days
 *  already built, one line each, so the AI keeps the plan consistent (phase 1's lifts, the rest of the week). */
export interface RoutineScope {
  phases?: number[];
  day?: { phase: number; weekday: number; track?: string };
  context?: string[];
}

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** One line per day for the AI: weekday, track and its movements, main ones first. */
export function dayLines(days: RoutineDay[], label = ""): string[] {
  return days.map((d) => {
    const names = [...d.exercises].sort((a, b) => Number((a.section ?? "main") !== "main") - Number((b.section ?? "main") !== "main")).map((e) => e.exerciseName);
    return `${label ? `${label}, ` : ""}${d.weekday !== undefined ? WD[d.weekday] : "?"} ${d.track ?? ""} "${d.dayName}": ${names.slice(0, 10).join(", ")}`.replace(/\s+/g, " ");
  });
}

/** What the routine has to respect, from the athlete's tracks and equipment (planning/check.ts). */
export function routineRules(p: UserProfile, exerciseMap: Map<string, ExerciseDBItem>): RoutineRules {
  const tracks = p.quarterPlan.tracks ?? [];
  return { sessions: weeklySessions(tracks), addons: tracks.filter(isAddon), equipment: p.equipment, exerciseMap };
}

const BLOCKS: LiftingBlock[] = ["Rehab & Mobility", "Compound", "Targeted Isolation", "Core", "Stamina & Cardio", "Flexibility"];
const SECTIONS = ["warmup", "main", "finisher"] as const;

type RawExercise = { exerciseId: string; exerciseName: string; block?: string; targetSets: number; targetReps: string; restSeconds: number; transitionRestSeconds?: number; notes?: string; section?: string; track?: string };
type RawDay = { dayName: string; focus: string; weekday?: number; track?: string; exercises?: RawExercise[] };
type RawPhase = { name?: string; startWeek?: number; endWeek?: number; splitName?: string; days?: RawDay[] };

/** What the AI needs to know about each track, in plain words. */
function trackBrief(tracks: TrainingTrack[]) {
  const map = trackDays(tracks);
  return tracks.filter((t) => t.enabled).map((t) => ({
    ...t,
    // Splits only mean something for strength; other tracks send their own style and the methods that suit them.
    splitStyles: t.type === "Strength & Conditioning" ? t.splitStyles : [],
    trainingMethods: methodsOf(t),
    styles: stylesOf(t),
    days: hasOwnDays(t) ? map[t.id] : undefined,
    daysPerWeek: hasOwnDays(t) ? map[t.id].length : t.daysPerWeek,
    schedule: hasOwnDays(t)
      ? `own days: ${dayList(map[t.id])}${isAddon(t) ? `; also the ${t.addonWhen === "finisher" ? "finisher" : "warm-up"} of the other sessions, about ${t.addonMinutes ?? 10} minutes` : ""}`
      : isWarmupTrack(t) && t.warmupFor
        ? `warm-up at the start of ${tracks.filter((x) => hasOwnDays(x) && t.warmupFor!.includes(x.type)).map((x) => x.name).join(", ") || "no"} sessions only, about ${t.addonMinutes ?? 10} minutes`
        : `${t.addonWhen === "finisher" ? "finisher at the end" : "warm-up at the start"} of every session, about ${t.addonMinutes ?? 10} minutes`,
  }));
}

/**
 * The AI's phases, one per planned phase, in the planned order. The app owns each phase's weeks and split, so what the
 * AI echoes back is only used to line its phases up: by start week when every planned week has exactly one match,
 * else by position. A phase it left out comes back empty, and routineProblems reports it.
 */
export function alignPhases<T extends { startWeek?: number }>(planned: Pick<QuarterPhase, "startWeek">[], returned: T[]): (T | { days?: undefined })[] {
  const byWeek = planned.map((ph) => returned.filter((r) => r.startWeek === ph.startWeek));
  if (byWeek.every((m) => m.length === 1)) return byWeek.map((m) => m[0]);
  return planned.map((_, i) => returned[i] ?? {});
}

/** Ask the AI (through the user's script) for days for every phase. Throws with a readable message. */
export async function requestRoutine(
  p: UserProfile,
  exercises: ExerciseDBItem[],
  exerciseMap: Map<string, ExerciseDBItem>,
  opts: { targetPhaseSplit?: string; extraInstructions?: string } & RoutineScope = {},
): Promise<BuiltRoutine> {
  // Their equipment, level and injuries, a set number per movement family, staples first (planning/pick.ts).
  const since = new Date(Date.now() - 84 * 86400000).toISOString().slice(0, 10);
  const recentIds = [...new Set((p.workoutHistory ?? []).filter((w) => w.date.slice(0, 10) >= since).flatMap((w) => w.exercises.map((e) => e.exerciseId)))];
  const candidateExercises = pickForRoutine(exercises, {
    equipment: p.equipment,
    experienceLevel: p.experienceLevel,
    goals: p.goals,
    injuries: p.injuries,
    recentIds,
    seed: `${p.id}:${p.quarterPlan.startDate ?? ""}`,
    focus: focusOf(p),
  }).map(toCandidate);
  // Sessions away from the gym need movements done with bodyweight, bands, running or skipping: add some of their kind.
  const awayTypes = new Set(weeklySessions(p.quarterPlan.tracks ?? []).filter((s) => s.away).map((s) => s.track.type));
  if (awayTypes.size) {
    const families: string[] = [
      ...(awayTypes.has("Stamina & Cardio") ? ["cardio", "plyo", "carry"] : []),
      ...(awayTypes.has("Stretching & Flexibility") || awayTypes.has("Injury Rehab & Mobility") ? ["stretch", "mobility", "core"] : []),
    ];
    const have = new Set(candidateExercises.map((c) => c.id));
    // The same picker with bodyweight and bands only, so injuries and level still apply; plus cardio done outside.
    const home = pickForRoutine(exercises, { equipment: ["Bodyweight", "Bands"], experienceLevel: p.experienceLevel, goals: p.goals, injuries: p.injuries, recentIds, seed: `${p.id}:away` });
    const outside = awayTypes.has("Stamina & Cardio") ? allowedForUser(exercises.filter((e) => fitsAwayFromGym(e) && (e.equipment ?? "").toLowerCase() === "other"), { equipment: ["Full Gym"], experienceLevel: p.experienceLevel, injuries: p.injuries }) : [];
    const extra = [...outside, ...home].filter((e, i, all) => !have.has(e.id) && fitsAwayFromGym(e) && families.includes(exerciseTags(e).family) && all.findIndex((x) => x.id === e.id) === i).slice(0, 24);
    candidateExercises.push(...extra.map(toCandidate));
  }
  // Rehab moves for each injured or stiff joint, so the Rehab track and the prehab warm-up have the right work (planning/rehab.ts).
  const needs = rehabNeeds(p);
  if (needs.length) {
    const have = new Set(candidateExercises.map((c) => c.id));
    const byId = new Map(filterExercisesByUserEquipment(exercises, [...p.equipment, "Bodyweight"]).map((e) => [e.id, e]));
    candidateExercises.push(...rehabMoveIds(needs).filter((id) => !have.has(id) && byId.has(id)).map((id) => toCandidate(byId.get(id)!)));
  }
  const focus = focusOf(p);
  if (candidateExercises.length === 0) throw new Error("The movement list hasn't loaded yet. Try again in a moment.");
  const tracks = p.quarterPlan.tracks ?? [];
  const phases = p.quarterPlan.phases;
  const data = await aiGenerateRoutine({
    age: p.age,
    experienceLevel: p.experienceLevel,
    injuries: p.injuries,
    equipment: p.equipment,
    goals: p.goals,
    tracks: trackBrief(tracks),
    trainingWeekdays: trainingWeekdays(tracks),
    weeklySessions: weeklySessions(tracks).map((s) => ({ weekday: s.weekday, track: s.track.name, away: s.away })),
    phasePlan: phases.map((ph) => ({ name: ph.name, startWeek: ph.startWeek, endWeek: ph.endWeek, splitName: ph.splitName, focus: ph.focus, light: ph.setsDelta < 0, weeklySets: targetsFor(p, ph) })),
    splitProgressionMode: "planned",
    targetPhaseSplit: opts.targetPhaseSplit ?? "",
    extraInstructions: opts.extraInstructions ?? "",
    athleteNotes: athleteNotes(p),
    rehab: rehabBrief(needs),
    buildPhases: opts.day ? [opts.day.phase] : opts.phases,
    onlyDay: opts.day,
    builtContext: opts.context,
    trainingHistory: trainingSummary(p),
    muscleFocus: {
      emphasis: focus.emphasis,
      priorities: priorityMuscles(focus).filter((m) => !STABILITY_MUSCLES.includes(m)).map(muscleLabel),
      stability: focus.stability,
      stabilityMuscles: FOUNDATIONAL_STABILITY_MUSCLES.map(muscleLabel),
      optionalStabilityMuscles: STABILITY_MUSCLES.filter((m) => !FOUNDATIONAL_STABILITY_MUSCLES.includes(m)).map(muscleLabel),
      stabilityPriorities: priorityMuscles(focus).filter((m) => STABILITY_MUSCLES.includes(m)).map(muscleLabel),
      weeklySets: targetsFor(p),
    },
    candidateExercises,
  });

  const byName = new Map<string, ExerciseDBItem>();
  exercises.forEach((e) => byName.set(e.name.toLowerCase(), e));
  const sessions = weeklySessions(tracks);

  const toDays = (raw: RawDay[]): RoutineDay[] => raw.map((d, i) => ({
    id: uid("day"),
    dayName: d.dayName,
    focus: d.focus,
    weekday: Number.isInteger(d.weekday) && d.weekday! >= 0 && d.weekday! <= 6 ? d.weekday : sessions[i % Math.max(1, sessions.length)]?.weekday,
    track: d.track || undefined,
    exercises: (d.exercises ?? []).map((ex) => {
      const matched = exerciseMap.get(ex.exerciseId) ?? byName.get((ex.exerciseName || "").toLowerCase());
      const block: LiftingBlock = BLOCKS.includes(ex.block as LiftingBlock) ? (ex.block as LiftingBlock) : classifyExerciseBlock(matched);
      const rest = getDefaultRestForBlock(block, p.goals);
      const clamp = (v: unknown, dflt: number) => Math.max(15, Math.min(240, Number(v) || dflt));
      return {
        uid: uid("px"),
        exerciseId: matched?.id ?? ex.exerciseId,
        exerciseName: matched?.name ?? ex.exerciseName,
        block,
        targetSets: Math.max(1, Math.min(8, Number(ex.targetSets) || 3)),
        targetReps: ex.targetReps || "8-12",
        restSeconds: clamp(ex.restSeconds, rest.restSeconds),
        transitionRestSeconds: clamp(ex.transitionRestSeconds, rest.transitionRestSeconds),
        notes: ex.notes,
        section: (SECTIONS as readonly string[]).includes(ex.section ?? "") ? (ex.section as PlannedExercise["section"]) : "main",
        track: ex.track || undefined,
      };
    }),
  }));

  // Only the phases asked for are built and checked; the others come back empty for the caller to fill.
  const wanted = opts.day ? [opts.day.phase] : opts.phases ?? phases.map((_, i) => i);
  const subset = wanted.map((i) => phases[i]);
  const rawPhases = alignPhases(subset, data.phases as unknown as RawPhase[]);
  let rawDays = rawPhases.map((ph) => toDays(Array.isArray(ph.days) ? ph.days.filter((d) => typeof d.dayName === "string") : []));
  if (!rawDays.some((d) => d.length) && data.days.length) rawDays = [toDays(data.days as unknown as RawDay[])];
  // Fix what doesn't match their setup: weekdays, equipment, where rehab and stretching go (planning/check.ts).
  const all = routineRules(p, exerciseMap);
  const day = opts.day;
  const rules = {
    ...all,
    // One day: only its session is expected.
    sessions: day ? all.sessions.filter((s) => s.weekday === day.weekday && (!day.track || s.track?.name === day.track)) : all.sessions,
    allowedIds: new Set(candidateExercises.map((e) => e.id)),
  };
  if (day) rawDays = rawDays.map((ds) => ds.slice(0, 1).map((d) => ({ ...d, weekday: day.weekday, track: day.track ?? d.track })));
  const names = subset.map((ph) => ph.name);
  const checked = checkRoutine(rawDays, rules, names);
  const problems = routineProblems(checked.phaseDays, rules, names, rawDays);
  if (problems.length) throw new Error(`The AI routine did not match your setup: ${problems.slice(0, 3).join("; ")}. Your previous routine has not changed.`);
  // Each movement the AI picked becomes a slot, so the weekly rotation can change it (planning/rotation.ts).
  const phaseDays: RoutineDay[][] = phases.map(() => []);
  wanted.forEach((i, k) => { phaseDays[i] = withSlots(lengthenWarmupCardio(checked.phaseDays[k]), exerciseMap); });
  return { phaseDays, title: data.quarterTitle, summary: data.routineSummary, fixes: checked.fixes };
}

/**
 * The whole plan in two waves, so no single answer is long enough to be cut off: phase 1 first, then the other phases
 * at the same time, each shown phase 1's days so the main lifts carry on. A phase that fails is tried once more.
 */
export async function requestWholeRoutine(
  p: UserProfile,
  exercises: ExerciseDBItem[],
  exerciseMap: Map<string, ExerciseDBItem>,
  /** `from`: the first phase to build; earlier ones come back empty ("From your next session on"). */
  opts: { extraInstructions?: string; from?: number } = {},
): Promise<BuiltRoutine> {
  const n = p.quarterPlan.phases.length;
  const from = Math.min(Math.max(0, opts.from ?? 0), n - 1);
  const ask = { extraInstructions: opts.extraInstructions };
  if (n - from <= 1) return requestRoutine(p, exercises, exerciseMap, from ? { ...ask, phases: [from] } : ask);
  const first = await requestRoutine(p, exercises, exerciseMap, { ...ask, phases: [from] });
  const context = dayLines(first.phaseDays[from], p.quarterPlan.phases[from].name);
  const one = (i: number) => requestRoutine(p, exercises, exerciseMap, { ...ask, phases: [i], context });
  const later = Array.from({ length: n - from - 1 }, (_, k) => from + 1 + k);
  const rest = await Promise.all(later.map((i) => one(i).catch(() => one(i))));
  const phaseDays = first.phaseDays.map((d, i) => (i <= from ? d : rest[i - from - 1].phaseDays[i]));
  return { phaseDays, title: first.title, summary: first.summary, fixes: [first, ...rest].flatMap((b) => b.fixes) };
}

/** Ask the AI to plan the 12 weeks from a description. */
export async function requestProgression(p: UserProfile, prompt: string): Promise<{ phases: PhaseDraft[]; summary: string }> {
  const splits = strengthSplitsOf(p.quarterPlan.tracks ?? []);
  const data = await aiPlanProgression({ prompt, goals: p.goals, experienceLevel: p.experienceLevel, injuries: p.injuries.filter((i) => i.active), tracks: trackBrief(p.quarterPlan.tracks ?? []), splits });
  const raw = data.phases;
  if (raw.some((r) => r.splitName && !splits.includes(r.splitName))) throw new Error("The AI suggested an unselected split. Add that split to your Strength track or ask again.");
  let drafts = raw.map((r) => D(r.name || "Phase", Math.max(1, Math.round(Number(r.weeks) || 1)), splits.includes(r.splitName ?? "") ? r.splitName! : splits[0], !!r.light, r.focus)).slice(0, MAX_PHASES);
  if (!drafts.length) throw new Error("The AI sent back no phases.");
  // Make the weeks add up to 12 by trimming or stretching the last phases.
  let total = draftWeeks(drafts);
  while (total > 12) { const i = drafts.map((d) => d.weeks).lastIndexOf(Math.max(...drafts.map((d) => d.weeks))); drafts[i] = { ...drafts[i], weeks: drafts[i].weeks - 1 }; total--; }
  drafts = drafts.filter((d) => d.weeks > 0);
  if (total < 12) drafts[drafts.length - 1] = { ...drafts[drafts.length - 1], weeks: drafts[drafts.length - 1].weeks + (12 - total) };
  return { phases: drafts, summary: data.summary || "" };
}

/* ---------- Test days ----------
 * Kept out of testDays.ts, which makes no AI calls, so the demo and tests can use it without the bridge. */

/** The AI's test days for this profile, by week, for the given "when" (defaults to the saved one). */
export async function requestTestPlan(p: UserProfile, when?: TestingPlan["when"]): Promise<Record<string, TestDayPlan>> {
  const qp = p.quarterPlan;
  const weeks = testWeeksFor(qp, when ?? qp.testing?.when ?? "phase").map((w) => {
    const ph = qp.phases.find((x) => w >= x.startWeek && w <= x.endWeek) ?? qp.phases[0];
    return { week: w, phase: ph?.name ?? `Week ${w}`, focus: ph?.focus, light: (ph?.setsDelta ?? 0) < 0 };
  });
  const times = new Map<string, number>();
  for (const rec of p.testDays ?? []) for (const [id, r] of Object.entries(rec.results)) if (hasResult(r)) times.set(id, (times.get(id) ?? 0) + 1);
  const days = await aiPlanTestDays({
    experienceLevel: p.experienceLevel,
    goals: p.goals,
    equipment: p.equipment,
    injuries: p.injuries,
    athleteNotes: athleteNotes(p),
    weeks,
    done: [...times].map(([id, n]) => ({ id, times: n })),
    catalogue: TESTS.map((t) => ({ id: t.id, area: t.area, name: t.name, what: t.what, versions: t.variants })),
  });
  return Object.fromEntries(days.map((d) => [String(d.week), { focus: d.focus, why: d.why || undefined, tests: d.tests }]));
}

/** The profile with the AI's test days saved. */
export function withTestPlan(p: UserProfile, days: Record<string, TestDayPlan>, when?: TestingPlan["when"]): UserProfile {
  const t = p.quarterPlan.testing ?? DEFAULT_TESTING;
  return { ...p, quarterPlan: { ...p.quarterPlan, testing: { ...t, when: when ?? t.when, days, plannedAt: new Date().toISOString() } } };
}
