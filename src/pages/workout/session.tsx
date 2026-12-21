/* Workout session pieces for the left panel: movement list, set logger and rest timer. Styles: ./Workout.css. */
import React from "react";
import { hasResult } from "../../planning/testDays";
import { ArrowRightLeft, Check, ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react";
import { ExerciseDBItem, SessionExercise } from "../../types";
import { formatMuscleName } from "../../catalogue/load";
import { ExerciseThumb } from "../../components/ExerciseThumb";
import type { SetField } from "./sessionEdits";
import { Button, IconButton, Term, cx } from "../../components/ui";

export function SessionList({
  exercises,
  exerciseMap,
  activeIdx,
  onOpen,
  onAdd,
}: {
  exercises: SessionExercise[];
  exerciseMap: Map<string, ExerciseDBItem>;
  activeIdx: number;
  onOpen: (idx: number) => void;
  onAdd: () => void;
}) {
  if (exercises.length === 0) {
    return (
      <div className="ip-wk-empty">
        <b style={{ color: "var(--ink)" }}>No movements yet</b>
        <span>Add one from the library, or type what you did with AI log below.</span>
        <Button variant="primary" icon={Plus} onClick={onAdd}>Add movement</Button>
      </div>
    );
  }
  return (
    <>
      <div className="ip-wk-stack">
      {exercises.map((ex, i) => {
        // A test is done once it has a result (see ActiveWorkoutTab's handleUpdateTest).
        const done = ex.testId ? (hasResult(ex.test) ? ex.sets.length : 0) : ex.sets.filter((s) => s.completed).length;
        return (
          <button
            key={ex.uid}
            type="button"
            className={cx("ip-wk-ex", done === ex.sets.length && ex.sets.length > 0 && "is-done")}
            aria-current={i === activeIdx ? "true" : undefined}
            onClick={() => onOpen(i)}
          >
            <ExerciseThumb exercise={exerciseMap.get(ex.exerciseId)} name={ex.exerciseName} sizeClass="w-12 h-12" />
            <span style={{ minWidth: 0 }}>
              <b>{ex.exerciseName}</b>
              <span className="ip-wk-meta">
                {ex.testId ? (done ? "Test · recorded" : "Test · record a result") : `${ex.sets.length} sets · ${ex.equipment ? formatMuscleName(ex.equipment) : "Bodyweight"}`}
                {ex.block === "Rehab & Mobility" ? <> · <Term id="prehab">Prehab</Term></> : ""}
              </span>
              <span className="ip-wk-dots" aria-hidden>
                {ex.sets.map((s) => <i key={s.id} className={cx(s.completed && "is-on")} />)}
              </span>
            </span>
            <span className="ip-wk-prog">{done}/{ex.sets.length}</span>
            <ChevronRight aria-hidden />
          </button>
        );
      })}
      </div>
      <Button variant="ghost" icon={Plus} onClick={onAdd} className="ip-wk-add">Add movement</Button>
    </>
  );
}

export function RestTimer({
  label,
  secondsLeft,
  total,
  onAdd,
  onStop,
}: {
  label: string;
  secondsLeft: number;
  total: number;
  onAdd: () => void;
  onStop: () => void;
}) {
  const m = Math.floor(secondsLeft / 60);
  const s = String(secondsLeft % 60).padStart(2, "0");
  return (
    <div className="ip-wk-rest" role="timer" aria-label={`${label}: ${m}:${s}`}>
      <span className="ip-label">{label}</span>
      <span className="ip-wk-rest-t">{m}:{s}</span>
      <span className="ip-wk-rest-bar"><i style={{ width: `${Math.min(100, (1 - secondsLeft / Math.max(1, total)) * 100)}%` }} /></span>
      <Button size="sm" variant="ghost" onClick={onAdd}>+15 s</Button>
      <IconButton size="sm" icon={X} label="Stop rest timer" onClick={onStop} />
    </div>
  );
}

export function SetLogger({
  exercise,
  index,
  total,
  unit,
  lastTime,
  gearWarning,
  rest,
  nextName,
  onBack,
  onPrev,
  onNext,
  onToggleSet,
  onUpdateSet,
  onAddSet,
  onRemoveSet,
  onSwap,
  onRemoveExercise,
  test,
}: {
  exercise: SessionExercise;
  index: number;
  total: number;
  unit: string;
  lastTime: string | null;
  gearWarning: boolean;
  rest: React.ReactNode;
  nextName?: string;
  onBack: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleSet: (setId: string) => void;
  onUpdateSet: (setId: string, field: SetField, value: string) => void;
  onAddSet: () => void;
  onRemoveSet: (setId: string) => void;
  onSwap: () => void;
  onRemoveExercise: () => void;
  /** On a test day: the result logger, shown instead of sets. */
  test?: React.ReactNode;
}) {
  const ex = exercise;
  // The first set not ticked yet is the one to do now.
  const currentSetId = ex.sets.find((s) => !s.completed)?.id;
  return (
    <>
      <div className="ip-wk-lognav">
        <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={onBack}>All movements</Button>
        <span className="ip-wk-grow" />
        <span className="ip-wk-pos">{index + 1} / {total}</span>
        <IconButton size="sm" icon={ChevronLeft} label="Previous movement" onClick={onPrev} disabled={index === 0} />
        <IconButton size="sm" icon={ChevronRight} label="Next movement" onClick={onNext} disabled={index >= total - 1} />
      </div>

      <div className="ip-wk-title">
        <h2>{ex.exerciseName}</h2>
        <span className="ip-wk-meta">
          {test ? "Test" : `${ex.sets.length} sets${ex.timed ? ", timed" : ""}`} · {ex.equipment ? formatMuscleName(ex.equipment) : "Bodyweight"} · rest {ex.restSeconds} s
          {lastTime ? ` · last time ${lastTime}` : ""}
        </span>
      </div>

      {ex.notes && <div className="ip-wk-note">{ex.notes}</div>}
      {gearWarning && <div className="ip-wk-note is-warn">This uses gear you marked as taken today. Swap it for a free-gear option.</div>}

      {test ?? <div className="ip-wk-sets">
        <div className="ip-wk-set is-head" aria-hidden>
          <span>Set</span><span>{unit}</span><span>{ex.timed ? "Secs" : "Reps"}</span><span>RPE</span><span /><span />
        </div>
        {ex.sets.map((s, si) => (
          <div key={s.id} className={cx("ip-wk-set", s.completed && "is-done", s.id === currentSetId && "is-current")}>
            <span className="ip-wk-set-n">{si + 1}{s.form && <i className="ip-wk-fmark" title="Form check saved">F</i>}</span>
            <input name="set-weight" type="number" inputMode="decimal" min={0} step="0.5" value={s.weight} aria-label={`Set ${si + 1} weight (${unit})`} onChange={(e) => onUpdateSet(s.id, "weight", e.target.value)} />
            {ex.timed
              ? <input name="set-seconds" type="number" inputMode="numeric" min={0} step={5} value={s.seconds ?? 0} aria-label={`Set ${si + 1} seconds`} onChange={(e) => onUpdateSet(s.id, "seconds", e.target.value)} />
              : <input name="set-reps" type="number" inputMode="numeric" min={0} value={s.reps} aria-label={`Set ${si + 1} reps`} onChange={(e) => onUpdateSet(s.id, "reps", e.target.value)} />}
            <input name="set-rpe" type="number" inputMode="decimal" min={1} max={10} step="0.5" value={s.rpe ?? ""} placeholder="–" aria-label={`Set ${si + 1} RPE`} onChange={(e) => onUpdateSet(s.id, "rpe", e.target.value)} />
            <button type="button" className="ip-wk-tick" aria-pressed={s.completed ? "true" : "false"} aria-label={`Set ${si + 1} done`} onClick={() => onToggleSet(s.id)}>
              <Check aria-hidden />
            </button>
            <button type="button" className="ip-wk-del" aria-label={`Delete set ${si + 1}`} onClick={() => onRemoveSet(s.id)}>
              <Trash2 aria-hidden />
            </button>
          </div>
        ))}
      </div>}

      <div className="ip-wk-row">
        {!test && <Button size="sm" variant="ghost" icon={Plus} onClick={onAddSet}>Add set</Button>}
        {!test && <Button size="sm" variant="ghost" icon={ArrowRightLeft} onClick={onSwap}>Swap</Button>}
        <Button size="sm" variant="danger-ghost" icon={Trash2} onClick={onRemoveExercise}>Remove</Button>
      </div>

      {rest}

      {nextName && (
        <Button iconRight={ChevronRight} onClick={onNext} block>
          Next: {nextName}
        </Button>
      )}
    </>
  );
}
