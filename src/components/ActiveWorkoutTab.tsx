import React, { useEffect, useState } from "react";
import {
  Play,
  Plus,
  Check,
  Info,
  ArrowRightLeft,
  Timer,
  Send,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Dumbbell,
  X,
  ShieldPlus,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";
import {
  ActiveSession,
  ExerciseDBItem,
  JointComfort,
  LoggedWorkout,
  RoutineDay,
  SessionExercise,
  UserProfile,
} from "../types";
import {
  classifyExerciseBlock,
  formatMuscleName,
  getCandidateExercisesForAI,
  getDefaultRestForBlock,
  getPrehabWarmupForInjuries,
} from "../lib/exerciseDb";
import { calculateVolume, getPhaseForWeek, uid } from "../lib/storage";
import { ExerciseThumb } from "./ExerciseThumb";
import { SwapExerciseModal } from "./SwapExerciseModal";
import { ExercisePickerModal } from "./ExercisePickerModal";

interface ActiveWorkoutTabProps {
  profile: UserProfile;
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onWorkoutSaved: () => void;
}

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore audio restrictions
  }
}

const EXCLUDE_CHIPS = [
  { id: "bench", label: "No Bench" },
  { id: "rack", label: "No Rack" },
  { id: "cable", label: "No Cables" },
  { id: "machine", label: "No Machines" },
];

const COMFORT_OPTIONS: { value: JointComfort; desc: string }[] = [
  { value: "Pain-Free", desc: "Joints felt smooth & strong" },
  { value: "Mild Tightness", desc: "Manageable tightness, monitor" },
  { value: "Flared Up", desc: "Discomfort — scale back next session" },
];

export const ActiveWorkoutTab: React.FC<ActiveWorkoutTabProps> = ({
  profile,
  exercises,
  exerciseMap,
  onUpdateProfile,
  onOpenDemo,
  onWorkoutSaved,
}) => {
  // Focused single-exercise index
  const [activeExIdx, setActiveExIdx] = useState(0);

  // Collapsible tools to keep gym view ultra-clean
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [crowdFilterOpen, setCrowdFilterOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);

  // Natural language log bar
  const [nlInput, setNlInput] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [nlFeedback, setNlFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Dual Rest Timer (Set Rest vs Next-Exercise Transition Rest)
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [restModeLabel, setRestModeLabel] = useState<string>("Rest Timer");
  const [restRunning, setRestRunning] = useState(false);

  // Modals
  const [swapTarget, setSwapTarget] = useState<SessionExercise | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [jointComfort, setJointComfort] = useState<JointComfort>("Pain-Free");

  const session = profile.activeSession;
  const activePhase = getPhaseForWeek(
    profile.quarterPlan,
    profile.quarterPlan.currentWeek
  );

  // Keep active index bounded whenever exercises change
  useEffect(() => {
    if (!session) {
      setActiveExIdx(0);
      return;
    }
    if (session.exercises.length === 0) {
      setActiveExIdx(0);
    } else if (activeExIdx >= session.exercises.length) {
      setActiveExIdx(session.exercises.length - 1);
    }
  }, [session, activeExIdx]);

  useEffect(() => {
    if (!restRunning || restSecondsLeft === null) return;
    if (restSecondsLeft <= 0) {
      setRestRunning(false);
      playBeep();
      return;
    }
    const timer = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          setRestRunning(false);
          playBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restRunning, restSecondsLeft]);

  const startRest = (seconds: number, label = "Set Rest") => {
    setRestModeLabel(label);
    setRestSecondsLeft(seconds);
    setRestRunning(true);
  };

  const getLastLoggedForExercise = (exerciseId: string, exerciseName: string) => {
    for (const w of profile.workoutHistory) {
      const match = w.exercises.find(
        (e) =>
          e.exerciseId === exerciseId ||
          e.exerciseName.toLowerCase() === exerciseName.toLowerCase()
      );
      if (match) {
        const done = match.sets.filter((s) => s.completed);
        if (done.length > 0) {
          const top = done.reduce((a, b) => (b.weight > a.weight ? b : a), done[0]);
          return {
            weight: top.weight,
            reps: top.reps,
            setsCount: done.length,
            date: w.date.slice(5, 10),
          };
        }
      }
    }
    return null;
  };

  const buildSessionFromDay = (day: RoutineDay): ActiveSession => {
    const builtExercises: SessionExercise[] = day.exercises.map((pe) => {
      const dbItem = exerciseMap.get(pe.exerciseId);
      const count = Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta);
      const defaultReps = parseInt(pe.targetReps, 10) || 10;
      const last = getLastLoggedForExercise(pe.exerciseId, pe.exerciseName);
      const block = pe.block ?? classifyExerciseBlock(dbItem);

      return {
        uid: uid("sx"),
        exerciseId: pe.exerciseId,
        exerciseName: dbItem?.name ?? pe.exerciseName,
        block,
        primaryMuscles: dbItem?.primaryMuscles ?? ["other"],
        equipment: dbItem?.equipment ?? null,
        restSeconds: Math.round((pe.restSeconds || 90) * activePhase.restMultiplier),
        transitionRestSeconds: Math.round(
          (pe.transitionRestSeconds || 90) * activePhase.restMultiplier
        ),
        notes: pe.notes,
        sets: Array.from({ length: count }).map(() => ({
          id: uid("set"),
          weight: last?.weight ?? 0,
          reps: defaultReps,
          completed: false,
        })),
      };
    });

    return {
      id: uid("sess"),
      dayId: day.id,
      dayName: day.dayName,
      weekNumber: profile.quarterPlan.currentWeek,
      phaseName: activePhase.name,
      startedAt: new Date().toISOString(),
      excludedEquipmentToday: [],
      exercises: builtExercises,
    };
  };

  const handleStartDay = (day: RoutineDay) => {
    const next = buildSessionFromDay(day);
    onUpdateProfile((prev) => ({ ...prev, activeSession: next }));
    setActiveExIdx(0);
    setNlFeedback(null);
  };

  const handleStartEmpty = () => {
    const empty: ActiveSession = {
      id: uid("sess"),
      dayId: null,
      dayName: "Freestyle Session",
      weekNumber: profile.quarterPlan.currentWeek,
      phaseName: activePhase.name,
      startedAt: new Date().toISOString(),
      excludedEquipmentToday: [],
      exercises: [],
    };
    onUpdateProfile((prev) => ({ ...prev, activeSession: empty }));
    setActiveExIdx(0);
    setNlFeedback(null);
  };

  const handleDiscardSession = () => {
    onUpdateProfile((prev) => ({ ...prev, activeSession: null }));
    setRestRunning(false);
    setRestSecondsLeft(null);
    setActiveExIdx(0);
  };

  const updateSession = (updater: (sess: ActiveSession) => ActiveSession) => {
    onUpdateProfile((prev) => {
      if (!prev.activeSession) return prev;
      return { ...prev, activeSession: updater(prev.activeSession) };
    });
  };

  const handleToggleExcludedToday = (token: string) => {
    updateSession((sess) => {
      const curr = sess.excludedEquipmentToday ?? [];
      const next = curr.includes(token)
        ? curr.filter((t) => t !== token)
        : [...curr, token];
      return { ...sess, excludedEquipmentToday: next };
    });
  };

  const handleAddPrehabWarmup = () => {
    const drills = getPrehabWarmupForInjuries(
      exercises,
      profile.injuries,
      profile.equipment
    );
    if (drills.length === 0) return;

    const prehabItems: SessionExercise[] = drills.map((dbItem) => ({
      uid: uid("sx"),
      exerciseId: dbItem.id,
      exerciseName: dbItem.name,
      block: "Rehab & Mobility",
      primaryMuscles: dbItem.primaryMuscles,
      equipment: dbItem.equipment,
      restSeconds: 30,
      transitionRestSeconds: 45,
      notes: "Injury prehab warm-up",
      sets: [
        { id: uid("set"), weight: 0, reps: 12, completed: false },
        { id: uid("set"), weight: 0, reps: 12, completed: false },
      ],
    }));

    updateSession((sess) => ({
      ...sess,
      exercises: [...prehabItems, ...sess.exercises],
    }));
    setActiveExIdx(0);
  };

  const handleToggleSet = (exUid: string, setId: string) => {
    let timerToStart: { seconds: number; label: string } | null = null;

    updateSession((sess) => ({
      ...sess,
      exercises: sess.exercises.map((ex, exIdx) => {
        if (ex.uid !== exUid) return ex;
        const nextSets = ex.sets.map((s) => {
          if (s.id !== setId) return s;
          return { ...s, completed: !s.completed };
        });
        const toggled = nextSets.find((s) => s.id === setId);
        if (toggled?.completed) {
          const allDoneNow = nextSets.every((s) => s.completed);
          const hasNextEx = exIdx < sess.exercises.length - 1;
          if (allDoneNow && hasNextEx) {
            timerToStart = {
              seconds: ex.transitionRestSeconds || 90,
              label: "Next Exercise Rest",
            };
          } else {
            timerToStart = {
              seconds: ex.restSeconds || 90,
              label: "Set Rest",
            };
          }
        }
        return { ...ex, sets: nextSets };
      }),
    }));

    if (timerToStart) {
      const t = timerToStart as { seconds: number; label: string };
      startRest(t.seconds, t.label);
    }
  };

  const handleUpdateSetValue = (
    exUid: string,
    setId: string,
    field: "weight" | "reps" | "rpe",
    val: string
  ) => {
    const num = val === "" ? undefined : Number(val);
    updateSession((sess) => ({
      ...sess,
      exercises: sess.exercises.map((ex) => {
        if (ex.uid !== exUid) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.id !== setId) return s;
            if (field === "rpe") {
              return { ...s, rpe: num };
            }
            return { ...s, [field]: Number(val) || 0 };
          }),
        };
      }),
    }));
  };

  const handleAddSet = (exUid: string) => {
    updateSession((sess) => ({
      ...sess,
      exercises: sess.exercises.map((ex) => {
        if (ex.uid !== exUid) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: uid("set"),
              weight: last?.weight ?? 0,
              reps: last?.reps ?? 10,
              rpe: last?.rpe,
              completed: false,
            },
          ],
        };
      }),
    }));
  };

  const handleRemoveSet = (exUid: string, setId: string) => {
    updateSession((sess) => ({
      ...sess,
      exercises: sess.exercises.map((ex) => {
        if (ex.uid !== exUid) return ex;
        return { ...ex, sets: ex.sets.filter((s) => s.id !== setId) };
      }),
    }));
  };

  const handleRemoveExercise = (exUid: string) => {
    updateSession((sess) => ({
      ...sess,
      exercises: sess.exercises.filter((ex) => ex.uid !== exUid),
    }));
  };

  const handleAddExerciseToSession = (dbItem: ExerciseDBItem) => {
    const block = classifyExerciseBlock(dbItem);
    const restDefaults = getDefaultRestForBlock(block, profile.goals);
    const last = getLastLoggedForExercise(dbItem.id, dbItem.name);

    const newEx: SessionExercise = {
      uid: uid("sx"),
      exerciseId: dbItem.id,
      exerciseName: dbItem.name,
      block,
      primaryMuscles: dbItem.primaryMuscles,
      equipment: dbItem.equipment,
      restSeconds: restDefaults.restSeconds,
      transitionRestSeconds: restDefaults.transitionRestSeconds,
      sets: [
        { id: uid("set"), weight: last?.weight ?? 0, reps: 10, completed: false },
        { id: uid("set"), weight: last?.weight ?? 0, reps: 10, completed: false },
        { id: uid("set"), weight: last?.weight ?? 0, reps: 10, completed: false },
      ],
    };
    const nextIdx = session ? session.exercises.length : 0;
    updateSession((sess) => ({
      ...sess,
      exercises: [...sess.exercises, newEx],
    }));
    setActiveExIdx(nextIdx);
  };

  const handleConfirmSwap = (newEx: ExerciseDBItem, excludeToken?: string) => {
    if (!swapTarget) return;
    const block = classifyExerciseBlock(newEx);
    const restDefaults = getDefaultRestForBlock(block, profile.goals);

    updateSession((sess) => {
      const nextExcluded =
        excludeToken && !(sess.excludedEquipmentToday ?? []).includes(excludeToken)
          ? [...(sess.excludedEquipmentToday ?? []), excludeToken]
          : sess.excludedEquipmentToday;

      return {
        ...sess,
        excludedEquipmentToday: nextExcluded,
        exercises: sess.exercises.map((ex) =>
          ex.uid === swapTarget.uid
            ? {
                ...ex,
                exerciseId: newEx.id,
                exerciseName: newEx.name,
                block,
                primaryMuscles: newEx.primaryMuscles,
                equipment: newEx.equipment,
                restSeconds: restDefaults.restSeconds,
                transitionRestSeconds: restDefaults.transitionRestSeconds,
                notes: `Swapped in for ${swapTarget.exerciseName}`,
              }
            : ex
        ),
      };
    });
    setSwapTarget(null);
  };

  const handleNaturalLanguageLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlInput.trim() || !session) return;

    setNlLoading(true);
    setNlFeedback(null);

    try {
      const candidateExercises = getCandidateExercisesForAI(
        exercises,
        profile.equipment
      );

      const res = await fetch("/api/ai/parse-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: nlInput.trim(),
          unit: profile.unit,
          activeExercises: session.exercises.map((ex) => ({
            id: ex.exerciseId,
            name: ex.exerciseName,
            setCount: ex.sets.length,
          })),
          candidateExercises,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not parse workout note");
      }

      const entries = Array.isArray(data.entries) ? data.entries : [];
      if (entries.length === 0) {
        throw new Error("No sets detected. Try e.g. 'Did 3x10 incline dumbbell press at 22.5kg'.");
      }

      updateSession((sess) => {
        const updatedExercises = [...sess.exercises];

        for (const entry of entries) {
          const parsedSets = (entry.sets || []).map(
            (s: { weight: number; reps: number; rpe?: number }) => ({
              id: uid("set"),
              weight: Number(s.weight) || 0,
              reps: Math.max(1, Number(s.reps) || 1),
              rpe: s.rpe,
              completed: true,
            })
          );

          const existingIdx = updatedExercises.findIndex(
            (ex) =>
              ex.exerciseId === entry.exerciseId ||
              ex.exerciseName.toLowerCase() === (entry.exerciseName || "").toLowerCase()
          );

          if (existingIdx >= 0) {
            const target = updatedExercises[existingIdx];
            const nextSets = [...target.sets];
            let pIdx = 0;
            for (let i = 0; i < nextSets.length && pIdx < parsedSets.length; i++) {
              if (!nextSets[i].completed) {
                nextSets[i] = parsedSets[pIdx];
                pIdx++;
              }
            }
            while (pIdx < parsedSets.length) {
              nextSets.push(parsedSets[pIdx]);
              pIdx++;
            }
            updatedExercises[existingIdx] = { ...target, sets: nextSets };
          } else {
            const dbItem =
              exerciseMap.get(entry.exerciseId) ??
              exercises.find(
                (item) =>
                  item.name.toLowerCase() === (entry.exerciseName || "").toLowerCase()
              );
            const block = classifyExerciseBlock(dbItem);
            const restDefaults = getDefaultRestForBlock(block, profile.goals);
            updatedExercises.push({
              uid: uid("sx"),
              exerciseId: dbItem?.id ?? entry.exerciseId,
              exerciseName: dbItem?.name ?? entry.exerciseName,
              block,
              primaryMuscles: dbItem?.primaryMuscles ?? ["other"],
              equipment: dbItem?.equipment ?? null,
              restSeconds: restDefaults.restSeconds,
              transitionRestSeconds: restDefaults.transitionRestSeconds,
              sets: parsedSets,
            });
          }
        }

        return { ...sess, exercises: updatedExercises };
      });

      setNlFeedback({
        type: "ok",
        text: data.summary || "Logged and checked off your sets.",
      });
      setNlInput("");
    } catch (err) {
      setNlFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to parse note",
      });
    } finally {
      setNlLoading(false);
    }
  };

  const confirmFinishWorkout = () => {
    if (!session) return;
    const elapsedMins = Math.max(
      10,
      Math.round((Date.now() - new Date(session.startedAt).getTime()) / 60000)
    );
    const totalVolume = calculateVolume(session);

    const workoutRecord: LoggedWorkout = {
      id: uid("wk"),
      date: new Date().toISOString(),
      dayName: session.dayName,
      weekNumber: session.weekNumber ?? profile.quarterPlan.currentWeek,
      jointComfort,
      durationMinutes: elapsedMins,
      totalVolume,
      exercises: session.exercises,
    };

    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: [workoutRecord, ...prev.workoutHistory],
      activeSession: null,
    }));
    setFinishModalOpen(false);
    setRestRunning(false);
    setRestSecondsLeft(null);
    setActiveExIdx(0);
    onWorkoutSaved();
  };

  // Launch screen when no active session
  if (!session) {
    return (
      <div className="space-y-8">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
            Active Workout
          </h1>
          <p className="text-sm text-zinc-400">
            Week {profile.quarterPlan.currentWeek} of 12 · {activePhase.name} · {activePhase.intensityGuidance}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {profile.routineDays.map((day) => (
            <article
              key={day.id}
              className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-white">{day.dayName}</h2>
                  <p className="text-xs text-zinc-400 mt-1">{day.focus}</p>
                </div>
                <ul className="space-y-2 pt-3 border-t border-zinc-800/70 text-sm text-zinc-300">
                  {day.exercises.slice(0, 4).map((ex) => (
                    <li key={ex.uid} className="truncate flex items-baseline gap-2.5">
                      <span className="font-mono-num text-xs text-zinc-500 shrink-0">
                        {Math.max(1, ex.targetSets + activePhase.setsDelta)}×{ex.targetReps}
                      </span>
                      <span className="truncate">{ex.exerciseName}</span>
                    </li>
                  ))}
                  {day.exercises.length > 4 && (
                    <li className="text-xs text-zinc-500 pt-0.5">
                      +{day.exercises.length - 4} more movements
                    </li>
                  )}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleStartDay(day)}
                className="w-full min-h-[48px] rounded-2xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Start {day.dayName}
              </button>
            </article>
          ))}

          <article className="bg-zinc-900/40 border border-dashed border-zinc-800 rounded-3xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <Dumbbell className="w-6 h-6 text-lime-400 mb-3" />
              <h2 className="text-lg font-bold text-white">Freestyle Session</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Pick movements on the fly or log sets with natural language as you train.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartEmpty}
              className="w-full min-h-[48px] rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Start Freestyle
            </button>
          </article>
        </div>
      </div>
    );
  }

  const completedSetsCount = session.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalSetsCount = session.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const currentVolume = calculateVolume(session);

  const hasActiveInjuries = profile.injuries.some((i) => i.active);
  const hasRehabWarmup = session.exercises.some(
    (ex) => ex.block === "Rehab & Mobility"
  );

  const safeIdx =
    session.exercises.length === 0
      ? 0
      : Math.min(activeExIdx, session.exercises.length - 1);
  const currentEx = session.exercises[safeIdx] ?? null;
  const currentDbItem = currentEx ? exerciseMap.get(currentEx.exerciseId) : undefined;
  const currentLast = currentEx
    ? getLastLoggedForExercise(currentEx.exerciseId, currentEx.exerciseName)
    : null;
  const hasPrevEx = safeIdx > 0;
  const hasNextEx = safeIdx < session.exercises.length - 1;
  const excludedCount = (session.excludedEquipmentToday ?? []).length;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6 pb-36">
      {/* Compact Session Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            {session.dayName}
          </h1>
          <p className="text-xs font-mono-num text-zinc-400 mt-1">
            W{session.weekNumber ?? profile.quarterPlan.currentWeek} · {completedSetsCount}/{totalSetsCount} sets ·{" "}
            {currentVolume.toLocaleString()} {profile.unit}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDiscardSession}
            className="min-h-[44px] px-3.5 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => setFinishModalOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-lime-400/60 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4 text-lime-400" />
            Finish
          </button>
        </div>
      </div>

      {/* Auto-Prehab Suggestion Banner */}
      {hasActiveInjuries && !hasRehabWarmup && exercises.length > 0 && (
        <div className="bg-amber-400/10 border border-amber-400/25 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-200">
            Active injury ({profile.injuries.filter((i) => i.active).map((i) => i.area).join(", ")}). Add a 2-drill prehab warm-up?
          </div>
          <button
            type="button"
            onClick={handleAddPrehabWarmup}
            className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <ShieldPlus className="w-4 h-4" />
            Add Prehab
          </button>
        </div>
      )}

      {/* Minimal Collapsible Tools Bar + Queue Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQuickLogOpen((v) => !v);
              setCrowdFilterOpen(false);
            }}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
              quickLogOpen
                ? "bg-lime-400/15 text-lime-300"
                : "bg-zinc-900/90 text-zinc-300 hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-lime-400" />
            AI Quick Log
          </button>

          <button
            type="button"
            onClick={() => {
              setCrowdFilterOpen((v) => !v);
              setQuickLogOpen(false);
            }}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
              crowdFilterOpen || excludedCount > 0
                ? "bg-amber-400/15 text-amber-300"
                : "bg-zinc-900/90 text-zinc-300 hover:text-white"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Gym Crowded{excludedCount > 0 ? ` (${excludedCount})` : ""}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setQueueOpen(true)}
          className="min-h-[40px] px-3.5 rounded-xl bg-zinc-900/90 text-zinc-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
        >
          <ListChecks className="w-4 h-4 text-lime-400" />
          All Exercises ({session.exercises.length})
        </button>
      </div>

      {/* Expandable AI Quick Log Drawer */}
      {quickLogOpen && (
        <form
          onSubmit={handleNaturalLanguageLog}
          className="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 space-y-2.5"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={nlInput}
              onChange={(e) => setNlInput(e.target.value)}
              placeholder='e.g. "Did 3x10 incline dumbbell press at 22.5kg"'
              className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
            />
            <button
              type="submit"
              disabled={nlLoading || !nlInput.trim()}
              className="min-h-[46px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {nlLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Log
            </button>
          </div>
          {nlFeedback && (
            <div
              className={`text-xs flex items-center gap-1.5 px-1 ${
                nlFeedback.type === "ok" ? "text-lime-300" : "text-rose-400"
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{nlFeedback.text}</span>
            </div>
          )}
        </form>
      )}

      {/* Expandable Gym Crowded Equipment Filter */}
      {crowdFilterOpen && (
        <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-zinc-400 font-medium mr-1">Exclude today:</span>
          {EXCLUDE_CHIPS.map((chip) => {
            const active = (session.excludedEquipmentToday ?? []).includes(chip.id);
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleToggleExcludedToday(chip.id)}
                className={`min-h-[38px] px-3 rounded-xl border font-medium transition-colors ${
                  active
                    ? "bg-amber-400/15 border-amber-400/60 text-amber-300"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Focused Single-Exercise Card or Empty State */}
      {currentEx ? (
        <div className="space-y-4">
          {/* Exercise Stepper */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveExIdx((i) => Math.max(0, i - 1))}
              disabled={!hasPrevEx}
              aria-label="Previous exercise"
              className="min-h-[44px] px-3.5 rounded-xl bg-zinc-900/80 text-zinc-300 hover:text-white disabled:opacity-30 text-xs font-medium flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>

            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              className="min-h-[44px] px-4 rounded-xl text-xs font-mono-num text-zinc-300 hover:text-white transition-colors"
            >
              Exercise <span className="text-lime-400 font-bold">{safeIdx + 1}</span> of{" "}
              {session.exercises.length}
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveExIdx((i) => Math.min(session.exercises.length - 1, i + 1))
              }
              disabled={!hasNextEx}
              aria-label="Next exercise"
              className="min-h-[44px] px-3.5 rounded-xl bg-zinc-900/80 text-zinc-300 hover:text-white disabled:opacity-30 text-xs font-medium flex items-center gap-1 transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Focused Hero Card */}
          <article className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-7 space-y-6">
            {/* Movement Header */}
            <div className="flex items-start gap-4">
              <ExerciseThumb
                exercise={currentDbItem}
                name={currentEx.exerciseName}
                sizeClass="w-16 h-16 sm:w-20 sm:h-20"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight text-balance">
                  {currentEx.exerciseName}
                </h2>
                <div className="text-xs sm:text-sm text-zinc-400">
                  <span className="text-lime-400 font-medium">{currentEx.block}</span>
                  {" · "}
                  {currentEx.primaryMuscles.map(formatMuscleName).join(", ")}
                  {" · "}
                  {currentEx.equipment ? formatMuscleName(currentEx.equipment) : "Bodyweight"}
                </div>
                <div className="text-xs font-mono-num text-zinc-400 flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
                  <span>Set rest {currentEx.restSeconds}s</span>
                  {hasNextEx && (
                    <span className="text-sky-300">
                      Next ex rest {currentEx.transitionRestSeconds}s
                    </span>
                  )}
                  {currentLast && (
                    <span className="text-zinc-300">
                      Prev ({currentLast.date}): {currentLast.weight}
                      {profile.unit}×{currentLast.reps}
                    </span>
                  )}
                </div>
                {currentEx.notes && (
                  <p className="text-xs text-lime-400/90 pt-0.5">{currentEx.notes}</p>
                )}
              </div>
            </div>

            {/* Clean Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-zinc-800/70">
              <div className="flex flex-wrap items-center gap-2">
                {currentDbItem && (
                  <button
                    type="button"
                    onClick={() => onOpenDemo(currentDbItem)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Info className="w-4 h-4 text-lime-400" />
                    Form Demo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSwapTarget(currentEx)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <ArrowRightLeft className="w-4 h-4 text-amber-400" />
                  Gear Taken? Swap
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleRemoveExercise(currentEx.uid)}
                aria-label={`Remove ${currentEx.exerciseName}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-zinc-950/70 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Set Rows */}
            <div className="space-y-2.5 pt-2 border-t border-zinc-800/70">
              <div className="grid grid-cols-12 gap-2 px-2 text-xs font-medium text-zinc-500">
                <div className="col-span-2">Set</div>
                <div className="col-span-3 text-center">Weight ({profile.unit})</div>
                <div className="col-span-3 text-center">Reps</div>
                <div className="col-span-2 text-center">RPE</div>
                <div className="col-span-2 text-right">Done</div>
              </div>

              {currentEx.sets.map((set, sIdx) => (
                <div
                  key={set.id}
                  className={`grid grid-cols-12 gap-2 items-center rounded-2xl p-2 transition-colors ${
                    set.completed
                      ? "bg-lime-400/10"
                      : "bg-zinc-950/70"
                  }`}
                >
                  <div className="col-span-2 flex items-center gap-1 pl-1">
                    <span className="font-mono-num text-sm font-bold text-zinc-300">
                      {sIdx + 1}
                    </span>
                    {currentEx.sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSet(currentEx.uid, set.id)}
                        aria-label="Delete set"
                        className="min-h-[36px] min-w-[26px] flex items-center justify-center text-zinc-600 hover:text-rose-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="col-span-3">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={set.weight}
                      onChange={(e) =>
                        handleUpdateSetValue(currentEx.uid, set.id, "weight", e.target.value)
                      }
                      aria-label={`Set ${sIdx + 1} weight`}
                      className="w-full min-h-[48px] px-2 rounded-xl bg-zinc-900 border border-zinc-800/90 font-mono-num text-base font-bold text-white text-center focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      value={set.reps}
                      onChange={(e) =>
                        handleUpdateSetValue(currentEx.uid, set.id, "reps", e.target.value)
                      }
                      aria-label={`Set ${sIdx + 1} reps`}
                      className="w-full min-h-[48px] px-2 rounded-xl bg-zinc-900 border border-zinc-800/90 font-mono-num text-base font-bold text-white text-center focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div className="col-span-2">
                    <input
                      type="number"
                      step="0.5"
                      min={5}
                      max={10}
                      placeholder="–"
                      value={set.rpe ?? ""}
                      onChange={(e) =>
                        handleUpdateSetValue(currentEx.uid, set.id, "rpe", e.target.value)
                      }
                      aria-label={`Set ${sIdx + 1} RPE`}
                      className="w-full min-h-[48px] px-1.5 rounded-xl bg-zinc-900 border border-zinc-800/90 font-mono-num text-sm text-zinc-200 placeholder:text-zinc-600 text-center focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div className="col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleSet(currentEx.uid, set.id)}
                      aria-label={`Mark set ${sIdx + 1} completed`}
                      className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center transition-colors ${
                        set.completed
                          ? "bg-lime-400 text-zinc-950"
                          : "bg-zinc-900 border border-zinc-700/80 text-zinc-400 hover:border-lime-400"
                      }`}
                    >
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleAddSet(currentEx.uid)}
              className="w-full min-h-[46px] rounded-2xl bg-zinc-950/60 hover:bg-zinc-800/70 text-xs font-semibold text-zinc-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Set
            </button>
          </article>
        </div>
      ) : (
        <div className="bg-zinc-900/60 border border-dashed border-zinc-800 rounded-3xl p-10 text-center space-y-4">
          <Dumbbell className="w-8 h-8 text-zinc-600 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">Ready to build this session</h2>
            <p className="text-sm text-zinc-400">
              Add your first movement or use AI Quick Log above.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="min-h-[48px] px-6 rounded-2xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm inline-flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Exercise
          </button>
        </div>
      )}

      {/* Thumb-Zone Bottom Dock: Rest Timer + Next / Finish CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent pt-4 pb-3 px-4 sm:px-6 pb-safe pointer-events-none">
        <div className="max-w-5xl mx-auto pointer-events-auto bg-zinc-900/95 backdrop-blur-md border border-zinc-800 rounded-2xl p-3 space-y-2.5 shadow-2xl shadow-black/60">
          {/* Compact Rest Strip */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <Timer
                className={`w-4 h-4 ${
                  restRunning
                    ? restModeLabel.includes("Next")
                      ? "text-sky-400"
                      : "text-lime-400"
                    : "text-zinc-400"
                }`}
              />
              <span className="text-xs text-zinc-400">{restModeLabel}</span>
              <span className="font-mono-num text-sm font-bold text-white">
                {restSecondsLeft !== null ? formatTimer(restSecondsLeft) : "Ready"}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {restSecondsLeft === null || restSecondsLeft === 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => startRest(60, "Set Rest")}
                    className="min-h-[36px] px-2.5 rounded-lg bg-zinc-950 text-xs font-mono-num font-semibold text-zinc-300 hover:text-white"
                  >
                    60s
                  </button>
                  <button
                    type="button"
                    onClick={() => startRest(90, "Set Rest")}
                    className="min-h-[36px] px-2.5 rounded-lg bg-zinc-950 text-xs font-mono-num font-semibold text-zinc-300 hover:text-white"
                  >
                    90s
                  </button>
                  <button
                    type="button"
                    onClick={() => startRest(120, "Next Exercise Rest")}
                    className="min-h-[36px] px-2.5 rounded-lg bg-zinc-950 text-xs font-mono-num font-semibold text-sky-300 hover:text-sky-200"
                  >
                    2m
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setRestSecondsLeft((s) => (s ?? 0) + 15)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-zinc-950 text-xs font-mono-num font-semibold text-lime-300"
                  >
                    +15s
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRestRunning(false);
                      setRestSecondsLeft(null);
                      setRestModeLabel("Rest Timer");
                    }}
                    aria-label="Stop rest timer"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-zinc-950 text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Primary Thumb Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label="Add exercise to workout"
              className="min-h-[48px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4 text-lime-400" />
              Add
            </button>

            {hasNextEx ? (
              <button
                type="button"
                onClick={() => setActiveExIdx((i) => i + 1)}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors truncate"
              >
                <span className="truncate">
                  Next: {session.exercises[safeIdx + 1]?.exerciseName}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setFinishModalOpen(true)}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Complete & Finish Workout
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Session Queue Sheet/Modal (Jump to any movement) */}
      {queueOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Workout exercise queue"
          onClick={() => setQueueOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 max-h-[82vh] flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Session Queue
                </h2>
                <p className="text-xs text-zinc-400">
                  Tap any movement to jump directly to it
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Close queue"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/70">
              {session.exercises.map((ex, idx) => {
                const doneSets = ex.sets.filter((s) => s.completed).length;
                const isCurrent = idx === safeIdx;
                return (
                  <div
                    key={ex.uid}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveExIdx(idx);
                        setQueueOpen(false);
                      }}
                      className="flex-1 min-h-[48px] text-left flex items-center gap-3 min-w-0"
                    >
                      <span
                        className={`w-8 h-8 rounded-xl font-mono-num text-xs font-bold flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? "bg-lime-400 text-zinc-950"
                            : doneSets === ex.sets.length && ex.sets.length > 0
                            ? "bg-lime-400/15 text-lime-400"
                            : "bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {ex.exerciseName}
                        </div>
                        <div className="text-xs font-mono-num text-zinc-400 mt-0.5">
                          {doneSets}/{ex.sets.length} sets · {ex.block}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(ex.uid)}
                      aria-label={`Remove ${ex.exerciseName}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setQueueOpen(false);
                setPickerOpen(true);
              }}
              className="w-full min-h-[48px] rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4 text-lime-400" />
              Add Exercise to Session
            </button>
          </div>
        </div>
      )}

      {/* Post-Workout Joint Comfort Check-In Modal */}
      {finishModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setFinishModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                How did your joints feel?
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Logged with your workout so AI Coach can track recovery across the quarter.
              </p>
            </div>

            <div className="space-y-2.5">
              {COMFORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setJointComfort(opt.value)}
                  className={`w-full min-h-[54px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    jointComfort === opt.value
                      ? "bg-lime-400/15 border-lime-400/60 text-white"
                      : "bg-zinc-950 border-zinc-800 text-zinc-300"
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{opt.value}</div>
                    <div className="text-xs text-zinc-400">{opt.desc}</div>
                  </div>
                  {jointComfort === opt.value && (
                    <Check className="w-4 h-4 text-lime-400 shrink-0" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setFinishModalOpen(false)}
                className="min-h-[48px] px-5 rounded-2xl bg-zinc-800 text-zinc-200 text-sm font-semibold"
              >
                Back
              </button>
              <button
                type="button"
                onClick={confirmFinishWorkout}
                className="flex-1 min-h-[48px] rounded-2xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm"
              >
                Save & Finish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <SwapExerciseModal
        targetExercise={swapTarget}
        age={profile.age}
        goals={profile.goals}
        injuries={profile.injuries}
        equipment={profile.equipment}
        excludedEquipmentToday={session.excludedEquipmentToday ?? []}
        completedExerciseNames={session.exercises.map((e) => e.exerciseName)}
        exercises={exercises}
        exerciseMap={exerciseMap}
        onClose={() => setSwapTarget(null)}
        onOpenDemo={onOpenDemo}
        onConfirmSwap={handleConfirmSwap}
      />

      <ExercisePickerModal
        isOpen={pickerOpen}
        exercises={exercises}
        userEquipment={profile.equipment}
        onClose={() => setPickerOpen(false)}
        onSelect={handleAddExerciseToSession}
        onOpenDemo={onOpenDemo}
      />
    </div>
  );
};
