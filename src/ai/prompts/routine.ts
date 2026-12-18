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
  notes?: string;
  schedule?: string;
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
  /** Build, appetite, body measurements and limited movement from the body check and test days. */
  athleteNotes?: string[];
  /** Recent training, from lib/trainingSummary.ts: sessions, missed days, joints, main lifts, test days. */
  trainingHistory?: string[];
  phasePlan?: { name: string; startWeek: number; endWeek: number; splitName?: string; focus?: string; light?: boolean }[];
  trainingWeekdays?: number[];
  candidateExercises: CandidateExercise[];
  includeRehabWarmup?: boolean;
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
  ["cardio", "Cardio", "Stamina & Cardio"], ["stretch", "Stretches", "Flexibility"], ["yoga", "Yoga poses", "Yoga"],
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
    lines.push(`${i + 1} | ${ex.name} | ${ex.primaryMuscles.join(",")} | ${ex.equipment ?? "body only"}${marks ? ` | ${marks}` : ""}`);
  });
  return lines.join("\n");
}

const exercise = S.obj(
  {
    exerciseId: S.str("The exercise's number in the catalog, e.g. \"203\""),
    exerciseName: S.str("The exercise's name, exactly as in the catalog"),
    block: S.str("One of: Rehab & Mobility, Compound, Targeted Isolation, Core, Stamina & Cardio, Flexibility, Yoga"),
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
    dayName: S.str("e.g., Day 1: Upper Strength & Prehab or Day 4: Yoga & PNF Flow"),
    focus: S.str(),
    weekday: S.int("0 = Monday … 6 = Sunday"),
    exercises: S.arr(exercise),
  },
  ["dayName", "focus", "exercises"],
);

const schema = S.obj(
  {
    quarterTitle: S.str(),
    routineSummary: S.str("2-sentence overview explaining how the quarter combines all active training tracks, rollout pacing, yoga/PNF, age, and injuries."),
    phases: S.arr(
      S.obj(
        {
          name: S.str(),
          startWeek: S.int(),
          endWeek: S.int(),
          splitName: S.str("Split style active in this phase, e.g., Full Body + Yoga or Push / Pull / Legs + Stamina"),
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
    trainingHistory = [],
    phasePlan = [],
    trainingWeekdays = [],
    candidateExercises,
    includeRehabWarmup = true,
    includeCoreStamina = true,
    includeFlexibility = true,
  } = input;

  const catalogue = routineCatalogue(candidateExercises);
  const activeInjuries = injuries.filter((i) => i.active);
  const enabledTracks = tracks.filter((t) => t?.enabled);
  const totalTrackDays = enabledTracks.filter((t) => t.scheduleMode === "dedicated_days").reduce((acc, t) => acc + (Number(t.daysPerWeek) || 1), 0);
  const effectiveDays = enabledTracks.length > 0 && totalTrackDays > 0 ? Math.max(2, Math.min(7, totalTrackDays)) : daysPerWeek;
  const allTrackSplits = enabledTracks.flatMap((t) => t.splitStyles || []);
  const allTrackMethods = enabledTracks.flatMap((t) => t.trainingMethods || []);
  const selectedSplitsText = allTrackSplits.length ? Array.from(new Set(allTrackSplits)).join(", ") : splitStyles.length ? splitStyles.join(", ") : "Upper / Lower, Push / Pull / Legs";
  const selectedMethodsText = allTrackMethods.length ? Array.from(new Set(allTrackMethods)).join(", ") : trainingMethods.length ? trainingMethods.join(", ") : "Traditional Straight Sets";

  const tracksSummary = enabledTracks.length
    ? enabledTracks
        .map(
          (t) =>
            `- Track "${t.name}" (${t.type}): ${
              t.schedule ? t.schedule : t.scheduleMode === "dedicated_days" ? `${t.daysPerWeek} dedicated day(s)/week` : "Integrate as Daily Warm-Up / Cooldown / Finisher inside training days"
            } | Goals: ${(t.goals || []).join(", ")} | Splits: ${(t.splitStyles || []).join(", ") || "N/A"} | Techniques: ${(t.trainingMethods || []).join(", ") || "Standard"}${t.notes ? ` | Notes: ${t.notes}` : ""}`,
        )
        .join("\n")
    : "Single combined track using athlete goals.";

  const plannedPhases = phasePlan.slice(0, 8);
  const weekdayList = trainingWeekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const progressionRule = plannedPhases.length
    ? `PHASES ARE ALREADY PLANNED by the athlete. Build a separate set of training days for EACH phase, in this order, so the split really changes from phase to phase:
${plannedPhases.map((ph, i) => `  ${i + 1}. "${ph.name}" weeks ${ph.startWeek}-${ph.endWeek}: ${ph.splitName ?? "split of your choice"}${ph.focus ? ` (${ph.focus})` : ""}${ph.light ? " — lighter phase: fewer sets, easier loads" : ""}`).join("\n")}
Training weekdays: ${weekdayList.length ? weekdayList.map((d) => WD[d]).join(", ") : "spread evenly"}. Give every day a "weekday" (0 = Mon … 6 = Sun) from that list, matching the track that owns that day. Avoid training the same muscles on back-to-back days.`
    : splitProgressionMode === "gradual"
      ? `GRADUAL ROLLOUT MODE: Do NOT throw everything in at once. Start Phase 1 (Weeks 1-3) with the gentlest/most foundational of the selected splits (e.g. Full Body or Mobility/Upper-Lower), then gradually introduce the higher-volume or specialized splits (${selectedSplitsText}) across Phase 2 (Weeks 4-7) and Phase 3 (Weeks 8-10), and taper into Phase 4 (Weeks 11-12) Deload & Recovery. For the "days" array, build the ${targetPhaseSplit ? `split for "${targetPhaseSplit}"` : "Phase 1 foundation routine blending all active tracks"}.`
      : `IMMEDIATE ROLLOUT MODE: Apply all selected track splits (${selectedSplitsText}) right away from Week 1 across Phases 1-3 (with Phase 4 as Deload).`;

  const m = selectedMethodsText.toLowerCase();
  const pnfIncluded = m.includes("pnf");
  const yogaIncluded = m.includes("yoga") || enabledTracks.some((t) => (t.type || "").toLowerCase().includes("yoga"));
  const effectiveDaysFinal = weekdayList.length || effectiveDays;

  const prompt = `Design a full 12-week (1-quarter) periodized training program with ${effectiveDaysFinal} weekly training days combining ALL active Training Tracks below into one unified weekly routine.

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
${yogaIncluded ? "- Yoga & Mobility: Use real Yoga poses (block: 'Yoga', category: 'yoga') from the catalog on Yoga/Flexibility days or cooldowns with breath-hold targets (e.g. '45s / 5 breaths')." : ""}
${pnfIncluded ? "- PNF Stretching (Contract-Relax): For Flexibility / Rehab stretches, prescribe contract-relax protocol in targetReps/notes (e.g., targetReps: '2x (6s contract + 20s stretch)' and notes explaining isometric push then deep exhale stretch)." : ""}
${m.includes("eccentric") ? "- Slow Eccentric & Isometric: Add 3-1-1 tempo or 2s pause notes on key lifts for joint/tendon resilience." : ""}
${m.includes("superset") ? "- Supersets & Circuits: Pair complementary exercises (e.g. A1/A2 in notes) with shorter restSeconds (30-45s) between paired movements and normal transitionRestSeconds." : ""}
${m.includes("plyometric") ? "- Plyometrics & Power: Include explosive/power drills early after warm-up when fresh (respecting age & knee/back injuries)." : ""}
${m.includes("drop") ? "- Drop Sets & Finishers: Note a controlled drop set on the final set of safe isolation exercises." : ""}
${m.includes("hiit") ? "- HIIT & Zone 2 Cardio: Include Stamina & Cardio intervals or aerobic finishers with clear work:rest cues." : ""}

PROGRAM STRUCTURE REQUIREMENTS:
1. ${plannedPhases.length ? `Return exactly ${plannedPhases.length} phases, one per planned phase above and in the same order, each with its own "days".` : `Define 4 sequential phases covering Weeks 1 through 12 (startWeek/endWeek contiguous 1..12, e.g. 1-3, 4-7, 8-10, 11-12 deload). Include "splitName" for each phase and its own "days" showing how the split evolves.`}
2. Allocate the ${effectiveDaysFinal} weekly days cleanly across the dedicated-day tracks (and weave daily_addon tracks into warm-ups or finishers). Name each day clearly with its track focus (e.g., "Day 1: Upper Strength & Prehab", "Day 4: Yoga & PNF Mobility", "Day 5: Stamina & Core").
3. Pick EVERY exercise from the Exercise Catalog below. Put its number in "exerciseId" and its exact name in "exerciseName". Never invent exercises. The catalog is already filtered for this athlete's equipment, level and injuries, and grouped by movement pattern. Build each session mostly from "staple" movements, and use the others for variety. Use each section's block for "block". For movements marked "timed", give "targetReps" as a time, e.g. "45s" or "10 min", never a rep count.
4. Order exercises in each day logically using "block":
   ${includeRehabWarmup ? "- Start with 1 Rehab & Mobility drill (especially for active injuries or age-appropriate joint prep)." : ""}
   - Mark each exercise's "section": "warmup" for warm-up/mobility drills (including every-session warm-up tracks), "finisher" for end-of-session work (including every-session finisher tracks), "main" for everything else. Set "track" to the name of the track the exercise serves.
   - Next: Main Compound lifts (or Plyometrics/Power if selected), followed by Targeted Isolation lifts.
   ${includeCoreStamina ? "- Include Core or Stamina & Cardio work matching the active tracks." : ""}
   ${includeFlexibility || yogaIncluded ? "- End lifting days with Flexibility/PNF or populate Yoga days with Yoga poses." : ""}
5. Set TWO distinct rest intervals in seconds for every exercise:
   - restSeconds: rest between sets of this exercise (e.g. 120-180s for heavy Compound, 60-90s for Targeted Isolation, 20-45s for Core/Stamina/Flexibility/Yoga).
   - transitionRestSeconds: rest after finishing the last set before transitioning to the NEXT exercise.
6. WEEKLY ROTATION: every exercise you place is a slot. The app swaps in a different movement of the same pattern (and the same muscle for isolation work and stretches) each week, so the athlete never repeats the same session two weeks running. So:
   - Choose each phase's exercises as its FIRST week. Don't vary exercises between days to create variety yourself; the rotation does that.
   - Put each day's main lifts first in its "main" section. The first two big compound lifts of a day become its main lifts.
   - Keep "notes" short (at most 15 words) and about the slot (tempo, effort, a cue), since the exact movement changes. Leave notes out when there is nothing to add.

EXERCISE CATALOG (${catalogue.length} movements; format: number | name | primaryMuscles | equipment | staple and/or timed, under a heading per movement pattern):
${catalogueText(catalogue)}`;

  return {
    system: "You are an expert strength, conditioning, yoga, PNF mobility, and sports rehabilitation coach. Return valid structured JSON matching the schema, using the catalog number and exact name for every exercise.",
    contents: prompt,
    schema,
  };
}
