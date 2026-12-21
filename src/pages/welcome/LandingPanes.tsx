/* The landing page's app previews. They use the real app components with the demo's sample athlete, so they look like
 * the app does today: the Plan overview, a live set logger you can tick, and the Progress tiles with training days.
 * Opening anything deeper goes to the demo. Styles: ./Landing.css (.ip-lp-app scales them to fit the window). */
import { useMemo, useState } from "react";
import type { ActiveSession, AppStore } from "../../types";
import { buildDemoStore } from "../../demo/profile";
import { getPhaseForWeek } from "../../data/storage";
import { PlanHero, PlanTile } from "../plan/PlanHome";
import { SetLogger } from "../workout/session";
import { addSet, lastLogged, removeSet, sessionFromDay, setValue, toggleSet } from "../workout/sessionEdits";
import { stripDayPrefix } from "../workout/weekView";
import { ActivityGraph } from "../progress/ActivityGraph";
import { StatTile, Tiles } from "../../components/ui";
import "../progress/Progress.css";
import { setText } from "../../training/timedSets";

/** The demo athlete, built once per page. */
export function useDemoAthlete() {
  return useMemo<AppStore["profiles"][number]>(() => {
    const store = buildDemoStore();
    return store.profiles.find((p) => p.id === store.activeProfileId) ?? store.profiles[0];
  }, []);
}

type Athlete = ReturnType<typeof useDemoAthlete>;

export function WorkoutPane({ athlete }: { athlete: Athlete }) {
  const qp = athlete.quarterPlan;
  const [session, setSession] = useState<ActiveSession>(() => {
    const day = athlete.routineDays[0];
    let s = sessionFromDay(day, { exerciseMap: new Map(), phase: getPhaseForWeek(qp, qp.currentWeek), week: qp.currentWeek, history: athlete.workoutHistory });
    // Two sets in, so the green "do this one now" row is part-way down.
    const first = s.exercises[0];
    first?.sets.slice(0, 2).forEach((set) => { s = toggleSet(s, first.uid, set.id).session; });
    return s;
  });
  const [idx, setIdx] = useState(0);
  const ex = session.exercises[idx];
  const all = session.exercises.flatMap((e) => e.sets);
  const done = all.filter((s) => s.completed);
  const volume = done.reduce((n, s) => n + s.weight * s.reps, 0);
  const last = ex ? lastLogged(athlete.workoutHistory, ex.exerciseId, ex.exerciseName) : null;
  if (!ex) return null;
  return (
    <section className="ip-wk-pane ip-wk-left ip-lp-wk">
      <div className="ip-wk-head">
        <span className="ip-label">In session · Week {qp.currentWeek}</span>
        <div className="ip-wk-titlerow"><h1>{stripDayPrefix(session.dayName)}</h1></div>
        <div className="ip-wk-live">
          <StatTile label="Sets" value={`${done.length}/${all.length}`} />
          <StatTile label="Volume" value={volume.toLocaleString()} unit={athlete.unit} />
          <StatTile label="Effort" value="–" />
        </div>
      </div>
      <div className="ip-lp-wk-log">
        <SetLogger
          exercise={ex} index={idx} total={session.exercises.length} unit={athlete.unit}
          lastTime={last ? setText(last) : null} gearWarning={false} rest={null}
          nextName={session.exercises[idx + 1]?.exerciseName}
          onBack={() => setIdx(0)} onPrev={() => setIdx((i) => Math.max(0, i - 1))} onNext={() => setIdx((i) => Math.min(session.exercises.length - 1, i + 1))}
          onToggleSet={(id) => setSession((s) => toggleSet(s, ex.uid, id).session)}
          onUpdateSet={(id, field, value) => setSession((s) => setValue(s, ex.uid, id, field, value))}
          onAddSet={() => setSession((s) => addSet(s, ex.uid))}
          onRemoveSet={(id) => setSession((s) => removeSet(s, ex.uid, id))}
          onSwap={() => {}} onRemoveExercise={() => {}}
        />
      </div>
    </section>
  );
}

export function PlanPane({ athlete, onDemo }: { athlete: Athlete; onDemo: () => void }) {
  const qp = athlete.quarterPlan;
  const phase = getPhaseForWeek(qp, qp.currentWeek);
  const tracks = (qp.tracks ?? []).filter((t) => t.enabled).map((t) => t.name);
  const days = athlete.routineDays.map((d) => stripDayPrefix(d.dayName));
  return (
    <>
      <PlanHero title="Your 12 weeks" context={qp.title || "Your plan"} week={qp.currentWeek} phase={phase.name} />
      <nav className="ip-plan-grid" aria-label="Plan sections">
        <PlanTile id="you" title="You" summary={[athlete.goals.join(", "), `${athlete.experienceLevel ?? ""} · ${athlete.injuries.length} injury noted`]} state="done" onOpen={onDemo} />
        <PlanTile id="tracks" title="Tracks" summary={[tracks.join(", ") || "Strength"]} state="done" onOpen={onDemo} />
        <PlanTile id="routine" title="Routine" summary={[days.join(" · "), `${qp.phases.length} phases`]} state="done" onOpen={onDemo} />
        <PlanTile id="calendar" title="Calendar" summary={[`Week ${qp.currentWeek} of 12`, phase.name.replace(/^Phase \d+\s*·\s*/, "")]} state="done" onOpen={onDemo} />
      </nav>
    </>
  );
}

export function ProgressPane({ athlete }: { athlete: Athlete }) {
  const history = athlete.workoutHistory;
  const week = history.filter((w) => Date.now() - new Date(w.date).getTime() <= 7 * 86_400_000).length;
  const volume = history.reduce((n, w) => n + (w.totalVolume || 0), 0);
  const painFree = history.filter((w) => !w.jointComfort || w.jointComfort === "Pain-Free").length;
  return (
    <div className="ip-progress">
      <Tiles>
        <StatTile label="Sessions · 7 days" value={week} note={`${history.length} logged in total`} />
        <StatTile label="Total volume" value={volume.toLocaleString()} unit={athlete.unit} note="All workouts" />
        <StatTile label="Pain-free sessions" value={history.length ? `${Math.round((painFree / history.length) * 100)}%` : "—"} note={`${painFree} of ${history.length} sessions`} />
        <StatTile label="Week" value={`${athlete.quarterPlan.currentWeek}/12`} note="Of this 12-week block" />
      </Tiles>
      <ActivityGraph history={history} />
    </div>
  );
}
