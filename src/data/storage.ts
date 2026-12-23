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
import { classifyExerciseBlock, getDefaultRestForBlock } from "../catalogue/blocks";
import { lengthenWarmupCardio } from "../planning/warmupCardio";

const STORE_KEY = "ironpulse_app_store_v1";

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function createDefaultQuarterPhases(): QuarterPhase[] {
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
      id: "track_stretch",
      name: "Stretching & PNF",
      type: "Stretching & Flexibility",
      enabled: true,
      scheduleMode: hasFlex ? "dedicated_days" : "daily_addon",
      daysPerWeek: 2,
      goals: ["Flexibility & Mobility"],
      splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["PNF Stretching (Contract-Relax)"],
      notes: "Hip and shoulder openers, and 6s contract / 20s relax PNF",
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

export function createBlankProfile(
  name: string,
  age = 30,
  goals: FitnessGoal[] = []
): UserProfile {
  // Nothing is chosen for a new person: goals, gear and experience start empty and are picked on the Profile step.
  return {
    id: uid("profile"),
    name: name.trim() || "New Training Profile",
    age: Math.max(13, Math.min(95, age || 30)),
    unit: "kg",
    goals,
    equipment: [],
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
  };
}

const LEGACY_DIET_KEYS = new Set(["dietaryPreference", "foodLogs", "savedDietPlan", "weightKg", "heightCm", "biologicalSex"]);

const TRACK_TYPES: TrainingTrack["type"][] = ["Strength & Conditioning", "Stretching & Flexibility", "Stamina & Cardio", "Injury Rehab & Mobility", "Session Warm-up"];

/** Saved tracks of a kind that no longer exists (the Yoga track, dropped 21 Dec 2026) are dropped on load, with no
 *  notice, so the Plan page never meets a track type it doesn't know. dropRetiredSessions removes what they built. */
const isKnownTrack = (t: TrainingTrack) => TRACK_TYPES.includes(t.type);

/** Takes a dropped track's sessions and warm-ups or finishers out of a routine. A session left with nothing in it goes too. */
function dropRetiredSessions(days: RoutineDay[], gone: Set<string>): RoutineDay[] {
  if (gone.size === 0) return days;
  return days
    .filter((d) => !(d.track && gone.has(d.track)))
    .map((d) => (d.exercises ?? []).some((e) => e.track && gone.has(e.track)) ? { ...d, exercises: d.exercises.filter((e) => !(e.track && gone.has(e.track))) } : d)
    .filter((d) => (d.exercises ?? []).length > 0);
}

export function normalizeProfile(raw: Partial<UserProfile> & { goal?: FitnessGoal }): UserProfile {
  const base = createBlankProfile("Me");
  const goals: FitnessGoal[] = Array.isArray(raw.goals) && raw.goals.length > 0
    ? raw.goals
    : raw.goal
    ? [raw.goal]
    : [];

  const defaultTracks = createDefaultTrainingTracks(goals);
  const savedTracks = Array.isArray(raw.quarterPlan?.tracks) ? raw.quarterPlan.tracks : [];
  const keptTracks = savedTracks.filter(isKnownTrack);
  // By name, as sessions point at their track by name; a kept track with the same name keeps its sessions.
  const goneTracks = new Set(savedTracks.filter((t) => !isKnownTrack(t) && !keptTracks.some((k) => k.name === t.name)).map((t) => t.name));

  const quarterPlan: QuarterPlanConfig = raw.quarterPlan?.phases?.length
    ? {
        ...raw.quarterPlan,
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
        tracks: keptTracks.length > 0 ? keptTracks : defaultTracks,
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


  // Plans built before the 5-minute rule: steady-cardio warm-ups of a minute become 5 minutes.
  // Tracks dropped above take their sessions, warm-ups and finishers with them.
  const mapDays = <T extends Record<string, RoutineDay[]> | undefined>(rec: T): T =>
    rec ? (Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, Array.isArray(v) ? lengthenWarmupCardio(dropRetiredSessions(v, goneTracks)) : v])) as T) : rec;
  quarterPlan.phaseRoutines = mapDays(quarterPlan.phaseRoutines);
  quarterPlan.weekRoutines = mapDays(quarterPlan.weekRoutines);

  const routineDays: RoutineDay[] = lengthenWarmupCardio(Array.isArray(raw.routineDays)
    ? dropRetiredSessions(raw.routineDays, goneTracks).map((d) => ({
        ...d,
        exercises: (d.exercises || []).map((ex) => ({
          ...ex,
          block: ex.block ?? "Compound",
          restSeconds: ex.restSeconds || 90,
          transitionRestSeconds: ex.transitionRestSeconds ?? 90,
        })),
      }))
    : []);

  // Fields from the removed Diet page; dropped from older saved profiles.
  const legacy = raw as Record<string, unknown>;
  const kept = Object.fromEntries(Object.entries(legacy).filter(([k]) => !LEGACY_DIET_KEYS.has(k))) as typeof raw;

  return {
    ...base,
    ...kept,
    age: Number(raw.age) > 0 ? Number(raw.age) : 30,
    experienceLevel: raw.experienceLevel || undefined,
    goals,
    quarterPlan,
    routineDays,
    injuries: Array.isArray(raw.injuries) ? raw.injuries : [],
    equipment: Array.isArray(raw.equipment) ? raw.equipment : [],
    workoutHistory: Array.isArray(raw.workoutHistory) ? raw.workoutHistory : [],
    chatHistory: Array.isArray(raw.chatHistory) ? raw.chatHistory : [],
    health: raw.health && Array.isArray(raw.health.workouts) && raw.health.days && typeof raw.health.days === "object" ? raw.health : undefined,
    activeSession: raw.activeSession ?? null,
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
          autoSyncSheet: parsed.autoSyncSheet,
          lastSheetSyncAt: parsed.lastSheetSyncAt,
          sheet: parsed.sheet && typeof parsed.sheet.id === "string" ? parsed.sheet : undefined,
          dirtyAt: typeof parsed.dirtyAt === "string" ? parsed.dirtyAt : undefined,
        };
      }
      if (parsed?.profile) {
        const migrated = normalizeProfile(parsed.profile);
        return {
          version: 2,
          activeProfileId: migrated.id,
          profiles: [migrated],
          autoSyncSheet: parsed.autoSyncSheet,
          lastSheetSyncAt: parsed.lastSheetSyncAt,
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }

  const p1 = normalizeProfile(createBlankProfile("Me"));
  return {
    version: 2,
    activeProfileId: p1.id,
    profiles: [p1],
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

/** Spreadsheet apps run a cell starting with = + - or @ as a formula. A leading ' keeps it as text (CSV injection).
 *  parseCSVToWorkouts takes it off again. Names can come from outside sources (the exercise library, the AI). */
export const csvSafe = (val: string) => (/^[=+\-@\t\r]/.test(val) ? `'${val}` : val);
export const csvUnsafe = (val: string) => val.replace(/^'(?=[=+\-@\t\r])/, "");

export function exportProfileToCSV(profile: UserProfile): string {
  const rows: string[] = [
    ["Date", "Week", "Workout", "JointComfort", "Exercise", "Block", "PrimaryMuscles", "SetNumber", "Weight", "Unit", "Reps", "RPE", "Completed", "Seconds"].join(","),
  ];

  for (const w of profile.workoutHistory) {
    const dateStr = w.date.slice(0, 10);
    for (const ex of w.exercises) {
      ex.sets.forEach((set, idx) => {
        const escape = (val: string) => `"${csvSafe(val).replace(/"/g, '""')}"`;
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
            String(set.seconds ?? ""),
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
    const cols = parseLine(lines[i]).map(csvUnsafe);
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
      ...(isNewFormat && Number(cols[13]) > 0 ? { seconds: Number(cols[13]) } : {}),
      completed: completedStr ? completedStr.toUpperCase() !== "FALSE" : true,
    });
    if (isNewFormat && Number(cols[13]) > 0) exEntry.timed = true;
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
