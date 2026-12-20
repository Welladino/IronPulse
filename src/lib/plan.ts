/* Plan page logic: step progress, AI routine requests, week versions and calendar helpers. */
import { aiGenerateRoutine, aiPlanProgression } from "../ai/client";
import { trainingSummary } from "./trainingSummary";
import {
  EquipmentOption,
  ExerciseDBItem,
  ExperienceLevel,
  FitnessGoal,
  LiftingBlock,
  PhaseDraft,
  PlanSetup,
  PlannedExercise,
  Progression,
  ProgressionMode,
  QuarterPhase,
  QuarterPlanConfig,
  RoutineDay,
  SplitStyle,
  TrackStyle,
  TrainingMethod,
  TrainingTrack,
  TrainingTrackType,
  UserProfile,
} from "../types";
import { classifyExerciseBlock, fitsAwayFromGym, getDefaultRestForBlock, toCandidate } from "./exerciseDb";
import { exerciseTags } from "./exerciseTags";
import { pickForRoutine, allowedForUser } from "./routinePick";
import { checkRoutine, routineProblems, type RoutineRules } from "./routineCheck";
import { targetsFor, priorityMuscles, focusOf } from "./coverage";
import { STABILITY_MUSCLES, FOUNDATIONAL_STABILITY_MUSCLES, muscleLabel } from "./muscles";
import { applyRotation, withSlots } from "./rotation";
import { uid } from "./storage";
import { athleteNotes, isTestDay, withTestDay } from "./testDay";

/* ---------- Options ---------- */

export const GOAL_OPTIONS: { value: FitnessGoal; label: string; hint: string }[] = [
  { value: "Hypertrophy", label: "Hypertrophy", hint: "Muscle size · 8–12 reps" },
  { value: "Strength", label: "Strength", hint: "Max force · heavy 3–6 reps" },
  { value: "Fat Loss", label: "Fat loss", hint: "Calorie burn · denser sessions" },
  { value: "Stamina & Cardio", label: "Stamina & cardio", hint: "Aerobic base & work capacity" },
  { value: "Flexibility & Mobility", label: "Mobility", hint: "Joint range & stretching" },
  { value: "Core Stability", label: "Core stability", hint: "Bracing & spine support" },
  { value: "Injury Rehab", label: "Injury rehab", hint: "Prehab & low-stress control" },
];

export const EQUIPMENT_OPTIONS: { value: EquipmentOption; label: string; hint?: string }[] = [
  { value: "Full Gym", label: "Full gym", hint: "Everything below" },
  { value: "Barbell", label: "Barbell" },
  { value: "Dumbbells", label: "Dumbbells" },
  { value: "Cables", label: "Cable machine" },
  { value: "Machines", label: "Machines" },
  { value: "Kettlebells", label: "Kettlebells" },
  { value: "Bands", label: "Resistance bands" },
  { value: "EZ Curl Bar", label: "EZ curl bar" },
  { value: "Bodyweight", label: "Bodyweight only" },
];

export const EXPERIENCE_OPTIONS: { value: ExperienceLevel; label: string; hint: string }[] = [
  { value: "Beginner", label: "New", hint: "Under a year of steady training" },
  { value: "Intermediate", label: "Intermediate", hint: "1–3 years" },
  { value: "Advanced", label: "Advanced", hint: "3+ years" },
];

export const QUICK_INJURIES = [
  { area: "Left shoulder", notes: "Impingement — avoid heavy overhead pressing" },
  { area: "Lower back", notes: "Lumbar strain — avoid heavy spinal loading" },
  { area: "Right knee", notes: "Tender kneecap — controlled depth, prefer hip hinge" },
  { area: "Left wrist", notes: "Hurts in extension — prefer neutral grip" },
];

export const SPLIT_OPTIONS: { value: SplitStyle; label: string }[] = [
  { value: "Full Body", label: "Full body" },
  { value: "Upper / Lower", label: "Upper / Lower" },
  { value: "Push / Pull / Legs", label: "Push / Pull / Legs" },
  { value: "Arnold Split", label: "Arnold split" },
  { value: "Body-Part (Bro) Split", label: "Body part split" },
  { value: "Athletic Hybrid", label: "Athletic hybrid" },
  { value: "Mobility & Rehab Focus", label: "Mobility & rehab" },
];

export const METHOD_OPTIONS: { value: TrainingMethod; label: string; hint: string }[] = [
  { value: "Traditional Straight Sets", label: "Straight sets", hint: "Progressive overload" },
  { value: "Slow Eccentric & Isometric", label: "Tempo work", hint: "3–4 s lowering, pauses" },
  { value: "Supersets & Circuits", label: "Supersets", hint: "Paired sets to save time" },
  { value: "Drop Sets & Finishers", label: "Drop sets", hint: "Finishers on isolation" },
  { value: "Plyometrics & Power", label: "Power", hint: "Jumps & explosive work" },
  { value: "HIIT & Zone 2 Cardio", label: "HIIT & zone 2", hint: "Intervals & aerobic base" },
  { value: "PNF Stretching (Contract-Relax)", label: "PNF stretching", hint: "6 s contract, 20 s relax" },
  { value: "Yoga Flow & Breathwork", label: "Yoga flow", hint: "Poses & breath holds" },
];

export const TRACK_PRESETS: { type: TrainingTrackType; label: string; blurb: string; defaults: Omit<TrainingTrack, "id"> }[] = [
  {
    type: "Strength & Conditioning",
    label: "Strength",
    blurb: "Lifting for size and strength",
    defaults: {
      name: "Strength", type: "Strength & Conditioning", enabled: true, scheduleMode: "dedicated_days", daysPerWeek: 3,
      goals: ["Hypertrophy", "Strength"], splitStyles: ["Push / Pull / Legs"],
      trainingMethods: ["Traditional Straight Sets", "Supersets & Circuits"], notes: "Compound lifts first, then isolation",
    },
  },
  {
    type: "Stamina & Cardio",
    label: "Cardio",
    blurb: "Aerobic base and work capacity",
    defaults: {
      name: "Cardio", type: "Stamina & Cardio", enabled: true, scheduleMode: "dedicated_days", daysPerWeek: 1,
      goals: ["Stamina & Cardio", "Fat Loss"], splitStyles: ["Athletic Hybrid"],
      trainingMethods: ["HIIT & Zone 2 Cardio"], notes: "",
    },
  },
  {
    type: "Injury Rehab & Mobility",
    label: "Mobility",
    blurb: "Joint prep and stability, often daily",
    defaults: {
      name: "Mobility", type: "Injury Rehab & Mobility", enabled: true, scheduleMode: "daily_addon", daysPerWeek: 1,
      goals: ["Injury Rehab", "Core Stability"], splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["Slow Eccentric & Isometric", "PNF Stretching (Contract-Relax)"], notes: "",
    },
  },
  {
    type: "Yoga & Flexibility",
    label: "Yoga",
    blurb: "Flows and long holds for range",
    defaults: {
      name: "Yoga", type: "Yoga & Flexibility", enabled: true, scheduleMode: "dedicated_days", daysPerWeek: 1,
      goals: ["Flexibility & Mobility"], splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["Yoga Flow & Breathwork", "PNF Stretching (Contract-Relax)"], notes: "",
    },
  },
];

/** The methods that make sense for each kind of track. */
const METHODS_BY_TYPE: Record<TrainingTrackType, TrainingMethod[]> = {
  "Strength & Conditioning": ["Traditional Straight Sets", "Slow Eccentric & Isometric", "Supersets & Circuits", "Drop Sets & Finishers", "Plyometrics & Power"],
  "Stamina & Cardio": ["HIIT & Zone 2 Cardio", "Supersets & Circuits", "Plyometrics & Power"],
  "Yoga & Flexibility": ["Yoga Flow & Breathwork", "PNF Stretching (Contract-Relax)"],
  "Injury Rehab & Mobility": ["Slow Eccentric & Isometric", "PNF Stretching (Contract-Relax)"],
};
export const methodOptionsFor = (type: TrainingTrackType) => METHOD_OPTIONS.filter((o) => METHODS_BY_TYPE[type].includes(o.value));

/** Style choices for cardio and yoga tracks. Strength picks splits; rehab has no style. */
const STYLE_OPTIONS: Partial<Record<TrainingTrackType, { value: TrackStyle; label: string; hint: string }[]>> = {
  "Stamina & Cardio": [
    { value: "Zone 2 base", label: "Zone 2 base", hint: "Steady, easy-paced aerobic work" },
    { value: "Intervals", label: "Intervals", hint: "Short hard efforts with rest" },
    { value: "Mixed cardio", label: "Mixed", hint: "Mostly steady, some intervals" },
    { value: "Circuits", label: "Circuits", hint: "Bodyweight and kettlebell rounds" },
  ],
  "Yoga & Flexibility": [
    { value: "Flow", label: "Flow", hint: "Poses linked with breath" },
    { value: "Slow holds", label: "Slow holds", hint: "Long, relaxed stretches" },
    { value: "Mobility drills", label: "Mobility drills", hint: "Active range through the joints" },
    { value: "Mixed yoga", label: "Mixed", hint: "A bit of each" },
  ],
};
export const styleOptionsFor = (type: TrainingTrackType) => STYLE_OPTIONS[type] ?? [];
const DEFAULT_STYLE: Partial<Record<TrainingTrackType, TrackStyle[]>> = { "Stamina & Cardio": ["Mixed cardio"], "Yoga & Flexibility": ["Flow"] };

/** A track's methods, keeping only those that suit its type (older saves could pick any), or the type's defaults. */
export function methodsOf(t: TrainingTrack): TrainingMethod[] {
  const ok = t.trainingMethods.filter((m) => METHODS_BY_TYPE[t.type].includes(m));
  return ok.length ? ok : presetFor(t.type).defaults.trainingMethods.filter((m) => METHODS_BY_TYPE[t.type].includes(m));
}

/** A cardio or yoga track's styles, or the type's default; empty for strength and rehab. */
export function stylesOf(t: TrainingTrack): TrackStyle[] {
  const opts = styleOptionsFor(t.type).map((o) => o.value);
  const ok = (t.styles ?? []).filter((s) => opts.includes(s));
  return ok.length ? ok : DEFAULT_STYLE[t.type] ?? [];
}

export const presetFor = (type: TrainingTrackType) => TRACK_PRESETS.find((p) => p.type === type) ?? TRACK_PRESETS[0];

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ---------- Step progress ---------- */

export type StepId = "you" | "tracks" | "routine" | "calendar";
export type StepState = "done" | "next" | "open" | "locked" | "stale";
export const STEP_ORDER: StepId[] = ["you", "tracks", "routine", "calendar"];

export const hasRoutine = (p: UserProfile) =>
  p.routineDays.length > 0 || Object.values(p.quarterPlan.phaseRoutines ?? {}).some((d) => d.length > 0);

/** Saved progress; a profile that had a routine before the steps existed counts as finished. */
export function planSetup(p: UserProfile): PlanSetup {
  return p.quarterPlan.setup ?? (hasRoutine(p) ? { you: true, tracks: true, calendar: true } : {});
}

export function stepStates(p: UserProfile): Record<StepId, StepState> {
  const s = planSetup(p);
  const done: Record<StepId, boolean> = { you: !!s.you, tracks: !!s.tracks, routine: hasRoutine(p), calendar: !!s.calendar };
  const unlocked: Record<StepId, boolean> = { you: true, tracks: done.you, routine: done.you && done.tracks, calendar: done.you && done.tracks && done.routine };
  const firstOpen = STEP_ORDER.find((id) => unlocked[id] && !done[id]);
  const out = {} as Record<StepId, StepState>;
  for (const id of STEP_ORDER) {
    if (!unlocked[id]) out[id] = "locked";
    else if (s.routineStale && (id === "routine" || id === "calendar") && done.routine) out[id] = "stale";
    else if (done[id]) out[id] = "done";
    else out[id] = id === firstOpen ? "next" : "open";
  }
  return out;
}

export function patchSetup(prev: UserProfile, patch: PlanSetup): UserProfile {
  return { ...prev, quarterPlan: { ...prev.quarterPlan, setup: { ...planSetup(prev), ...patch } } };
}

/* ---------- Track days ---------- */

const SPREAD: Record<number, number[]> = { 0: [], 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

export const hasOwnDays = (t: TrainingTrack) => t.enabled && t.scheduleMode === "dedicated_days";

/** Cardio and yoga tracks can have their own days and also be part of the other sessions. */
export const canAlsoBeEverySession = (t: TrainingTrack) => t.type === "Stamina & Cardio" || t.type === "Yoga & Flexibility";

/** True when the track adds a warm-up or finisher to sessions: every session, or (with its own days too) the other sessions. */
export const isAddon = (t: TrainingTrack) => t.enabled && (!hasOwnDays(t) || (!!t.alsoEverySession && canAlsoBeEverySession(t)));

/** Weekdays a lifting session is on: sessions there are at the gym. */
export function liftingDays(tracks: TrainingTrack[]): Set<number> {
  const map = trackDays(tracks);
  return new Set(tracks.filter((t) => hasOwnDays(t) && t.type === "Strength & Conditioning").flatMap((t) => map[t.id] ?? []));
}

/** Each track's weekdays: the saved ones, else spread out, filling days other tracks left free. */
export function trackDays(tracks: TrainingTrack[]): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  const taken = new Set<number>();
  for (const t of tracks) if (t.days) { out[t.id] = [...t.days].sort((a, b) => a - b); t.days.forEach((d) => hasOwnDays(t) && taken.add(d)); }
  for (const t of tracks) {
    if (out[t.id]) continue;
    const n = Math.max(1, Math.min(7, t.daysPerWeek || 1));
    // The first track spreads out; later ones fill free days, weekend and mid-week first.
    const spread = taken.size === 0 ? SPREAD[n] : [];
    const free = [5, 3, 1, 6, 2, 4, 0].filter((d) => !taken.has(d) && !spread.includes(d));
    const picked = [...spread, ...free].slice(0, n).sort((a, b) => a - b);
    out[t.id] = picked;
    if (hasOwnDays(t)) picked.forEach((d) => taken.add(d));
  }
  return out;
}

/** Tracks with their weekdays written in, and days per week kept in step. */
export function withTrackDays(tracks: TrainingTrack[]): TrainingTrack[] {
  const map = trackDays(tracks);
  return tracks.map((t) => ({ ...t, days: map[t.id], daysPerWeek: Math.max(1, map[t.id].length) }));
}

/** Weekdays with at least one session. */
export function trainingWeekdays(tracks: TrainingTrack[]): number[] {
  const map = trackDays(tracks);
  return [...new Set(tracks.filter(hasOwnDays).flatMap((t) => map[t.id]))].sort((a, b) => a - b);
}

export const dayList = (days: number[]) => days.map((d) => WEEKDAYS[d]).join(", ");

/* ---------- Progression ---------- */

export const PROGRESSIONS: { mode: ProgressionMode; name: string; text: string; tag?: string }[] = [
  { mode: "ease", name: "Ease in", tag: "Recommended", text: "Start with your most general chosen split, then move through the others." },
  { mode: "same", name: "Same split all quarter", text: "Your chosen split from week 1. Only sets and rest change by phase." },
  { mode: "block", name: "Strength block", text: "Same split; reps drop and weights climb each phase, then a test week." },
  { mode: "switch", name: "Switch splits", text: "Cycle through your chosen splits, with lighter weeks between blocks." },
  { mode: "custom", name: "Custom", text: "Set each phase yourself: how many weeks, which split, and lighter weeks." },
  { mode: "ai", name: "Ask the AI", text: "Describe what you want in your own words, and the AI plans the 12 weeks." },
];

const D = (name: string, weeks: number, split: string, light = false, focus?: string): PhaseDraft => ({ name, weeks, split, light, focus });

/** Splits from the most general to the most focused: "Ease in" walks through the chosen ones in this order. */
const SPLIT_RANK = ["Full Body", "Upper / Lower", "Athletic Hybrid", "Push / Pull / Legs", "Arnold Split", "Body-Part (Bro) Split", "Mobility & Rehab Focus"];
const splitRank = (s: string) => { const i = SPLIT_RANK.indexOf(s); return i < 0 ? SPLIT_RANK.length : i; };

/** Splits `weeks` into `n` near-equal parts, the larger parts first. */
const shareWeeks = (weeks: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(weeks / n) + (i < weeks % n ? 1 : 0));

/**
 * The phases a progression gives. Every preset uses only the splits chosen on the strength track (there is one
 * place to choose splits), and the number of phases follows how many splits there are.
 */
export function progressionDrafts(prog: Progression | undefined, chosen: string[] | string): PhaseDraft[] {
  const list = [...new Set((Array.isArray(chosen) ? chosen : [chosen]).filter(Boolean))];
  const splits = list.length ? list : ["Push / Pull / Legs"];
  const split = splits[0];
  switch (prog?.mode ?? "ease") {
    case "same": return [D("Base", 4, split), D("Build", 3, split), D("Peak", 3, split), D("Lighter weeks", 2, split, true)];
    case "block": return [D("Volume", 4, split, false, "8–12 reps, moderate weights"), D("Strength", 4, split, false, "4–6 reps, heavier"), D("Peak", 3, split, false, "1–3 reps on the main lifts"), D("Test week", 1, split, true, "Test your main lifts")];
    case "switch": {
      // Use every chosen split. Three blocks for up to three splits; more choices mean shorter blocks.
      const count = Math.max(3, splits.length);
      const lengths = shareWeeks(12, count);
      return lengths.flatMap((weeks, i) => {
        const split = splits[i % splits.length];
        const name = `Block ${String.fromCharCode(65 + i)}`;
        return weeks > 1 ? [D(name, weeks - 1, split), D("Lighter", 1, split, true)] : [D(name, 1, split, false)];
      });
    }
    case "custom":
    case "ai":
      if (prog?.phases?.length) return prog.phases;
      return progressionDrafts({ mode: "ease" }, splits);
    default: {
      // Ease in: a 3-week foundation in the most general chosen split, then the remaining choices and 2 lighter weeks.
      const ordered = [...splits].sort((a, b) => splitRank(a) - splitRank(b));
      const base = ordered[0];
      const build = ordered.length > 1 ? ordered.slice(1) : [ordered[0], ordered[0]];
      const weeks = shareWeeks(7, Math.min(7, build.length));
      const names = build.length === 2 ? ["Build", "Peak"] : build.map((_, i) => `Build ${i + 1}`);
      return [D("Foundation", 3, base), ...weeks.map((w, i) => D(names[i], w, build[i])), D("Lighter weeks", 2, base, true)];
    }
  }
}

export const draftWeeks = (drafts: PhaseDraft[]) => drafts.reduce((a, p) => a + p.weeks, 0);

/** Phases for the calendar and the AI. Weeks are squeezed or stretched to fit 12. */
function draftsToPhases(drafts: PhaseDraft[]): QuarterPhase[] {
  const list = drafts.filter((d) => d.weeks > 0);
  let week = 1;
  return list.map((d, i) => {
    const last = i === list.length - 1;
    const start = Math.min(week, 12);
    const end = last ? 12 : Math.min(12, start + d.weeks - 1);
    week = end + 1;
    return {
      id: `ph_${i + 1}`,
      name: `Phase ${i + 1} · ${d.name}`,
      startWeek: start,
      endWeek: Math.max(start, end),
      splitName: d.split,
      focus: d.focus || (d.light ? "Lighter loads to recover" : `${d.split} split`),
      intensityGuidance: d.light ? "RPE 6–7 · one set fewer" : i === 0 ? "RPE 6.5–7.5 · learn the movements" : "RPE 7.5–8.5 · add weight when reps allow",
      setsDelta: d.light ? -1 : 0,
      restMultiplier: d.light ? 0.9 : 1,
    };
  });
}

/** The splits chosen on the strength track, in the order picked. */
export function strengthSplitsOf(tracks: TrainingTrack[]): string[] {
  const strength = tracks.find((t) => t.enabled && t.type === "Strength & Conditioning");
  return strength?.splitStyles.length ? [...strength.splitStyles] : ["Push / Pull / Legs"];
}

export function mainSplitOf(tracks: TrainingTrack[]): string {
  return strengthSplitsOf(tracks)[0];
}

/** Most phases a plan can have: one a week. */
export const MAX_PHASES = 12;

/** The progression in use; older plans map from their rollout setting. */
export function progressionOf(qp: QuarterPlanConfig): Progression {
  return qp.progression ?? { mode: qp.splitProgressionMode === "immediate" ? "same" : "ease" };
}

/** The plan with its phases rebuilt from the progression and the strength split. */
export function syncPhases(qp: QuarterPlanConfig): QuarterPlanConfig {
  const drafts = progressionDrafts(progressionOf(qp), strengthSplitsOf(qp.tracks ?? []));
  return { ...qp, phases: draftsToPhases(drafts) };
}

/** Colour class for a phase bar segment. */
export const phaseClass = (i: number, light: boolean) => (light ? "ip-pl-phL" : `ip-pl-ph${(i % 6) + 1}`);

/** Short label for a split in a narrow bar. */
export const shortSplit = (split: string) =>
  ({ "Full Body": "FB", "Upper / Lower": "UL", "Push / Pull / Legs": "PPL", "Arnold Split": "AS", "Body-Part (Bro) Split": "BP", "Athletic Hybrid": "AH", "Mobility & Rehab Focus": "MOB" } as Record<string, string>)[split] ?? split.slice(0, 3).toUpperCase();

/* ---------- Routine data ---------- */

/** The routine for a week: a week's own version, else its phase's days with that week's rotation (lib/rotation.ts),
 *  else the base days. */
export function routineForWeek(qp: QuarterPlanConfig, base: RoutineDay[], week: number): RoutineDay[] {
  const own = qp.weekRoutines?.[String(week)];
  if (own && own.length) return own;
  const phase = qp.phases.find((p) => week >= p.startWeek && week <= p.endWeek);
  const byPhase = phase ? qp.phaseRoutines?.[phase.id] : undefined;
  return byPhase && byPhase.length ? applyRotation(qp.rotation, byPhase, week) : base;
}

/**
 * Training days are numbered across the quarter: 3 days a week gives D1–D3 in week 1 and D34–D36 in week 12.
 * Sessions planned on the same weekday (strength, cardio and yoga on Monday) share one number. This is how many
 * training days come before the given week.
 */
export function dayOffset(qp: QuarterPlanConfig, base: RoutineDay[], week: number): number {
  let n = 0;
  for (let w = 1; w < week; w++) n += new Set(Object.values(weekdaysFor(qp, weekSessions(qp, base, w)))).size;
  return n;
}

/** Each session's day number within a week (plus `offset`): sessions on the same planned weekday share it, and
 *  days count in the plan's week order. */
export function dayNumbers(qp: QuarterPlanConfig, days: RoutineDay[], offset = 0): Record<string, number> {
  const wd = weekdaysFor(qp, days);
  const first = firstWeekday(qp);
  const order = [...new Set(days.map((d) => wd[d.id]))].sort((a, b) => dayInWeek(first, a) - dayInWeek(first, b));
  return Object.fromEntries(days.map((d) => [d.id, offset + order.indexOf(wd[d.id]) + 1]));
}

/** What's trained in a week: its routine days plus the test day on a test week. For showing and doing, not editing. */
/** True when a workout for this day was logged as this week of the quarter, in this round of 12 weeks
 *  (on or after `since`, the plan's `startedAt`, when it has one). */
export function doneInWeek(history: { dayName: string; weekNumber?: number; date: string }[], week: number, dayName: string, since?: string): boolean {
  return history.some((h) => h.weekNumber === week && h.dayName === dayName && (!since || h.date.slice(0, 10) >= since));
}

/** Start from scratch: the logged workouts, session in progress, test day results and everything built from the
 *  tracks (routine days, each phase's and week's days, rotation, calendar, moves, planned test days) go. The
 *  Profile answers, tracks, progression and phases stay, so the routine can be built again straight away. */
export function clearTraining(p: UserProfile): UserProfile {
  const { summary: _s, startDate: _d, startedAt: _a, dayWeekdays: _w, weekRoutines: _r, phaseRoutines: _p, weekMoves: _m, rotation: _o, ...qp } = p.quarterPlan;
  return {
    ...p,
    workoutHistory: [],
    activeSession: null,
    testDays: [],
    routineDays: [],
    quarterPlan: {
      ...qp,
      currentWeek: 1,
      setup: { ...qp.setup, calendar: false, routineStale: false },
      testing: qp.testing ? { ...qp.testing, days: undefined } : undefined,
    },
  };
}

/** Start the 12 weeks again at week 1, from the latest day the weeks start on (the old start date's weekday, so a
 *  Friday-to-Thursday plan stays one). One-week moves and own-week routines belong to the old round, so they go;
 *  the routine, tracks, phases and workout history stay. */
export function restartQuarter(p: UserProfile, now = new Date()): UserProfile {
  const first = new Date(now);
  first.setHours(0, 0, 0, 0);
  first.setDate(first.getDate() - dayInWeek(firstWeekday(p.quarterPlan), todayWeekday(first)));
  const start = isoDate(first);
  return { ...p, quarterPlan: { ...p.quarterPlan, startDate: start, startedAt: start, currentWeek: 1, weekMoves: {}, weekRoutines: {} } };
}

export function weekSessions(qp: QuarterPlanConfig, base: RoutineDay[], week: number): RoutineDay[] {
  const days = routineForWeek(qp, base, week);
  return withTestDay(qp, days, weekdaysFor(qp, days), week);
}

export function weeksWithOwnRoutine(qp: QuarterPlanConfig): number[] {
  return Object.entries(qp.weekRoutines ?? {}).filter(([, d]) => d.length).map(([w]) => Number(w)).sort((a, b) => a - b);
}

/** Sensible sets, reps and rest for a movement added by hand. */
export function plannedFromExercise(ex: ExerciseDBItem, goals: FitnessGoal[], byHand = true): PlannedExercise {
  const block = classifyExerciseBlock(ex);
  const rest = getDefaultRestForBlock(block, goals);
  const gentle = block === "Flexibility" || block === "Rehab & Mobility" || block === "Yoga";
  const heavy = goals.includes("Strength") && block === "Compound";
  return {
    uid: uid("px"),
    exerciseId: ex.id,
    exerciseName: ex.name,
    block,
    targetSets: gentle ? 2 : heavy ? 4 : 3,
    targetReps: block === "Yoga" ? "45s / 5 breaths" : gentle ? "2x (6s contract + 20s stretch)" : block === "Stamina & Cardio" ? "45s / 15 reps" : heavy ? "5-6" : "8-12",
    restSeconds: rest.restSeconds,
    transitionRestSeconds: rest.transitionRestSeconds,
    byHand,
  };
}

/** The order sessions go in when tracks share a weekday: lifting first, then cardio, then stretching. */
const SESSION_ORDER: TrainingTrackType[] = ["Strength & Conditioning", "Stamina & Cardio", "Injury Rehab & Mobility", "Yoga & Flexibility"];

export interface WeeklySession {
  weekday: number;
  track: TrainingTrack;
  /** Done away from the gym: the athlete marked this day "No gym" and nothing is lifted that day. */
  away?: boolean;
}

/** Tracks that can be done away from the gym on their own days. */
export const canBeAway = (t: TrainingTrack) => t.type !== "Strength & Conditioning" && hasOwnDays(t);

/**
 * A week's sessions: one for each track with its own days, on each of its days. Tracks that share a weekday get a
 * session each, in SESSION_ORDER. Every-session tracks go inside these, so they add none.
 */
export function weeklySessions(tracks: TrainingTrack[]): WeeklySession[] {
  const map = trackDays(tracks);
  const lifting = liftingDays(tracks);
  return tracks
    .filter((t) => t.enabled && hasOwnDays(t))
    .flatMap((t) => (map[t.id] ?? []).map((weekday) => ({ weekday, track: t, ...(canBeAway(t) && (t.awayDays ?? []).includes(weekday) && !lifting.has(weekday) ? { away: true } : {}) })))
    .sort((a, b) => a.weekday - b.weekday || SESSION_ORDER.indexOf(a.track.type) - SESSION_ORDER.indexOf(b.track.type));
}

/** Empty days to fill by hand, one per session. */
export function blankDays(p: UserProfile): RoutineDay[] {
  const sessions = weeklySessions(p.quarterPlan.tracks ?? []);
  if (!sessions.length) return [0, 2, 4].map((wd, i) => ({ id: uid("day"), dayName: `Day ${i + 1}`, focus: "", exercises: [], weekday: wd }));
  const shared = (wd: number) => sessions.filter((s) => s.weekday === wd).length > 1;
  return sessions.map((s) => ({
    id: uid("day"), dayName: shared(s.weekday) ? `${WEEKDAYS[s.weekday]} · ${s.track.name}` : s.track.name, focus: "", exercises: [], weekday: s.weekday, track: s.track.name,
  }));
}

/** Carry movements added or swapped by hand into the matching new day. */
export function keepHandEdits(oldDays: RoutineDay[], newDays: RoutineDay[]): RoutineDay[] {
  return newDays.map((d, i) => {
    const kept = (oldDays[i]?.exercises ?? []).filter((e) => e.byHand && !d.exercises.some((n) => n.exerciseId === e.exerciseId));
    return kept.length ? { ...d, exercises: [...d.exercises, ...kept] } : d;
  });
}

/* ---------- AI ---------- */

type BuiltRoutine = { phaseDays: RoutineDay[][]; title?: string; summary?: string; fixes: string[] };

/** What the routine has to respect, from the athlete's tracks and equipment (lib/routineCheck.ts). */
export function routineRules(p: UserProfile, exerciseMap: Map<string, ExerciseDBItem>): RoutineRules {
  const tracks = p.quarterPlan.tracks ?? [];
  return { sessions: weeklySessions(tracks), addons: tracks.filter(isAddon), equipment: p.equipment, exerciseMap };
}

const BLOCKS: LiftingBlock[] = ["Rehab & Mobility", "Compound", "Targeted Isolation", "Core", "Stamina & Cardio", "Flexibility", "Yoga"];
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
      : `${t.addonWhen === "finisher" ? "finisher at the end" : "warm-up at the start"} of every session, about ${t.addonMinutes ?? 10} minutes`,
  }));
}

/** True when any phase is missing sessions or has an empty session. */
export function looksCutShort(phaseDays: RoutineDay[][], trainingDays: number): boolean {
  return !phaseDays.length || phaseDays.some((days) => days.length !== trainingDays || days.some((d) => !d.exercises.length));
}

/** Ask the AI (through the user's script) for days for every phase. Throws with a readable message. */
export async function requestRoutine(
  p: UserProfile,
  exercises: ExerciseDBItem[],
  exerciseMap: Map<string, ExerciseDBItem>,
  opts: { targetPhaseSplit?: string; extraInstructions?: string } = {},
): Promise<BuiltRoutine> {
  // Their equipment, level and injuries, a set number per movement family, staples first (lib/routinePick.ts).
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
      ...(awayTypes.has("Yoga & Flexibility") || awayTypes.has("Injury Rehab & Mobility") ? ["stretch", "mobility", "yoga", "core"] : []),
    ];
    const have = new Set(candidateExercises.map((c) => c.id));
    // The same picker with bodyweight and bands only, so injuries and level still apply; plus cardio done outside.
    const home = pickForRoutine(exercises, { equipment: ["Bodyweight", "Bands"], experienceLevel: p.experienceLevel, goals: p.goals, injuries: p.injuries, recentIds, seed: `${p.id}:away` });
    const outside = awayTypes.has("Stamina & Cardio") ? allowedForUser(exercises.filter((e) => fitsAwayFromGym(e) && (e.equipment ?? "").toLowerCase() === "other"), { equipment: ["Full Gym"], experienceLevel: p.experienceLevel, injuries: p.injuries }) : [];
    const extra = [...outside, ...home].filter((e, i, all) => !have.has(e.id) && fitsAwayFromGym(e) && families.includes(exerciseTags(e).family) && all.findIndex((x) => x.id === e.id) === i).slice(0, 24);
    candidateExercises.push(...extra.map(toCandidate));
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

  const rawPhases = data.phases as unknown as RawPhase[];
  if (rawPhases.some((ph, i) => phases[i] && ((ph.startWeek !== undefined && ph.startWeek !== phases[i].startWeek) || (ph.endWeek !== undefined && ph.endWeek !== phases[i].endWeek) || (ph.splitName && phases[i].splitName && ph.splitName !== phases[i].splitName)))) {
    throw new Error("The AI returned phases in the wrong order or with different weeks or splits. Your previous routine has not changed.");
  }
  let rawDays = rawPhases.map((ph) => toDays(Array.isArray(ph.days) ? ph.days.filter((d) => typeof d.dayName === "string") : []));
  if (!rawDays.some((d) => d.length) && data.days.length) rawDays = [toDays(data.days as unknown as RawDay[])];
  // Fix what doesn't match their setup: weekdays, equipment, where rehab and stretching go (lib/routineCheck.ts).
  const rules = { ...routineRules(p, exerciseMap), allowedIds: new Set(candidateExercises.map((e) => e.id)) };
  const checked = checkRoutine(rawDays, rules, phases.map((ph) => ph.name));
  const problems = routineProblems(checked.phaseDays, rules, phases.map((ph) => ph.name));
  if (problems.length) throw new Error(`The AI routine did not match your setup: ${problems.slice(0, 3).join("; ")}. Your previous routine has not changed.`);
  // Each movement the AI picked becomes a slot, so the weekly rotation can change it (lib/rotation.ts).
  const phaseDays = checked.phaseDays.map((d) => withSlots(d, exerciseMap));
  return { phaseDays, title: data.quarterTitle, summary: data.routineSummary, fixes: checked.fixes };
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

/* ---------- Calendar and this week ---------- */

/** Weekday for each day: its own, else spread across the week. */
export function weekdaysFor(qp: QuarterPlanConfig, days: RoutineDay[]): Record<string, number> {
  // The test day has its own weekday and doesn't count when spreading the others.
  const plain = days.filter((d) => !isTestDay(d));
  const spread = SPREAD[Math.min(7, Math.max(1, plain.length))] ?? SPREAD[3];
  const out: Record<string, number> = {};
  plain.forEach((d, i) => { out[d.id] = d.weekday ?? qp.dayWeekdays?.[d.id] ?? spread[i % spread.length]; });
  days.filter(isTestDay).forEach((d) => { out[d.id] = d.weekday ?? 0; });
  return out;
}

/** Where each day lands in a given week, after any "Can't train today" changes. */
export function scheduleForWeek(qp: QuarterPlanConfig, days: RoutineDay[], week: number): Record<string, number | "skip"> {
  const base = weekdaysFor(qp, days);
  const moves = qp.weekMoves?.[String(week)] ?? {};
  const out: Record<string, number | "skip"> = {};
  for (const d of days) out[d.id] = moves[d.id] ?? base[d.id];
  return out;
}

export type MoveOption = "tomorrow" | "push" | "pick" | "skip";

/** The week's new schedule for a "Can't train today" choice. `from` is the weekday being missed. */
export function applyMove(schedule: Record<string, number | "skip">, dayId: string, from: number, option: MoveOption, to?: number, first = 0): Record<string, number | "skip"> {
  // Moves stay inside the week, which runs from `first` (its first weekday) for 7 days.
  const pos = (wd: number) => dayInWeek(first, wd);
  const later = (wd: number) => (first + Math.min(6, pos(wd) + 1)) % 7;
  const next = { ...schedule };
  if (option === "skip") next[dayId] = "skip";
  else if (option === "tomorrow") next[dayId] = later(from);
  else if (option === "pick" && to !== undefined) next[dayId] = to;
  else if (option === "push") {
    for (const [id, wd] of Object.entries(schedule)) if (wd !== "skip" && pos(wd) >= pos(from)) next[id] = later(wd);
  }
  return next;
}

export function nextMonday(from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return isoDate(d);
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The first day of a week of the plan. Weeks start on the start date's weekday, whatever it is:
 *  a plan starting on Friday runs Friday to Thursday. */
export function weekStartDate(startDate: string, week: number): Date {
  const [y, m, d] = startDate.split("-").map(Number);
  const out = new Date(y, (m || 1) - 1, d || 1);
  out.setDate(out.getDate() + (week - 1) * 7);
  return out;
}

/* Weekdays stay real everywhere (0 = Mon … 6 = Sun: a day "on Mon" is on a Monday). Only the order of a
   week changes: it starts on the start date's weekday. */

/** The weekday a plan's weeks start on: the start date's (Monday when there's none yet). */
export function firstWeekday(qp: { startDate?: string }): number {
  return qp.startDate ? todayWeekday(weekStartDate(qp.startDate, 1)) : 0;
}

/** The weekdays in the order a week runs, e.g. [4, 5, 6, 0, 1, 2, 3] for Friday to Thursday. */
export const weekOrder = (first: number) => Array.from({ length: 7 }, (_, i) => (first + i) % 7);

/** How many days after the week's first day a weekday falls (0–6). */
export const dayInWeek = (first: number, weekday: number) => (((weekday - first) % 7) + 7) % 7;

/** The date of a weekday in a week of the plan. */
export function dateInWeek(startDate: string, week: number, weekday: number): Date {
  const d = weekStartDate(startDate, week);
  d.setDate(d.getDate() + dayInWeek(todayWeekday(d), weekday));
  return d;
}

/** Today as 0 = Monday … 6 = Sunday. */
export const todayWeekday = (d = new Date()) => (d.getDay() + 6) % 7;

export const shortDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
