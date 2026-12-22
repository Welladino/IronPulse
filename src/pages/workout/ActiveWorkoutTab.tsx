import { PlanHero } from "../plan/PlanHome";
import React, { useCallback, useEffect, useState } from "react";
import { ArrowRightLeft, CalendarClock, ListChecks, CalendarDays, Check, ClipboardList, Video, ChevronLeft, ListOrdered, Play, PlayCircle, Plus, ShieldPlus, SkipForward, Trash2, Undo2, Users } from "lucide-react";
import {
  ActiveSession,
  ExerciseDBItem,
  JointComfort,
  LoggedWorkout,
  RoutineDay,
  SessionExercise,
  TestResult,
  UserProfile,
} from "../../types";
import { formatMuscleName } from "../../catalogue/load";
import { getPrehabWarmupForInjuries } from "../../catalogue/candidates";
import { calculateVolume, getPhaseForWeek, uid } from "../../data/storage";
import { SwapExerciseModal } from "../../components/SwapExerciseModal";
import { ExercisePickerModal } from "../../components/ExercisePickerModal";
import { Button, Callout, Chip, InfoFacts, InfoSection, Modal, PageInfo, Pagination, StatTile, Tag, TermText, cx, useToast } from "../../components/ui";
import { DayMusclePanel, FormDemoPanel, ToolSheet, WorkoutSplit, useIsPhone } from "./panels";
import { WEEKDAYS, dayInWeek, isoDate } from "../../planning/weeks";
import { MoveSessionModal } from "./MoveSessionModal";
import { dayGroup, hardMuscles } from "../../planning/weekChange";
import { DayPreviewPanel, dayRecovery } from "./preview";
import { RECOVERY_LABEL, muscleLastTrained } from "../../training/readiness";
import { RestTimer, SessionList, SetLogger } from "./session";
import { useRestTimer } from "../../hooks/useRestTimer";
import { stripDayPrefix, weekView } from "./weekView";
import {
  addSet, freestyleSession, lastLogged, newSessionExercise, startClock, removeExercise, removeSet, sessionFromDay, setTestResult, setValue,
  swapExercise, toggleExcluded, toggleSet, withPrehab,
  type SetField,
} from "./sessionEdits";
import { TestLogger } from "./testDay";
import { FormCheckModal, YourFormSection } from "./formCheck";
import { hasResult, recordFromSession, testById, testVideoUrl, withWeighIn } from "../../planning/testDays";
import { LEGEND, PlanCalendarGrid } from "../plan/PlanCalendar";
import { orderReason, prescriptionReasons } from "../../planning/rationale";
import { ReasonList } from "../../components/Reasons";
import { focusOf } from "../../planning/coverage";
import { setText } from "../../training/timedSets";

interface ActiveWorkoutTabProps {
  profile: UserProfile;
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onWorkoutSaved: () => void;
}

const EXCLUDE_CHIPS = [
  { id: "bench", label: "No Bench" },
  { id: "rack", label: "No Rack" },
  { id: "cable", label: "No Cables" },
  { id: "machine", label: "No Machines" },
];

type SheetKind = "crowd" | "prehab" | "finish" | "discard" | "replace" | null;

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
  const phone = useIsPhone();
  const [previewOpen, setPreviewOpen] = useState(false);
  const closePreview = useCallback(() => setPreviewOpen(false), []);
  const [phoneSheet, setPhoneSheet] = useState<"form" | "list" | null>(null);
  const closePhoneSheet = useCallback(() => setPhoneSheet(null), []);
  const [now, setNow] = useState(() => Date.now());


  // Rest timer: set rest, or the longer rest before the next exercise
  const rest = useRestTimer();

  // Modals
  const [swapTarget, setSwapTarget] = useState<SessionExercise | null>(null);
  /** A movement being swapped by picking from the Library. */
  const [librarySwap, setLibrarySwap] = useState<SessionExercise | null>(null);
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

  // Session clock for the elapsed time in the header
  useEffect(() => {
    if (!session) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [session]);

  const getLastLoggedForExercise = (exerciseId: string, exerciseName: string) => lastLogged(profile.workoutHistory, exerciseId, exerciseName);

  // Starting, ending and editing the session. The edits themselves are in ./Workout/sessionEdits.
  const beginSession = (next: ActiveSession) => {
    onUpdateProfile((prev) => ({ ...prev, activeSession: next }));
    setActiveExIdx(0);
    setLogOpen(false);
    setShowDays(false);
    setSheet(null);
  };

  const handleStartDay = (day: RoutineDay) => {
    beginSession(sessionFromDay(day, { exerciseMap, phase: activePhase, week: shownWeek, history: profile.workoutHistory }));
    setViewWeek(null);
  };

  // Open a day to look over and rearrange it before training: the clock starts with "Start session" (or the first set ticked).
  const handleOpenDay = (day: RoutineDay) => {
    beginSession({ ...sessionFromDay(day, { exerciseMap, phase: activePhase, week: shownWeek, history: profile.workoutHistory }), planning: true });
    setViewWeek(null);
  };
  // Starting goes straight to the first movement's sets (rows only preview while planning).
  const handleStartClock = () => {
    updateSession(startClock);
    if (session?.exercises.length) {
      setActiveExIdx(0);
      setLogOpen(true);
    }
  };

  const handleStartEmpty = () => beginSession(freestyleSession(profile.quarterPlan.currentWeek, activePhase.name));

  const handleDiscardSession = () => {
    onUpdateProfile((prev) => ({ ...prev, activeSession: null }));
    setLogOpen(false);
    rest.stop();
    setActiveExIdx(0);
  };

  const updateSession = (updater: (sess: ActiveSession) => ActiveSession) => {
    onUpdateProfile((prev) => {
      if (!prev.activeSession) return prev;
      return { ...prev, activeSession: updater(prev.activeSession) };
    });
  };

  const handleToggleExcludedToday = (token: string) => updateSession((sess) => toggleExcluded(sess, token));

  const handleAddPrehabWarmup = () => {
    const drills = getPrehabWarmupForInjuries(exercises, profile.injuries, profile.equipment);
    if (drills.length === 0) return;
    updateSession((sess) => withPrehab(sess, drills));
    setActiveExIdx(0);
  };

  const handleToggleSet = (exUid: string, setId: string) => {
    if (!session) return;
    const next = toggleSet(session, exUid, setId).rest;
    // Ticking a set while planning starts the session.
    updateSession((sess) => toggleSet(startClock(sess), exUid, setId).session);
    if (next) rest.start(next.seconds, next.label);
  };

  const handleUpdateSetValue = (exUid: string, setId: string, field: SetField, val: string) =>
    updateSession((sess) => setValue(sess, exUid, setId, field, val));

  const handleUpdateTest = (exUid: string, patch: Partial<TestResult>) => updateSession((sess) => setTestResult(sess, exUid, patch));

  const handleAddSet = (exUid: string) => updateSession((sess) => addSet(sess, exUid));

  const handleRemoveSet = (exUid: string, setId: string) => updateSession((sess) => removeSet(sess, exUid, setId));

  const handleRemoveExercise = (exUid: string) => updateSession((sess) => removeExercise(sess, exUid));

  const handleAddExerciseToSession = (dbItem: ExerciseDBItem) => {
    const newEx = newSessionExercise(dbItem, profile.goals, profile.workoutHistory);
    const nextIdx = session ? session.exercises.length : 0;
    updateSession((sess) => ({ ...sess, exercises: [...sess.exercises, newEx] }));
    setActiveExIdx(nextIdx);
  };

  const handleConfirmSwap = (newEx: ExerciseDBItem, excludeToken?: string) => {
    if (!swapTarget) return;
    updateSession((sess) => swapExercise(sess, swapTarget, newEx, profile.goals, excludeToken));
    setSwapTarget(null);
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
    rest.stop();
    setActiveExIdx(0);
    onWorkoutSaved();
  };

  // ------------------------------------------------------------ Derived values for both screens
  const { routineDays, tallyDay, daySets, dayMinutes, lastDone, baseWeekdays, schedule, today, first, doneIds, whenOf, orderedDays, upNextId, dayKey } =
    weekView({ profile, week: shownWeek, otherWeek, exerciseMap, activePhase });
  const week = shownWeek;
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

  /** Skip a day this week: the sessions on the same day that aren't done go with it (e.g. its stretching). */
  const skipDay = (day: RoutineDay) => {
    const at = schedule[day.id];
    const next = { ...schedule };
    for (const id of typeof at === "number" ? dayGroup(schedule, doneIds, at) : [day.id]) next[id] = "skip";
    next[day.id] = "skip";
    applyMove(next, `${stripDayPrefix(day.dayName)} skipped this week`);
  };

  // An in-progress session's day is picked by default; otherwise the day that's up next.
  const sessionDayId = session ? session.dayId ?? "free" : null;
  const pickedId =
    previewDayId && (previewDayId === "free" || routineDays.some((d) => d.id === previewDayId))
      ? previewDayId
      : sessionDayId && (sessionDayId === "free" || routineDays.some((d) => d.id === sessionDayId))
        ? sessionDayId
        : upNextId;
  const pickedDay = routineDays.find((d) => d.id === pickedId) ?? null;
  const startPicked = () => (pickedDay ? handleOpenDay(pickedDay) : handleStartEmpty());
  const pickedLabel = pickedDay ? `Open ${dayKey(pickedDay)}` : "Start freestyle";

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
                  if (typeof at === "number" && dayInWeek(first, at) < dayInWeek(first, today)) {
                    return (
                      <>
                        <Button size="sm" icon={SkipForward} onClick={() => skipDay(pickedDay)}>Skip</Button>
                        <Button size="sm" icon={CalendarClock} onClick={() => setMoveOpen(true)}>Do it later</Button>
                      </>
                    );
                  }
                  return (
                    <>
                      <Button size="sm" icon={SkipForward} onClick={() => skipDay(pickedDay)}>Skip</Button>
                      <Button size="sm" icon={CalendarClock} onClick={() => setMoveOpen(true)}>{at === today ? "Can't train today?" : "Move"}</Button>
                    </>
                  );
                })();
    // The main button: start the picked day, resume the session, or ask before replacing it.
    const startButton = session ? (
      pickedId === sessionDayId ? (
        <Button variant="primary" icon={session.planning ? ClipboardList : Play} onClick={() => { setShowDays(false); closeSheet(); closePreview(); }}>{session.planning ? "Back to your day" : "Resume session"}</Button>
      ) : (
        <Button variant="primary" icon={pickedDay ? ClipboardList : Play} onClick={() => { closePreview(); setSheet("replace"); }} aria-haspopup="dialog">{pickedLabel}</Button>
      )
    ) : (
      <Button variant="primary" icon={pickedDay ? ClipboardList : Play} onClick={() => { closePreview(); startPicked(); }}>{pickedLabel}</Button>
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

        <div className={cx("ip-plan-home ip-wk-picker", phone && "is-phone")}>
          <PlanHero context={otherWeek ? `Workout · Currently week ${currentWeek}` : "Workout"}
            title={otherWeek ? `Week ${shownWeek}` : "Pick a day"} week={shownWeek} phase={activePhase.name} phaseTerms>
            <p><TermText text={activePhase.intensityGuidance} /></p>
          </PlanHero>
          <div className="ip-wk-picker-tools">
            {otherWeek && <p className="ip-wk-note-s">This isn't the current week. A session you start here is logged as week {shownWeek}, with its phase.</p>}
            {routineDays.length > 0 && (
              <span className="ip-wk-headbtns">
                <Button size="sm" icon={CalendarDays} onClick={() => setCalOpen(true)}>12-week calendar</Button>
                {otherWeek && <Button size="sm" icon={Undo2} onClick={() => { setViewWeek(null); setPreviewDayId(null); }}>Back to week {currentWeek}</Button>}
              </span>
            )}
            <Modal open={calOpen} onClose={() => setCalOpen(false)} size="lg" eyebrow="Workout" title="Your 12 weeks">
              {LEGEND(false, profile.quarterPlan)}
              <PlanCalendarGrid
                profile={profile}
                onPick={(p) => {
                  setCalOpen(false);
                  setViewWeek(p.week === currentWeek ? null : p.week);
                  setPreviewDayId(p.days[p.start ?? 0].day.id);
                  setPreviewOpen(true);
                }}
              />
              <p className="ip-pl-hint">Choose a day to preview its movements and switch to that week.</p>
            </Modal>
          </div>
          <div className="ip-wk-cards">
            {!profile.quarterPlan.weekRoutines?.[String(shownWeek)] && profile.quarterPlan.rotation?.blocked?.some((entry) => entry.startsWith(`${shownWeek}:`)) && (
              <Callout tone="caution">Some movements have no suitable replacement and are omitted this week. Review your routine on the Plan page before training.</Callout>
            )}
            {session && inProgress && (
              <div className="ip-wk-resume">
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{session.planning ? "Planning" : "In progress"}: {stripDayPrefix(session.dayName)}</b>
                  {session.planning ? "Not started yet" : `${inProgress.done} of ${inProgress.total} sets done`}
                </span>
                <Button variant="primary" size="sm" icon={session.planning ? ClipboardList : Play} onClick={() => setShowDays(false)}>{session.planning ? "Open" : "Resume"}</Button>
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
                <button key={day.id} type="button" className={cx("ip-wk-day", doneIds.has(day.id) && "is-done")} aria-haspopup="dialog" aria-pressed={pickedId === day.id ? "true" : "false"} onClick={() => { setPreviewDayId(day.id); setPreviewOpen(true); }}>
                  <span className="ip-wk-day-k">{dayKey(day)}</span>
                  <span style={{ minWidth: 0 }}>
                    {when.text && <span className={cx("ip-wk-when", when.tone && `is-${when.tone}`)}>{when.text}</span>}
                    <b>{stripDayPrefix(day.dayName)}</b>
                    <span className="ip-wk-meta">{day.exercises.length} movements · {daySets(day)} sets · ~{dayMinutes(day)} min</span>
                    {top.length > 0 && <span className="ip-wk-tags">{top.map(([m]) => <span key={m}>{formatMuscleName(m)}</span>)}</span>}
                  </span>
                  <span className="ip-wk-day-side">
                    {doneIds.has(day.id) ? <Tag tone="ready" className="ip-tag-done"><Check aria-hidden size={12} />Done</Tag> : <>
                      {day.id === upNextId && !otherWeek && <Tag tone="volt">Up next</Tag>}
                      <Tag tone={recoveryOf(day)} dot>{RECOVERY_LABEL[recoveryOf(day)]}</Tag>
                    </>}
                    <span>{lastDone(day)}</span>
                  </span>
                </button>
              );
            })}
            {!otherWeek && (
              <button type="button" className="ip-wk-day ip-wk-day-free" aria-haspopup="dialog" aria-pressed={pickedId === "free" ? "true" : "false"} onClick={() => { setPreviewDayId("free"); setPreviewOpen(true); }}>
                <span className="ip-wk-day-k"><Plus aria-hidden /></span>
                <span><b>Freestyle</b><span className="ip-wk-meta">Choose movements as you go</span></span>
              </button>
            )}
          </div>
          {profile.routineDays.length > 0 && (
            <Pagination label="Weeks" page={shownWeek} pages={12}
              onChange={(w) => { setViewWeek(w === currentWeek ? null : w); setPreviewDayId(null); window.scrollTo({ top: 0 }); }} />
          )}
          <Modal open={sheet === "discard" || sheet === "replace"} onClose={closeSheet}
            title={sheet === "replace" ? `${pickedLabel} instead?` : "Discard this session?"}>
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
          </Modal>
          <footer className="ip-wk-pin">
            <div className="ip-wk-bar">
              {session ? (
                <Button variant="danger-ghost" icon={Trash2} onClick={() => setSheet("discard")} aria-haspopup="dialog">Discard</Button>
              ) : (
                <span className="ip-wk-sum">
                  {pickedDay ? `${pickedDay.exercises.length} movements · ~${dayMinutes(pickedDay)} min` : "Empty session, add as you go"}
                </span>
              )}
              {session && <span className="ip-wk-grow" />}
              {startButton}
            </div>
          </footer>
          <Modal open={previewOpen} onClose={closePreview} size="lg" className="ip-wk-preview"
            eyebrow={pickedDay ? [`Week ${shownWeek}`, whenOf(pickedDay).text].filter(Boolean).join(" · ") : "Freestyle"}
            title={pickedDay ? `${dayKey(pickedDay)} · ${stripDayPrefix(pickedDay.dayName)}` : "Choose as you go"}
            footer={<>{phone && dayActions}{startButton}</>}>
            <DayPreviewPanel
              day={pickedDay}
              minutes={pickedDay ? dayMinutes(pickedDay) : 0}
              history={profile.workoutHistory}
              exerciseMap={exerciseMap}
              unit={profile.unit}
              setsDelta={activePhase.setsDelta}
              alternatives={readyAlternatives}
              getLast={getLastLoggedForExercise}
              health={profile.health}
              actions={phone ? undefined : dayActions}
              reasonsFor={pickedDay ? (i) => [orderReason(pickedDay, i, exerciseMap, focusOf(profile)), ...prescriptionReasons(pickedDay.exercises[i], routineDays, exerciseMap, activePhase, profile)] : undefined}
            />
          </Modal>
          <MoveSessionModal
            open={moveOpen}
            onClose={() => setMoveOpen(false)}
            days={routineDays}
            schedule={schedule}
            dayId={pickedDay?.id ?? null}
            today={today}
            first={first}
            doneIds={doneIds}
            hardMuscles={(d) => hardMuscles(d, exerciseMap)}
            onApply={applyMove}
            onShorter={pickedDay && !pickedDay.exercises.some((e) => e.testId) ? () => {
              setMoveOpen(false);
              closePreview();
              const main = pickedDay.exercises.filter((e) => (e.section ?? "main") === "main").slice(0, 4);
              handleStartDay({ ...pickedDay, exercises: (main.length ? main : pickedDay.exercises.slice(0, 4)).map((e) => ({ ...e, targetSets: Math.max(2, e.targetSets - 1) })) });
            } : undefined}
          />
        </div>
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
  // Why the current movement is in the plan, in that place, with those numbers: only for a movement from the planned day.
  const plannedIdx = sessionDay && currentEx && !currentEx.testId ? sessionDay.exercises.findIndex((e) => e.exerciseId === currentEx.exerciseId) : -1;
  const whyNow = plannedIdx >= 0 && sessionDay ? (
    <div className="ip-why-sec">
      <h4>Why this exercise, and why these numbers</h4>
      <ReasonList compact reasons={[orderReason(sessionDay, plannedIdx, exerciseMap, focusOf(profile)), ...prescriptionReasons(sessionDay.exercises[plannedIdx], routineDays, exerciseMap, activePhase, profile)]} />
    </div>
  ) : undefined;

  const goTo = (idx: number) => setActiveExIdx(Math.max(0, Math.min(session.exercises.length - 1, idx)));

  const sheetTitle: Record<Exclude<SheetKind, null>, string> = {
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
            <li>Finish saves the session to your history.</li>
          </ul>
        </InfoSection>
        <InfoSection label="Target effort">
          <p><TermText text={activePhase.intensityGuidance} /></p>
        </InfoSection>
      </PageInfo>

      <WorkoutSplit
        head={
          <>
            <span className="ip-label">{session.planning ? "Planning" : "In session"} · {sessionDay ? dayKey(sessionDay) : "Freestyle"} · {session.planning ? "not started" : elapsed}</span>
            <div className="ip-wk-titlerow">
              <h1>{stripDayPrefix(session.dayName)}</h1>
              {phone && currentEx && (
                <div className="ip-wk-titleacts">
                  {/* Before Start session the page shows the movement list; Sets switches to the sets and Movements back. Once started, the sets show and Movements opens the list. */}
                  {session.planning && !logOpen ? (
                    <Button size="sm" icon={ListChecks} onClick={() => { setLogOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Sets</Button>
                  ) : (
                    <Button size="sm" icon={ListOrdered} onClick={() => (session.planning ? setLogOpen(false) : setPhoneSheet("list"))}>Movements</Button>
                  )}
                  <Button size="sm" icon={PlayCircle} onClick={() => setPhoneSheet("form")}>Form</Button>
                </div>
              )}
            </div>
            <div className="ip-wk-live">
              <StatTile label="Sets" value={`${completedSetsCount}/${totalSetsCount}`} />
              <StatTile label="Volume" value={currentVolume.toLocaleString()} unit={profile.unit} />
              <StatTile label="Effort" value={avgRpe ? `RPE ${avgRpe}` : "–"} />
            </div>
          </>
        }
        logOpen={logOpen && !!currentEx}
        phoneLogFirst={!session.planning || logOpen}
        phoneSticky={
          <>
            <b>{session.planning ? "Not started" : elapsed}</b>
            <span>{completedSetsCount}/{totalSetsCount} sets</span>
            <span>{currentVolume.toLocaleString()} {profile.unit}</span>
            <i aria-hidden><i style={{ width: `${totalSetsCount ? (completedSetsCount / totalSetsCount) * 100 : 0}%` }} /></i>
          </>
        }
        phoneListLabel="All movements"
        phoneListOpen={phoneSheet === "list"}
        onPhoneListClose={closePhoneSheet}
        phoneSheetOpen={phoneSheet === "form"}
        onPhoneSheetClose={closePhoneSheet}
        list={
          <SessionList
            exercises={session.exercises}
            exerciseMap={exerciseMap}
            activeIdx={safeIdx}
            onOpen={(i) => {
              setActiveExIdx(i);
              // Before Start session a movement only shows its form demo, so you can look through the day first.
              if (session.planning) {
                if (phone) setPhoneSheet("form");
                return;
              }
              setLogOpen(true);
              if (phone) { closePhoneSheet(); window.scrollTo({ top: 0, behavior: "smooth" }); }
            }}
            onAdd={() => { closePhoneSheet(); setPickerOpen(true); }}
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
              lastTime={last ? setText(last) : null}
              gearWarning={gearWarning}
              nextName={session.exercises[safeIdx + 1]?.exerciseName}
              rest={
                rest.secondsLeft !== null && rest.secondsLeft > 0 ? (
                  <RestTimer
                    label={rest.label}
                    secondsLeft={rest.secondsLeft}
                    total={rest.total}
                    onAdd={() => rest.add(15)}
                    onStop={rest.stop}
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
            {session.planning ? (
              <Button variant="primary" icon={Play} onClick={handleStartClock}>Start session</Button>
            ) : (
              <Button variant="primary" icon={Check} onClick={() => toggleSheet("finish")} aria-pressed={sheet === "finish" ? "true" : "false"}>
                Finish
              </Button>
            )}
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
              why={whyNow}
              yourForm={currentTest ? undefined : <YourFormSection profile={profile} exercise={currentEx} db={currentDb} session={session.exercises} week={session.weekNumber ?? currentWeek} />}
              headAction={
                <>
                  {!phone && !logOpen && (
                    <Button size="sm" icon={ListChecks} onClick={() => setLogOpen(true)}>
                      {currentTest ? "Result" : "Sets"}
                    </Button>
                  )}
                  {!logOpen && <Button size="sm" icon={ArrowRightLeft} onClick={() => setSwapTarget(currentEx)}>Swap</Button>}
                  {!currentTest && (
                    <Button size="sm" variant="primary" icon={Video} onClick={() => setFormOpen(true)}>Form check</Button>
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
        onPickFromLibrary={() => { setLibrarySwap(swapTarget); setSwapTarget(null); }}
      />

      <ExercisePickerModal
        isOpen={!!librarySwap}
        exercises={exercises}
        userEquipment={profile.equipment}
        focus={focusOf(profile)}
        onClose={() => setLibrarySwap(null)}
        onSelect={(item) => {
          if (librarySwap) updateSession((sess) => swapExercise(sess, librarySwap, item, profile.goals));
          setLibrarySwap(null);
        }}
        title="Swap movement"
        verb="Swapped in"
        onOpenDemo={onOpenDemo}
      />

      <ExercisePickerModal
        isOpen={pickerOpen}
        exercises={exercises}
        userEquipment={profile.equipment}
        focus={focusOf(profile)}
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
