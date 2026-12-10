import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  Flame,
  TrendingUp,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Trash2,
  Edit3,
  Check,
  Sparkles,
  HeartPulse,
} from "lucide-react";
import { ExerciseDBItem, JointComfort, LoggedWorkout, UserProfile } from "../types";
import { formatMuscleName } from "../lib/exerciseDb";
import {
  buildSampleWorkoutHistory,
  calculateVolume,
  estimateOneRepMax,
  getPhaseForWeek,
} from "../lib/storage";

interface DashboardTabProps {
  profile: UserProfile;
  exerciseMap: Map<string, ExerciseDBItem>;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
}

const COMFORT_OPTIONS: JointComfort[] = ["Pain-Free", "Mild Tightness", "Flared Up"];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  profile,
  exerciseMap,
  onUpdateProfile,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedExerciseName, setSelectedExerciseName] = useState<string>("");

  const history = profile.workoutHistory;
  const activePhase = getPhaseForWeek(profile.quarterPlan, profile.quarterPlan.currentWeek);

  // KPIs
  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 86400000;
    const workoutsThisWeek = history.filter(
      (w) => now - new Date(w.date).getTime() <= sevenDaysMs
    ).length;

    const totalVolume = history.reduce((acc, w) => acc + (w.totalVolume || 0), 0);

    // Compute streak (consecutive days/sessions with <= 4 days gap from most recent)
    let streak = 0;
    if (history.length > 0) {
      const sortedDates = [...history]
        .map((w) => new Date(w.date).getTime())
        .sort((a, b) => b - a);
      const daysSinceLast = (now - sortedDates[0]) / 86400000;
      if (daysSinceLast <= 4) {
        streak = 1;
        for (let i = 1; i < sortedDates.length; i++) {
          const gap = (sortedDates[i - 1] - sortedDates[i]) / 86400000;
          if (gap <= 4) {
            streak++;
          } else {
            break;
          }
        }
      }
    }

    const comfortCounts = {
      painFree: history.filter((w) => !w.jointComfort || w.jointComfort === "Pain-Free").length,
      tight: history.filter((w) => w.jointComfort === "Mild Tightness").length,
      flared: history.filter((w) => w.jointComfort === "Flared Up").length,
    };

    return { workoutsThisWeek, totalVolume, streak, comfortCounts };
  }, [history]);

  // Weekly Volume by Muscle Group
  const muscleVolumeData = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 86400000;
    const recent = history.filter(
      (w) => now - new Date(w.date).getTime() <= sevenDaysMs
    );
    const source = recent.length > 0 ? recent : history;

    const map = new Map<string, number>();
    for (const w of source) {
      for (const ex of w.exercises) {
        const vol = ex.sets
          .filter((s) => s.completed)
          .reduce((a, s) => a + s.weight * s.reps, 0);
        if (vol <= 0) continue;
        const primary = ex.primaryMuscles[0] ?? "other";
        const label = formatMuscleName(primary);
        map.set(label, (map.get(label) ?? 0) + Math.round(vol));
      }
    }

    return Array.from(map.entries())
      .map(([muscle, volume]) => ({ muscle, volume }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 8);
  }, [history]);

  // Available exercises in history for 1RM chart
  const loggedExerciseNames = useMemo(() => {
    const set = new Set<string>();
    history.forEach((w) => w.exercises.forEach((ex) => set.add(ex.exerciseName)));
    return Array.from(set).sort();
  }, [history]);

  const activeExName = useMemo(() => {
    if (selectedExerciseName && loggedExerciseNames.includes(selectedExerciseName)) {
      return selectedExerciseName;
    }
    return loggedExerciseNames[0] ?? "";
  }, [selectedExerciseName, loggedExerciseNames]);

  // 1RM & Top Weight progression
  const progressionData = useMemo(() => {
    if (!activeExName) return [];
    const points: { date: string; est1RM: number; topWeight: number }[] = [];

    const chronological = [...history].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    for (const w of chronological) {
      const match = w.exercises.find(
        (ex) => ex.exerciseName.toLowerCase() === activeExName.toLowerCase()
      );
      if (!match) continue;
      const doneSets = match.sets.filter((s) => s.completed && s.weight > 0);
      if (doneSets.length === 0) continue;

      const best1RM = Math.max(
        ...doneSets.map((s) => estimateOneRepMax(s.weight, s.reps))
      );
      const topWeight = Math.max(...doneSets.map((s) => s.weight));

      points.push({
        date: w.date.slice(5, 10),
        est1RM: best1RM,
        topWeight,
      });
    }

    return points;
  }, [history, activeExName]);

  const handleLoadSample = () => {
    const samples = buildSampleWorkoutHistory(exerciseMap);
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: samples,
    }));
  };

  const handleDeleteWorkout = (id: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: prev.workoutHistory.filter((w) => w.id !== id),
    }));
  };

  const handleEditSet = (
    workoutId: string,
    exUid: string,
    setId: string,
    field: "weight" | "reps",
    value: number
  ) => {
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: prev.workoutHistory.map((w) => {
        if (w.id !== workoutId) return w;
        const nextEx = w.exercises.map((ex) => {
          if (ex.uid !== exUid) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) =>
              s.id === setId ? { ...s, [field]: Math.max(0, value) } : s
            ),
          };
        });
        return {
          ...w,
          exercises: nextEx,
          totalVolume: calculateVolume({ exercises: nextEx }),
        };
      }),
    }));
  };

  const handleEditWorkoutMeta = (
    workoutId: string,
    patch: Partial<Pick<LoggedWorkout, "dayName" | "jointComfort" | "weekNumber">>
  ) => {
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: prev.workoutHistory.map((w) =>
        w.id === workoutId ? { ...w, ...patch } : w
      ),
    }));
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Progress Dashboard
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {profile.name} (Age {profile.age}) · Week {profile.quarterPlan.currentWeek}/12 ({activePhase.name})
          </p>
        </div>

        {history.length === 0 && (
          <button
            type="button"
            onClick={handleLoadSample}
            className="min-h-[44px] px-4 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-lime-400 text-zinc-200 text-sm font-semibold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-lime-400" />
            Load Demo History
          </button>
        )}
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-zinc-400">This Week</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1">
              {stats.workoutsThisWeek}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-lime-400/10 border border-lime-400/20 flex items-center justify-center text-lime-400 shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs text-zinc-400">Total Volume</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1 truncate">
              {stats.totalVolume.toLocaleString()}{" "}
              <span className="text-xs font-normal text-zinc-400">{profile.unit}</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-lime-400/10 flex items-center justify-center text-lime-400 shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-zinc-400">Active Streak</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1">
              {stats.streak}{" "}
              <span className="text-xs font-normal text-zinc-400">
                {stats.streak === 1 ? "session" : "sessions"}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-400/10 flex items-center justify-center text-amber-400 shrink-0">
            <Flame className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-zinc-400">Pain-Free Sessions</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1">
              {history.length > 0
                ? `${Math.round((stats.comfortCounts.painFree / history.length) * 100)}%`
                : "—"}
            </div>
            {stats.comfortCounts.flared > 0 && (
              <div className="text-[11px] text-rose-400 mt-0.5">
                {stats.comfortCounts.flared} flared
              </div>
            )}
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center text-emerald-400 shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Charts */}
      {history.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Chart 1: Weekly Volume by Muscle Group */}
          <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Volume by Muscle Group ({profile.unit})
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {stats.workoutsThisWeek > 0 ? "Last 7 days" : "All logged workouts"}
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={muscleVolumeData} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis
                    dataKey="muscle"
                    stroke="#a1a1aa"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#a1a1aa"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#18181b",
                      borderColor: "#3f3f46",
                      borderRadius: "12px",
                      color: "#f4f4f5",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="volume" name={`Volume (${profile.unit})`} fill="#a3e635" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 2: Estimated 1RM / Top Set Weight */}
          <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Strength Progression ({profile.unit})
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Estimated 1RM & Top Set Weight
                </p>
              </div>

              <select
                value={activeExName}
                onChange={(e) => setSelectedExerciseName(e.target.value)}
                aria-label="Select exercise for progression chart"
                className="max-w-[210px] min-h-[40px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-lime-400"
              >
                {loggedExerciseNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-64 w-full">
              {progressionData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progressionData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="#a1a1aa"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#a1a1aa"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#18181b",
                        borderColor: "#3f3f46",
                        borderRadius: "12px",
                        color: "#f4f4f5",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      dataKey="est1RM"
                      name={`Est. 1RM (${profile.unit})`}
                      stroke="#a3e635"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#a3e635" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="topWeight"
                      name={`Top Set (${profile.unit})`}
                      stroke="#38bdf8"
                      strokeWidth={2}
                      dot={{ r: 3.5, fill: "#38bdf8" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                  Log weighted sets for this exercise to chart progression.
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="bg-zinc-900 border border-dashed border-zinc-800 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-zinc-400">
            Complete a workout or load demo history to visualize volume and 1RM progression.
          </p>
        </div>
      )}

      {/* Editable Recent Workout History */}
      <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Workout History</h2>
          <span className="text-xs font-mono-num text-zinc-400">
            {history.length} total
          </span>
        </div>

        {history.length === 0 ? (
          <div className="py-6 text-center text-sm text-zinc-500">
            No logged workouts yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {history.map((w: LoggedWorkout) => {
              const isExpanded = expandedId === w.id;
              const isEditing = editingId === w.id;
              const comfort = w.jointComfort ?? "Pain-Free";
              const comfortColor =
                comfort === "Pain-Free"
                  ? "text-lime-400"
                  : comfort === "Mild Tightness"
                  ? "text-amber-300"
                  : "text-rose-400";

              return (
                <div key={w.id} className="py-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : w.id)}
                      className="flex-1 min-h-[44px] text-left flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white text-sm sm:text-base truncate">
                          {w.dayName}
                        </div>
                        <div className="text-xs text-zinc-400 font-mono-num mt-0.5 flex flex-wrap items-center gap-x-1.5">
                          <span>{w.date.slice(0, 10)}</span>
                          <span>· W{w.weekNumber ?? 1}</span>
                          <span>· {w.durationMinutes} min</span>
                          <span>· {w.totalVolume.toLocaleString()} {profile.unit}</span>
                          <span className={`font-sans font-medium ${comfortColor}`}>
                            · {comfort}
                          </span>
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedId(w.id);
                          setEditingId(isEditing ? null : w.id);
                        }}
                        aria-label="Edit workout"
                        className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                          isEditing
                            ? "bg-lime-400 text-zinc-950"
                            : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                        }`}
                      >
                        {isEditing ? <Check className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWorkout(w.id)}
                        aria-label="Delete workout"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-zinc-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-3.5 space-y-3">
                      {isEditing && (
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] text-zinc-500 mb-1">
                              Session Title
                            </label>
                            <input
                              type="text"
                              value={w.dayName}
                              onChange={(e) =>
                                handleEditWorkoutMeta(w.id, { dayName: e.target.value })
                              }
                              className="w-full min-h-[40px] px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-zinc-500 mb-1">
                              Quarter Week
                            </label>
                            <select
                              value={w.weekNumber ?? 1}
                              onChange={(e) =>
                                handleEditWorkoutMeta(w.id, {
                                  weekNumber: Number(e.target.value),
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-lime-400"
                            >
                              {Array.from({ length: 12 }).map((_, idx) => (
                                <option key={idx + 1} value={idx + 1}>
                                  Week {idx + 1}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-zinc-500 mb-1">
                              Joint Comfort
                            </label>
                            <select
                              value={comfort}
                              onChange={(e) =>
                                handleEditWorkoutMeta(w.id, {
                                  jointComfort: e.target.value as JointComfort,
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-lime-400"
                            >
                              {COMFORT_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      {w.exercises.map((ex) => (
                        <div key={ex.uid} className="space-y-1.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                            <span>{ex.exerciseName}</span>
                            {ex.block && (
                              <span className="text-[11px] font-normal text-zinc-500">
                                · {ex.block}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {ex.sets.map((s, idx) =>
                              isEditing ? (
                                <div
                                  key={s.id}
                                  className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1"
                                >
                                  <span className="text-[11px] text-zinc-500 font-mono-num">
                                    #{idx + 1}
                                  </span>
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={s.weight}
                                    onChange={(e) =>
                                      handleEditSet(
                                        w.id,
                                        ex.uid,
                                        s.id,
                                        "weight",
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-14 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 font-mono-num text-xs text-white text-center"
                                  />
                                  <span className="text-xs text-zinc-500">×</span>
                                  <input
                                    type="number"
                                    value={s.reps}
                                    onChange={(e) =>
                                      handleEditSet(
                                        w.id,
                                        ex.uid,
                                        s.id,
                                        "reps",
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-11 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 font-mono-num text-xs text-white text-center"
                                  />
                                </div>
                              ) : (
                                <span
                                  key={s.id}
                                  className="text-xs font-mono-num text-zinc-400"
                                >
                                  {s.weight}
                                  {profile.unit}×{s.reps}
                                  {idx < ex.sets.length - 1 ? " ·" : ""}
                                </span>
                              )
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
