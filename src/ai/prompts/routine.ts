/* Build the 12-week routine: separate days for each planned phase. */
import { AiRequest, CandidateExercise, InjuryInput, S } from "../types";

interface RoutineTrack {
  name: string;
  type: string;
  enabled?: boolean;
  scheduleMode: string;
  daysPerWeek: number;
  goals?: string[];
  splitStyles?: string[];
  trainingMethods?: string[];
  /** Cardio and stretching: what the sessions are built around. */
  styles?: string[];
  notes?: string;
  schedule?: string;
  days?: number[];
  addonWhen?: "warmup" | "finisher";
  addonMinutes?: number;
  /** Own days, and also a warm-up or finisher in the other sessions. */
  alsoEverySession?: boolean;
  /** Session warm-up: the kinds (track types) of session it goes before; not set means every session. */
  warmupFor?: string[];
}

const PREP_TYPES = ["Injury Rehab & Mobility", "Stretching & Flexibility", "Session Warm-up"];

/** The week's sessions as a rule: which days to build, and how sessions that share a weekday work. */
export function sessionsText(sessions: { weekday: number; track: string; away?: boolean }[], weekdays: number[]): string {
  if (!sessions.length) return `Training weekdays: ${weekdays.length ? weekdays.map((d) => WD[d]).join(", ") : "spread evenly"}. Give every day a "weekday" (0 = Mon … 6 = Sun) from that list. Avoid training the same muscles on back-to-back days.`;
  const shared = [...new Set(sessions.map((s) => s.weekday))].filter((wd) => sessions.filter((s) => s.weekday === wd).length > 1);
  return `WEEKLY SESSIONS: build exactly these ${sessions.length} days in each phase, in this order, each with its "weekday" (0 = Mon … 6 = Sun) and "track":
${sessions.map((s) => `  - "weekday": ${s.weekday} (${WD[s.weekday]}), "track": "${s.track}"${s.away ? " — NO GYM" : ""}`).join("\n")}${sessions.some((s) => s.away) ? `
Sessions marked NO GYM are done at home or outside: use only movements whose equipment is "body only" or "bands", or running or skipping. No cycling, machines, barbells, dumbbells, cables or kettlebells in them.` : ""}${shared.length ? `
${shared.map((wd) => WD[wd]).join(", ")} ${shared.length === 1 ? "has" : "have"} more than one session. Those are SEPARATE days with the SAME "weekday" number (do not move one to the next day), not one combined day: build each only for its own track, name it with the weekday and track (e.g. "${WD[shared[0]]} · ${sessions.find((s) => s.weekday === shared[0])!.track}"), and keep each one short. Lifting comes first that day, then cardio, then stretching, so give the later sessions nothing that tires the muscles the lifting needed.` : ""}
Avoid training the same muscles hard on back-to-back days.`;
}

/** What a track's sessions are built around: splits for strength, its style for cardio and stretching, and the
 *  injuries for rehab. */
export function trackStyleText(t: Pick<RoutineTrack, "type" | "splitStyles" | "styles">): string {
  if (t.type === "Strength & Conditioning") return `Splits: ${(t.splitStyles || []).join(", ") || "N/A"}`;
  if (t.type === "Injury Rehab & Mobility") return "Style: built around the athlete's injuries and movement limits";
  if (t.type === "Session Warm-up") return "Style: built for each day's lifts";
  return `Style: ${(t.styles || []).join(", ") || "N/A"}`;
}

/**
 * Where rehab, mobility and stretching may go, from the athlete's tracks: an every-session track puts it only in the
 * warm-up or only in the finisher they chose, for about the minutes they chose; a track with its own days keeps it
 * to those days. Nothing else adds rehab or stretching work of its own.
 */
export function placementRules(tracks: RoutineTrack[]): string[] {
  const on = tracks.filter((t) => t?.enabled !== false);
  const own = (t: RoutineTrack) => t.scheduleMode === "dedicated_days";
  const addons = on.filter((t) => !own(t) || t.alsoEverySession);
  const prepAddons = addons.filter((t) => PREP_TYPES.includes(t.type));
  const prepDays = on.filter((t) => own(t) && !t.alsoEverySession && PREP_TYPES.includes(t.type));
  const rules: string[] = [];
  for (const t of addons) {
    const where = t.addonWhen === "finisher" ? "finisher" : "warmup";
    const mins = t.addonMinutes ?? 10;
    const size = `about ${mins} minutes, so ${Math.max(1, Math.round(mins / 4))} to ${Math.max(1, Math.ceil(mins / 3))} movements, each with "track": "${t.name}"`;
    if (t.type === "Session Warm-up") {
      const sessionTracks = on.filter((x) => own(x) && x.type !== "Session Warm-up");
      const skipped = t.warmupFor ? sessionTracks.filter((x) => !t.warmupFor!.includes(x.type)) : [];
      const kept = sessionTracks.filter((x) => !skipped.includes(x));
      if (skipped.length && !kept.length) {
        rules.push(`Track "${t.name}" (session warm-up) goes in NO session: the athlete turned it off for every kind of session. Use no movements with "track": "${t.name}".`);
        continue;
      }
      const where = skipped.length
        ? `the "warmup" section of the sessions of ${kept.map((x) => `"${x.name}"`).join(", ")} only. Sessions of ${skipped.map((x) => `"${x.name}"`).join(", ")} get NO session warm-up and no movements with "track": "${t.name}"`
        : `the "warmup" section of every session`;
      rules.push(`Track "${t.name}" is the SESSION WARM-UP: ${where}, ${size}. Build it for THAT day, not one warm-up for all: 1 pulse raiser (easy cardio such as a treadmill walk or jog, bike or rower is ONE set of 5 minutes, targetReps "5 min"; a skipping or jumping drill can be shorter), then mobility and activation for the joints and muscles the day's main lifts use (for example ankles, hips and glutes before squats; shoulders, upper back and rotator cuff before pressing). On a day that loads an injured joint, include 1 or 2 of that joint's rehab moves. In the notes of the day's first main lift, say to do 2 or 3 lighter ramp-up sets before the working sets.`);
      continue;
    }
    rules.push(own(t)
      ? `Track "${t.name}" has its own sessions${t.days?.length ? ` (${t.days.map((d) => WD[d]).join(", ")})` : ""}, AND goes in the "${where}" section of every OTHER track's session on the other weekdays: ${size}. Sessions of other tracks on its own weekdays don't get it.`
      : `Track "${t.name}" goes ONLY in the "${where}" section of every session: ${size}.`);
  }
  for (const t of prepDays) rules.push(`Track "${t.name}" has its own days${t.days?.length ? ` (${t.days.map((d) => WD[d]).join(", ")})` : ""}. Its rehab, mobility and stretching work goes on those days only, not on other days.`);
  const warm = prepAddons.some((t) => t.addonWhen !== "finisher");
  const fin = prepAddons.some((t) => t.addonWhen === "finisher");
  if (!fin) rules.push(`No rehab, mobility or stretching finisher on any day${prepDays.length ? ` except the days of ${prepDays.map((t) => `"${t.name}"`).join(", ")}` : ""}. The athlete did not ask for one.`);
  if (!warm) rules.push(prepAddons.length
    ? `No rehab or mobility warm-up drills: the athlete put that work at the end of the session. Start lifting days with lighter ramp-up sets of the first lift instead (say so in its notes).`
    : `At most 2 general warm-up drills per lifting day, and only when they prepare the day's main lifts.`);
  return rules;
}

export interface RoutineInput {
  age?: number;
  experienceLevel?: string;
  injuries?: InjuryInput[];
  equipment?: string[];
  goals?: string[];
  daysPerWeek?: number;
  splitStyles?: string[];
  splitProgressionMode?: string;
  trainingMethods?: string[];
  tracks?: RoutineTrack[];
  targetPhaseSplit?: string;
  extraInstructions?: string;
  /** Build, body measurements and limited movement from the body check and test days. */
  athleteNotes?: string[];
  /** Joints that need rehab work and the stages to cover, from planning/rehab.ts, e.g. "ankle (Right ankle, moderate): range, then strength, then control". */
  rehab?: string[];
  /** Build only these phases (indices into phasePlan); the others are context. Leave out for every phase. */
  buildPhases?: number[];
  /** Build one session of one phase only (a day rebuild). */
  onlyDay?: { phase: number; weekday: number; track?: string };
  /** Days already built, one line each: phase 1 when building later phases, the rest of the week for a day rebuild. */
  builtContext?: string[];
  /** Recent training, from training/trainingSummary.ts: sessions, missed days, joints, main lifts, test days. */
  trainingHistory?: string[];
  phasePlan?: { name: string; startWeek: number; endWeek: number; splitName?: string; focus?: string; light?: boolean; weeklySets?: { priority: number; main: number; maintain: number } }[];
  /** From the Profile's muscle focus (planning/coverage.ts), with muscle names in words. */
  muscleFocus?: { emphasis: string; priorities: string[]; stability: boolean; stabilityMuscles: string[]; optionalStabilityMuscles?: string[]; stabilityPriorities?: string[]; weeklySets: { priority: number; main: number; maintain: number } };
  trainingWeekdays?: number[];
  /** The week's sessions: a weekday and the own-days track it's for. Two tracks on one weekday are two sessions. */
  weeklySessions?: { weekday: number; track: string; away?: boolean }[];
  candidateExercises: CandidateExercise[];
  includeCoreStamina?: boolean;
  includeFlexibility?: boolean;
}

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Most movements the routine's catalogue lists: the whole library for a full gym fits under this. */
export const ROUTINE_CATALOGUE_MAX = 1200;

/** Catalogue sections in order, each with the block its movements usually go in. */
const FAMILIES: [string, string, string][] = [
  ["mobility", "Mobility drills", "Rehab & Mobility"], ["smr", "Foam rolling", "Rehab & Mobility"],
  ["squat", "Squat", "Compound"], ["lunge", "Lunge and single leg", "Compound"], ["hinge", "Hinge", "Compound"],
  ["h-push", "Horizontal push", "Compound"], ["v-push", "Vertical push", "Compound"], ["h-pull", "Horizontal pull", "Compound"],
  ["v-pull", "Vertical pull", "Compound"], ["olympic", "Olympic lifts", "Compound"], ["isolation", "Isolation", "Targeted Isolation"],
  ["core", "Core", "Core"], ["carry", "Carries", "Stamina & Cardio"], ["plyo", "Plyometrics and power", "Stamina & Cardio"],
  ["cardio", "Cardio", "Stamina & Cardio"], ["stretch", "Stretches", "Flexibility"],
];
const familyRank = (f?: string) => {
  const i = FAMILIES.findIndex(([k]) => k === f);
  return i < 0 ? FAMILIES.length : i;
};

/**
 * The catalogue in the order the AI sees it, numbered from 1: grouped by movement family, staples first, then by
 * main muscle and name. The AI answers with these numbers, and the client maps them back with the same order.
 */
export function routineCatalogue(list: CandidateExercise[]): CandidateExercise[] {
  return list.slice(0, ROUTINE_CATALOGUE_MAX).sort(
    (a, b) =>
      familyRank(a.family) - familyRank(b.family) ||
      Number(b.tier === "staple") - Number(a.tier === "staple") ||
      (a.primaryMuscles[0] ?? "").localeCompare(b.primaryMuscles[0] ?? "") ||
      a.name.localeCompare(b.name),
  );
}

/** "## Family (block)" headings, then "number | name | muscles | equipment | notes" lines. */
function catalogueText(list: CandidateExercise[]): string {
  let family: string | undefined = "\u0000";
  const lines: string[] = [];
  list.forEach((ex, i) => {
    if (ex.family !== family) {
      family = ex.family;
      const f = FAMILIES.find(([k]) => k === family);
      lines.push(f ? `## ${f[1]} (block: ${f[2]})` : `## Other`);
    }
    const marks = [ex.tier === "staple" ? "staple" : "", ex.measure === "time" ? "timed" : ""].filter(Boolean).join(", ");
    lines.push(`${i + 1} | ${ex.name} | ${(ex.targets?.length ? ex.targets : ex.primaryMuscles).join(", ")} | ${ex.equipment ?? "body only"}${marks ? ` | ${marks}` : ""}`);
  });
  return lines.join("\n");
}

const exercise = S.obj(
  {
    exerciseId: S.str("The exercise's number in the catalog, e.g. \"203\""),
    exerciseName: S.str("The exercise's name, exactly as in the catalog"),
    block: S.str("One of: Rehab & Mobility, Compound, Targeted Isolation, Core, Stamina & Cardio, Flexibility"),
    targetSets: S.int(),
    targetReps: S.str(),
    restSeconds: S.int(),
    transitionRestSeconds: S.int(),
    notes: S.str("Optional. At most 15 words, about the slot (tempo, effort, a cue), not this exact movement."),
    section: S.str("warmup, main or finisher"),
    track: S.str("Name of the track this exercise serves"),
  },
  ["exerciseId", "exerciseName", "block", "targetSets", "targetReps", "restSeconds", "transitionRestSeconds"],
);

const day = S.obj(
  {
    dayName: S.str("e.g., Day 1: Upper Strength & Prehab or Day 4: Stretching & PNF"),
    focus: S.str(),
    weekday: S.int("0 = Monday … 6 = Sunday"),
    track: S.str("The own-days track this session is for"),
    exercises: S.arr(exercise),
  },
  ["dayName", "focus", "weekday", "track", "exercises"],
);

const schema = S.obj(
  {
    quarterTitle: S.str(),
    routineSummary: S.str("2-sentence overview explaining how the quarter combines all active training tracks, rollout pacing, stretching/PNF, age, and injuries."),
    phases: S.arr(
      S.obj(
        {
          name: S.str(),
          startWeek: S.int(),
          endWeek: S.int(),
          splitName: S.str("Exact splitName from the planned phase above, without adding track names"),
          focus: S.str(),
          intensityGuidance: S.str(),
          setsDelta: S.int("0 for baseline, 1 for volume peak, -1 for deload"),
          restMultiplier: S.num("e.g. 1.0 baseline, 1.15 peak, 0.85 deload"),
          days: S.arr(day),
        },
        ["name", "startWeek", "endWeek", "splitName", "focus", "intensityGuidance", "setsDelta", "restMultiplier", "days"],
      ),
    ),
  },
  ["quarterTitle", "routineSummary", "phases"],
);

/** Rule 6: how much work each muscle gets in a week, from the athlete's muscle focus. */
export function focusText(f: RoutineInput["muscleFocus"]): string {
  const sets = f?.weeklySets ?? { priority: 10, main: 6, maintain: 4 };
  const lines = [`6. MUSCLES: count weekly sets per muscle (sets where it is the main target count in full, sets where it only helps count half).`];
  lines.push("These are approximate baseline strength-training goals, not minimums to force. Per-phase delivered targets above override the baseline; account for the app’s set adjustment once. Safety, recovery, available sessions and equipment take precedence; don't add work just to hit a number.");
  if (sets.main === 0) lines.push("No dedicated strength track: do not add lifting to meet muscle-volume targets.");
  else if (!f || (f.emphasis === "balanced" && !f.priorities.length)) {
    lines.push(`   - Balanced: about ${sets.main} sets a week for each main muscle (chest, upper back, lats, shoulders, arms, abs, glutes, quads, hamstrings, calves).`);
  } else {
    if (f.emphasis === "upper") lines.push(`   - Upper body first: more sets for chest, back, shoulders and arms. Lower body gets about ${sets.maintain} sets a week per muscle, as an approximate maintenance target.`);
    if (f.emphasis === "lower") lines.push(`   - Lower body first: more sets for glutes, quads, hamstrings and calves. Upper body gets about ${sets.maintain} sets a week per muscle, as an approximate maintenance target.`);
    if (f.priorities.length) lines.push(`   - Priority muscles, about ${sets.priority} sets a week each, using exercises that train them directly (see the muscles column): ${f.priorities.join(", ")}.`);
    lines.push(`   - Every other main muscle aims for about ${f.emphasis === "upper" || f.emphasis === "lower" ? sets.maintain : sets.main} sets a week.`);
  }
  if (f?.stabilityPriorities?.length && sets.main > 0) lines.push(`   - Targeted stabilisers: ${f.stabilityPriorities.join(", ")}. Use less volume than major muscle priorities, about ${sets.main} sets or fewer, reduced further in lighter phases. Avoid painful or contraindicated work.`);
  if (f?.stability && sets.main > 0) {
    lines.push(`   - Stability work: across the week, 2 to 3 sets each for ${f.stabilityMuscles.join(", ")}, using exercises that train them directly. Fit it in as one or two accessory exercises per lifting day, or inside an every-session warm-up track, without making sessions longer than about 10 minutes. Single-leg work (lunges, split squats, step-ups) also counts for the hip muscles.`);
    if (f.optionalStabilityMuscles?.length) lines.push(`   - Additional functional areas: ${f.optionalStabilityMuscles.join(", ")}. Pick a few matching the athlete’s goals and available time, rotating across phases. Do not force weekly targets for every area.`);
  }
  return lines.join("\n");
}

export function routinePrompt(input: RoutineInput): AiRequest {
  const {
    age = 30,
    experienceLevel = "Intermediate",
    injuries = [],
    equipment = [],
    goals = ["Hypertrophy"],
    daysPerWeek = 4,
    splitStyles = ["Upper / Lower", "Push / Pull / Legs"],
    splitProgressionMode = "gradual",
    trainingMethods = ["Traditional Straight Sets", "PNF Stretching (Contract-Relax)"],
    tracks = [],
    targetPhaseSplit = "",
    extraInstructions = "",
    athleteNotes = [],
    rehab = [],
    buildPhases,
    onlyDay,
    builtContext = [],
    trainingHistory = [],
    phasePlan = [],
    trainingWeekdays = [],
    weeklySessions = [],
    muscleFocus,
    candidateExercises,
    includeCoreStamina = true,
    includeFlexibility = true,
  } = input;

  const catalogue = routineCatalogue(candidateExercises);
  const placement = placementRules(tracks.length ? tracks : []);
  const activeInjuries = injuries.filter((i) => i.active);
  const enabledTracks = tracks.filter((t) => t?.enabled);
  const totalTrackDays = enabledTracks.filter((t) => t.scheduleMode === "dedicated_days").reduce((acc, t) => acc + (Number(t.daysPerWeek) || 1), 0);
  const effectiveDays = enabledTracks.length > 0 && totalTrackDays > 0 ? Math.max(2, Math.min(7, totalTrackDays)) : daysPerWeek;
  const allTrackSplits = enabledTracks.filter((t) => t.type === "Strength & Conditioning").flatMap((t) => t.splitStyles || []);
  const allTrackMethods = enabledTracks.flatMap((t) => t.trainingMethods || []);
  const selectedSplitsText = allTrackSplits.length ? Array.from(new Set(allTrackSplits)).join(", ") : splitStyles.length ? splitStyles.join(", ") : "Upper / Lower, Push / Pull / Legs";
  const selectedMethodsText = allTrackMethods.length ? Array.from(new Set(allTrackMethods)).join(", ") : trainingMethods.length ? trainingMethods.join(", ") : "Traditional Straight Sets";

  const tracksSummary = enabledTracks.length
    ? enabledTracks
        .map(
          (t) =>
            `- Track "${t.name}" (${t.type}): ${
              t.schedule ? t.schedule : t.scheduleMode === "dedicated_days" ? `${t.daysPerWeek} dedicated day(s)/week` : "Integrate as Daily Warm-Up / Cooldown / Finisher inside training days"
            } | Goals: ${(t.goals || []).join(", ")} | ${trackStyleText(t)} | Techniques: ${(t.trainingMethods || []).join(", ") || "Standard"}${t.notes ? ` | Notes: ${t.notes}` : ""}`,
        )
        .join("\n")
    : "Single combined track using athlete goals.";

  const plannedPhases = phasePlan.slice(0, 12);
  const weekdayList = trainingWeekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const progressionRule = plannedPhases.length
    ? `PHASES ARE ALREADY PLANNED by the athlete. Build a separate set of training days for EACH phase, in this order, so the split really changes from phase to phase:
${plannedPhases.map((ph, i) => `  ${i + 1}. "${ph.name}" weeks ${ph.startWeek}-${ph.endWeek}: ${ph.splitName ?? "split of your choice"}${ph.focus ? ` (${ph.focus})` : ""}${ph.light ? " — lighter phase: easier loads; the app subtracts one set per exercise at execution" : ""}${ph.weeklySets ? ` — approx. delivered weekly targets priority/main/other half: ${ph.weeklySets.priority}/${ph.weeklySets.main}/${ph.weeklySets.maintain}` : ""}`).join("\n")}
${sessionsText(weeklySessions, weekdayList)}`
    : splitProgressionMode === "gradual"
      ? `GRADUAL ROLLOUT MODE: Do NOT throw everything in at once. Start Phase 1 (Weeks 1-3) with the gentlest/most foundational of the selected splits (e.g. Full Body or Mobility/Upper-Lower), then gradually introduce the higher-volume or specialized splits (${selectedSplitsText}) across Phase 2 (Weeks 4-7) and Phase 3 (Weeks 8-10), and taper into Phase 4 (Weeks 11-12) Deload & Recovery. For the "days" array, build the ${targetPhaseSplit ? `split for "${targetPhaseSplit}"` : "Phase 1 foundation routine blending all active tracks"}.`
      : `IMMEDIATE ROLLOUT MODE: Apply all selected track splits (${selectedSplitsText}) right away from Week 1 across Phases 1-3 (with Phase 4 as Deload).`;

  const m = selectedMethodsText.toLowerCase();
  const pnfIncluded = m.includes("pnf");
  const stretchingTrack = enabledTracks.some((t) => t.type === "Stretching & Flexibility");
  const effectiveDaysFinal = weeklySessions.length || weekdayList.length || effectiveDays;

  const only = (buildPhases ?? []).filter((i) => plannedPhases[i]);
  const partial = plannedPhases.length > 0 && (!!onlyDay || (only.length > 0 && only.length < plannedPhases.length));
  const phaseRef = (i: number) => `"${plannedPhases[i].name}" (startWeek ${plannedPhases[i].startWeek}, endWeek ${plannedPhases[i].endWeek})`;
  const returnRule = onlyDay && plannedPhases[onlyDay.phase]
    ? `Return exactly 1 phase, ${phaseRef(onlyDay.phase)}, with exactly 1 day: "weekday": ${onlyDay.weekday} (${WD[onlyDay.weekday]})${onlyDay.track ? `, "track": "${onlyDay.track}"` : ""}. Only this one session is being rebuilt; the athlete keeps the rest of the week (listed under ALREADY BUILT).`
    : partial
      ? `Return ONLY ${only.length === 1 ? "this phase" : "these phases"}: ${only.map(phaseRef).join(", ")}, each with its own "days" for every weekly session. The other phases are listed for context only; they are built separately.`
      : "";
  const contextText = builtContext.length
    ? `\nALREADY BUILT (keep the plan consistent with these; ${onlyDay ? "don't clash with them: avoid the same main lifts and hard work on the same muscles the day before or after" : "carry the main lifts on into this phase and progress them, changing the split as planned"}):\n${builtContext.slice(0, 20).map((l) => `- ${l.slice(0, 300)}`).join("\n")}\n`
    : "";

  const prompt = `${partial ? "Build PART of" : "Design"} a full 12-week (1-quarter) periodized training program with ${effectiveDaysFinal} weekly training days combining ALL active Training Tracks below into one unified weekly routine.

ATHLETE PROFILE:
- Age: ${age} years old (factor joint recovery, warm-up thoroughness, and axial/plyometric load safety appropriate for age ${age})
- Experience Level: ${experienceLevel}
- Overall Goals: ${goals.length ? goals.join(", ") : "Hypertrophy"}
- Rollout Strategy: ${progressionRule}
- Available Equipment: ${equipment.length ? equipment.join(", ") : "Full Gym"}
- Active Injuries to STRICTLY avoid aggravating:
${activeInjuries.length ? activeInjuries.map((i) => `- ${i.area} (${i.severity}): ${i.notes}${i.details ? ` | In their words: ${i.details.slice(0, 600)}` : ""}`).join("\n") : "None"}${athleteNotes.length ? `\n- Body and movement (choose exercise variations that suit this build, and put mobility work for anything limited into the warm-ups): ${athleteNotes.slice(0, 12).map((n) => n.slice(0, 160)).join("; ")}` : ""}${extraInstructions.trim() ? `\n- Extra requests from the athlete for this rebuild: ${extraInstructions.trim().slice(0, 400)}` : ""}

${trainingHistory.length ? `RECENT TRAINING (their last 12 weeks in the app; plan the next 12 weeks from it: match the session count to what they managed, progress the lifts that moved, change what stalled, and go easier on what flared up):\n${trainingHistory.map((l) => `- ${l.slice(0, 900)}`).join("\n")}\n\n` : ""}ACTIVE TRAINING TRACKS TO COMBINE IN THE WEEK:
${tracksSummary}

TRAINING METHOD RULES:
${stretchingTrack ? "- Stretching: build stretching sessions from the catalog's stretches, mobility drills and foam rolling only (block: 'Flexibility' or 'Rehab & Mobility'), no yoga poses. Slow holds of 30-60s, 2-3 per area, with the athlete's tightest areas first." : ""}
${pnfIncluded ? "- PNF Stretching (Contract-Relax): For Flexibility / Rehab stretches, prescribe contract-relax protocol in targetReps/notes (e.g., targetReps: '2x (6s contract + 20s stretch)' and notes explaining isometric push then deep exhale stretch)." : ""}
${m.includes("eccentric") ? "- Slow Eccentric & Isometric: Add 3-1-1 tempo or 2s pause notes on key lifts for joint/tendon resilience." : ""}
${m.includes("superset") ? "- Supersets & Circuits: Pair complementary exercises (e.g. A1/A2 in notes) with shorter restSeconds (30-45s) between paired movements and normal transitionRestSeconds." : ""}
${m.includes("plyometric") ? "- Plyometrics & Power: Include explosive/power drills early after warm-up when fresh (respecting age & knee/back injuries)." : ""}
${m.includes("drop") ? "- Drop Sets & Finishers: Note a controlled drop set on the final set of safe isolation exercises." : ""}
${m.includes("hiit") ? "- HIIT & Zone 2 Cardio: Include Stamina & Cardio intervals or aerobic finishers with clear work:rest cues." : ""}

PROGRAM STRUCTURE REQUIREMENTS:
1. ${returnRule || (plannedPhases.length ? `Return exactly ${plannedPhases.length} phases, one per planned phase above and in the same order, each with its own "days".` : `Define 4 sequential phases covering Weeks 1 through 12 (startWeek/endWeek contiguous 1..12, e.g. 1-3, 4-7, 8-10, 11-12 deload). Include "splitName" for each phase and its own "days" showing how the split evolves.`)}
2. Allocate the ${effectiveDaysFinal} weekly days cleanly across the dedicated-day tracks (and weave daily_addon tracks into warm-ups or finishers). Name each day clearly with its track focus (e.g., "Day 1: Upper Strength & Prehab", "Day 4: Stretching & PNF", "Day 5: Stamina & Core").
3. Pick EVERY exercise from the Exercise Catalog below. Put its number in "exerciseId" and its exact name in "exerciseName". Never invent exercises. The catalog is already filtered for this athlete's equipment, level and injuries, and grouped by movement pattern. Build each session mostly from "staple" movements, and use the others for variety. Use each section's block for "block". For movements marked "timed", give "targetReps" as a time, e.g. "45s" or "10 min", never a rep count.
4. Order exercises in each day logically using "block":
   - Mark each exercise's "section": "warmup" for warm-up/mobility drills (including every-session warm-up tracks), "finisher" for end-of-session work (including every-session finisher tracks), "main" for everything else. Set "track" to the name of the track the exercise serves.
   - Next: Main Compound lifts (or Plyometrics/Power if selected), followed by Targeted Isolation lifts.
   ${includeCoreStamina ? "- Include Core or Stamina & Cardio work matching the active tracks." : ""}
   ${includeFlexibility || stretchingTrack ? "- Fill stretching days with stretches, mobility drills and foam rolling." : ""}
   PLACEMENT (the athlete chose these; follow them exactly, they overrule anything above):
${placement.map((r) => `   - ${r}`).join("\n")}
5. Set TWO distinct rest intervals in seconds for every exercise:
   - restSeconds: rest between sets of this exercise (e.g. 120-180s for heavy Compound, 60-90s for Targeted Isolation, 20-45s for Core/Stamina/Flexibility).
   - transitionRestSeconds: rest after finishing the last set before transitioning to the NEXT exercise.
${focusText(muscleFocus)}
7. WORK ACROSS TRACKS: plan the week as a whole, counting every track.
   - Count sets from every track (strength, cardio, rehab, stretching) when judging how much a muscle gets. Don't add a strength exercise for work another track already covers that week.
   - Never put the same exercise twice in one day (for example in the warm-up and again in the main part).
   - Don't train the same main muscles hard on back-to-back days. Keep hard intervals, jumps and sprints off the day before a heavy squat or deadlift day.
   - Rehab and stability work supports the lifts: put a muscle's stability work on a day it isn't already tired, or in the warm-up of the day it is trained.${rehab.length ? `
   - REHAB FOR HURT OR STIFF JOINTS: ${rehab.join("; ")}. The list has moves for each stage. Put them in the rehab track's sessions, and in the warm-up (a rehab warm-up or the session warm-up, where the athlete set one) on days that load that joint, 2 to 4 per session. Progress through the phases: range first, then strength, then balance and control; landing and hops only in later phases. Never load a joint past what its severity allows, and follow anything the athlete wrote about it.` : ""}
8. WEEKLY ROTATION: every exercise you place is a slot. The app swaps in a different movement of the same pattern (and the same muscle for isolation work and stretches) each week, so the athlete never repeats the same session two weeks running. So:
   - Choose each phase's exercises as its FIRST week. Don't vary exercises between days to create variety yourself; the rotation does that.
   - Put each day's main lifts first in its "main" section. The first two big compound lifts of a day become its main lifts.
   - Keep "notes" short (at most 15 words) and about the slot (tempo, effort, a cue), since the exact movement changes. Leave notes out when there is nothing to add.

${contextText}
EXERCISE CATALOG (${catalogue.length} movements; format: number | name | muscles it trains directly | equipment | staple and/or timed, under a heading per movement pattern):
${catalogueText(catalogue)}`;

  return {
    system: "You are an expert strength, conditioning, PNF stretching and mobility, and sports rehabilitation coach. Return valid structured JSON matching the schema, using the catalog number and exact name for every exercise.",
    contents: prompt,
    schema,
  };
}
