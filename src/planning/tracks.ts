/* Choices on the Plan pages: goals, equipment, experience, splits, methods, and the kinds of track with their styles. */
import { EquipmentOption, ExperienceLevel, FitnessGoal, SplitStyle, TrackStyle, TrainingMethod, TrainingTrack, TrainingTrackType } from "../types";

/* ---------- Options ---------- */

export const GOAL_OPTIONS: { value: FitnessGoal; label: string; hint: string }[] = [
  { value: "Hypertrophy", label: "Hypertrophy", hint: "Muscle size · 8–12 reps" },
  { value: "Strength", label: "Strength", hint: "Max force · heavy 3–6 reps" },
  { value: "Fat Loss", label: "Fat loss", hint: "Calorie burn · denser sessions" },
  { value: "Stamina & Cardio", label: "Stamina & cardio", hint: "Aerobic base & work capacity" },
  { value: "Flexibility & Mobility", label: "Mobility", hint: "Joint range & stretching" },
  { value: "Core Stability", label: "Core stability", hint: "Bracing & spine support" },
  { value: "Stabiliser work", label: "Stabiliser work", hint: "Small muscles that steady shoulders, hips & ankles" },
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
      trainingMethods: ["Slow Eccentric & Isometric"], notes: "",
    },
  },
  {
    type: "Stretching & Flexibility",
    label: "Stretching",
    blurb: "Stretches, PNF and mobility drills for range",
    defaults: {
      name: "Stretching", type: "Stretching & Flexibility", enabled: true, scheduleMode: "dedicated_days", daysPerWeek: 1,
      goals: ["Flexibility & Mobility"], splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["PNF Stretching (Contract-Relax)", "Slow Eccentric & Isometric"], notes: "",
    },
  },
  {
    type: "Session Warm-up",
    label: "Session warm-up",
    blurb: "A short warm-up built for each day's lifts",
    defaults: {
      name: "Session warm-up", type: "Session Warm-up", enabled: true, scheduleMode: "daily_addon", daysPerWeek: 1,
      goals: [], splitStyles: [], trainingMethods: [], addonWhen: "warmup", addonMinutes: 10, notes: "",
    },
  },
];

/** The methods that make sense for each kind of track. */
const METHODS_BY_TYPE: Record<TrainingTrackType, TrainingMethod[]> = {
  "Strength & Conditioning": ["Traditional Straight Sets", "Slow Eccentric & Isometric", "Supersets & Circuits", "Drop Sets & Finishers", "Plyometrics & Power"],
  "Stamina & Cardio": ["HIIT & Zone 2 Cardio", "Supersets & Circuits", "Plyometrics & Power"],
  "Stretching & Flexibility": ["PNF Stretching (Contract-Relax)", "Slow Eccentric & Isometric"],
  // Rehab strengthens the area (tempo, isometric holds, light progressive sets); PNF belongs to the Stretching track.
  "Injury Rehab & Mobility": ["Slow Eccentric & Isometric", "Traditional Straight Sets"],
  // The warm-up is built from the day's lifts; it has no methods of its own.
  "Session Warm-up": [],
};
export const methodOptionsFor = (type: TrainingTrackType) => METHOD_OPTIONS.filter((o) => METHODS_BY_TYPE[type].includes(o.value));

/** Style choices for cardio and stretching tracks. Strength picks splits; rehab has no style. */
const STYLE_OPTIONS: Partial<Record<TrainingTrackType, { value: TrackStyle; label: string; hint: string }[]>> = {
  "Stamina & Cardio": [
    { value: "Zone 2 base", label: "Zone 2 base", hint: "Steady, easy-paced aerobic work" },
    { value: "Intervals", label: "Intervals", hint: "Short hard efforts with rest" },
    { value: "Mixed cardio", label: "Mixed", hint: "Mostly steady, some intervals" },
    { value: "Circuits", label: "Circuits", hint: "Bodyweight and kettlebell rounds" },
  ],
  "Stretching & Flexibility": [
    { value: "Slow holds", label: "Slow holds", hint: "Long, relaxed stretches" },
    { value: "Mobility drills", label: "Mobility drills", hint: "Active range through the joints" },
    { value: "Mixed stretching", label: "Mixed", hint: "A bit of each" },
  ],
};
export const styleOptionsFor = (type: TrainingTrackType) => STYLE_OPTIONS[type] ?? [];
const DEFAULT_STYLE: Partial<Record<TrainingTrackType, TrackStyle[]>> = { "Stamina & Cardio": ["Mixed cardio"], "Stretching & Flexibility": ["Slow holds"] };

/** A track's methods, keeping only those that suit its type (older saves could pick any), or the type's defaults. */
export function methodsOf(t: TrainingTrack): TrainingMethod[] {
  const ok = t.trainingMethods.filter((m) => METHODS_BY_TYPE[t.type].includes(m));
  return ok.length ? ok : presetFor(t.type).defaults.trainingMethods.filter((m) => METHODS_BY_TYPE[t.type].includes(m));
}

/** A cardio or stretching track's styles, or the type's default; empty for strength and rehab. */
export function stylesOf(t: TrainingTrack): TrackStyle[] {
  const opts = styleOptionsFor(t.type).map((o) => o.value);
  const ok = (t.styles ?? []).filter((s) => opts.includes(s));
  return ok.length ? ok : DEFAULT_STYLE[t.type] ?? [];
}

export const presetFor = (type: TrainingTrackType) => TRACK_PRESETS.find((p) => p.type === type) ?? TRACK_PRESETS[0];
