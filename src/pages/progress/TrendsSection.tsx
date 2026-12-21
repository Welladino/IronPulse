/* Progress → Trends: volume by muscle group and strength over time for one lift. */
import { SegmentedControl, Select } from "../../components/ui";
import { useMemo, useState } from "react";
import { ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from "recharts";
import { UserProfile } from "../../types";
import { formatMuscleName } from "../../catalogue/load";
import { estimateOneRepMax } from "../../data/storage";

export function TrendsSection({ profile, recent }: { profile: UserProfile; recent: boolean }) {
  const history = profile.workoutHistory;
  const [selectedExerciseName, setSelectedExerciseName] = useState<string>("");
  const [volumeRange, setVolumeRange] = useState<"7" | "30" | "all">(
    recent ? "7" : "all"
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

  return (
    history.length > 0 ? (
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
  )
  );
}
