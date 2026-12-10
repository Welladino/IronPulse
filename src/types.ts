export type TabId = "workout" | "plan" | "dashboard" | "coach" | "gear";
export type PlanSubTab = "tracks" | "calendar" | "routine" | "library";

export type WeightUnit = "kg" | "lbs";

export type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";

export type FitnessGoal =
  | "Hypertrophy"
  | "Strength"
  | "Fat Loss"
  | "Stamina & Cardio"
  | "Flexibility & Mobility"
  | "Core Stability"
  | "Injury Rehab";

export type InjurySeverity = "Mild" | "Moderate" | "Severe";

export type JointComfort = "Pain-Free" | "Mild Tightness" | "Flared Up";

export type LiftingBlock =
  | "Rehab & Mobility"
  | "Compound"
  | "Targeted Isolation"
  | "Core"
  | "Stamina & Cardio"
  | "Flexibility"
  | "Yoga";

export type SplitStyle =
  | "Full Body"
  | "Upper / Lower"
  | "Push / Pull / Legs"
  | "Arnold Split"
  | "Body-Part (Bro) Split"
  | "Athletic Hybrid"
  | "Mobility & Rehab Focus";

export type SplitProgressionMode = "immediate" | "gradual";

export type TrainingMethod =
  | "Traditional Straight Sets"
  | "PNF Stretching (Contract-Relax)"
  | "Yoga Flow & Breathwork"
  | "Slow Eccentric & Isometric"
  | "Supersets & Circuits"
  | "Plyometrics & Power"
  | "Drop Sets & Finishers"
  | "HIIT & Zone 2 Cardio";

export type TrainingTrackType =
  | "Strength & Conditioning"
  | "Yoga & Flexibility"
  | "Stamina & Cardio"
  | "Injury Rehab & Mobility";

export type TrackScheduleMode = "dedicated_days" | "daily_addon";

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
  notes?: string;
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
}

export interface Injury {
  id: string;
  area: string;
  severity: InjurySeverity;
  notes: string;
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
}

export interface RoutineDay {
  id: string;
  dayName: string;
  focus: string;
  exercises: PlannedExercise[];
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
}

export interface LoggedSet {
  id: string;
  weight: number;
  reps: number;
  rpe?: number;
  completed: boolean;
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
  sets: LoggedSet[];
}

export interface ActiveSession {
  id: string;
  dayId: string | null;
  dayName: string;
  weekNumber?: number;
  phaseName?: string;
  startedAt: string;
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
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  name: string;
  age: number;
  experienceLevel: ExperienceLevel;
  unit: WeightUnit;
  goals: FitnessGoal[];
  equipment: EquipmentOption[];
  injuries: Injury[];
  quarterPlan: QuarterPlanConfig;
  routineDays: RoutineDay[];
  activeSession: ActiveSession | null;
  workoutHistory: LoggedWorkout[];
  chatHistory: ChatMessage[];
}

export interface AppStore {
  version: number;
  activeProfileId: string;
  profiles: UserProfile[];
  sheetSyncUrl?: string;
  autoSyncSheet?: boolean;
  lastSheetSyncAt?: string;
}

export interface SwapSubstitute {
  exerciseId: string;
  exerciseName: string;
  explanation: string;
}
