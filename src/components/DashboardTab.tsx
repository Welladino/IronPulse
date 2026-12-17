import "./Progress.css";
import { PlanHero, PlanTile } from "./Plan/PlanHome";
import { InfoFacts, InfoSection, PageInfo, Pagination, SegmentedControl, Select, StatTile, Tiles, usePagination } from "./ui";
import { TestDaysCard } from "./TestDays/TestDaysCard";
import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  ChevronDown,
  ChevronUp,
  Trash2,
  Edit3,
  Check,
} from "lucide-react";
import { HealthCard } from "./Health/HealthCard";
import { JointComfort, LoggedWorkout, UserProfile } from "../types";
import { formatMuscleName } from "../lib/exerciseDb";
import {
  calculateVolume,
  estimateOneRepMax,
  getPhaseForWeek,
} from "../lib/storage";

interface DashboardTabProps {
  profile: UserProfile;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
}

const COMFORT_OPTIONS: JointComfort[] = ["Pain-Free", "Mild Tightness", "Flared Up"];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  profile,
  onUpdateProfile,
}) => {
  const sections = [
    { id: "trends", title: "Trends", summary: "Volume and strength" },
    { id: "history", title: "History", summary: `${profile.workoutHistory.length} workouts logged` },
    { id: "tests", title: "Test days", summary: profile.testDays?.length ? `${profile.testDays.length} test days logged` : "Compare test results" },
    { id: "watch", title: "Apple Watch", summary: profile.health ? "Sleep and recovery" : "Import health data" },
  ] as const;
  const [view, setView] = useState<typeof sections[number]["id"] | null>(null);
  const activeSection = sections.find((section) => section.id === view);
  const navigate = (id: typeof view) => {
    setView(id);
    window.scrollTo({ top: 0 });
  };
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedExerciseName, setSelectedExerciseName] = useState<string>("");

  const history = profile.workoutHistory;
  const workouts = usePagination(history, 5);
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

  const [volumeRange, setVolumeRange] = useState<"7" | "30" | "all">(
    stats.workoutsThisWeek ? "7" : "all"
  );
  const muscleVolumeData = useMemo(() => {
    const now = Date.now();
    const source = volumeRange === "all" ? history : history.filter(
      (w) => now - Date.parse(w.date) <= Number(volumeRange) * 86400000
    );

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
  }, [history, volumeRange]);

  // Prefer a lift with enough data to plot, keeping all logged exercises selectable.
  const { loggedExerciseNames, defaultExercise } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const workout of history) {
      const weighted = new Set<string>();
      for (const ex of workout.exercises) {
        if (!counts.has(ex.exerciseName)) counts.set(ex.exerciseName, 0);
        if (ex.sets.some((set) => set.completed && set.weight > 0)) weighted.add(ex.exerciseName);
      }
      for (const name of weighted) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const names = [...counts.keys()].sort();
    const best = names.reduce((a, b) => (counts.get(b) ?? 0) > (counts.get(a) ?? 0) ? b : a, names[0] ?? "");
    return { loggedExerciseNames: names, defaultExercise: best };
  }, [history]);
  const activeExName = loggedExerciseNames.includes(selectedExerciseName) ? selectedExerciseName : defaultExercise;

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
    <div className="ip-progress">
      <PageInfo eyebrow={`Week ${profile.quarterPlan.currentWeek} of 12 · ${activePhase.name}`} title="Progress">
        <InfoSection label="Athlete">
          <InfoFacts
            items={[
              { label: "Name", value: profile.name },
              { label: "Age", value: profile.age },
              { label: "Week", value: `${profile.quarterPlan.currentWeek} of 12` },
              { label: "Sessions logged", value: history.length },
            ]}
          />
        </InfoSection>
        <InfoSection label="What this page is for">
          <p>How your training is going: sessions this week, total volume, your streak and how many sessions were pain-free.</p>
          <p>Trends shows volume and strength. Open History to review or edit workouts, Test days to compare results, or Watch to manage Apple Watch data.</p>
        </InfoSection>
        {history.length === 0 && (
          <InfoSection label="No history yet">
            <p>Log a workout to start tracking. Your sessions, charts and streak will show up here.</p>
          </InfoSection>
        )}
      </PageInfo>

      <PlanHero title={activeSection?.title ?? "Progress"} backLabel="Progress"
        onBack={view ? () => navigate(null) : undefined} context={profile.quarterPlan.title || "Training overview"}
        week={profile.quarterPlan.currentWeek} phase={activePhase.name} />

      {!view && <>
        <Tiles>
          <StatTile label="Sessions · 7 days" value={stats.workoutsThisWeek} note={`${history.length} logged in total`} />
          <StatTile label="Total volume" value={stats.totalVolume.toLocaleString()} unit={profile.unit} note="All workouts" />
          <StatTile label="Active streak" value={stats.streak} unit={stats.streak === 1 ? "session" : "sessions"} note="Up to 4 days apart" />
          <StatTile
            label="Pain-free sessions"
            value={history.length > 0 ? `${Math.round((stats.comfortCounts.painFree / history.length) * 100)}%` : "—"}
            note={history.length ? `${stats.comfortCounts.painFree} of ${history.length} sessions` : undefined}
            delta={stats.comfortCounts.flared > 0 ? `${stats.comfortCounts.flared} flared` : undefined}
            trend="down"
          />
        </Tiles>

        <nav className="ip-plan-grid" aria-label="Progress sections">
          {sections.map(({ id, title, summary }) => (
            <PlanTile key={id} id={id} title={title} summary={[summary]} state="done" onOpen={() => navigate(id)} />
          ))}
        </nav>
      </>}

      <div hidden={view !== "tests"}><TestDaysCard profile={profile} /></div>
      <div hidden={view !== "watch"}><HealthCard profile={profile} onUpdateProfile={onUpdateProfile} /></div>

      {view === "trends" && (history.length > 0 ? (
        <div className="ip-progress-trends">
          <section className="ip-progress-card">
            <header>
              <h2>Volume by muscle group</h2>
              <p>Weight × reps for completed sets · {profile.unit}</p>
            </header>
            <SegmentedControl label="Volume period" block value={volumeRange} onChange={setVolumeRange}
              options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "all", label: "All time" }]} />
            {muscleVolumeData.length ? (
              <ol className="ip-volume-list">
                {muscleVolumeData.map(({ muscle, volume }) => (
                  <li key={muscle}>
                    <span>{muscle}</span>
                    <span className="ip-volume-track" aria-hidden="true">
                      <span style={{ width: `${100 * volume / (muscleVolumeData[0].volume || 1)}%` }} />
                    </span>
                    <b>{volume.toLocaleString()}</b>
                  </li>
                ))}
              </ol>
            ) : <p className="ip-muted">No weighted sets in this period.</p>}
          </section>

          <section className="ip-progress-card">
            <header>
              <h2>Strength progression</h2>
              <p>Estimated one-rep max and heaviest set · {profile.unit}</p>
            </header>
            <Select
              label="Exercise for the strength chart"
              hideLabel
              className="ip-db-exsel"
              value={activeExName || null}
              onChange={setSelectedExerciseName}
              options={loggedExerciseNames.map((name) => ({ value: name, label: name }))}
            />

            <div className="ip-progress-line">
              {progressionData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progressionData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      stroke="var(--ink-muted)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="var(--ink-muted)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--line-strong)",
                        borderRadius: "12px",
                        color: "var(--ink)",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                      type="monotone"
                      dataKey="est1RM"
                      name={`Est. 1RM (${profile.unit})`}
                      stroke="var(--volt-ink)"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "var(--volt-ink)" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="topWeight"
                      name={`Top Set (${profile.unit})`}
                      stroke="var(--blue)"
                      strokeWidth={2}
                      dot={{ r: 3.5, fill: "var(--blue)" }}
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
      ))}

      {/* Editable Recent Workout History */}
      <section hidden={view !== "history"} className="ip-progress-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-white">Recent Workout History</h2>
          <span aria-live="polite" className="text-xs font-mono-num text-zinc-400">
            {workouts.pages > 1 ? `${workouts.start}–${workouts.end} of ${history.length}` : `${history.length} total`}
          </span>
        </div>

        {history.length === 0 ? (
          <div className="py-6 text-center text-sm text-zinc-500">
            No logged workouts yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {workouts.items.map((w: LoggedWorkout) => {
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
                      aria-expanded={isExpanded}
                      className="flex-1 min-w-0 min-h-[44px] text-left flex items-center justify-between gap-3"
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
                        className="ip-btn ip-iconbtn ip-btn-danger-ghost"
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
                            <input name="session-name"
                              type="text"
                              value={w.dayName}
                              onChange={(e) =>
                                handleEditWorkoutMeta(w.id, { dayName: e.target.value })
                              }
                              className="w-full min-h-[40px] px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
                            />
                          </div>
                          <Select
                            label="Quarter week"
                            block
                            value={String(w.weekNumber ?? 1)}
                            onChange={(v) => handleEditWorkoutMeta(w.id, { weekNumber: Number(v) })}
                            options={Array.from({ length: 12 }, (_, idx) => ({ value: String(idx + 1), label: `Week ${idx + 1}` }))}
                          />
                          <Select
                            label="Joint comfort"
                            block
                            value={comfort}
                            onChange={(v) => handleEditWorkoutMeta(w.id, { jointComfort: v })}
                            options={COMFORT_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
                          />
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
                                  <input name="set-weight"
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
                                  <input name="set-reps"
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
        <Pagination label="Workout history pages" page={workouts.page} pages={workouts.pages}
          onChange={(page) => {
            if (page === workouts.page) return;
            setEditingId(null);
            setExpandedId(null);
            workouts.setPage(page);
          }} />
      </section>
    </div>
  );
};
