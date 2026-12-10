import React, { useMemo, useState } from "react";
import {
  Sparkles,
  Plus,
  Search,
  Trash2,
  Info,
  Play,
  Loader2,
  ChevronUp,
  ChevronDown,
  Dumbbell,
  CalendarRange,
} from "lucide-react";
import {
  ExerciseDBItem,
  LiftingBlock,
  PlanSubTab,
  PlannedExercise,
  QuarterPhase,
  RoutineDay,
  SplitProgressionMode,
  TrainingTrack,
  UserProfile,
} from "../types";
import {
  classifyExerciseBlock,
  filterExercisesByUserEquipment,
  formatMuscleName,
  getCandidateExercisesForAI,
  getDefaultRestForBlock,
} from "../lib/exerciseDb";
import { getPhaseForWeek, uid } from "../lib/storage";
import { ExerciseThumb } from "./ExerciseThumb";
import { TrainingTracksView } from "./TrainingTracksView";

interface RoutinePlannerTabProps {
  profile: UserProfile;
  subTab: PlanSubTab;
  onChangeSubTab: (tab: PlanSubTab) => void;
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  dbLoading: boolean;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onStartDayWorkout: (day: RoutineDay) => void;
}

const BLOCK_OPTIONS: LiftingBlock[] = [
  "Rehab & Mobility",
  "Compound",
  "Targeted Isolation",
  "Core",
  "Stamina & Cardio",
  "Flexibility",
  "Yoga",
];

const BLOCK_FILTERS: ("all" | LiftingBlock)[] = [
  "all",
  "Compound",
  "Targeted Isolation",
  "Core",
  "Stamina & Cardio",
  "Rehab & Mobility",
  "Flexibility",
  "Yoga",
];

const SECTION_HEADINGS: Record<PlanSubTab, string> = {
  tracks: "Training Tracks",
  calendar: "Quarter Calendar",
  routine: "Weekly Routine",
  library: "Movement Library",
};

export const RoutinePlannerTab: React.FC<RoutinePlannerTabProps> = ({
  profile,
  subTab,
  onChangeSubTab,
  exercises,
  exerciseMap,
  dbLoading,
  onUpdateProfile,
  onOpenDemo,
  onStartDayWorkout,
}) => {
  const [selectedDayId, setSelectedDayId] = useState<string>(
    profile.routineDays[0]?.id ?? ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [muscleFilter, setMuscleFilter] = useState("all");
  const [blockFilter, setBlockFilter] = useState<"all" | LiftingBlock>("all");
  const [onlyMyGear, setOnlyMyGear] = useState(true);
  const [visibleCount, setVisibleCount] = useState(30);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  const activeDay = useMemo(() => {
    return (
      profile.routineDays.find((d) => d.id === selectedDayId) ??
      profile.routineDays[0] ??
      null
    );
  }, [profile.routineDays, selectedDayId]);

  const activePhase = useMemo(
    () => getPhaseForWeek(profile.quarterPlan, profile.quarterPlan.currentWeek),
    [profile.quarterPlan]
  );

  const weeklyBalance = useMemo(() => {
    const muscleSets = new Map<string, number>();
    const blockCounts: Record<string, number> = {
      Compound: 0,
      "Targeted Isolation": 0,
      Core: 0,
      "Stamina & Cardio": 0,
      "Rehab & Mobility": 0,
      Flexibility: 0,
      Yoga: 0,
    };

    for (const day of profile.routineDays) {
      for (const ex of day.exercises) {
        const b = ex.block ?? "Compound";
        blockCounts[b] = (blockCounts[b] ?? 0) + 1;
        const dbItem = exerciseMap.get(ex.exerciseId);
        const primary = dbItem?.primaryMuscles?.[0];
        if (primary) {
          const label = formatMuscleName(primary);
          muscleSets.set(label, (muscleSets.get(label) ?? 0) + ex.targetSets);
        }
      }
    }

    const topMuscles = Array.from(muscleSets.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return { topMuscles, blockCounts };
  }, [profile.routineDays, exerciseMap]);

  const allMuscles = useMemo(() => {
    const set = new Set<string>();
    exercises.forEach((ex) => ex.primaryMuscles.forEach((m) => set.add(m)));
    return Array.from(set).sort();
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const base = onlyMyGear
      ? filterExercisesByUserEquipment(exercises, profile.equipment)
      : exercises;
    const q = searchQuery.trim().toLowerCase();

    return base.filter((ex) => {
      if (muscleFilter !== "all") {
        const hasMuscle = ex.primaryMuscles.some(
          (m) => m.toLowerCase() === muscleFilter.toLowerCase()
        );
        if (!hasMuscle) return false;
      }
      if (blockFilter !== "all") {
        const b = classifyExerciseBlock(ex);
        if (b !== blockFilter) return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        (ex.equipment ?? "body only").toLowerCase().includes(q) ||
        (ex.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [exercises, onlyMyGear, profile.equipment, muscleFilter, blockFilter, searchQuery]);

  const handleSelectWeek = (weekNum: number) => {
    onUpdateProfile((prev) => ({
      ...prev,
      quarterPlan: {
        ...prev.quarterPlan,
        currentWeek: weekNum,
      },
    }));
  };

  const handleUpdateTracks = (tracks: TrainingTrack[]) => {
    onUpdateProfile((prev) => ({
      ...prev,
      quarterPlan: {
        ...prev.quarterPlan,
        tracks,
      },
    }));
  };

  const handleSetRolloutMode = (mode: SplitProgressionMode) => {
    onUpdateProfile((prev) => ({
      ...prev,
      quarterPlan: {
        ...prev.quarterPlan,
        splitProgressionMode: mode,
      },
    }));
  };

  const handleAddDay = () => {
    const num = profile.routineDays.length + 1;
    const newDay: RoutineDay = {
      id: uid("day"),
      dayName: `Day ${num}: Custom`,
      focus: "Strength, Core & Mobility",
      exercises: [],
    };
    onUpdateProfile((prev) => ({
      ...prev,
      routineDays: [...prev.routineDays, newDay],
    }));
    setSelectedDayId(newDay.id);
    onChangeSubTab("routine");
  };

  const handleDeleteDay = (dayId: string) => {
    onUpdateProfile((prev) => {
      const next = prev.routineDays.filter((d) => d.id !== dayId);
      if (selectedDayId === dayId) {
        setSelectedDayId(next[0]?.id ?? "");
      }
      return { ...prev, routineDays: next };
    });
  };

  const handleUpdateDayMeta = (dayId: string, field: "dayName" | "focus", val: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      routineDays: prev.routineDays.map((d) =>
        d.id === dayId ? { ...d, [field]: val } : d
      ),
    }));
  };

  const handleAddExerciseToDay = (ex: ExerciseDBItem) => {
    let targetDayId = activeDay?.id;
    const block = classifyExerciseBlock(ex);
    const restDefaults = getDefaultRestForBlock(block, profile.goals);

    const newPlanned: PlannedExercise = {
      uid: uid("px"),
      exerciseId: ex.id,
      exerciseName: ex.name,
      block,
      targetSets:
        block === "Flexibility" || block === "Rehab & Mobility" || block === "Yoga"
          ? 2
          : profile.goals.includes("Strength") && block === "Compound"
          ? 4
          : 3,
      targetReps:
        block === "Yoga"
          ? "45s / 5 breaths"
          : block === "Flexibility" || block === "Rehab & Mobility"
          ? "2x (6s contract + 20s stretch)"
          : block === "Stamina & Cardio"
          ? "45s / 15 reps"
          : profile.goals.includes("Strength") && block === "Compound"
          ? "5-6"
          : "8-12",
      restSeconds: restDefaults.restSeconds,
      transitionRestSeconds: restDefaults.transitionRestSeconds,
    };

    onUpdateProfile((prev) => {
      if (prev.routineDays.length === 0) {
        const created: RoutineDay = {
          id: uid("day"),
          dayName: block === "Yoga" ? "Day 1: Yoga & Mobility" : "Day 1: Workout",
          focus: formatMuscleName(ex.primaryMuscles[0] ?? "Full Body"),
          exercises: [newPlanned],
        };
        setSelectedDayId(created.id);
        return { ...prev, routineDays: [created] };
      }

      if (!targetDayId) targetDayId = prev.routineDays[0].id;
      return {
        ...prev,
        routineDays: prev.routineDays.map((d) =>
          d.id === targetDayId
            ? { ...d, exercises: [...d.exercises, newPlanned] }
            : d
        ),
      };
    });
  };

  const handleUpdatePlannedExercise = (
    dayId: string,
    exUid: string,
    patch: Partial<PlannedExercise>
  ) => {
    onUpdateProfile((prev) => ({
      ...prev,
      routineDays: prev.routineDays.map((d) =>
        d.id === dayId
          ? {
              ...d,
              exercises: d.exercises.map((e) =>
                e.uid === exUid ? { ...e, ...patch } : e
              ),
            }
          : d
      ),
    }));
  };

  const handleMoveExercise = (dayId: string, idx: number, dir: -1 | 1) => {
    onUpdateProfile((prev) => ({
      ...prev,
      routineDays: prev.routineDays.map((d) => {
        if (d.id !== dayId) return d;
        const target = idx + dir;
        if (target < 0 || target >= d.exercises.length) return d;
        const copy = [...d.exercises];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        return { ...d, exercises: copy };
      }),
    }));
  };

  const handleRemoveExercise = (dayId: string, exUid: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      routineDays: prev.routineDays.map((d) =>
        d.id === dayId
          ? { ...d, exercises: d.exercises.filter((e) => e.uid !== exUid) }
          : d
      ),
    }));
  };

  const handleGenerateAI = async (targetPhaseSplit = "") => {
    setAiLoading(true);
    setAiError(null);
    setAiSummary(null);

    try {
      const tracks = profile.quarterPlan.tracks ?? [];
      const enabledTracks = tracks.filter((t) => t.enabled);
      const splitProgressionMode =
        profile.quarterPlan.splitProgressionMode ?? "gradual";

      const candidateExercises = getCandidateExercisesForAI(
        exercises,
        profile.equipment
      );

      const res = await fetch("/api/ai/generate-routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: profile.age,
          experienceLevel: profile.experienceLevel,
          injuries: profile.injuries,
          equipment: profile.equipment,
          goals: profile.goals,
          tracks: enabledTracks,
          splitProgressionMode,
          targetPhaseSplit,
          candidateExercises,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate weekly plan");
      }

      if (!Array.isArray(data.days) || data.days.length === 0) {
        throw new Error("AI returned an empty routine. Please try again.");
      }

      const byName = new Map<string, ExerciseDBItem>();
      exercises.forEach((e) => byName.set(e.name.toLowerCase(), e));

      const builtDays: RoutineDay[] = data.days.map(
        (d: {
          dayName: string;
          focus: string;
          exercises: {
            exerciseId: string;
            exerciseName: string;
            block?: LiftingBlock;
            targetSets: number;
            targetReps: string;
            restSeconds: number;
            transitionRestSeconds?: number;
            notes?: string;
          }[];
        }) => ({
          id: uid("day"),
          dayName: d.dayName,
          focus: d.focus,
          exercises: (d.exercises || []).map((ex) => {
            const matched =
              exerciseMap.get(ex.exerciseId) ??
              byName.get((ex.exerciseName || "").toLowerCase());
            const block: LiftingBlock = BLOCK_OPTIONS.includes(ex.block as LiftingBlock)
              ? (ex.block as LiftingBlock)
              : classifyExerciseBlock(matched);
            const restDefaults = getDefaultRestForBlock(block, profile.goals);

            return {
              uid: uid("px"),
              exerciseId: matched?.id ?? ex.exerciseId,
              exerciseName: matched?.name ?? ex.exerciseName,
              block,
              targetSets: Math.max(1, Math.min(8, Number(ex.targetSets) || 3)),
              targetReps: ex.targetReps || "8-12",
              restSeconds: Math.max(
                15,
                Math.min(240, Number(ex.restSeconds) || restDefaults.restSeconds)
              ),
              transitionRestSeconds: Math.max(
                15,
                Math.min(
                  240,
                  Number(ex.transitionRestSeconds) || restDefaults.transitionRestSeconds
                )
              ),
              notes: ex.notes,
            };
          }),
        })
      );

      const builtPhases: QuarterPhase[] =
        Array.isArray(data.phases) && data.phases.length > 0
          ? data.phases.map(
              (
                p: {
                  name: string;
                  startWeek: number;
                  endWeek: number;
                  splitName?: string;
                  focus: string;
                  intensityGuidance: string;
                  setsDelta?: number;
                  restMultiplier?: number;
                },
                idx: number
              ) => ({
                id: `phase_${idx + 1}`,
                name: p.name,
                startWeek: p.startWeek,
                endWeek: p.endWeek,
                splitName: p.splitName,
                focus: p.focus,
                intensityGuidance: p.intensityGuidance,
                setsDelta: Number(p.setsDelta) || 0,
                restMultiplier: Number(p.restMultiplier) || 1.0,
              })
            )
          : profile.quarterPlan.phases;

      onUpdateProfile((prev) => ({
        ...prev,
        quarterPlan: {
          ...prev.quarterPlan,
          title: data.quarterTitle || prev.quarterPlan.title,
          currentWeek: targetPhaseSplit ? prev.quarterPlan.currentWeek : 1,
          summary: data.routineSummary,
          phases: builtPhases,
        },
        routineDays: builtDays,
      }));
      setSelectedDayId(builtDays[0].id);
      setAiSummary(
        data.routineSummary ||
          "Generated your combined weekly plan across all active training tracks."
      );
      onChangeSubTab("routine");
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Could not generate weekly plan"
      );
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Clean Page Header (sub-sections live in Nav Drawer) */}
      <div className="space-y-1">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
          {SECTION_HEADINGS[subTab]}
        </h1>
        <p className="text-sm text-zinc-400">
          {profile.name} (Age {profile.age}) · Week {profile.quarterPlan.currentWeek}/12 ·{" "}
          {activePhase.name} · {activePhase.intensityGuidance}
        </p>
      </div>

      {/* TAB 1: TRAINING TRACKS & AI BUILDER */}
      {subTab === "tracks" && (
        <TrainingTracksView
          profile={profile}
          exerciseCount={exercises.length}
          aiLoading={aiLoading}
          aiError={aiError}
          aiSummary={aiSummary}
          onUpdateTracks={handleUpdateTracks}
          onSetRolloutMode={handleSetRolloutMode}
          onGenerateCombined={() => handleGenerateAI("")}
        />
      )}

      {/* TAB 2: 12-WEEK QUARTER CALENDAR */}
      {subTab === "calendar" && (
        <div className="space-y-7">
          <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <CalendarRange className="w-5 h-5 text-lime-400 shrink-0" />
                <input
                  type="text"
                  value={profile.quarterPlan.title}
                  onChange={(e) =>
                    onUpdateProfile((prev) => ({
                      ...prev,
                      quarterPlan: { ...prev.quarterPlan, title: e.target.value },
                    }))
                  }
                  aria-label="Quarter plan title"
                  className="w-full bg-transparent text-lg font-bold text-white focus:outline-none focus:text-lime-300"
                />
              </div>
              <span className="text-xs font-mono-num text-lime-400 font-semibold shrink-0">
                Week {profile.quarterPlan.currentWeek} of 12
              </span>
            </div>

            {profile.quarterPlan.summary && (
              <p className="text-sm text-zinc-300 leading-relaxed">
                {profile.quarterPlan.summary}
              </p>
            )}

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
              {Array.from({ length: 12 }).map((_, i) => {
                const wNum = i + 1;
                const active = profile.quarterPlan.currentWeek === wNum;
                const phase = getPhaseForWeek(profile.quarterPlan, wNum);
                const isDeload = phase.setsDelta < 0;
                return (
                  <button
                    key={wNum}
                    type="button"
                    onClick={() => handleSelectWeek(wNum)}
                    className={`min-h-[44px] rounded-xl font-mono-num text-xs font-bold transition-colors flex items-center justify-center ${
                      active
                        ? "bg-lime-400 text-zinc-950"
                        : isDeload
                        ? "bg-zinc-950/70 text-sky-300 hover:bg-zinc-800"
                        : "bg-zinc-950/70 text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    W{wNum}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4 Quarter Phases Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile.quarterPlan.phases.map((phase) => {
              const isCurrent = phase.id === activePhase.id;
              return (
                <article
                  key={phase.id}
                  className={`bg-zinc-900/90 border rounded-3xl p-5 sm:p-6 space-y-3 ${
                    isCurrent ? "border-lime-400/50" : "border-zinc-800/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono-num text-lime-400 font-semibold">
                        Weeks {phase.startWeek}–{phase.endWeek}
                        {isCurrent ? " · Active" : ""}
                      </div>
                      <h3 className="text-base font-bold text-white mt-0.5">
                        {phase.name}
                      </h3>
                    </div>
                    <span className="text-xs font-mono-num text-zinc-400 shrink-0">
                      {phase.setsDelta > 0
                        ? `+${phase.setsDelta} sets`
                        : phase.setsDelta < 0
                        ? `${phase.setsDelta} sets`
                        : "Base sets"}{" "}
                      · {Math.round(phase.restMultiplier * 100)}% rest
                    </span>
                  </div>

                  {phase.splitName && (
                    <div className="text-xs font-semibold text-sky-300">
                      Split Focus: {phase.splitName}
                    </div>
                  )}

                  <p className="text-sm text-zinc-300 leading-relaxed">{phase.focus}</p>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800/70">
                    <span className="text-xs font-mono-num text-zinc-400">
                      {phase.intensityGuidance}
                    </span>
                    {phase.splitName && (
                      <button
                        type="button"
                        onClick={() => handleGenerateAI(phase.splitName)}
                        disabled={aiLoading || exercises.length === 0}
                        className="min-h-[38px] px-3.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 text-xs font-semibold text-lime-300 flex items-center gap-1.5 shrink-0 disabled:opacity-40 transition-colors"
                      >
                        {aiLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Load Phase
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {profile.routineDays.length > 0 && (
            <section className="bg-zinc-900/60 border border-zinc-800/70 rounded-3xl p-5 space-y-2.5">
              <div className="text-xs font-semibold text-white">
                Current Weekly Volume Balance
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-zinc-300">
                {weeklyBalance.topMuscles.map(([m, sets]) => (
                  <span key={m} className="font-mono-num">
                    {m} <span className="text-lime-400 font-bold">{sets} sets</span>
                  </span>
                ))}
              </div>
              <div className="text-xs text-zinc-400 font-mono-num pt-1">
                {weeklyBalance.blockCounts.Compound} compound ·{" "}
                {weeklyBalance.blockCounts["Targeted Isolation"]} isolation ·{" "}
                {weeklyBalance.blockCounts.Core} core ·{" "}
                {weeklyBalance.blockCounts["Stamina & Cardio"]} cardio ·{" "}
                {weeklyBalance.blockCounts["Rehab & Mobility"] +
                  weeklyBalance.blockCounts.Flexibility}{" "}
                rehab/stretch · {weeklyBalance.blockCounts.Yoga} yoga
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: WEEKLY ROUTINE & REST EDITOR */}
      {subTab === "routine" && (
        <div className="space-y-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {profile.routineDays.map((day) => {
              const active = activeDay?.id === day.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDayId(day.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-zinc-100 text-zinc-950"
                      : "bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  {day.dayName}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleAddDay}
              className="min-h-[44px] px-3.5 rounded-xl border border-dashed border-zinc-700 hover:border-lime-400/60 text-zinc-300 text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Day
            </button>
          </div>

          {activeDay ? (
            <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800/70">
                <div className="space-y-1 flex-1 min-w-0">
                  <input
                    type="text"
                    value={activeDay.dayName}
                    onChange={(e) =>
                      handleUpdateDayMeta(activeDay.id, "dayName", e.target.value)
                    }
                    className="w-full bg-transparent text-xl font-bold text-white focus:outline-none focus:text-lime-300"
                  />
                  <input
                    type="text"
                    value={activeDay.focus}
                    onChange={(e) =>
                      handleUpdateDayMeta(activeDay.id, "focus", e.target.value)
                    }
                    placeholder="Track & Focus (e.g. Strength + Yoga Cooldown)"
                    className="w-full bg-transparent text-xs text-zinc-400 focus:outline-none focus:text-zinc-200"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onChangeSubTab("library")}
                    className="min-h-[44px] px-3.5 rounded-xl bg-zinc-950/70 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 text-lime-400" />
                    Add Movement
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDayWorkout(activeDay)}
                    disabled={activeDay.exercises.length === 0}
                    className="min-h-[44px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 font-bold text-sm flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start W{profile.quarterPlan.currentWeek}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDay(activeDay.id)}
                    aria-label="Delete routine day"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-zinc-950/70"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeDay.exercises.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-400 border border-dashed border-zinc-800 rounded-2xl space-y-3">
                  <p>No exercises in this day yet.</p>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab("library")}
                    className="min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold"
                  >
                    Browse Exercises & Yoga Poses
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70">
                  {activeDay.exercises.map((pe, idx) => {
                    const dbItem = exerciseMap.get(pe.exerciseId);
                    const scaledSets = Math.max(1, pe.targetSets + activePhase.setsDelta);
                    return (
                      <div key={pe.uid} className="py-5 space-y-3.5">
                        <div className="flex items-start gap-3.5">
                          <ExerciseThumb
                            exercise={dbItem}
                            name={pe.exerciseName}
                            sizeClass="w-12 h-12"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-base text-white leading-snug">
                              {pe.exerciseName}
                            </div>
                            <div className="text-xs text-zinc-400 mt-0.5">
                              <span className="text-lime-400/90 font-medium">
                                {pe.block ?? "Compound"}
                              </span>
                              {dbItem && (
                                <>
                                  {" · "}
                                  {dbItem.primaryMuscles.map(formatMuscleName).join(", ")}
                                  {" · "}
                                  {dbItem.equipment ? formatMuscleName(dbItem.equipment) : "Bodyweight"}
                                </>
                              )}
                            </div>
                            {pe.notes && (
                              <div className="text-xs text-zinc-400 mt-1 italic">
                                {pe.notes}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {dbItem && (
                              <button
                                type="button"
                                onClick={() => onOpenDemo(dbItem)}
                                aria-label={`Form demo for ${pe.exerciseName}`}
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-lime-400 hover:bg-zinc-800"
                              >
                                <Info className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleMoveExercise(activeDay.id, idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move up"
                              className="min-h-[44px] min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-white disabled:opacity-25"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveExercise(activeDay.id, idx, 1)}
                              disabled={idx === activeDay.exercises.length - 1}
                              aria-label="Move down"
                              className="min-h-[44px] min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-white disabled:opacity-25"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveExercise(activeDay.id, pe.uid)}
                              aria-label={`Remove ${pe.exerciseName}`}
                              className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                          <label className="col-span-2 sm:col-span-1 bg-zinc-950/60 rounded-xl px-3 py-2">
                            <span className="block text-[10px] text-zinc-500">Type</span>
                            <select
                              value={pe.block}
                              onChange={(e) =>
                                handleUpdatePlannedExercise(activeDay.id, pe.uid, {
                                  block: e.target.value as LiftingBlock,
                                })
                              }
                              className="w-full bg-transparent text-xs font-semibold text-zinc-200 focus:outline-none"
                            >
                              {BLOCK_OPTIONS.map((b) => (
                                <option key={b} value={b} className="bg-zinc-900">
                                  {b}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="bg-zinc-950/60 rounded-xl px-3 py-2">
                            <span className="block text-[10px] text-zinc-500">
                              Sets{" "}
                              {activePhase.setsDelta !== 0
                                ? `(W${profile.quarterPlan.currentWeek}: ${scaledSets})`
                                : ""}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={pe.targetSets}
                              onChange={(e) =>
                                handleUpdatePlannedExercise(activeDay.id, pe.uid, {
                                  targetSets: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-full bg-transparent font-mono-num text-sm font-bold text-white focus:outline-none"
                            />
                          </label>

                          <label className="bg-zinc-950/60 rounded-xl px-3 py-2">
                            <span className="block text-[10px] text-zinc-500">
                              Reps / Hold
                            </span>
                            <input
                              type="text"
                              value={pe.targetReps}
                              onChange={(e) =>
                                handleUpdatePlannedExercise(activeDay.id, pe.uid, {
                                  targetReps: e.target.value,
                                })
                              }
                              className="w-full bg-transparent font-mono-num text-sm font-bold text-white focus:outline-none"
                            />
                          </label>

                          <label className="bg-zinc-950/60 rounded-xl px-3 py-2">
                            <span className="block text-[10px] text-zinc-500">
                              Set Rest (s)
                            </span>
                            <input
                              type="number"
                              step={15}
                              min={15}
                              max={300}
                              value={pe.restSeconds}
                              onChange={(e) =>
                                handleUpdatePlannedExercise(activeDay.id, pe.uid, {
                                  restSeconds: Math.max(15, Number(e.target.value) || 60),
                                })
                              }
                              className="w-full bg-transparent font-mono-num text-sm font-bold text-white focus:outline-none"
                            />
                          </label>

                          <label className="bg-zinc-950/60 rounded-xl px-3 py-2">
                            <span className="block text-[10px] text-zinc-500">
                              Next Ex (s)
                            </span>
                            <input
                              type="number"
                              step={15}
                              min={15}
                              max={300}
                              value={pe.transitionRestSeconds ?? 90}
                              onChange={(e) =>
                                handleUpdatePlannedExercise(activeDay.id, pe.uid, {
                                  transitionRestSeconds: Math.max(
                                    15,
                                    Number(e.target.value) || 90
                                  ),
                                })
                              }
                              className="w-full bg-transparent font-mono-num text-sm font-bold text-sky-300 focus:outline-none"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-3xl p-10 text-center space-y-3">
              <Dumbbell className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-sm text-zinc-400">
                No routine days yet. Generate one from your Tracks tab or click Add Day.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EXERCISE, STRETCH & YOGA LIBRARY */}
      {subTab === "library" && (
        <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">
                Exercise, Stretch & Yoga Library
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Showing {filteredExercises.length} of {exercises.length} movements
              </p>
            </div>

            {profile.routineDays.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400">Adding to</span>
                <select
                  value={activeDay?.id ?? ""}
                  onChange={(e) => setSelectedDayId(e.target.value)}
                  aria-label="Target day for adding exercises"
                  className="min-h-[42px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-lime-300 focus:outline-none focus:border-lime-400"
                >
                  {profile.routineDays.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.dayName} ({d.exercises.length})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(30);
                }}
                placeholder="Search exercises, stretches, or yoga poses (e.g. downward dog, plank, squat)..."
                className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {BLOCK_FILTERS.map((b) => {
                const active = blockFilter === b;
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      setBlockFilter(b);
                      setVisibleCount(30);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? "bg-lime-400/15 text-lime-300"
                        : "bg-zinc-950/70 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {b === "all" ? "All Types" : b}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={muscleFilter}
                onChange={(e) => {
                  setMuscleFilter(e.target.value);
                  setVisibleCount(30);
                }}
                aria-label="Filter by muscle"
                className="flex-1 min-w-[140px] min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-200 focus:outline-none focus:border-lime-400"
              >
                <option value="all">All Muscle Groups</option>
                {allMuscles.map((m) => (
                  <option key={m} value={m}>
                    {formatMuscleName(m)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setOnlyMyGear((v) => !v);
                  setVisibleCount(30);
                }}
                className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  onlyMyGear
                    ? "bg-lime-400/15 text-lime-300"
                    : "bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {onlyMyGear ? "My Gear Only" : "All Equipment"}
              </button>
            </div>
          </div>

          {dbLoading && exercises.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-zinc-400 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-lime-400" />
              <span>Loading exercise & yoga database...</span>
            </div>
          ) : filteredExercises.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              No exercises matched your filters. Try switching to All Types or All Equipment.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70 max-h-[600px] overflow-y-auto pr-1">
              {filteredExercises.slice(0, visibleCount).map((ex) => {
                const block = classifyExerciseBlock(ex);
                return (
                  <div
                    key={ex.id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDemo(ex)}
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-left group"
                    >
                      <ExerciseThumb exercise={ex} name={ex.name} sizeClass="w-12 h-12" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-zinc-100 group-hover:text-lime-300 transition-colors truncate">
                          {ex.name}
                        </div>
                        <div className="text-xs text-zinc-400 truncate mt-0.5">
                          <span className="text-lime-400/90 font-medium">{block}</span> ·{" "}
                          {ex.primaryMuscles.map(formatMuscleName).join(", ")} ·{" "}
                          {ex.equipment ? formatMuscleName(ex.equipment) : "Bodyweight"}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenDemo(ex)}
                        aria-label={`View form demo for ${ex.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-lime-400 hover:bg-zinc-800"
                      >
                        <Info className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddExerciseToDay(ex)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-zinc-800 hover:bg-lime-400 hover:text-zinc-950 text-zinc-100 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredExercises.length > visibleCount && (
                <div className="pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 30)}
                    className="w-full min-h-[46px] rounded-2xl bg-zinc-950/70 hover:bg-zinc-800 text-sm font-medium text-zinc-300"
                  >
                    Show 30 More ({filteredExercises.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
