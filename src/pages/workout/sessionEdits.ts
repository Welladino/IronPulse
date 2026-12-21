/* What changes a running workout session: building it from a day, and each edit to its movements and sets.
   Pure functions: each takes a session (and what it needs) and returns the new one. The Workout page saves the result. */
import type { aiParseLog } from "../../ai/client";
import type { ActiveSession, ExerciseDBItem, LoggedWorkout, QuarterPhase, RoutineDay, SessionExercise, TestResult, UserProfile } from "../../types";
import { classifyExerciseBlock, getDefaultRestForBlock } from "../../catalogue/blocks";
import { uid } from "../../data/storage";
import { demoIdFor, hasResult, testById } from "../../planning/testDays";
import { isTimed, parseSeconds } from "../../training/timedSets";

export type SetField = "weight" | "reps" | "seconds" | "rpe";

type Phase = Pick<QuarterPhase, "name" | "setsDelta" | "restMultiplier">;

/** The heaviest completed set the last time this movement was done. */
export function lastLogged(history: LoggedWorkout[], exerciseId: string, exerciseName: string) {
  for (const w of history) {
    const match = w.exercises.find(
      (e) => e.exerciseId === exerciseId || e.exerciseName.toLowerCase() === exerciseName.toLowerCase(),
    );
    if (match) {
      const done = match.sets.filter((s) => s.completed);
      if (done.length > 0) {
        const top = done.reduce((a, b) => (b.weight > a.weight ? b : a), done[0]);
        return { weight: top.weight, reps: top.reps, seconds: top.seconds, setsCount: done.length, date: w.date.slice(5, 10) };
      }
    }
  }
  return null;
}

/** A session for a training day, with sets and rest adjusted for the phase, and last time's weight filled in. */
export function sessionFromDay(day: RoutineDay, { exerciseMap, phase, week, history }: {
  exerciseMap: Map<string, ExerciseDBItem>; phase: Phase; week: number; history: LoggedWorkout[];
}): ActiveSession {
  const exercises: SessionExercise[] = day.exercises.map((pe) => {
    const dbItem = exerciseMap.get(pe.exerciseId);
    const count = Math.max(1, (pe.targetSets || 3) + phase.setsDelta);
    const defaultReps = parseInt(pe.targetReps, 10) || 10;
    const last = lastLogged(history, pe.exerciseId, pe.exerciseName);
    const block = pe.block ?? classifyExerciseBlock(dbItem);
    const timed = isTimed(dbItem, pe.targetReps);
    const seconds = parseSeconds(pe.targetReps) ?? last?.seconds ?? 30;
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
      restSeconds: Math.round((pe.restSeconds || 90) * phase.restMultiplier),
      transitionRestSeconds: Math.round((pe.transitionRestSeconds || 90) * phase.restMultiplier),
      notes: pe.notes,
      ...(timed ? { timed } : {}),
      sets: Array.from({ length: count }).map(() => ({
        id: uid("set"),
        weight: last?.weight ?? 0,
        reps: timed ? 0 : defaultReps,
        ...(timed ? { seconds } : {}),
        completed: false,
      })),
    };
  });
  return {
    id: uid("sess"),
    dayId: day.id,
    dayName: day.dayName,
    // A day picked from another week in the calendar is logged as that week.
    weekNumber: week,
    phaseName: phase.name,
    startedAt: new Date().toISOString(),
    excludedEquipmentToday: [],
    exercises,
  };
}

/** An empty session; movements are added as you go. */
export function freestyleSession(week: number, phaseName: string): ActiveSession {
  return {
    id: uid("sess"),
    dayId: null,
    dayName: "Freestyle Session",
    weekNumber: week,
    phaseName,
    startedAt: new Date().toISOString(),
    excludedEquipmentToday: [],
    exercises: [],
  };
}

/** Start the clock on a session opened to plan: from now, not from when it was opened. */
export function startClock(sess: ActiveSession): ActiveSession {
  if (!sess.planning) return sess;
  const { planning: _p, ...rest } = sess;
  return { ...rest, startedAt: new Date().toISOString() };
}

/** Gym crowded: skip (or stop skipping) a piece of gear for this session. */
export function toggleExcluded(sess: ActiveSession, token: string): ActiveSession {
  const curr = sess.excludedEquipmentToday ?? [];
  return { ...sess, excludedEquipmentToday: curr.includes(token) ? curr.filter((t) => t !== token) : [...curr, token] };
}

/** Prehab drills for your injuries, as two light sets each, at the start of the session. */
export function withPrehab(sess: ActiveSession, drills: ExerciseDBItem[]): ActiveSession {
  const items: SessionExercise[] = drills.map((dbItem) => ({ ...lightSets(dbItem, 2),
    uid: uid("sx"),
    exerciseId: dbItem.id,
    exerciseName: dbItem.name,
    block: "Rehab & Mobility",
    primaryMuscles: dbItem.primaryMuscles,
    equipment: dbItem.equipment,
    restSeconds: 30,
    transitionRestSeconds: 45,
    notes: "Injury prehab warm-up",
  }));
  return { ...sess, exercises: [...items, ...sess.exercises] };
}

/** Empty sets for a movement: 12 reps, or 30 seconds when it's timed. */
function lightSets(dbItem: ExerciseDBItem, n: number, weight = 0): Pick<SessionExercise, "timed" | "sets"> {
  const timed = isTimed(dbItem);
  return {
    ...(timed ? { timed } : {}),
    sets: Array.from({ length: n }, () => ({ id: uid("set"), weight, reps: timed ? 0 : 12, ...(timed ? { seconds: 30 } : {}), completed: false })),
  };
}

/** New sets: reps movements get `reps`; timed ones keep last time's seconds when there are some. */
const withSets = (base: Pick<SessionExercise, "timed" | "sets">, seconds: number | undefined, reps: number) => ({
  ...base,
  sets: base.sets.map((s) => (base.timed ? { ...s, seconds: seconds || s.seconds } : { ...s, reps })),
});

const mapEx = (sess: ActiveSession, exUid: string, fn: (ex: SessionExercise, i: number) => SessionExercise): ActiveSession => ({
  ...sess,
  exercises: sess.exercises.map((ex, i) => (ex.uid === exUid ? fn(ex, i) : ex)),
});

/** Tick or untick a set. Ticking one also says which rest to start: the longer one when the movement is done. */
export function toggleSet(sess: ActiveSession, exUid: string, setId: string): { session: ActiveSession; rest: { seconds: number; label: string } | null } {
  let rest: { seconds: number; label: string } | null = null;
  const session = mapEx(sess, exUid, (ex, exIdx) => {
    const sets = ex.sets.map((s) => (s.id === setId ? { ...s, completed: !s.completed } : s));
    if (sets.find((s) => s.id === setId)?.completed) {
      const allDone = sets.every((s) => s.completed);
      rest = allDone && exIdx < sess.exercises.length - 1
        ? { seconds: ex.transitionRestSeconds || 90, label: "Next Exercise Rest" }
        : { seconds: ex.restSeconds || 90, label: "Set Rest" };
    }
    return { ...ex, sets };
  });
  return { session, rest };
}

/** Change a set's weight, reps, seconds or RPE (an empty RPE clears it). */
export function setValue(sess: ActiveSession, exUid: string, setId: string, field: SetField, val: string): ActiveSession {
  const num = val === "" ? undefined : Number(val);
  return mapEx(sess, exUid, (ex) => ({
    ...ex,
    sets: ex.sets.map((s) => (s.id !== setId ? s : field === "rpe" ? { ...s, rpe: num } : { ...s, [field]: Number(val) || 0 })),
  }));
}

/** A test's result. A strength test's weight × reps also go on its one set (so they count as lifting);
 *  other tests leave the set unticked, so a plank time never shows as "0 × 0" on a normal day. */
export function setTestResult(sess: ActiveSession, exUid: string, patch: Partial<TestResult>): ActiveSession {
  return mapEx(sess, exUid, (ex) => {
    const test = { ...ex.test, ...patch };
    const def = ex.testId ? testById.get(ex.testId) : undefined;
    const demo = def ? demoIdFor(def, test.variant) : undefined;
    const strength = def?.kind === "strength";
    return {
      ...ex,
      test,
      exerciseId: demo ?? ex.exerciseId,
      sets: ex.sets.map((s, i) => (i === 0 ? { ...s, completed: strength && hasResult(test), weight: strength ? test.weight ?? 0 : s.weight, reps: strength ? test.reps ?? 0 : s.reps } : s)),
    };
  });
}

/** One more set, copying the last one. */
export function addSet(sess: ActiveSession, exUid: string): ActiveSession {
  return mapEx(sess, exUid, (ex) => {
    const last = ex.sets[ex.sets.length - 1];
    return { ...ex, sets: [...ex.sets, { id: uid("set"), weight: last?.weight ?? 0, reps: last?.reps ?? (ex.timed ? 0 : 10), ...(last?.seconds ? { seconds: last.seconds } : ex.timed ? { seconds: 30 } : {}), rpe: last?.rpe, completed: false }] };
  });
}

export function removeSet(sess: ActiveSession, exUid: string, setId: string): ActiveSession {
  return mapEx(sess, exUid, (ex) => ({ ...ex, sets: ex.sets.filter((s) => s.id !== setId) }));
}

export function removeExercise(sess: ActiveSession, exUid: string): ActiveSession {
  return { ...sess, exercises: sess.exercises.filter((ex) => ex.uid !== exUid) };
}

/** A movement from the library, with three sets at last time's weight and rest that suits its block and your goals. */
export function newSessionExercise(dbItem: ExerciseDBItem, goals: UserProfile["goals"], history: LoggedWorkout[]): SessionExercise {
  const block = classifyExerciseBlock(dbItem);
  const restDefaults = getDefaultRestForBlock(block, goals);
  const last = lastLogged(history, dbItem.id, dbItem.name);
  return {
    uid: uid("sx"),
    exerciseId: dbItem.id,
    exerciseName: dbItem.name,
    block,
    primaryMuscles: dbItem.primaryMuscles,
    equipment: dbItem.equipment,
    restSeconds: restDefaults.restSeconds,
    transitionRestSeconds: restDefaults.transitionRestSeconds,
    ...withSets(lightSets(dbItem, 3, last?.weight ?? 0), last?.seconds, 10),
  };
}

/** Swapping between a reps movement and a timed one changes how its open sets are counted. */
function swappedSets(ex: SessionExercise, timed: boolean): Pick<SessionExercise, "timed" | "sets"> {
  if (!!ex.timed === timed) return { timed: ex.timed, sets: ex.sets };
  return {
    timed: timed || undefined,
    sets: ex.sets.map((s) => (s.completed ? s : timed ? { ...s, reps: 0, seconds: 30 } : { ...s, reps: 10, seconds: undefined })),
  };
}

/** Swap one movement for another, keeping its sets; optionally skip a piece of gear for the rest of the session. */
export function swapExercise(sess: ActiveSession, target: SessionExercise, newEx: ExerciseDBItem, goals: UserProfile["goals"], excludeToken?: string): ActiveSession {
  const block = classifyExerciseBlock(newEx);
  const restDefaults = getDefaultRestForBlock(block, goals);
  const excluded = sess.excludedEquipmentToday ?? [];
  return {
    ...sess,
    excludedEquipmentToday: excludeToken && !excluded.includes(excludeToken) ? [...excluded, excludeToken] : sess.excludedEquipmentToday,
    exercises: sess.exercises.map((ex) =>
      ex.uid === target.uid
        ? {
            ...ex,
            exerciseId: newEx.id,
            exerciseName: newEx.name,
            block,
            primaryMuscles: newEx.primaryMuscles,
            equipment: newEx.equipment,
            restSeconds: restDefaults.restSeconds,
            transitionRestSeconds: restDefaults.transitionRestSeconds,
            notes: `Swapped in for ${target.exerciseName}`,
            ...swappedSets(ex, isTimed(newEx)),
          }
        : ex,
    ),
  };
}

type LoggedEntry = Awaited<ReturnType<typeof aiParseLog>>["entries"][number];

/** Sets the AI read from "Log in words": they fill the movement's open sets first, then add more;
 *  a movement not in the session yet is added from the library. All of them count as done. */
export function withLoggedEntries(sess: ActiveSession, entries: LoggedEntry[], { exerciseMap, exercises, goals }: {
  exerciseMap: Map<string, ExerciseDBItem>; exercises: ExerciseDBItem[]; goals: UserProfile["goals"];
}): ActiveSession {
  const updated = [...sess.exercises];
  for (const entry of entries) {
    const parsedSets = (entry.sets || []).map((s: { weight: number; reps: number; rpe?: number }) => ({
      id: uid("set"),
      weight: Number(s.weight) || 0,
      reps: Math.max(1, Number(s.reps) || 1),
      rpe: s.rpe,
      completed: true,
    }));
    const name = (entry.exerciseName || "").toLowerCase();
    const existingIdx = updated.findIndex((ex) => ex.exerciseId === entry.exerciseId || ex.exerciseName.toLowerCase() === name);
    if (existingIdx >= 0) {
      const target = updated[existingIdx];
      const nextSets = [...target.sets];
      let p = 0;
      for (let i = 0; i < nextSets.length && p < parsedSets.length; i++) {
        if (!nextSets[i].completed) nextSets[i] = parsedSets[p++];
      }
      while (p < parsedSets.length) nextSets.push(parsedSets[p++]);
      updated[existingIdx] = { ...target, sets: nextSets };
    } else {
      const dbItem = exerciseMap.get(entry.exerciseId) ?? exercises.find((item) => item.name.toLowerCase() === name);
      const block = classifyExerciseBlock(dbItem);
      const restDefaults = getDefaultRestForBlock(block, goals);
      updated.push({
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
  return { ...sess, exercises: updated };
}
