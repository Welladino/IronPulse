import type { Muscle } from "./catalogue/muscles";
import type { MovementFamily, Measure, Joint } from "./catalogue/tags";

export type TabId = "workout" | "plan" | "guide" | "dashboard" | "coach";
/** The Plan page steps, in order. */
export type PlanSubTab = "you" | "tracks" | "routine" | "calendar";

export type WeightUnit = "kg" | "lbs";

export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";

export type FitnessGoal =
  | "Hypertrophy"
  | "Strength"
  | "Fat Loss"
  | "Stamina & Cardio"
  | "Flexibility & Mobility"
  | "Core Stability"
  | "Stabiliser work"
  | "Injury Rehab";

export type InjurySeverity = "Mild" | "Moderate" | "Severe";

export type JointComfort = "Pain-Free" | "Mild Tightness" | "Flared Up";

export type LiftingBlock =
  | "Rehab & Mobility"
  | "Compound"
  | "Targeted Isolation"
  | "Core"
  | "Stamina & Cardio"
  | "Flexibility";

export type SplitStyle =
  | "Full Body"
  | "Upper / Lower"
  | "Push / Pull / Legs"
  | "Arnold Split"
  | "Body-Part (Bro) Split"
  | "Athletic Hybrid"
  | "Mobility & Rehab Focus";

type SplitProgressionMode = "immediate" | "gradual";

export type TrainingMethod =
  | "Traditional Straight Sets"
  | "PNF Stretching (Contract-Relax)"
  | "Slow Eccentric & Isometric"
  | "Supersets & Circuits"
  | "Plyometrics & Power"
  | "Drop Sets & Finishers"
  | "HIIT & Zone 2 Cardio";

export type TrackStyle = "Zone 2 base" | "Intervals" | "Mixed cardio" | "Circuits" | "Slow holds" | "Mobility drills" | "Mixed stretching";

export type TrainingTrackType =
  | "Strength & Conditioning"
  | "Stretching & Flexibility"
  | "Stamina & Cardio"
  | "Injury Rehab & Mobility"
  /** A short warm-up in every session, built by the AI from that day's lifts. Never has its own days. */
  | "Session Warm-up";

type TrackScheduleMode = "dedicated_days" | "daily_addon";

export interface TrainingTrack {
  id: string;
  name: string;
  type: TrainingTrackType;
  enabled: boolean;
  scheduleMode: TrackScheduleMode;
  daysPerWeek: number;
  goals: FitnessGoal[];
  splitStyles: SplitStyle[];
  trainingMethods: TrainingMethod[];
  /** What a cardio or stretching track's sessions are built around (styleOptionsFor in planning/tracks.ts). Strength uses
   *  splitStyles; rehab has none, its body areas come from the injuries. */
  styles?: TrackStyle[];
  notes?: string;
  /** Weekdays this track trains on (0 = Monday … 6 = Sunday), for tracks with their own days. */
  days?: number[];
  /** For every-session tracks, and own-days tracks with alsoEverySession: before or after the main work, and for how long. */
  addonWhen?: "warmup" | "finisher";
  addonMinutes?: number;
  /** A cardio, stretching or rehab track with its own days that is also a warm-up or finisher in the other sessions (not on its own days). */
  alsoEverySession?: boolean;
  /** Which of its own days a cardio, stretching or rehab track does away from the gym: bodyweight, bands, running or skipping.
   *  The athlete chooses, lifting days included: a stretching session can be at home before bed. */
  awayDays?: number[];
  /** Session warm-up only: the kinds of session it goes before. Not set means every session. */
  warmupFor?: TrainingTrackType[];
}

export type EquipmentOption =
  | "Full Gym"
  | "Barbell"
  | "Dumbbells"
  | "Cables"
  | "Machines"
  | "Bodyweight"
  | "Kettlebells"
  | "Bands"
  | "EZ Curl Bar";

export interface ExerciseDBItem {
  id: string;
  name: string;
  force?: string | null;
  level: string;
  mechanic?: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
  /** Explicitly curated IronPulse metadata. Existing upstream exercises use the library heuristics. */
  training?: { direct: Muscle[]; indirect: Muscle[]; stabilisers: Muscle[]; family: MovementFamily; measure: Measure; joints: Joint[] };
}

export interface Injury {
  id: string;
  area: string;
  severity: InjurySeverity;
  notes: string;
  /** In the user's own words: what happened, when it hurts, any diagnosis. Helps the AI decide what to avoid. */
  details?: string;
  active: boolean;
}

export interface PlannedExercise {
  uid: string;
  exerciseId: string;
  exerciseName: string;
  block: LiftingBlock;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
  transitionRestSeconds: number;
  notes?: string;
  /** Added or swapped by hand; kept through an AI rebuild when asked. */
  byHand?: boolean;
  /** Set on a test day's movements: which test it is (see planning/testDays.ts). */
  testId?: string;
  /** Where it sits in the session, and which track it comes from. */
  section?: "warmup" | "main" | "finisher";
  track?: string;
  /** What this place in the session trains, so the weekly rotation can put a different movement here each week
   *  (planning/rotation.ts). Set on movements the AI picks; none on ones added by hand or test-day movements. */
  slot?: ExerciseSlot;
}

export interface ExerciseSlot {
  /** Movement family from catalogue/tags.ts, e.g. "squat" or "isolation". */
  family: string;
  muscle: string;
  /** A session's lead lift: rotates on the main-lift rules, not the accessory ones. */
  main?: boolean;
}

/** The weekly rotation: which movement fills each slot in each week (planning/rotation.ts). Compact: ids and names are
 *  listed once and weeks point into them. */
export interface Rotation {
  /** What it was built from; a change rebuilds it. */
  sig: string;
  /** The plan's startDate it was built for. */
  start?: string;
  ids: string[];
  names: string[];
  /** Week number → exercise uid → index into ids and names. */
  weeks: Record<string, Record<string, number>>;
  /** "week:uid" for slots that had to repeat a movement sooner than the rules allow. */
  repeats?: string[];
  /** "week:uid" for slots with no movement the user may do (e.g. a squat slot after a severe knee injury): they keep
   *  the planned movement, and the routine needs rebuilding. */
  blocked?: string[];
}

export interface RoutineDay {
  id: string;
  dayName: string;
  focus: string;
  exercises: PlannedExercise[];
  /** Weekday it lands on (0 = Monday … 6 = Sunday). */
  weekday?: number;
  /** The own-days track this session is for. Tracks that share a weekday get a session each. */
  track?: string;
}

export interface QuarterPhase {
  id: string;
  name: string;
  startWeek: number;
  endWeek: number;
  splitName?: string;
  focus: string;
  intensityGuidance: string;
  setsDelta: number; // e.g. 0, +1, -1 for deload
  restMultiplier: number; // e.g. 1.0, 1.25, 0.85
}

export interface QuarterPlanConfig {
  title: string;
  currentWeek: number; // 1..12
  summary?: string;
  splitStyles?: SplitStyle[];
  splitProgressionMode?: SplitProgressionMode;
  trainingMethods?: TrainingMethod[];
  tracks?: TrainingTrack[];
  phases: QuarterPhase[];
  /** Which Plan steps are finished, and whether the routine is out of date with the tracks. */
  setup?: PlanSetup;
  /** First day of week 1, as YYYY-MM-DD. */
  startDate?: string;
  /** Set by "Start a new 12 weeks" (YYYY-MM-DD): workouts before it belong to an earlier round and don't count as done. */
  startedAt?: string;
  /** Weekday (0 = Monday … 6 = Sunday) each routine day lands on, by day id. */
  dayWeekdays?: Record<string, number>;
  /** Weeks with their own routine from a week or month rebuild, by week number. */
  weekRoutines?: Record<string, RoutineDay[]>;
  /** How the 12 weeks progress; phases are generated from it. */
  progression?: Progression;
  /** Each phase's own days, by phase id. */
  phaseRoutines?: Record<string, RoutineDay[]>;
  /** One-week changes from "Can't train today": week number → day id → new weekday, or "skip". */
  weekMoves?: Record<string, Record<string, number | "skip">>;
  /** Test days, set on the Tracks page. Off unless turned on. */
  testing?: TestingPlan;
  /** A different movement in each slot each week, built from the phase days (planning/rotation.ts). */
  rotation?: Rotation;
}

/** Test days in the plan: when, whether they take a session's place, and what the AI planned for each. */
export interface TestingPlan {
  enabled: boolean;
  /** "phase": the first week of each phase. "monthly": weeks 1, 5 and 9. */
  when: "phase" | "monthly";
  /** Kept for old saves. Test days always go on a spare day now, and take a session's place only when every
   *  weekday has one (withTestDay in planning/testDays.ts). */
  mode: "add" | "replace";
  /** The AI's plan for each test week, by week number. A week without one uses a default focus. */
  days?: Record<string, TestDayPlan>;
  /** When the AI last planned them (ISO). */
  plannedAt?: string;
}

/** One test day: its focus (e.g. mobility, strength) and the tests, by id (see planning/testDays.ts). */
export interface TestDayPlan {
  focus: string;
  /** Why these tests, in a sentence. */
  why?: string;
  tests: string[];
}

export type ProgressionMode = "ease" | "same" | "block" | "switch" | "custom" | "ai";

/** One phase as the user sets it up: length in weeks, split, and whether it's a lighter phase. */
export interface PhaseDraft {
  name: string;
  weeks: number;
  split: string;
  light: boolean;
  focus?: string;
}

export interface Progression {
  mode: ProgressionMode;
  /** Phases for "custom", and the AI's answer for "ai". */
  phases?: PhaseDraft[];
  aiPrompt?: string;
  aiSummary?: string;
}

export interface PlanSetup {
  you?: boolean;
  tracks?: boolean;
  calendar?: boolean;
  routineStale?: boolean;
}

interface LoggedSet {
  id: string;
  weight: number;
  reps: number;
  rpe?: number;
  /** A timed set: how long it lasted. Its reps are 0. */
  seconds?: number;
  completed: boolean;
  /** An AI form check pasted back for this set. */
  form?: FormCheck;
}

/** What an AI said about a filmed set (read from GOOD / FIX / SAFETY / NEXT SET lines). */
export interface FormCheck {
  at: string;
  good?: string;
  fixes: string[];
  safety?: string;
  next?: string;
  /** The whole reply, when it wasn't in the expected format. */
  note?: string;
}

export interface SessionExercise {
  uid: string;
  exerciseId: string;
  exerciseName: string;
  block: LiftingBlock;
  primaryMuscles: string[];
  equipment: string | null;
  restSeconds: number;
  transitionRestSeconds: number;
  notes?: string;
  /** Logged in seconds rather than reps (planks, carries, stretches, cardio). */
  timed?: boolean;
  sets: LoggedSet[];
  /** On a test day: which test, and the result recorded instead of sets. */
  testId?: string;
  test?: TestResult;
}

export interface ActiveSession {
  id: string;
  dayId: string | null;
  dayName: string;
  weekNumber?: number;
  phaseName?: string;
  startedAt: string;
  /** Opened to look over and rearrange before training: the clock hasn't started (startClock in Workout/sessionEdits). */
  planning?: boolean;
  excludedEquipmentToday?: string[];
  exercises: SessionExercise[];
}

export interface LoggedWorkout {
  id: string;
  date: string; // ISO string
  dayName: string;
  weekNumber?: number;
  jointComfort?: JointComfort;
  durationMinutes: number;
  totalVolume: number;
  exercises: SessionExercise[];
  /** Logged with the Watch shortcut (apps-script/Code.gs, watchFinish_). */
  source?: "watch";
}

/** One movement of a planned session, as the Watch shortcut needs it. sets: [weight, reps, seconds]. */
export interface WatchPlanExercise {
  id: string;
  name: string;
  block: LiftingBlock;
  muscles: string[];
  equipment: string | null;
  rest: number;
  change: number;
  timed?: boolean;
  sets: [number, number, number][];
}

/** A session the Watch shortcut can start: one training day on one date. */
export interface WatchPlanSession {
  /** dayId:week */
  id: string;
  dayId: string;
  /** "D3" */
  key: string;
  name: string;
  week: number;
  /** YYYY-MM-DD, local */
  date: string;
  /** 0 = Monday */
  weekday: number;
  minutes: number;
  ex: WatchPlanExercise[];
}

/** What the app saves in the profile for the Watch shortcut: the sessions still to do this week and next. */
export interface WatchPlan {
  v: 1;
  sessions: WatchPlanSession[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}

/** A workout recorded by the Apple Watch, from an Apple Health export. */
export interface HealthWorkout {
  id: string;
  /** Readable type, e.g. "Strength training". */
  type: string;
  /** Local date-time as in the export, e.g. "2026-12-08T18:02:11+08:00". */
  start: string;
  end: string;
  minutes: number;
  kcal?: number;
  avgHr?: number;
  maxHr?: number;
  source?: string;
}

/** One day of recovery data from Apple Health. Dates are YYYY-MM-DD in the export's local time. */
export interface HealthDay {
  restingHr?: number;
  /** Heart rate variability (SDNN), ms. */
  hrv?: number;
  /** Minutes asleep the night before this date. */
  sleepMin?: number;
}

export interface HealthData {
  importedAt: string;
  fileName: string;
  /** First and last dates kept from the export. */
  from: string;
  to: string;
  workouts: HealthWorkout[];
  days: Record<string, HealthDay>;
}

export interface UserProfile {
  id: string;
  name: string;
  age: number;
  /** Empty until the person picks it on the Profile step. */
  experienceLevel?: ExperienceLevel;
  unit: WeightUnit;
  goals: FitnessGoal[];
  equipment: EquipmentOption[];
  injuries: Injury[];
  quarterPlan: QuarterPlanConfig;
  routineDays: RoutineDay[];
  activeSession: ActiveSession | null;
  workoutHistory: LoggedWorkout[];
  chatHistory: ChatMessage[];
  /** Imported from an Apple Health export. */
  health?: HealthData;
  /** Optional body measurements and build, from the Profile step. */
  body?: BodyProfile;
  /** Results of each test day, oldest first. */
  testDays?: TestDayRecord[];
  /** Movement checks done on their own from the Profile step (test days also check movement). */
  movement?: { date: string; results: Record<string, TestResult> };
  /** Which muscles get extra work, and whether to include stability work (planning/coverage.ts). */
  muscleFocus?: MuscleFocus;
  /** The Watch shortcut is on: keep watchPlan up to date (training/watchPlan.ts). */
  watchShortcut?: boolean;
  /** The next sessions for the Watch shortcut, read by the user's script. */
  watchPlan?: WatchPlan;
}

/** balanced: every area alike. upper / lower: more work for that half. custom: only the muscles picked. */
export type MuscleEmphasis = "balanced" | "upper" | "lower" | "custom";

export interface MuscleFocus {
  emphasis: MuscleEmphasis;
  /** Muscles to give extra work, by id from catalogue/muscles.ts (e.g. "glute-med", "rotator-cuff"). */
  muscles: string[];
  /** A little work each week for the small muscles that steady the joints. Follows the "Stabiliser work" goal (focusOf). */
  stability: boolean;
}

/* ---------- Body check ---------- */

export type BodySex = "male" | "female";
export type Lever = "short" | "average" | "long";

/** One measurement day. Weight in kg, lengths in cm, whatever units the person sees. */
export interface BodyEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  weightKg?: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
}

export interface BodyProfile {
  heightCm?: number;
  /** Picks the body-fat formula. */
  sex?: BodySex;
  entries: BodyEntry[];
  /** Limb lengths compared with the torso: they change which lifts suit you. */
  build?: { thighs?: Lever; arms?: Lever; torso?: Lever };
}

/* ---------- Test days ---------- */

/** What was entered for one test. Which fields are used depends on the test. */
export interface TestResult {
  /** Single number: reps, seconds, cm. */
  value?: number;
  left?: number;
  right?: number;
  /** Pass or fail checks; for sided checks, per side. */
  pass?: boolean;
  passLeft?: boolean;
  passRight?: boolean;
  /** Strength tests: one hard set. Weight is in the profile's unit. */
  weight?: number;
  reps?: number;
  /** The version done, when it isn't the first one listed (e.g. "Trap-bar deadlift"). Only the same version is compared. */
  variant?: string;
}

export interface TestDayRecord {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  week: number;
  results: Record<string, TestResult>;
}

export interface AppStore {
  version: number;
  activeProfileId: string;
  profiles: UserProfile[];
  autoSyncSheet?: boolean;
  lastSheetSyncAt?: string;
  /** The IronPulse sheet this device syncs with. */
  sheet?: { id: string; name: string };
  /** Set when this device has changes the sheet hasn't seen yet. */
  dirtyAt?: string;
}

export interface SwapSubstitute {
  exerciseId: string;
  exerciseName: string;
  explanation: string;
}
