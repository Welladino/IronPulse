import {
  AppStore,
  ExerciseDBItem,
  FitnessGoal,
  LoggedWorkout,
  QuarterPhase,
  QuarterPlanConfig,
  RoutineDay,
  TrainingTrack,
  UserProfile,
} from "../types";
import { classifyExerciseBlock, getDefaultRestForBlock } from "./exerciseDb";

const STORE_KEY = "ironpulse_app_store_v1";

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function createDefaultQuarterPhases(): QuarterPhase[] {
  return [
    {
      id: "phase_1",
      name: "Phase 1 · Foundation & Rehab",
      startWeek: 1,
      endWeek: 3,
      splitName: "Full Body + Rehab Base",
      focus: "Form mastery, joint prep, and aerobic base",
      intensityGuidance: "RPE 6.5–7.5 · Controlled tempo",
      setsDelta: 0,
      restMultiplier: 1.0,
    },
    {
      id: "phase_2",
      name: "Phase 2 · Volume Accumulation",
      startWeek: 4,
      endWeek: 7,
      splitName: "Upper / Lower Split",
      focus: "Build work capacity, muscle volume, and core stability",
      intensityGuidance: "RPE 7.5–8.5 · +1 working set on primary lifts",
      setsDelta: 1,
      restMultiplier: 1.0,
    },
    {
      id: "phase_3",
      name: "Phase 3 · Peak Intensity",
      startWeek: 8,
      endWeek: 10,
      splitName: "Push / Pull / Legs",
      focus: "Heavier loads, progressive overload, peak conditioning",
      intensityGuidance: "RPE 8.5–9 · Longer compound rest",
      setsDelta: 1,
      restMultiplier: 1.15,
    },
    {
      id: "phase_4",
      name: "Phase 4 · Deload & Reassess",
      startWeek: 11,
      endWeek: 12,
      splitName: "Recovery & PNF Mobility",
      focus: "Active recovery, PNF flexibility, and PR re-testing",
      intensityGuidance: "RPE 6–7 · Reduced sets, crisp speed",
      setsDelta: -1,
      restMultiplier: 0.9,
    },
  ];
}

export function getPhaseForWeek(
  quarterPlan: QuarterPlanConfig,
  weekNum: number
): QuarterPhase {
  return (
    quarterPlan.phases.find(
      (p) => weekNum >= p.startWeek && weekNum <= p.endWeek
    ) ?? quarterPlan.phases[0]
  );
}

export function createDefaultTrainingTracks(
  goals: FitnessGoal[] = ["Hypertrophy", "Strength", "Core Stability"]
): TrainingTrack[] {
  const hasStrength = goals.includes("Strength") || goals.includes("Hypertrophy");
  const hasStamina = goals.includes("Stamina & Cardio") || goals.includes("Fat Loss");
  const hasFlex = goals.includes("Flexibility & Mobility");
  const hasRehab = goals.includes("Injury Rehab");

  return [
    {
      id: "track_strength",
      name: "Strength & Conditioning",
      type: "Strength & Conditioning",
      enabled: true,
      scheduleMode: "dedicated_days",
      daysPerWeek: hasStrength ? 3 : 2,
      goals: goals.filter((g) => g === "Strength" || g === "Hypertrophy" || g === "Core Stability").length
        ? goals.filter((g) => g === "Strength" || g === "Hypertrophy" || g === "Core Stability")
        : ["Hypertrophy", "Core Stability"],
      splitStyles: ["Full Body", "Upper / Lower", "Push / Pull / Legs"],
      trainingMethods: ["Traditional Straight Sets", "Slow Eccentric & Isometric"],
      notes: "Compound lifts first, then targeted hypertrophy & core bracing",
    },
    {
      id: "track_yoga_flex",
      name: "Yoga, PNF & Stretching",
      type: "Yoga & Flexibility",
      enabled: true,
      scheduleMode: hasFlex ? "dedicated_days" : "daily_addon",
      daysPerWeek: 2,
      goals: ["Flexibility & Mobility"],
      splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["PNF Stretching (Contract-Relax)", "Yoga Flow & Breathwork"],
      notes: "Hip/shoulder openers, yoga flow, and 6s contract / 20s relax PNF",
    },
    {
      id: "track_stamina",
      name: "Stamina & Cardio",
      type: "Stamina & Cardio",
      enabled: true,
      scheduleMode: hasStamina ? "dedicated_days" : "daily_addon",
      daysPerWeek: 1,
      goals: ["Stamina & Cardio", "Fat Loss"],
      splitStyles: ["Athletic Hybrid"],
      trainingMethods: ["HIIT & Zone 2 Cardio", "Supersets & Circuits"],
      notes: "Conditioning circuits and aerobic capacity intervals",
    },
    {
      id: "track_rehab",
      name: "Injury Rehab & Prehab",
      type: "Injury Rehab & Mobility",
      enabled: true,
      scheduleMode: "daily_addon",
      daysPerWeek: 1,
      goals: ["Injury Rehab"],
      splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["Slow Eccentric & Isometric", "PNF Stretching (Contract-Relax)"],
      notes: "Joint prep & stability drills before main lifts",
    },
  ];
}

function createDefaultStrengthProfile(): UserProfile {
  return {
    id: "profile_strength",
    name: "Strength & Hypertrophy",
    age: 30,
    weightKg: 74,
    heightCm: 176,
    biologicalSex: "male",
    dietaryPreference: "High-Protein",
    experienceLevel: "Intermediate",
    unit: "kg",
    goals: ["Hypertrophy", "Strength", "Core Stability"],
    equipment: ["Full Gym"],
    injuries: [
      {
        id: "inj_default_1",
        area: "Left Shoulder",
        severity: "Mild",
        notes: "Mild impingement — avoid heavy overhead barbell pressing",
        active: false,
      },
    ],
    quarterPlan: {
      title: "12-Week Strength, Core & Mobility Quarter",
      currentWeek: 1,
      phases: createDefaultQuarterPhases(),
    },
    routineDays: [
      {
        id: "day_push",
        dayName: "Day 1: Push & Core",
        focus: "Chest, Shoulders, Triceps & Bracing",
        exercises: [
          {
            uid: uid("px"),
            exerciseId: "Barbell_Bench_Press_-_Medium_Grip",
            exerciseName: "Barbell Bench Press - Medium Grip",
            block: "Compound",
            targetSets: 4,
            targetReps: "8-10",
            restSeconds: 120,
            transitionRestSeconds: 120,
            notes: "Controlled 2s eccentric",
          },
          {
            uid: uid("px"),
            exerciseId: "Incline_Dumbbell_Press",
            exerciseName: "Incline Dumbbell Press",
            block: "Compound",
            targetSets: 3,
            targetReps: "10-12",
            restSeconds: 90,
            transitionRestSeconds: 105,
          },
          {
            uid: uid("px"),
            exerciseId: "Side_Lateral_Raise",
            exerciseName: "Side Lateral Raise",
            block: "Targeted Isolation",
            targetSets: 3,
            targetReps: "12-15",
            restSeconds: 60,
            transitionRestSeconds: 75,
          },
          {
            uid: uid("px"),
            exerciseId: "Triceps_Pushdown",
            exerciseName: "Triceps Pushdown",
            block: "Targeted Isolation",
            targetSets: 3,
            targetReps: "12-15",
            restSeconds: 60,
            transitionRestSeconds: 60,
          },
          {
            uid: uid("px"),
            exerciseId: "Plank",
            exerciseName: "Plank",
            block: "Core",
            targetSets: 3,
            targetReps: "45s",
            restSeconds: 45,
            transitionRestSeconds: 45,
          },
        ],
      },
      {
        id: "day_pull",
        dayName: "Day 2: Pull & Mobility",
        focus: "Back, Rear Delts, Biceps & Thoracic Mobility",
        exercises: [
          {
            uid: uid("px"),
            exerciseId: "Wide-Grip_Lat_Pulldown",
            exerciseName: "Wide-Grip Lat Pulldown",
            block: "Compound",
            targetSets: 4,
            targetReps: "8-12",
            restSeconds: 90,
            transitionRestSeconds: 120,
          },
          {
            uid: uid("px"),
            exerciseId: "Seated_Cable_Rows",
            exerciseName: "Seated Cable Rows",
            block: "Compound",
            targetSets: 3,
            targetReps: "10-12",
            restSeconds: 90,
            transitionRestSeconds: 90,
          },
          {
            uid: uid("px"),
            exerciseId: "Face_Pull",
            exerciseName: "Face Pull",
            block: "Targeted Isolation",
            targetSets: 3,
            targetReps: "15",
            restSeconds: 60,
            transitionRestSeconds: 75,
          },
          {
            uid: uid("px"),
            exerciseId: "Dumbbell_Bicep_Curl",
            exerciseName: "Dumbbell Bicep Curl",
            block: "Targeted Isolation",
            targetSets: 3,
            targetReps: "10-12",
            restSeconds: 60,
            transitionRestSeconds: 60,
          },
        ],
      },
      {
        id: "day_legs",
        dayName: "Day 3: Legs & Stamina",
        focus: "Quads, Hamstrings & Conditioning",
        exercises: [
          {
            uid: uid("px"),
            exerciseId: "Barbell_Full_Squat",
            exerciseName: "Barbell Full Squat",
            block: "Compound",
            targetSets: 4,
            targetReps: "6-8",
            restSeconds: 150,
            transitionRestSeconds: 150,
          },
          {
            uid: uid("px"),
            exerciseId: "Romanian_Deadlift",
            exerciseName: "Romanian Deadlift",
            block: "Compound",
            targetSets: 3,
            targetReps: "8-10",
            restSeconds: 120,
            transitionRestSeconds: 120,
          },
          {
            uid: uid("px"),
            exerciseId: "Leg_Press",
            exerciseName: "Leg Press",
            block: "Compound",
            targetSets: 3,
            targetReps: "10-12",
            restSeconds: 90,
            transitionRestSeconds: 90,
          },
          {
            uid: uid("px"),
            exerciseId: "Seated_Leg_Curl",
            exerciseName: "Seated Leg Curl",
            block: "Targeted Isolation",
            targetSets: 3,
            targetReps: "12-15",
            restSeconds: 60,
            transitionRestSeconds: 60,
          },
        ],
      },
    ],
    activeSession: null,
    workoutHistory: [],
    chatHistory: [],
  };
}

function createDefaultRehabStaminaProfile(): UserProfile {
  return {
    id: "profile_rehab_stamina",
    name: "Fat Loss, Rehab & Stamina",
    age: 35,
    weightKg: 70,
    heightCm: 170,
    biologicalSex: "neutral",
    dietaryPreference: "Balanced",
    experienceLevel: "Beginner",
    unit: "kg",
    goals: ["Fat Loss", "Stamina & Cardio", "Flexibility & Mobility", "Injury Rehab"],
    equipment: ["Dumbbells", "Bodyweight", "Bands"],
    injuries: [],
    quarterPlan: {
      title: "12-Week Conditioning & Joint Resilience",
      currentWeek: 1,
      phases: createDefaultQuarterPhases(),
    },
    routineDays: [
      {
        id: "day_rehab_fb",
        dayName: "Day 1: Conditioning & Core",
        focus: "Full-Body Dumbbell Circuit & Mobility",
        exercises: [
          {
            uid: uid("px"),
            exerciseId: "Goblet_Squat",
            exerciseName: "Goblet Squat",
            block: "Compound",
            targetSets: 3,
            targetReps: "12",
            restSeconds: 75,
            transitionRestSeconds: 90,
          },
          {
            uid: uid("px"),
            exerciseId: "Dumbbell_Bench_Press",
            exerciseName: "Dumbbell Bench Press",
            block: "Compound",
            targetSets: 3,
            targetReps: "10-12",
            restSeconds: 75,
            transitionRestSeconds: 90,
          },
          {
            uid: uid("px"),
            exerciseId: "One-Arm_Dumbbell_Row",
            exerciseName: "One-Arm Dumbbell Row",
            block: "Compound",
            targetSets: 3,
            targetReps: "10-12",
            restSeconds: 60,
            transitionRestSeconds: 60,
          },
        ],
      },
    ],
    activeSession: null,
    workoutHistory: [],
    chatHistory: [],
  };
}

export function createBlankProfile(
  name: string,
  age = 30,
  goals: FitnessGoal[] = ["Hypertrophy"]
): UserProfile {
  return {
    id: uid("profile"),
    name: name.trim() || "New Training Profile",
    age: Math.max(13, Math.min(95, age || 30)),
    weightKg: 72,
    heightCm: 174,
    biologicalSex: "neutral",
    dietaryPreference: "Balanced",
    experienceLevel: "Intermediate",
    unit: "kg",
    goals: goals.length ? goals : ["Hypertrophy"],
    equipment: ["Full Gym"],
    injuries: [],
    quarterPlan: {
      title: "12-Week Training Quarter",
      currentWeek: 1,
      splitStyles: ["Full Body", "Upper / Lower"],
      splitProgressionMode: "gradual",
      trainingMethods: ["Traditional Straight Sets", "PNF Stretching (Contract-Relax)"],
      tracks: createDefaultTrainingTracks(goals),
      phases: createDefaultQuarterPhases(),
    },
    routineDays: [],
    activeSession: null,
    workoutHistory: [],
    chatHistory: [],
    foodLogs: [],
    savedDietPlan: null,
  };
}

export function normalizeProfile(raw: Partial<UserProfile> & { goal?: FitnessGoal }): UserProfile {
  const base = createDefaultStrengthProfile();
  const goals: FitnessGoal[] = Array.isArray(raw.goals) && raw.goals.length > 0
    ? raw.goals
    : raw.goal
    ? [raw.goal]
    : ["Hypertrophy"];

  const defaultTracks = createDefaultTrainingTracks(goals);

  const quarterPlan: QuarterPlanConfig = raw.quarterPlan?.phases?.length
    ? {
        title: raw.quarterPlan.title || "12-Week Training Quarter",
        currentWeek: Math.max(1, Math.min(12, raw.quarterPlan.currentWeek || 1)),
        summary: raw.quarterPlan.summary,
        splitStyles:
          Array.isArray(raw.quarterPlan.splitStyles) && raw.quarterPlan.splitStyles.length > 0
            ? raw.quarterPlan.splitStyles
            : ["Upper / Lower", "Push / Pull / Legs"],
        splitProgressionMode: raw.quarterPlan.splitProgressionMode ?? "gradual",
        trainingMethods:
          Array.isArray(raw.quarterPlan.trainingMethods) &&
          raw.quarterPlan.trainingMethods.length > 0
            ? raw.quarterPlan.trainingMethods
            : ["Traditional Straight Sets", "PNF Stretching (Contract-Relax)"],
        tracks:
          Array.isArray(raw.quarterPlan.tracks) && raw.quarterPlan.tracks.length > 0
            ? raw.quarterPlan.tracks
            : defaultTracks,
        phases: raw.quarterPlan.phases,
      }
    : {
        title: "12-Week Training Quarter",
        currentWeek: 1,
        splitStyles: ["Upper / Lower", "Push / Pull / Legs"],
        splitProgressionMode: "gradual",
        trainingMethods: ["Traditional Straight Sets", "PNF Stretching (Contract-Relax)"],
        tracks: defaultTracks,
        phases: createDefaultQuarterPhases(),
      };

  const routineDays: RoutineDay[] = Array.isArray(raw.routineDays)
    ? raw.routineDays.map((d) => ({
        ...d,
        exercises: (d.exercises || []).map((ex) => ({
          ...ex,
          block: ex.block ?? "Compound",
          restSeconds: ex.restSeconds || 90,
          transitionRestSeconds: ex.transitionRestSeconds ?? 90,
        })),
      }))
    : [];

  return {
    ...base,
    ...raw,
    age: Number(raw.age) > 0 ? Number(raw.age) : 30,
    weightKg: Number(raw.weightKg) > 25 ? Number(raw.weightKg) : 72,
    heightCm: Number(raw.heightCm) > 90 ? Number(raw.heightCm) : 174,
    biologicalSex: raw.biologicalSex ?? "neutral",
    dietaryPreference: raw.dietaryPreference ?? "Balanced",
    experienceLevel: raw.experienceLevel ?? "Intermediate",
    goals,
    quarterPlan,
    routineDays,
    injuries: Array.isArray(raw.injuries) ? raw.injuries : [],
    equipment: Array.isArray(raw.equipment) && raw.equipment.length ? raw.equipment : ["Full Gym"],
    workoutHistory: Array.isArray(raw.workoutHistory) ? raw.workoutHistory : [],
    chatHistory: Array.isArray(raw.chatHistory) ? raw.chatHistory : [],
    activeSession: raw.activeSession ?? null,
    foodLogs: Array.isArray(raw.foodLogs) ? raw.foodLogs : [],
    savedDietPlan: raw.savedDietPlan ?? null,
  };
}

export function loadStore(): AppStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppStore> & {
        profile?: UserProfile;
      };
      if (Array.isArray(parsed?.profiles) && parsed.profiles.length > 0) {
        const profiles = parsed.profiles.map((p) => normalizeProfile(p));
        const activeId = profiles.some((p) => p.id === parsed.activeProfileId)
          ? (parsed.activeProfileId as string)
          : profiles[0].id;
        return {
          version: 2,
          activeProfileId: activeId,
          profiles,
          sheetSyncUrl: parsed.sheetSyncUrl,
          autoSyncSheet: parsed.autoSyncSheet,
          lastSheetSyncAt: parsed.lastSheetSyncAt,
        };
      }
      if (parsed?.profile) {
        const migrated = normalizeProfile(parsed.profile);
        return {
          version: 2,
          activeProfileId: migrated.id,
          profiles: [migrated],
          sheetSyncUrl: parsed.sheetSyncUrl,
          autoSyncSheet: parsed.autoSyncSheet,
          lastSheetSyncAt: parsed.lastSheetSyncAt,
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }

  const p1 = normalizeProfile(createDefaultStrengthProfile());
  const p2 = normalizeProfile(createDefaultRehabStaminaProfile());
  return {
    version: 2,
    activeProfileId: p1.id,
    profiles: [p1, p2],
  };
}

export function saveStore(store: AppStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function calculateVolume(workout: {
  exercises: { sets: { weight: number; reps: number; completed: boolean }[] }[];
}): number {
  let total = 0;
  for (const ex of workout.exercises) {
    for (const set of ex.sets) {
      if (set.completed) {
        total += (Number(set.weight) || 0) * (Number(set.reps) || 0);
      }
    }
  }
  return Math.round(total);
}

export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function buildSampleWorkoutHistory(exerciseMap: Map<string, ExerciseDBItem>): LoggedWorkout[] {
  const now = Date.now();
  const dayMs = 86400000;

  const mkEx = (id: string, fallbackName: string, sets: { weight: number; reps: number; rpe?: number }[]) => {
    const found = exerciseMap.get(id);
    const block = classifyExerciseBlock(found);
    const rest = getDefaultRestForBlock(block);
    return {
      uid: uid("sx"),
      exerciseId: found?.id ?? id,
      exerciseName: found?.name ?? fallbackName,
      block,
      primaryMuscles: found?.primaryMuscles ?? ["chest"],
      equipment: found?.equipment ?? "barbell",
      restSeconds: rest.restSeconds,
      transitionRestSeconds: rest.transitionRestSeconds,
      sets: sets.map((s) => ({
        id: uid("set"),
        weight: s.weight,
        reps: s.reps,
        rpe: s.rpe ?? 8,
        completed: true,
      })),
    };
  };

  const w1Ex = [
    mkEx("Barbell_Bench_Press_-_Medium_Grip", "Barbell Bench Press - Medium Grip", [
      { weight: 70, reps: 8 },
      { weight: 70, reps: 8 },
      { weight: 70, reps: 7 },
    ]),
    mkEx("Incline_Dumbbell_Press", "Incline Dumbbell Press", [
      { weight: 22.5, reps: 10 },
      { weight: 22.5, reps: 10 },
      { weight: 22.5, reps: 9 },
    ]),
    mkEx("Side_Lateral_Raise", "Side Lateral Raise", [
      { weight: 10, reps: 14 },
      { weight: 10, reps: 13 },
      { weight: 10, reps: 12 },
    ]),
  ];

  const w2Ex = [
    mkEx("Wide-Grip_Lat_Pulldown", "Wide-Grip Lat Pulldown", [
      { weight: 55, reps: 10 },
      { weight: 55, reps: 10 },
      { weight: 55, reps: 9 },
    ]),
    mkEx("Seated_Cable_Rows", "Seated Cable Rows", [
      { weight: 50, reps: 12 },
      { weight: 50, reps: 11 },
      { weight: 50, reps: 10 },
    ]),
    mkEx("Dumbbell_Bicep_Curl", "Dumbbell Bicep Curl", [
      { weight: 12.5, reps: 12 },
      { weight: 12.5, reps: 10 },
    ]),
  ];

  const w3Ex = [
    mkEx("Barbell_Full_Squat", "Barbell Full Squat", [
      { weight: 90, reps: 8 },
      { weight: 95, reps: 6 },
      { weight: 95, reps: 6 },
    ]),
    mkEx("Romanian_Deadlift", "Romanian Deadlift", [
      { weight: 80, reps: 10 },
      { weight: 80, reps: 10 },
      { weight: 80, reps: 9 },
    ]),
  ];

  const w4Ex = [
    mkEx("Barbell_Bench_Press_-_Medium_Grip", "Barbell Bench Press - Medium Grip", [
      { weight: 75, reps: 8 },
      { weight: 75, reps: 8 },
      { weight: 77.5, reps: 6 },
    ]),
    mkEx("Incline_Dumbbell_Press", "Incline Dumbbell Press", [
      { weight: 25, reps: 10 },
      { weight: 25, reps: 9 },
      { weight: 25, reps: 9 },
    ]),
    mkEx("Triceps_Pushdown", "Triceps Pushdown", [
      { weight: 25, reps: 14 },
      { weight: 25, reps: 12 },
      { weight: 25, reps: 12 },
    ]),
  ];

  const sessions = [
    { offsetDays: 10, dayName: "Day 1: Push & Core", weekNumber: 1, jointComfort: "Pain-Free" as const, durationMinutes: 54, exercises: w1Ex },
    { offsetDays: 8, dayName: "Day 2: Pull & Mobility", weekNumber: 1, jointComfort: "Pain-Free" as const, durationMinutes: 48, exercises: w2Ex },
    { offsetDays: 5, dayName: "Day 3: Legs & Stamina", weekNumber: 1, jointComfort: "Mild Tightness" as const, durationMinutes: 58, exercises: w3Ex },
    { offsetDays: 2, dayName: "Day 1: Push & Core", weekNumber: 2, jointComfort: "Pain-Free" as const, durationMinutes: 52, exercises: w4Ex },
  ];

  return sessions
    .map((s) => ({
      id: uid("wk"),
      date: new Date(now - s.offsetDays * dayMs).toISOString(),
      dayName: s.dayName,
      weekNumber: s.weekNumber,
      jointComfort: s.jointComfort,
      durationMinutes: s.durationMinutes,
      totalVolume: calculateVolume({ exercises: s.exercises }),
      exercises: s.exercises,
    }))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function exportProfileToCSV(profile: UserProfile): string {
  const rows: string[] = [
    ["Date", "Week", "Workout", "JointComfort", "Exercise", "Block", "PrimaryMuscles", "SetNumber", "Weight", "Unit", "Reps", "RPE", "Completed"].join(","),
  ];

  for (const w of profile.workoutHistory) {
    const dateStr = w.date.slice(0, 10);
    for (const ex of w.exercises) {
      ex.sets.forEach((set, idx) => {
        const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
        rows.push(
          [
            dateStr,
            String(w.weekNumber ?? 1),
            escape(w.dayName),
            escape(w.jointComfort ?? "Pain-Free"),
            escape(ex.exerciseName),
            escape(ex.block ?? "Compound"),
            escape(ex.primaryMuscles.join("; ")),
            String(idx + 1),
            String(set.weight),
            profile.unit,
            String(set.reps),
            String(set.rpe ?? ""),
            set.completed ? "TRUE" : "FALSE",
          ].join(",")
        );
      });
    }
  }

  return rows.join("\n");
}

export function parseCSVToWorkouts(
  csvText: string,
  exerciseMap: Map<string, ExerciseDBItem>
): LoggedWorkout[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  };

  const grouped = new Map<string, LoggedWorkout>();
  const isNewFormat = lines[0].toLowerCase().includes("jointcomfort");

  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    if (cols.length < 8) continue;

    let dateStr = cols[0];
    let weekNumber = 1;
    let dayName = cols[1];
    let jointComfort: LoggedWorkout["jointComfort"] = "Pain-Free";
    let exerciseName = cols[2];
    let musclesStr = cols[3];
    let weightStr = cols[5];
    let repsStr = cols[7];
    let rpeStr = cols[8];
    let completedStr = cols[9];

    if (isNewFormat && cols.length >= 12) {
      weekNumber = Number(cols[1]) || 1;
      dayName = cols[2];
      jointComfort = (cols[3] as LoggedWorkout["jointComfort"]) || "Pain-Free";
      exerciseName = cols[4];
      musclesStr = cols[6];
      weightStr = cols[8];
      repsStr = cols[10];
      rpeStr = cols[11];
      completedStr = cols[12];
    }

    const key = `${dateStr}__${dayName}`;
    let workout = grouped.get(key);
    if (!workout) {
      const parsedDate = new Date(dateStr);
      workout = {
        id: uid("wk_imp"),
        date: Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString(),
        dayName: dayName || "Imported Workout",
        weekNumber,
        jointComfort,
        durationMinutes: 45,
        totalVolume: 0,
        exercises: [],
      };
      grouped.set(key, workout);
    }

    let exEntry = workout.exercises.find(
      (e) => e.exerciseName.toLowerCase() === exerciseName.toLowerCase()
    );
    if (!exEntry) {
      let matchedDb: ExerciseDBItem | undefined;
      for (const item of exerciseMap.values()) {
        if (item.name.toLowerCase() === exerciseName.toLowerCase()) {
          matchedDb = item;
          break;
        }
      }
      const block = classifyExerciseBlock(matchedDb);
      const rest = getDefaultRestForBlock(block);
      exEntry = {
        uid: uid("ex_imp"),
        exerciseId: matchedDb?.id ?? exerciseName.replace(/\s+/g, "_"),
        exerciseName: matchedDb?.name ?? exerciseName,
        block,
        primaryMuscles:
          matchedDb?.primaryMuscles ??
          (musclesStr ? musclesStr.split(";").map((m) => m.trim()).filter(Boolean) : ["other"]),
        equipment: matchedDb?.equipment ?? null,
        restSeconds: rest.restSeconds,
        transitionRestSeconds: rest.transitionRestSeconds,
        sets: [],
      };
      workout.exercises.push(exEntry);
    }

    exEntry.sets.push({
      id: uid("set"),
      weight: Number(weightStr) || 0,
      reps: Number(repsStr) || 0,
      rpe: rpeStr ? Number(rpeStr) : undefined,
      completed: completedStr ? completedStr.toUpperCase() !== "FALSE" : true,
    });
  }

  const workouts = Array.from(grouped.values()).map((w) => ({
    ...w,
    totalVolume: calculateVolume(w),
  }));

  return workouts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function reconcileRoutineWithDb(
  days: RoutineDay[],
  exerciseMap: Map<string, ExerciseDBItem>
): RoutineDay[] {
  if (exerciseMap.size === 0) return days;
  const byName = new Map<string, ExerciseDBItem>();
  for (const ex of exerciseMap.values()) {
    byName.set(ex.name.toLowerCase(), ex);
  }

  return days.map((day) => ({
    ...day,
    exercises: day.exercises.map((pe) => {
      const exact = exerciseMap.get(pe.exerciseId) ?? byName.get(pe.exerciseName.toLowerCase());
      if (exact) {
        return {
          ...pe,
          exerciseId: exact.id,
          exerciseName: exact.name,
          block: pe.block ?? classifyExerciseBlock(exact),
        };
      }
      return pe;
    }),
  }));
}
