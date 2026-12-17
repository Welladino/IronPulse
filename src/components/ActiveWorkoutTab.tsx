import { PanelRail } from "./PanelRail";
import { aiParseLog } from "../ai/client";
import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock, CalendarDays, Check, Video, ChevronLeft, Loader2, Play, PlayCircle, Plus, Send, ShieldPlus, SkipForward, Sparkles, Trash2, Undo2, Users } from "lucide-react";
import {
  ActiveSession,
  ExerciseDBItem,
  JointComfort,
  LoggedWorkout,
  RoutineDay,
  SessionExercise,
  TestResult,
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
import { SwapExerciseModal } from "./SwapExerciseModal";
import { ExercisePickerModal } from "./ExercisePickerModal";
import { Button, Chip, InfoFacts, InfoSection, Modal, PageInfo, Tag, TermText, cx, useToast } from "./ui";
import { DayMusclePanel, FormDemoPanel, ToolSheet, WorkoutSplit, useIsPhone } from "./Workout/panels";
import { WEEKDAYS, isoDate, nextMonday, weekSessions, scheduleForWeek, sessionOffset, todayWeekday, weekStartDate, weekdaysFor } from "../lib/plan";
import { MoveSessionModal } from "./Workout/MoveSessionModal";
import { DayPreviewPanel, dayRecovery } from "./Workout/preview";
import { RECOVERY_LABEL, muscleLastTrained } from "../lib/readiness";
import { RestTimer, SessionList, SetLogger } from "./Workout/session";
import { TestLogger } from "./Workout/testDay";
import { FormCheckModal, YourFormSection } from "./Workout/formCheck";
import { demoIdFor, hasResult, recordFromSession, testById, testVideoUrl, withWeighIn } from "../lib/testDay";
import { LEGEND, PlanCalendarGrid } from "./Plan/PlanCalendar";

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

type SheetKind = "ai" | "crowd" | "prehab" | "finish" | "discard" | "replace" | null;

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

  // Layout: which day the picker previews, whether the picker shows mid-session,
  // whether the logger has slid in, and which tool sheet is open.
  const [previewDayId, setPreviewDayId] = useState<string | null>(null);
  const [showDays, setShowDays] = useState(true);
  const [calOpen, setCalOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  /** Another week picked from the 12-week calendar, to look at (not to start). null = this week. */
  const [viewWeek, setViewWeek] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [sheet, setSheet] = useState<SheetKind>(null);
  // Phone only: the day preview or the form demo, shown in a sheet from the bottom.
  const phone = useIsPhone();
  const [panelOpen, setPanelOpen] = useState(false);
  const [phoneSheet, setPhoneSheet] = useState<"preview" | "form" | null>(null);
  const closePhoneSheet = useCallback(() => setPhoneSheet(null), []);
  const [now, setNow] = useState(() => Date.now());

  // Natural language log bar
  const [nlInput, setNlInput] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [nlFeedback, setNlFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Dual Rest Timer (Set Rest vs Next-Exercise Transition Rest)
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [restModeLabel, setRestModeLabel] = useState<string>("Rest Timer");
  const [restRunning, setRestRunning] = useState(false);
  const [restTotal, setRestTotal] = useState(90);

  // Modals
  const [swapTarget, setSwapTarget] = useState<SessionExercise | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [jointComfort, setJointComfort] = useState<JointComfort>("Pain-Free");

  const session = profile.activeSession;
  const currentWeek = profile.quarterPlan.currentWeek;
  // The day picker can show another week from the calendar. Sessions always use this week.
  const shownWeek = viewWeek !== null && viewWeek !== currentWeek && (!session || showDays) ? viewWeek : currentWeek;
  const otherWeek = shownWeek !== currentWeek;
  // A running session keeps the phase of the week it was started for.
  const phaseWeek = session && !showDays ? session.weekNumber ?? currentWeek : shownWeek;
  const activePhase = getPhaseForWeek(profile.quarterPlan, phaseWeek);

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

  // Session clock for the elapsed time in the header
  useEffect(() => {
    if (!session) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [session]);

  const startRest = (seconds: number, label = "Set Rest") => {
    setRestModeLabel(label);
    setRestTotal(seconds);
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
      // A test records one result, not sets.
      if (pe.testId) {
        return {
          uid: uid("sx"),
          exerciseId: pe.exerciseId,
          exerciseName: pe.exerciseName,
          block,
          primaryMuscles: dbItem?.primaryMuscles ?? ["other"],
          equipment: dbItem?.equipment ?? null,
          restSeconds: pe.restSeconds,
          transitionRestSeconds: pe.transitionRestSeconds,
          testId: pe.testId,
          sets: [{ id: uid("set"), weight: 0, reps: 0, completed: false }],
        };
      }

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
      // A day picked from another week in the calendar is logged as that week.
      weekNumber: shownWeek,
      phaseName: activePhase.name,
      startedAt: new Date().toISOString(),
      excludedEquipmentToday: [],
      exercises: builtExercises,
    };
  };

  const handleStartDay = (day: RoutineDay) => {
    const next = buildSessionFromDay(day);
    onUpdateProfile((prev) => ({ ...prev, activeSession: next }));
    setViewWeek(null);
    setActiveExIdx(0);
    setNlFeedback(null);
    setLogOpen(false);
    setShowDays(false);
    setSheet(null);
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
    setLogOpen(false);
    setShowDays(false);
    setSheet(null);
  };

  const handleDiscardSession = () => {
    onUpdateProfile((prev) => ({ ...prev, activeSession: null }));
    setLogOpen(false);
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

  /** A test's result. A strength test's weight × reps also go on its one set (so they count as lifting);
   *  other tests leave the set unticked, so a plank time never shows as "0 × 0" on a normal day. */
  const handleUpdateTest = (exUid: string, patch: Partial<TestResult>) => {
    updateSession((sess) => ({
      ...sess,
      exercises: sess.exercises.map((ex) => {
        if (ex.uid !== exUid) return ex;
        const test = { ...ex.test, ...patch };
        const def = ex.testId ? testById.get(ex.testId) : undefined;
        const demo = def ? demoIdFor(def, test.variant) : undefined;
        return {
          ...ex,
          test,
          exerciseId: demo ?? ex.exerciseId,
          sets: ex.sets.map((s, i) => (i === 0 ? { ...s, completed: def?.kind === "strength" && hasResult(test), weight: def?.kind === "strength" ? test.weight ?? 0 : s.weight, reps: def?.kind === "strength" ? test.reps ?? 0 : s.reps } : s)),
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

      const data = await aiParseLog({
        text: nlInput.trim(),
        unit: profile.unit,
        activeExercises: session.exercises.map((ex) => ({
          id: ex.exerciseId,
          name: ex.exerciseName,
          setCount: ex.sets.length,
        })),
        candidateExercises,
      });

      const entries = data.entries;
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

    // A test day's results also go to the test day records (for Progress) and its weigh-in to the body check.
    const test = recordFromSession(session, isoDate(new Date()));
    onUpdateProfile((prev) => {
      const next = { ...prev, workoutHistory: [workoutRecord, ...prev.workoutHistory], activeSession: null };
      return test ? withWeighIn({ ...next, testDays: [...(prev.testDays ?? []), test] }, test) : next;
    });
    setSheet(null);
    setLogOpen(false);
    setRestRunning(false);
    setRestSecondsLeft(null);
    setActiveExIdx(0);
    onWorkoutSaved();
  };

  // ------------------------------------------------------------ Derived values for both screens
  const routineDays = weekSessions(profile.quarterPlan, profile.routineDays, shownWeek);
  const stripDayPrefix = (name: string) => name.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "").trim() || name;

  const tallyDay = (day: RoutineDay) => {
    const primary: Record<string, number> = {};
    const secondary: Record<string, number> = {};
    day.exercises.forEach((pe) => {
      const db = exerciseMap.get(pe.exerciseId);
      const sets = Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta);
      (db?.primaryMuscles ?? []).forEach((m) => (primary[m] = (primary[m] ?? 0) + sets));
      (db?.secondaryMuscles ?? []).forEach((m) => (secondary[m] = (secondary[m] ?? 0) + sets));
    });
    Object.keys(primary).forEach((m) => delete secondary[m]);
    return { primary, secondary };
  };

  const daySets = (day: RoutineDay) =>
    day.exercises.reduce((acc, pe) => acc + Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta), 0);

  const dayMinutes = (day: RoutineDay) =>
    Math.max(
      10,
      Math.round(
        day.exercises.reduce((acc, pe) => {
          if (pe.testId) return acc + 240; // about 4 minutes a test, with warm-up sets for the lifts
          const sets = Math.max(1, (pe.targetSets || 3) + activePhase.setsDelta);
          return acc + sets * (40 + (pe.restSeconds || 90) * activePhase.restMultiplier);
        }, 0) / 60
      )
    );

  const lastDone = (day: RoutineDay) => {
    const w = profile.workoutHistory.find((h) => h.dayName === day.dayName);
    if (!w) return "Not done yet";
    const days = Math.floor((Date.now() - new Date(w.date).getTime()) / 86_400_000);
    return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
  };

  // Where each day lands this week, after any moves, and what's already done this week.
  const week = shownWeek;
  const baseWeekdays = weekdaysFor(profile.quarterPlan, routineDays);
  const schedule = scheduleForWeek(profile.quarterPlan, routineDays, week);
  const today = todayWeekday();
  const weekStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - today); return d.getTime(); })();
  const doneIds = new Set(
    otherWeek ? [] : routineDays.filter((d) => profile.workoutHistory.some((h) => h.dayName === d.dayName && new Date(h.date).getTime() >= weekStart)).map((d) => d.id),
  );
  const whenOf = (day: RoutineDay): { text: string; tone: "today" | "moved" | "" } => {
    const at = schedule[day.id];
    if (at === "skip") return { text: "Skipped this week", tone: "moved" };
    if (at === undefined) return { text: "", tone: "" };
    const moved = at !== baseWeekdays[day.id];
    if (otherWeek) return { text: moved ? `Moved to ${WEEKDAYS[at]}` : WEEKDAYS[at], tone: moved ? "moved" : "" };
    const label = at === today ? `Today · ${WEEKDAYS[at]}` : at === today + 1 ? `Tomorrow · ${WEEKDAYS[at]}` : WEEKDAYS[at];
    return { text: moved ? `Moved to ${label}` : label, tone: at === today ? "today" : moved ? "moved" : "" };
  };
  const orderedDays = [...routineDays].sort((a, b) => {
    const x = schedule[a.id], y = schedule[b.id];
    return (x === "skip" ? 99 : x ?? 50) - (y === "skip" ? 99 : y ?? 50);
  });
  const [moveOpen, setMoveOpen] = useState(false);
  const toast = useToast();
  const applyMove = (next: Record<string, number | "skip">, message: string) => {
    const before = profile.quarterPlan.weekMoves;
    const diff: Record<string, number | "skip"> = {};
    for (const d of routineDays) if (next[d.id] !== baseWeekdays[d.id]) diff[d.id] = next[d.id];
    onUpdateProfile((prev) => ({ ...prev, quarterPlan: { ...prev.quarterPlan, weekMoves: { ...prev.quarterPlan.weekMoves, [String(week)]: diff } } }));
    setMoveOpen(false);
    toast({
      title: message,
      body: "Only this week changed.",
      tone: "success",
      action: { label: "Undo", onClick: () => onUpdateProfile((prev) => ({ ...prev, quarterPlan: { ...prev.quarterPlan, weekMoves: before } })) },
    });
  };

  const upNextId = (() => {
    if (routineDays.length === 0) return "free";
    const todays = orderedDays.find((d) => schedule[d.id] === today && !doneIds.has(d.id));
    if (todays) return todays.id;
    const recent = profile.workoutHistory.find((h) => routineDays.some((d) => d.dayName === h.dayName));
    if (!recent) return routineDays[0].id;
    const idx = routineDays.findIndex((d) => d.dayName === recent.dayName);
    return routineDays[(idx + 1) % routineDays.length].id;
  })();

  // An in-progress session's day is picked by default; otherwise the day that's up next.
  const sessionDayId = session ? session.dayId ?? "free" : null;
  const pickedId =
    previewDayId && (previewDayId === "free" || routineDays.some((d) => d.id === previewDayId))
      ? previewDayId
      : sessionDayId && (sessionDayId === "free" || routineDays.some((d) => d.id === sessionDayId))
        ? sessionDayId
        : upNextId;
  const pickedDay = routineDays.find((d) => d.id === pickedId) ?? null;
  // Numbered across the quarter (D1 … D36), so each week's days have their own numbers.
  const keyOffset = sessionOffset(profile.quarterPlan, profile.routineDays, shownWeek);
  const dayKey = (day: RoutineDay) => `D${keyOffset + routineDays.indexOf(day) + 1}`;
  const weekPlan: string[][] = WEEKDAYS.map((_, i) => routineDays.filter((d) => schedule[d.id] === i).map(dayKey));
  const startPicked = () => (pickedDay ? handleStartDay(pickedDay) : handleStartEmpty());
  const pickedLabel = pickedDay ? `Start ${dayKey(pickedDay)}` : "Start freestyle";

  const phaseInfo = (
    <InfoSection label="Where you are">
      <InfoFacts
        items={[
          { label: "Week", value: `${profile.quarterPlan.currentWeek} of 12` },
          { label: "Phase", value: activePhase.name },
          { label: "Effort", value: activePhase.intensityGuidance },
          { label: "Training days", value: routineDays.length },
        ]}
      />
    </InfoSection>
  );

  const closeSheet = () => setSheet(null);
  const toggleSheet = (s: Exclude<SheetKind, null>) => setSheet((cur) => (cur === s ? null : s));

  // ------------------------------------------------------------ Day picker (no session, or "Days" pressed mid-session)
  if (!session || showDays) {
    const inProgress = session
      ? {
          done: session.exercises.reduce((a, ex) => a + (ex.testId ? (hasResult(ex.test) ? ex.sets.length : 0) : ex.sets.filter((s) => s.completed).length), 0),
          total: session.exercises.reduce((a, ex) => a + ex.sets.length, 0),
        }
      : null;
    const lastTrained = muscleLastTrained(profile.workoutHistory, exerciseMap);
    const recoveryOf = (day: RoutineDay) => dayRecovery(day, exerciseMap, lastTrained);
    const readyAlternatives = routineDays.filter((d) => d.id !== pickedDay?.id && recoveryOf(d) === "ready").map(dayKey);
    const dayActions: React.ReactNode = (() => {
                  if (otherWeek) return undefined;
                  if (!pickedDay || doneIds.has(pickedDay.id) || session?.dayId === pickedDay.id) return undefined;
                  const at = schedule[pickedDay.id];
                  const name = stripDayPrefix(pickedDay.dayName);
                  if (at === "skip") {
                    return <Button size="sm" icon={Undo2} onClick={() => applyMove({ ...schedule, [pickedDay.id]: baseWeekdays[pickedDay.id] }, `${name} is back on ${WEEKDAYS[baseWeekdays[pickedDay.id]]}`)}>Put it back</Button>;
                  }
                  if (typeof at === "number" && at < today) {
                    return (
                      <>
                        <Button size="sm" icon={SkipForward} onClick={() => applyMove({ ...schedule, [pickedDay.id]: "skip" }, `${name} skipped this week`)}>Skip</Button>
                        <Button size="sm" icon={CalendarClock} onClick={() => setMoveOpen(true)}>Do it later</Button>
                      </>
                    );
                  }
                  return (
                    <>
                      <Button size="sm" icon={SkipForward} onClick={() => applyMove({ ...schedule, [pickedDay.id]: "skip" }, `${name} skipped this week`)}>Skip</Button>
                      <Button size="sm" icon={CalendarClock} onClick={() => setMoveOpen(true)}>{at === today ? "Can't train today?" : "Move"}</Button>
                    </>
                  );
                })();
    // The main button: start the picked day, resume the session, or ask before replacing it.
    const startButton = session ? (
      pickedId === sessionDayId ? (
        <Button variant="primary" icon={Play} onClick={() => { setShowDays(false); closeSheet(); closePhoneSheet(); }}>Resume session</Button>
      ) : (
        <Button variant="primary" icon={Play} onClick={() => { closePhoneSheet(); setPanelOpen(true); toggleSheet("replace"); }} aria-pressed={sheet === "replace" ? "true" : "false"}>{pickedLabel}</Button>
      )
    ) : (
      <Button variant="primary" icon={Play} onClick={() => { closePhoneSheet(); startPicked(); }}>{pickedLabel}</Button>
    );

    return (
      <>
        <PageInfo eyebrow="Workout" title="Pick a day">
          {phaseInfo}
          <InfoSection label="What this page is for">
            <p>Pick one of your training days to start a session, or start a freestyle session and choose movements as you go.</p>
            <p>The body map shows which muscles the day trains: volt is the main focus, blue is what also works. Hover a muscle for its sets.</p>
            <p>The sets, reps and rest come from your routine, adjusted for the current phase of your quarter.</p>
          </InfoSection>
        </PageInfo>

        <WorkoutSplit
          panelOpen={panelOpen}
          rail={
            <PanelRail label="Workout" panel="workout-controls" open={panelOpen} onToggle={() => setPanelOpen(!panelOpen)}>
              {orderedDays.map((day) => (
                <button key={day.id} type="button" aria-current={day.id === pickedId}
                  title={`${dayKey(day)} · ${stripDayPrefix(day.dayName)} · ${dayMinutes(day)} min`}
                  aria-label={`${dayKey(day)} ${stripDayPrefix(day.dayName)}`} onClick={() => setPreviewDayId(day.id)}>
                  {dayKey(day)}
                </button>
              ))}
              {!otherWeek && <button type="button" title="Freestyle" aria-label="Freestyle" aria-current={pickedId === "free"} onClick={() => setPreviewDayId("free")}><Plus size={19} /></button>}
              {routineDays.length > 0 && <button type="button" title="12-week calendar" aria-label="12-week calendar" onClick={() => setCalOpen(true)}><CalendarDays size={19} /></button>}
              {otherWeek && <button type="button" title="Back to current week" aria-label="Back to current week" onClick={() => { setViewWeek(null); setPreviewDayId(null); }}><Undo2 size={19} /></button>}
            </PanelRail>
          }
          head={
            <>
              <span className="ip-label">Workout · Week {shownWeek} of 12{otherWeek && ` · this is week ${currentWeek}`}</span>
              <h1>{otherWeek ? `Week ${shownWeek}` : "Pick a day"}</h1>
              <div className="ip-wk-ctx">
                <span><TermText text={activePhase.name} /></span>
                <span><TermText text={activePhase.intensityGuidance} /></span>
              </div>
              {otherWeek && <p className="ip-wk-note-s">This isn't the current week. A session you start here is logged as week {shownWeek}, with its phase.</p>}
              {routineDays.length > 0 && (
                <span className="ip-wk-headbtns">
                  <Button size="sm" icon={CalendarDays} onClick={() => setCalOpen(true)}>12-week calendar</Button>
                  {otherWeek && <Button size="sm" icon={Undo2} onClick={() => { setViewWeek(null); setPreviewDayId(null); }}>Back to week {currentWeek}</Button>}
                </span>
              )}
              <Modal open={calOpen} onClose={() => setCalOpen(false)} size="lg" eyebrow="Workout" title="Your 12 weeks">
                {LEGEND(false)}
                <PlanCalendarGrid
                  profile={profile}
                  onPick={(p) => {
                    setCalOpen(false);
                    setViewWeek(p.week === currentWeek ? null : p.week);
                    setPreviewDayId(p.days[0].day.id);
                    if (phone) setPhoneSheet("preview");
                  }}
                />
                <p className="ip-pl-hint">Tap a day to show that week here, with the day's movements on the right.</p>
              </Modal>
            </>
          }
          list={
            <>
              {session && inProgress && (
                <div className="ip-wk-resume">
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>In progress: {stripDayPrefix(session.dayName)}</b>
                    {inProgress.done} of {inProgress.total} sets done
                  </span>
                  <Button variant="primary" size="sm" icon={Play} onClick={() => setShowDays(false)}>Resume</Button>
                </div>
              )}
              {routineDays.length === 0 && (
                <div className="ip-wk-empty">
                  <b style={{ color: "var(--ink)" }}>No training days yet</b>
                  <span>Build your week on the Plan page, or start a freestyle session.</span>
                </div>
              )}
              {orderedDays.map((day) => {
                const t = tallyDay(day);
                const when = whenOf(day);
                const top = Object.entries(t.primary).sort((a, b) => b[1] - a[1]).slice(0, 4);
                return (
                  <button key={day.id} type="button" className="ip-wk-day" aria-pressed={pickedId === day.id ? "true" : "false"} onClick={() => { setPreviewDayId(day.id); if (phone) setPhoneSheet("preview"); }}>
                    <span className="ip-wk-day-k">{dayKey(day)}</span>
                    <span style={{ minWidth: 0 }}>
                      {when.text && <span className={cx("ip-wk-when", when.tone && `is-${when.tone}`)}>{when.text}</span>}
                      <b>{stripDayPrefix(day.dayName)}</b>
                      <span className="ip-wk-meta">{day.exercises.length} movements · {daySets(day)} sets · ~{dayMinutes(day)} min</span>
                      {top.length > 0 && <span className="ip-wk-tags">{top.map(([m]) => <span key={m}>{formatMuscleName(m)}</span>)}</span>}
                    </span>
                    <span className="ip-wk-day-side">
                      {day.id === upNextId && !otherWeek && <Tag tone="volt">Up next</Tag>}
                      <Tag tone={recoveryOf(day)} dot>{RECOVERY_LABEL[recoveryOf(day)]}</Tag>
                      <span>{lastDone(day)}</span>
                    </span>
                  </button>
                );
              })}
              {!otherWeek && (
              <button type="button" className="ip-wk-day ip-wk-day-free" aria-pressed={pickedId === "free" ? "true" : "false"} onClick={() => { setPreviewDayId("free"); if (phone) setPhoneSheet("preview"); }}>
                <span className="ip-wk-day-k"><Plus aria-hidden /></span>
                <span><b>Freestyle</b><span className="ip-wk-meta">Choose movements as you go</span></span>
              </button>
              )}
            </>
          }
          sheet={
            <ToolSheet
              open={sheet === "discard" || sheet === "replace"}
              title={sheet === "replace" ? `${pickedLabel} instead?` : "Discard this session?"}
              onClose={closeSheet}
            >
              {sheet === "replace" ? (
                <>
                  <p>
                    Your session in progress ({inProgress?.done ?? 0} of {inProgress?.total ?? 0} sets done) will be discarded
                    and {pickedDay ? stripDayPrefix(pickedDay.dayName) : "an empty freestyle session"} starts in its place.
                  </p>
                  <div className="ip-wk-row">
                    <Button variant="primary" icon={Play} onClick={startPicked}>{pickedLabel}</Button>
                    <Button variant="ghost" onClick={closeSheet}>Keep current session</Button>
                  </div>
                </>
              ) : (
                <>
                  <p>The sets you logged in this session will be lost. Your plan is not changed.</p>
                  <div className="ip-wk-row">
                    <Button variant="danger" icon={Trash2} onClick={() => { handleDiscardSession(); closeSheet(); }}>Discard session</Button>
                    <Button variant="ghost" onClick={closeSheet}>Keep it</Button>
                  </div>
                </>
              )}
            </ToolSheet>
          }
          bar={
            session ? (
              <>
                <Button variant="danger-ghost" icon={Trash2} onClick={() => { setPanelOpen(true); toggleSheet("discard"); }} aria-pressed={sheet === "discard" ? "true" : "false"}>Discard</Button>
                <span className="ip-wk-grow" />
                {startButton}
              </>
            ) : (
              <>
                <span className="ip-wk-sum">
                  {pickedDay ? `${pickedDay.exercises.length} movements · ~${dayMinutes(pickedDay)} min` : "Empty session, add as you go"}
                </span>
                {startButton}
              </>
            )
          }
          previewFooter
          rightKey={pickedId}
          phoneSheetOpen={phoneSheet === "preview"}
          onPhoneSheetClose={closePhoneSheet}
          phoneSheetFoot={<>{pickedDay && dayActions}<span className="ip-wk-grow" />{startButton}</>}
          right={(
            <>
              <DayPreviewPanel
                day={pickedDay}
                dayKey={pickedDay ? dayKey(pickedDay) : "+"}
                minutes={pickedDay ? dayMinutes(pickedDay) : 0}
                history={profile.workoutHistory}
                exerciseMap={exerciseMap}
                unit={profile.unit}
                setsDelta={activePhase.setsDelta}
                alternatives={readyAlternatives}
                getLast={getLastLoggedForExercise}
                health={profile.health}
                when={pickedDay ? whenOf(pickedDay).text || undefined : undefined}
                weekPlan={weekPlan}
                pickedAt={pickedDay && typeof schedule[pickedDay.id] === "number" ? (schedule[pickedDay.id] as number) : undefined}
                otherWeek={otherWeek ? { week: shownWeek, monday: weekStartDate(profile.quarterPlan.startDate ?? nextMonday(), shownWeek) } : undefined}
                actions={phone ? undefined : dayActions}
              />
              <MoveSessionModal
                open={moveOpen}
                onClose={() => setMoveOpen(false)}
                days={routineDays}
                schedule={schedule}
                dayId={pickedDay?.id ?? null}
                today={today}
                doneIds={doneIds}
                onApply={applyMove}
                onShorter={pickedDay && !pickedDay.exercises.some((e) => e.testId) ? () => {
                  setMoveOpen(false);
                  const main = pickedDay.exercises.filter((e) => (e.section ?? "main") === "main").slice(0, 4);
                  handleStartDay({ ...pickedDay, exercises: (main.length ? main : pickedDay.exercises.slice(0, 4)).map((e) => ({ ...e, targetSets: Math.max(2, e.targetSets - 1) })) });
                } : undefined}
              />
            </>
          )}
        />
      </>
    );
  }

  // ------------------------------------------------------------ Session
  const completedSetsCount = session.exercises.reduce(
    (acc, ex) => acc + (ex.testId ? (hasResult(ex.test) ? ex.sets.length : 0) : ex.sets.filter((s) => s.completed).length),
    0
  );
  const totalSetsCount = session.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const currentVolume = calculateVolume(session);
  const rpes = session.exercises.flatMap((ex) => ex.sets.filter((s) => s.completed && s.rpe).map((s) => s.rpe as number));
  const avgRpe = rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null;

  const hasActiveInjuries = profile.injuries.some((i) => i.active);
  const hasRehabWarmup = session.exercises.some((ex) => ex.block === "Rehab & Mobility");
  const excluded = session.excludedEquipmentToday ?? [];

  const safeIdx = session.exercises.length === 0 ? 0 : Math.min(activeExIdx, session.exercises.length - 1);
  const currentEx: SessionExercise | undefined = session.exercises[safeIdx];
  const currentDb = currentEx ? exerciseMap.get(currentEx.exerciseId) : undefined;
  // On a test day: the test, for its own steps in the right panel.
  const currentTest = currentEx?.testId ? testById.get(currentEx.testId) : undefined;
  const last = currentEx ? getLastLoggedForExercise(currentEx.exerciseId, currentEx.exerciseName) : null;
  const gearWarning =
    !!currentEx &&
    excluded.some((t) => (currentEx.equipment ?? "").toLowerCase().includes(t) || currentEx.exerciseName.toLowerCase().includes(t));

  const elapsedSec = Math.max(0, Math.floor((now - new Date(session.startedAt).getTime()) / 1000));
  const elapsed = `${Math.floor(elapsedSec / 3600) ? `${Math.floor(elapsedSec / 3600)}:` : ""}${String(Math.floor((elapsedSec % 3600) / 60)).padStart(Math.floor(elapsedSec / 3600) ? 2 : 1, "0")}:${String(elapsedSec % 60).padStart(2, "0")}`;
  const sessionDay = routineDays.find((d) => d.id === session.dayId);

  const goTo = (idx: number) => setActiveExIdx(Math.max(0, Math.min(session.exercises.length - 1, idx)));

  const sheetTitle: Record<Exclude<SheetKind, null>, string> = {
    ai: "AI quick log",
    crowd: "Gym crowded?",
    prehab: "Prehab warm-up",
    finish: "How did your joints feel?",
    discard: "Discard this session?",
    replace: "Start another day?",
  };

  return (
    <>
      <PageInfo eyebrow="Workout · in session" title={session.dayName}>
        <InfoSection label="This session">
          <InfoFacts
            items={[
              { label: "Week", value: `${session.weekNumber ?? profile.quarterPlan.currentWeek} of 12` },
              { label: "Phase", value: activePhase.name },
              { label: "Sets done", value: `${completedSetsCount} of ${totalSetsCount}` },
              { label: "Volume", value: `${currentVolume.toLocaleString()} ${profile.unit}` },
            ]}
          />
        </InfoSection>
        <InfoSection label="How to log">
          <ul>
            <li>Open a movement, enter weight, reps and RPE, then tick the set to start the rest timer.</li>
            <li>The right panel shows the form demo, the steps and the muscles for the movement you are on.</li>
            <li>Gym crowded? Mark the gear that is taken, then swap a movement for one that skips it.</li>
            <li>AI log fills in sets from plain language. Finish saves the session to your history.</li>
          </ul>
        </InfoSection>
        <InfoSection label="Target effort">
          <p><TermText text={activePhase.intensityGuidance} /></p>
        </InfoSection>
      </PageInfo>

      <WorkoutSplit
        panelOpen={panelOpen}
        rail={
          <PanelRail label="Workout" panel="workout-controls" open={panelOpen} onToggle={() => setPanelOpen(!panelOpen)}>
            {session.exercises.map((ex, i) => (
              <button key={ex.uid} type="button" title={ex.exerciseName} aria-label={ex.exerciseName}
                aria-current={i === safeIdx} onClick={() => { goTo(i); setLogOpen(true); setPanelOpen(true); }}>
                {i + 1}
              </button>
            ))}
            <button type="button" title="Add movement" aria-label="Add movement" onClick={() => setPickerOpen(true)}><Plus size={19} /></button>
            <button type="button" title="Back to days" aria-label="Back to days" onClick={() => { closeSheet(); setShowDays(true); }}><ChevronLeft size={19} /></button>
          </PanelRail>
        }
        head={
          <>
            <span className="ip-label">In session · {sessionDay ? dayKey(sessionDay) : "Freestyle"} · {elapsed}</span>
            <div className="ip-wk-titlerow">
              <h1>{stripDayPrefix(session.dayName)}</h1>
              {phone && currentEx && <Button size="sm" icon={PlayCircle} onClick={() => setPhoneSheet("form")}>Form</Button>}
            </div>
            <div className="ip-wk-live">
              <div><span className="ip-label">Sets</span><b>{completedSetsCount}/{totalSetsCount}</b></div>
              <div><span className="ip-label">Volume</span><b>{currentVolume.toLocaleString()}<small> {profile.unit}</small></b></div>
              <div><span className="ip-label">Effort</span><b>{avgRpe ? `RPE ${avgRpe}` : "–"}</b></div>
            </div>
          </>
        }
        logOpen={logOpen && !!currentEx}
        phoneLogFirst
        phoneSticky={
          <>
            <b>{elapsed}</b>
            <span>{completedSetsCount}/{totalSetsCount} sets</span>
            <span>{currentVolume.toLocaleString()} {profile.unit}</span>
            <i aria-hidden><i style={{ width: `${totalSetsCount ? (completedSetsCount / totalSetsCount) * 100 : 0}%` }} /></i>
          </>
        }
        phoneListLabel="All movements"
        phoneSheetOpen={phoneSheet === "form"}
        onPhoneSheetClose={closePhoneSheet}
        list={
          <SessionList
            exercises={session.exercises}
            exerciseMap={exerciseMap}
            activeIdx={safeIdx}
            onOpen={(i) => { setActiveExIdx(i); setLogOpen(true); if (phone) window.scrollTo({ top: 0, behavior: "smooth" }); }}
            onAdd={() => setPickerOpen(true)}
          />
        }
        log={
          currentEx && (
            <SetLogger
              key={currentEx.uid}
              exercise={currentEx}
              index={safeIdx}
              total={session.exercises.length}
              unit={profile.unit}
              lastTime={last ? `${last.weight} × ${last.reps}` : null}
              gearWarning={gearWarning}
              nextName={session.exercises[safeIdx + 1]?.exerciseName}
              rest={
                restSecondsLeft !== null && restSecondsLeft > 0 ? (
                  <RestTimer
                    label={restModeLabel}
                    secondsLeft={restSecondsLeft}
                    total={restTotal}
                    onAdd={() => { setRestSecondsLeft((s) => (s ?? 0) + 15); setRestTotal((t) => t + 15); setRestRunning(true); }}
                    onStop={() => { setRestRunning(false); setRestSecondsLeft(null); }}
                  />
                ) : null
              }
              onBack={() => setLogOpen(false)}
              onPrev={() => goTo(safeIdx - 1)}
              onNext={() => goTo(safeIdx + 1)}
              onToggleSet={(setId) => handleToggleSet(currentEx.uid, setId)}
              onUpdateSet={(setId, field, val) => handleUpdateSetValue(currentEx.uid, setId, field, val)}
              onAddSet={() => handleAddSet(currentEx.uid)}
              onRemoveSet={(setId) => handleRemoveSet(currentEx.uid, setId)}
              test={currentEx.testId ? <TestLogger profile={profile} testId={currentEx.testId} result={currentEx.test} onChange={(patch) => handleUpdateTest(currentEx.uid, patch)} /> : undefined}
              onSwap={() => setSwapTarget(currentEx)}
              onRemoveExercise={() => {
                handleRemoveExercise(currentEx.uid);
                if (session.exercises.length <= 1) setLogOpen(false);
              }}
            />
          )
        }
        sheet={
          <ToolSheet open={sheet !== null} title={sheet ? sheetTitle[sheet] : undefined} onClose={closeSheet}>
            {sheet === "ai" && (
              <>
                <p>Type what you did and it fills in the sets for you.</p>
                <form className="ip-wk-field" onSubmit={handleNaturalLanguageLog}>
                  <input name="log-text"
                    type="text"
                    value={nlInput}
                    onChange={(e) => setNlInput(e.target.value)}
                    placeholder='e.g. "Did 3x10 incline dumbbell press at 22.5kg"'
                    aria-label="Describe the sets you did"
                  />
                  <Button type="submit" variant="primary" icon={nlLoading ? Loader2 : Send} disabled={nlLoading || !nlInput.trim()}>
                    {nlLoading ? "Logging…" : "Log"}
                  </Button>
                </form>
                {nlFeedback && (
                  <span className={nlFeedback.type === "ok" ? "ip-wk-msg" : "ip-wk-msg is-err"} role="status">
                    {nlFeedback.text}
                  </span>
                )}
              </>
            )}
            {sheet === "crowd" && (
              <>
                <p>Mark what's taken today. Swaps will only suggest movements that skip it.</p>
                <div className="ip-chiprow">
                  {EXCLUDE_CHIPS.map((chip) => (
                    <Chip key={chip.id} selected={excluded.includes(chip.id)} onClick={() => handleToggleExcludedToday(chip.id)}>
                      {chip.label}
                    </Chip>
                  ))}
                </div>
              </>
            )}
            {sheet === "prehab" && (
              <>
                <p>
                  Active injury: {profile.injuries.filter((i) => i.active).map((i) => i.area).join(", ")}. Add a short
                  2-drill warm-up to the start of this session?
                </p>
                <div className="ip-wk-row">
                  <Button variant="primary" icon={ShieldPlus} onClick={() => { handleAddPrehabWarmup(); setLogOpen(false); closeSheet(); }}>Add prehab warm-up</Button>
                </div>
              </>
            )}
            {sheet === "finish" && (
              <>
                <div className="ip-wk-choice">
                  {COMFORT_OPTIONS.map((opt) => (
                    <button key={opt.value} type="button" aria-pressed={jointComfort === opt.value ? "true" : "false"} onClick={() => setJointComfort(opt.value)}>
                      <b>{opt.value}</b>
                      <span>{opt.desc}</span>
                    </button>
                  ))}
                </div>
                <div className="ip-wk-row">
                  <Button variant="primary" icon={Check} onClick={confirmFinishWorkout}>Save session</Button>
                  <Button variant="ghost" onClick={closeSheet}>Keep training</Button>
                </div>
              </>
            )}
          </ToolSheet>
        }
        bar={
          <>
            <button type="button" className="ip-wk-tool" onClick={() => { closeSheet(); setShowDays(true); }} title="Back to days">
              <ChevronLeft aria-hidden /><span className="ip-wk-tool-label">Days</span>
            </button>
            <button type="button" className="ip-wk-tool" aria-pressed={sheet === "ai" ? "true" : "false"} onClick={() => toggleSheet("ai")} title="AI quick log">
              <Sparkles aria-hidden /><span className="ip-wk-tool-label">AI log</span>
            </button>
            <button type="button" className="ip-wk-tool" aria-pressed={sheet === "crowd" ? "true" : "false"} onClick={() => toggleSheet("crowd")} title="Gym crowded">
              <Users aria-hidden /><span className="ip-wk-tool-label">Gym crowded</span>
              {excluded.length > 0 && <span className="ip-wk-n">{excluded.length}</span>}
            </button>
            {hasActiveInjuries && !hasRehabWarmup && (
              <button type="button" className="ip-wk-tool" aria-pressed={sheet === "prehab" ? "true" : "false"} onClick={() => toggleSheet("prehab")} title="Prehab warm-up">
                <ShieldPlus aria-hidden /><span className="ip-wk-tool-label">Prehab</span>
              </button>
            )}
            <span className="ip-wk-grow" />
            <Button variant="primary" icon={Check} onClick={() => toggleSheet("finish")} aria-pressed={sheet === "finish" ? "true" : "false"}>
              Finish
            </Button>
          </>
        }
        rightKey={currentEx?.uid ?? "empty"}
        right={
          currentEx ? (
            <FormDemoPanel
              exercise={currentDb}
              name={currentEx.exerciseName}
              position={`Form demo · ${safeIdx + 1} of ${session.exercises.length}`}
              primaryMuscles={currentEx.primaryMuscles}
              yourForm={currentTest ? undefined : <YourFormSection profile={profile} exercise={currentEx} db={currentDb} session={session.exercises} week={session.weekNumber ?? currentWeek} />}
              headAction={
                <>
                  {!phone && !panelOpen && (
                    <Button size="sm" variant="primary" icon={Check} onClick={() => { setLogOpen(true); setPanelOpen(true); }}>
                      {currentTest ? "Log result" : "Log sets"}
                    </Button>
                  )}
                  {!currentTest && (
                    <Button size="sm" variant={phone || panelOpen ? "primary" : "secondary"} icon={Video} onClick={() => setFormOpen(true)}>Form check</Button>
                  )}
                </>
              }
              steps={currentTest?.steps}
              videoQuery={currentTest ? testVideoUrl(currentTest, currentEx.test?.variant) : undefined}
            />
          ) : (
            <DayMusclePanel
              eyebrow="Freestyle"
              title="Add a movement"
              primary={{}}
              secondary={{}}
              emptyHint="Its form demo, steps and muscles show here."
            />
          )
        }
      />

      {currentEx && (
        <FormCheckModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          profile={profile}
          exercise={currentEx}
          db={currentDb}
          session={session.exercises}
          onSave={(setId, check) => onUpdateProfile((prev) => prev.activeSession ? ({
            ...prev,
            activeSession: {
              ...prev.activeSession,
              exercises: prev.activeSession.exercises.map((e) => e.uid !== currentEx.uid ? e : { ...e, sets: e.sets.map((x) => (x.id === setId ? { ...x, form: check } : x)) }),
            },
          }) : prev)}
        />
      )}

      <SwapExerciseModal
        targetExercise={swapTarget}
        age={profile.age}
        goals={profile.goals}
        injuries={profile.injuries}
        equipment={profile.equipment}
        excludedEquipmentToday={excluded}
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
        onSelect={(item) => { handleAddExerciseToSession(item); setLogOpen(true); }}
        targetLabel="this session"
        onUndo={() => {
          updateSession((sess) => ({ ...sess, exercises: sess.exercises.slice(0, -1) }));
          setLogOpen(false);
        }}
        onOpenDemo={onOpenDemo}
      />
    </>
  );
};
