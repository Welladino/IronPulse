/* The Plan page: overview and section editors. Styles: ./Plan.css. */
import { focusOf } from "../../planning/coverage";
import { DEFAULT_TESTING } from "../../planning/testDays";
import { useEffect, useMemo, useState } from "react";
import { PlanHero, PlanTile } from "./PlanHome";
import { ArrowLeft, ArrowRight, Check, Library, Wand2 } from "lucide-react";
import { ExerciseDBItem, PlanSubTab, RoutineDay, SessionExercise, UserProfile } from "../../types";
import { uid, getPhaseForWeek, createDefaultTrainingTracks } from "../../data/storage";
import { STEP_ORDER, StepId, StepState, hasRoutine, patchSetup, planSetup, stepStates } from "../../planning/steps";
import { blankDays, keepHandEdits, nextMonday, plannedFromExercise, routineForWeek, weekdaysFor, weeksWithOwnRoutine } from "../../planning/weeks";
import { dayLines, requestRoutine, requestTestPlan, requestWholeRoutine, withTestPlan } from "../../planning/request";
import { syncPhases } from "../../planning/phases";
import { currentPhaseIndex, rebuildFromNextSession } from "../../planning/rebuildFrom";
import { trainingWeekdays } from "../../planning/schedule";
import { Button, InfoFacts, InfoSection, PageInfo, Tag, useToast } from "../../components/ui";
import { ExercisePickerModal } from "../../components/ExercisePickerModal";
import { SwapExerciseModal } from "../../components/SwapExerciseModal";
import { applyRotation } from "../../planning/rotation";
import { StepYou } from "./StepYou";
import { StepTracks } from "./StepTracks";
import { StepRoutine } from "./StepRoutine";
import { setBuild, useBuild } from "./buildStore";
import { StepCalendar } from "./StepCalendar";
import { RebuildModal, RebuildRequest } from "./RebuildModal";
import { useIsPhone } from "../../hooks/useIsPhone";

const STEPS: Record<StepId, { name: string; title: string; lede: string }> = {
  you: { name: "Profile", title: "Your profile", lede: "Who you are, your goals, the gear you have and any injuries. Everything after this builds on it." },
  tracks: { name: "Tracks", title: "Training tracks", lede: "What you train, on which days, and how the 12 weeks progress. Your goals come from your profile." },
  routine: { name: "Routine", title: "Your routine", lede: "Each phase has its own days. The Workout page uses the phase you're in." },
  calendar: { name: "Calendar", title: "Your 12 weeks", lede: "When week 1 starts, and how your days and phases fall across the quarter." },
};
const TAG: Record<StepState, { tone: "neutral" | "volt" | "ready" | "recover"; label: string } | null> = {
  done: { tone: "neutral", label: "Done" },
  next: { tone: "volt", label: "Next up" },
  open: null,
  locked: null,
  stale: { tone: "recover", label: "Out of date" },
};

type PickerMode = { kind: "add"; dayIdx: number } | { kind: "swap"; dayIdx: number; exUid: string } | null;

type Props = {
  profile: UserProfile;
  step: PlanSubTab | null;
  onStep: (s: PlanSubTab | null) => void;
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  onUpdateProfile: (fn: (p: UserProfile) => UserProfile) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onStartDayWorkout: (day: RoutineDay) => void;
  /** After the last step is saved: go to the Workout page. */
  onPlanSet?: () => void;
};

export function PlanBuilder({ profile, step, onStep, exercises, exerciseMap, onUpdateProfile, onOpenDemo, onStartDayWorkout, onPlanSet }: Props) {
  const toast = useToast();
  const qp = profile.quarterPlan;
  const states = stepStates(profile);
  const setup = planSetup(profile);

  const overview = step === null;
  const current: StepId = step && states[step] !== "locked" ? step
    : STEP_ORDER.find((id) => states[id] === "next" || states[id] === "stale") ?? "you";
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  const [editWeek, setEditWeek] = useState<number | null>(null);
  const [dayIdx, setDayIdx] = useState(0);
  const build = useBuild();
  // The Rebuild with AI pop-up: open, and whether it is a day's own (from "Rebuild this day") or opens on a scope.
  const [rebuild, setRebuild] = useState<{ day?: number; scope?: "next" } | null>(null);
  const setRebuildOpen = (open: boolean) => setRebuild(open ? {} : null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const phone = useIsPhone();
  const [picker, setPicker] = useState<PickerMode>(null);

  const ownWeeks = weeksWithOwnRoutine(qp);
  useEffect(() => { if (editWeek !== null && !ownWeeks.includes(editWeek)) setEditWeek(null); }, [editWeek, ownWeeks]);

  // Phases that have their own days; the one being edited starts at the phase you're in.
  const phaseIds = qp.phases.filter((ph) => (qp.phaseRoutines?.[ph.id]?.length ?? 0) > 0).map((ph) => ph.id);
  const nowPhase = getPhaseForWeek(qp, qp.currentWeek)?.id;
  const [pickedPhase, setPickedPhase] = useState<string | null>(null);
  const phaseId = phaseIds.length ? (pickedPhase && phaseIds.includes(pickedPhase) ? pickedPhase : phaseIds.includes(nowPhase) ? nowPhase : phaseIds[0]) : null;

  const days = editWeek !== null
    ? routineForWeek(qp, profile.routineDays, editWeek)
    : phaseId ? qp.phaseRoutines![phaseId] : profile.routineDays;
  const weekdayOf = useMemo(() => weekdaysFor(qp, days), [qp, days]);

  // The week shown on Routine: movements change week to week (planning/rotation.ts). Picked from the 12 weeks,
  // else this week when it's in the phase, else the phase's first week. Edits still go to the phase's days.
  const [viewWeek, setViewWeek] = useState<number | null>(null);
  const phase = phaseId ? qp.phases.find((ph) => ph.id === phaseId) : undefined;
  const inPhase = (w: number | null) => !!phase && w !== null && w >= phase.startWeek && w <= phase.endWeek;
  const shownWeek = phase ? (inPhase(viewWeek) ? viewWeek! : inPhase(qp.currentWeek) ? qp.currentWeek : phase.startWeek) : null;
  const shownDays = useMemo(
    () => (editWeek === null && shownWeek !== null ? applyRotation(qp.rotation, days, shownWeek) : days),
    [editWeek, shownWeek, qp.rotation, days],
  );
  const pickWeek = (w: number) => {
    if (ownWeeks.includes(w)) { setEditWeek(w); return; }
    const ph = getPhaseForWeek(qp, w);
    if (ph && phaseIds.includes(ph.id) && ph.id !== phaseId) { setPickedPhase(ph.id); setDayIdx(0); }
    setViewWeek(w);
  };
  const [aiSwap, setAiSwap] = useState<{ dayIdx: number; exUid: string } | null>(null);
  /** The movement being swapped with the AI's help, shaped like a session movement for the swap pop-up. */
  const aiSwapTarget = useMemo((): SessionExercise | null => {
    const e = aiSwap ? shownDays[aiSwap.dayIdx]?.exercises.find((x) => x.uid === aiSwap.exUid) : undefined;
    if (!e) return null;
    const db = exerciseMap.get(e.exerciseId);
    return { uid: e.uid, exerciseId: e.exerciseId, exerciseName: e.exerciseName, block: e.block ?? "Compound", primaryMuscles: db?.primaryMuscles ?? ["other"], equipment: db?.equipment ?? null, restSeconds: e.restSeconds, transitionRestSeconds: e.transitionRestSeconds, sets: [] };
  }, [aiSwap, shownDays, exerciseMap]);
  const startDate = qp.startDate ?? nextMonday();

  /** Change the profile; changes that shape the routine mark a built routine out of date. */
  const update = (fn: (p: UserProfile) => UserProfile, affectsRoutine = false) =>
    onUpdateProfile((prev) => {
      const next = fn(prev);
      return affectsRoutine && hasRoutine(prev) ? patchSetup(next, { routineStale: true }) : next;
    });

  /** Change the days being edited: the base week, or one week's own version. */
  const setDays = (fn: (d: RoutineDay[]) => RoutineDay[]) =>
    onUpdateProfile((prev) => {
      const pr = prev.quarterPlan.phaseRoutines;
      if (editWeek === null && phaseId && pr?.[phaseId]) {
        const next = fn(pr[phaseId]);
        const first = prev.quarterPlan.phases.find((ph) => pr[ph.id]?.length)?.id === phaseId;
        return { ...prev, routineDays: first ? next : prev.routineDays, quarterPlan: { ...prev.quarterPlan, phaseRoutines: { ...pr, [phaseId]: next } } };
      }
      if (editWeek === null) return { ...prev, routineDays: fn(prev.routineDays) };
      const key = String(editWeek);
      const cur = prev.quarterPlan.weekRoutines?.[key] ?? prev.routineDays;
      return { ...prev, quarterPlan: { ...prev.quarterPlan, weekRoutines: { ...prev.quarterPlan.weekRoutines, [key]: fn(cur) } } };
    });

  const snapshot = () => ({ routineDays: profile.routineDays, quarterPlan: profile.quarterPlan });
  const restore = (snap: ReturnType<typeof snapshot>) => onUpdateProfile((prev) => ({ ...prev, ...snap }));

  /* ---------- AI build ---------- */
  const runAI = async (req: RebuildRequest | null) => {
    const injury = profile.injuries.find((i) => i.active);
    const steps = [
      "Reading your profile and goals",
      injury ? `Working around the ${injury.area.toLowerCase()}` : "Checking which gear you have",
      "Balancing your tracks across the week",
      "Picking movements and setting sets, reps and rest",
      "Laying out the 12 weeks",
      "Checking every movement against the library",
    ];
    const scope = req?.scope ?? "whole";
    const label = !req ? "Building your routine…" : scope === "next" ? "Rebuilding from your next session…" : scope === "day" ? `Rebuilding D${req.dayIdx + 1}…` : scope === "week" ? `Rebuilding week ${req.week}…` : scope === "month" ? `Rebuilding weeks ${req.month * 4 + 1}–${req.month * 4 + 4}…` : "Rebuilding your plan…";
    setBuild({ status: "building", label, steps, startedAt: Date.now(), long: scope === "whole" });
    onStep("routine");
    const snap = snapshot();
    try {
      // Phases always follow the progression chosen on Tracks.
      const synced = { ...profile, quarterPlan: syncPhases(profile.quarterPlan) };
      const sqp = synced.quarterPlan;
      const weekFor = scope === "week" ? req!.week : scope === "month" ? req!.month * 4 + 1 : null;
      const phase = weekFor ? getPhaseForWeek(sqp, weekFor) : null;
      const phaseIndexOf = (id: string | null | undefined) => Math.max(0, sqp.phases.findIndex((ph) => ph.id === id));
      const baseForDay = days;
      const target = scope === "day" ? baseForDay[req!.dayIdx] : undefined;
      // A day with a known session is rebuilt on its own; without one, the phase is built and the day taken from it.
      const oneDay = target && target.weekday !== undefined;
      const extra = [
        req?.notes?.trim(),
        scope === "day" && !oneDay ? `Only day ${req!.dayIdx + 1} ("${target?.dayName}", focus ${target?.focus || "any"}) is being replaced; keep the same number of days.` : "",
        phase ? `This is for ${scope === "week" ? `week ${req!.week}` : `weeks ${req!.month * 4 + 1}-${req!.month * 4 + 4}`} (${phase.name}: ${phase.focus}).` : "",
        scope === "day" && phaseId ? `The day belongs to ${sqp.phases[phaseIndexOf(phaseId)]?.name} (${sqp.phases[phaseIndexOf(phaseId)]?.splitName}).` : "",
      ].filter(Boolean).join(" ");
      // Only what is being rebuilt is asked for: one day, the phases a week or month falls in, or the whole plan in two waves.
      const weeksFor = scope === "week" ? [req!.week] : scope === "month" ? [1, 2, 3, 4].map((k) => req!.month * 4 + k).filter((w) => w >= qp.currentWeek) : [];
      const phasesFor = weeksFor.length ? [...new Set(weeksFor.map((w) => phaseIndexOf(getPhaseForWeek(sqp, w)?.id)))] : [phaseIndexOf(phase?.id)];
      const fromPhase = currentPhaseIndex({ phases: sqp.phases, currentWeek: qp.currentWeek });
      const built = scope === "next"
        ? await requestWholeRoutine(synced, exercises, exerciseMap, { extraInstructions: [extra, `The athlete is in week ${qp.currentWeek} of 12 and has trained the weeks before it; this rebuilds the plan from here on.`].filter(Boolean).join(" "), from: fromPhase })
        : scope === "whole"
        ? await requestWholeRoutine(synced, exercises, exerciseMap, { extraInstructions: extra })
        : scope === "day"
          ? await requestRoutine(synced, exercises, exerciseMap, oneDay
            ? { extraInstructions: extra, day: { phase: phaseIndexOf(phaseId), weekday: target!.weekday!, track: target!.track }, context: dayLines(baseForDay.filter((_, n) => n !== req!.dayIdx)) }
            : { extraInstructions: extra, phases: [phaseIndexOf(phaseId)] })
          : await requestRoutine(synced, exercises, exerciseMap, { targetPhaseSplit: phase?.splitName ?? "", extraInstructions: extra, phases: phasesFor });
      const keep = req?.keep ?? false;
      const daysForPhase = (i: number) => built.phaseDays[i] ?? built.phaseDays[built.phaseDays.length - 1] ?? [];
      const all = built.phaseDays.flat();

      if (scope === "next") {
        onUpdateProfile((prev) => patchSetup(rebuildFromNextSession(prev, sqp.phases, (i) => (i >= fromPhase ? built.phaseDays[i] ?? [] : []), keep), { routineStale: false }));
        setEditWeek(null);
        setPickedPhase(null);
        setDayIdx(0);
      } else if (scope === "whole") {
        onUpdateProfile((prev) => {
          const prevPr = prev.quarterPlan.phaseRoutines ?? {};
          const phaseRoutines: Record<string, RoutineDay[]> = {};
          sqp.phases.forEach((ph, i) => {
            const fresh = daysForPhase(i);
            const before = prevPr[ph.id] ?? (i === 0 ? prev.routineDays : []);
            phaseRoutines[ph.id] = keep && before.length ? keepHandEdits(before, fresh) : fresh;
          });
          const base = patchSetup(prev, { routineStale: false });
          return {
            ...base,
            routineDays: phaseRoutines[sqp.phases[0].id] ?? [],
            quarterPlan: {
              ...base.quarterPlan,
              phases: sqp.phases,
              progression: sqp.progression ?? base.quarterPlan.progression,
              title: built.title || prev.quarterPlan.title,
              summary: built.summary,
              phaseRoutines,
              weekRoutines: {},
              dayWeekdays: {},
              currentWeek: hasRoutine(prev) ? prev.quarterPlan.currentWeek : 1,
            },
          };
        });
        setEditWeek(null);
        setPickedPhase(null);
        setDayIdx(0);
        // With test days on, the AI plans them again for the new phases. A failure keeps the old plan.
        if (sqp.testing?.enabled) requestTestPlan(synced).then((d) => onUpdateProfile((p) => withTestPlan(p, d))).catch(() => undefined);
      } else if (scope === "day") {
        const i = req!.dayIdx;
        const list = built.phaseDays[phaseIndexOf(phaseId)] ?? [];
        const fresh = oneDay ? list[0] : list[i] ?? list[0];
        if (!fresh) throw new Error("The AI didn't return the day. Your routine has not changed.");
        setDays((cur) => cur.map((d, n) => (n === i ? { ...d, dayName: fresh.dayName, focus: fresh.focus, exercises: keep ? keepHandEdits([d], [{ ...fresh, weekday: d.weekday, track: d.track }])[0].exercises : fresh.exercises } : d)));
        setDayIdx(i);
      } else {
        const weeks = scope === "week" ? [req!.week] : [1, 2, 3, 4].map((k) => req!.month * 4 + k).filter((w) => w >= qp.currentWeek);
        onUpdateProfile((prev) => {
          const wr = { ...prev.quarterPlan.weekRoutines };
          for (const w of weeks) {
            const before = routineForWeek(prev.quarterPlan, prev.routineDays, w);
            const ph = getPhaseForWeek(sqp, w);
            const copy = daysForPhase(phaseIndexOf(ph?.id)).map((d) => ({ ...d, id: uid("day"), exercises: d.exercises.map((e) => ({ ...e, uid: uid("px") })) }));
            wr[String(w)] = keep ? keepHandEdits(before, copy) : copy;
          }
          return { ...prev, quarterPlan: { ...prev.quarterPlan, weekRoutines: wr } };
        });
        setEditWeek(weeks[0]);
        setDayIdx(0);
      }
      setBuild({ status: "idle" });
      toast({
        title: !req ? "Your routine is ready" : scope === "next" ? "Rebuilt from your next session" : scope === "day" ? `D${req.dayIdx + 1} rebuilt` : scope === "week" ? `Week ${req.week} rebuilt` : scope === "month" ? `Weeks ${req.month * 4 + 1}–${req.month * 4 + 4} rebuilt` : "Plan rebuilt",
        body: (!req && built.phaseDays.length > 1
          ? `${built.phaseDays.length} phases · ${all.reduce((a, d) => a + d.exercises.length, 0)} movements`
          : `${daysForPhase(0).length} days · ${daysForPhase(0).reduce((a, d) => a + d.exercises.length, 0)} movements`
          ) + (built.fixes.length ? ` · ${built.fixes.length} change${built.fixes.length === 1 ? "" : "s"} made to match your setup` : ""),
        action: req ? { label: "Undo", onClick: () => restore(snap) } : undefined,
      });
    } catch (err) {
      setBuild({ status: "failed", label, error: err instanceof Error ? err.message : "Something went wrong." });
    }
  };

  const buildByHand = () => {
    onUpdateProfile((prev) => ({ ...prev, routineDays: blankDays(prev), quarterPlan: { ...syncPhases(prev.quarterPlan), phaseRoutines: {}, weekRoutines: {} } }));
    setBuild({ status: "idle" });
    setDayIdx(0);
    toast({ title: "Empty days added", body: "Fill them from the Library, or let the AI fill a day." });
  };

  /* ---------- Routine edits ---------- */
  const removeMove = (i: number, exUid: string) => {
    const snap = snapshot();
    const ex = days[i]?.exercises.find((e) => e.uid === exUid);
    setDays((list) => list.map((d, n) => (n === i ? { ...d, exercises: d.exercises.filter((e) => e.uid !== exUid) } : d)));
    toast({ title: `Removed ${ex?.exerciseName ?? "movement"}`, action: { label: "Undo", onClick: () => restore(snap) } });
  };
  const addDay = () => {
    setDays((list) => {
      const used = new Set(list.map((d) => weekdayOf[d.id] ?? d.weekday));
      const free = [...trainingWeekdays(qp.tracks ?? []), 0, 1, 2, 3, 4, 5, 6].find((w) => !used.has(w)) ?? 0;
      return [...list, { id: uid("day"), dayName: `Day ${list.length + 1}`, focus: "", exercises: [], weekday: free }];
    });
    setDayIdx(days.length);
  };
  const removeDay = (i: number) => {
    const snap = snapshot();
    setDays((list) => list.filter((_, n) => n !== i));
    setDayIdx(Math.max(0, i - 1));
    toast({ title: `Deleted D${i + 1}`, action: { label: "Undo", onClick: () => restore(snap) } });
  };
  const pickerTarget = picker?.dayIdx ?? Math.min(dayIdx, Math.max(0, days.length - 1));
  /** Put a movement in place of another. In a later week of a phase, only that week changes: it gets its own version. */
  const swapTo = (dayAt: number, exUid: string, ex: ExerciseDBItem) => {
    const swapIn = (list: RoutineDay[]) => list.map((d, n) => (n === dayAt ? { ...d, exercises: d.exercises.map((e) => (e.uid === exUid ? { ...plannedFromExercise(ex, profile.goals), uid: e.uid, section: e.section, track: e.track, targetSets: e.targetSets, restSeconds: e.restSeconds } : e)) } : d));
    if (editWeek === null && phase && shownWeek !== null && shownWeek !== phase.startWeek) {
      const w = shownWeek;
      // A movement with no safe replacement this week isn't in the shown days: put it back in its place to swap it.
      const withTarget = shownDays.map((d, n) => {
        const missing = n === dayAt && !d.exercises.some((e) => e.uid === exUid) ? days[n]?.exercises.find((e) => e.uid === exUid) : undefined;
        if (!missing) return d;
        const at = (u: string) => { const k = days[n].exercises.findIndex((e) => e.uid === u); return k < 0 ? Infinity : k; };
        return { ...d, exercises: [...d.exercises, missing].sort((x, y) => at(x.uid) - at(y.uid)) };
      });
      onUpdateProfile((prev) => ({ ...prev, quarterPlan: { ...prev.quarterPlan, weekRoutines: { ...prev.quarterPlan.weekRoutines, [String(w)]: swapIn(withTarget) } } }));
      setEditWeek(w);
      toast({ title: `Swapped in week ${w} only`, body: `Week ${w} now has its own version. The other weeks keep changing as before.`, tone: "info" });
      return;
    }
    setDays(swapIn);
  };
  const onPick = (ex: ExerciseDBItem) => {
    if (picker?.kind === "swap") {
      swapTo(picker.dayIdx, picker.exUid, ex);
      return;
    }
    const planned = plannedFromExercise(ex, profile.goals);
    if (days.length === 0) {
      setDays(() => [{ id: uid("day"), dayName: "Day 1", focus: "", exercises: [planned] }]);
      return;
    }
    setDays((list) => list.map((d, n) => (n === pickerTarget ? { ...d, exercises: [...d.exercises, planned] } : d)));
  };
  const undoLastAdd = () => setDays((list) => list.map((d, n) => (n === pickerTarget ? { ...d, exercises: d.exercises.slice(0, -1) } : d)));

  /* ---------- Steps ---------- */
  const idx = STEP_ORDER.indexOf(current);
  const prevStep = STEP_ORDER[idx - 1];
  const nextStep = STEP_ORDER[idx + 1];
  const finish = () => {
    // The first time the profile is saved, suggest tracks (and so phases) from the goals just picked.
    if (current === "you") onUpdateProfile((p) => patchSetup(planSetup(p).tracks ? p : { ...p, quarterPlan: syncPhases({ ...p.quarterPlan, tracks: createDefaultTrainingTracks(p.goals) }) }, { you: true }));
    if (current === "tracks") onUpdateProfile((p) => patchSetup(p, { tracks: true }));
    if (current === "calendar") {
      onUpdateProfile((p) => patchSetup({ ...p, quarterPlan: { ...p.quarterPlan, startDate } }, { calendar: true }));
      toast({ title: "Your plan is set", body: "Here's your Workout page. It follows the plan from now on." });
      onPlanSet?.();
      return;
    }
    if (nextStep) onStep(nextStep);
  };
  const doneCount = STEP_ORDER.filter((id) => states[id] === "done").length;
  const nextLabel = current === "you" ? "Save and continue" : current === "tracks" ? "Continue to Routine" : current === "routine" ? "Continue to Calendar" : setup.calendar ? "Save calendar" : "Finish plan";
  const profileReady = profile.goals.length > 0 && profile.equipment.length > 0 && !!profile.experienceLevel;
  const canNext = current === "you" ? profileReady : current !== "routine" || days.length > 0;

  /** The first two, then "+N more", so a card stays short. */
  const firstTwo = (list: string[]) => list.slice(0, 2).join(" · ") + (list.length > 2 ? ` +${list.length - 2} more` : "");
  const summaryFor = (id: StepId): string[] => {
    if (states[id] === "locked") return ["Finish the step before to unlock"];
    if (id === "you") {
      if (!setup.you) return ["Not filled in yet"];
      const injuries = profile.injuries.filter((i) => i.active).length;
      return [
        [profile.name, profile.experienceLevel].filter(Boolean).join(" · "),
        firstTwo(profile.goals),
        ...(injuries ? [`${injuries} active injur${injuries === 1 ? "y" : "ies"}`] : []),
      ];
    }
    if (id === "tracks") {
      if (!setup.tracks) return ["Pick what you train"];
      const names = (qp.tracks ?? []).filter((t) => t.enabled).map((t) => t.name);
      if ((qp.testing ?? DEFAULT_TESTING).enabled) names.push("Test days");
      return [
        `${names.length} active track${names.length === 1 ? "" : "s"}`,
        firstTwo(names),
      ];
    }
    if (id === "routine") {
      if (!hasRoutine(profile)) return ["Empty until you build it"];
      const week = routineForWeek(qp, profile.routineDays, qp.currentWeek);
      return [
        phaseIds.length > 1 ? `${phaseIds.length} phases · ${week.length} days now`
          : `${week.length} days · ${week.reduce((a, d) => a + d.exercises.length, 0)} movements`,
        firstTwo(week.map((day) => day.dayName.replace(/^Day \d+:?\s*/, "").split(/\s+[—–-]\s+/)[0] || day.dayName)),
        ...(ownWeeks.length ? [`Custom weeks · ${ownWeeks.join(", ")}`] : []),
      ];
    }
    return setup.calendar ? [`Week ${qp.currentWeek} of 12 · ${getPhaseForWeek(qp, qp.currentWeek).name.replace(/^Phase \d+\s*·\s*/, "")}`] : ["Set your weekdays"];
  };

  const meta = STEPS[current];
  const allDone = doneCount === 4;

  const tools = (
    <div className="ip-plan-actions">
      <Button size="sm" variant="ghost" icon={Library} onClick={() => setLibraryOpen(true)}>Exercise library</Button>
      {hasRoutine(profile) && <Button size="sm" variant="ghost" icon={Wand2} disabled={build.status === "building"} onClick={() => setRebuildOpen(true)}>Rebuild with AI</Button>}
    </div>
  );

  return (
    <div className="ip-plan-home">
      <PageInfo eyebrow="Plan" title={allDone ? "Your plan" : "Let's plan"}>
        <InfoSection label="How the Plan works">
          <p>Four steps, in order: <b>Profile</b> (goals, gear, injuries), <b>Tracks</b> (what you train each week), <b>Routine</b> (the movements, built by the AI or by hand) and <b>Calendar</b> (which weekdays, and the quarter's phases).</p>
          <p>Change anything later. If your profile or tracks change after the routine is built, the Routine step is marked out of date so you can rebuild or keep it.</p>
        </InfoSection>
        {phone && (
          <InfoSection label="Tools">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button size="sm" icon={Library} onClick={() => setLibraryOpen(true)}>Library</Button>
              {hasRoutine(profile) && <Button size="sm" icon={Wand2} disabled={build.status === "building"} onClick={() => setRebuildOpen(true)}>Rebuild with AI</Button>}
            </div>
          </InfoSection>
        )}
        <InfoSection label="Your quarter">
          <InfoFacts items={[
            { label: "Week", value: `${qp.currentWeek} of 12` },
            { label: "Phase", value: getPhaseForWeek(qp, qp.currentWeek).name },
            { label: "Steps done", value: `${doneCount} of 4` },
          ]} />
        </InfoSection>
      </PageInfo>

      <PlanHero title={overview ? qp.title : meta.title} week={qp.currentWeek}
        phase={getPhaseForWeek(qp, qp.currentWeek).name} onBack={overview ? undefined : () => onStep(null)}
        context={overview ? (allDone ? "Your plan" : `Setup · ${doneCount} of 4 done`) : qp.title} />
      {overview ? (
        <>
          <nav className="ip-plan-grid" aria-label="Plan sections">
            {STEP_ORDER.map((id) => (
              <PlanTile key={id} id={id} title={id === "calendar" ? "Calendar" : STEPS[id].title}
                summary={summaryFor(id)} state={states[id]} onOpen={() => onStep(id)} />
            ))}
          </nav>
          {tools}
        </>
      ) : (
        <section className="ip-plan-editor" aria-label={meta.title}>
          <div className="ip-plan-intro">
            <p>{editWeek !== null && current === "routine" ? `Editing week ${editWeek} only` : current === "you" && !profileReady ? "Choose your experience level in About you, then select goals and equipment in Goals and gear." : meta.lede}</p>
            {TAG[states[current]] && <Tag tone={TAG[states[current]]!.tone}>{TAG[states[current]]!.label}</Tag>}
          </div>
          <div className={`ip-plan-sections is-${current}`} key={current}>
            {current === "you" && <StepYou profile={profile} onUpdate={update} />}
            {current === "tracks" && <StepTracks profile={profile} onUpdate={update} onGoProfile={() => onStep("you")} />}
            {current === "routine" && (
              <StepRoutine
                profile={profile}
                days={shownDays}
                baseDays={days}
                week={editWeek === null ? shownWeek : null}
                onWeek={pickWeek}
                dayIdx={dayIdx}
                onDayIdx={setDayIdx}
                editWeek={editWeek}
                ownWeeks={ownWeeks}
                onEditWeek={(w) => { setEditWeek(w); setDayIdx(0); }}
                build={build}
                stale={!!setup.routineStale}
                exerciseMap={exerciseMap}
                weekdayOf={weekdayOf}
                phases={phaseIds.length ? qp.phases : []}
                phaseId={phaseId}
                onPhase={(id) => { setPickedPhase(id); setViewWeek(null); setDayIdx(0); }}
                onBuildAI={() => runAI(null)}
                onBuildByHand={buildByHand}
                onRebuildDay={(i) => setRebuild({ day: i })}
                // Once training has started, a rebuild after a change (an injury, say) starts from the next session.
                onOpenRebuild={() => setRebuild(qp.currentWeek > 1 || (profile.workoutHistory ?? []).length > 0 ? { scope: "next" } : {})}
                onKeepStale={() => { onUpdateProfile((p) => patchSetup(p, { routineStale: false })); toast({ title: "Kept your routine as it is", tone: "info" }); }}
                onSetDays={setDays}
                onAdd={(i) => setPicker({ kind: "add", dayIdx: i })}
                onSwap={(i, exUid) => setPicker({ kind: "swap", dayIdx: i, exUid })}
                onSuggestSwap={(i, exUid) => setAiSwap({ dayIdx: i, exUid })}
                onRemove={removeMove}
                onAddDay={addDay}
                onRemoveDay={removeDay}
                onOpenDemo={onOpenDemo}
                onStartDay={onStartDayWorkout}
              />
            )}
            {current === "calendar" && <StepCalendar profile={profile} startDate={startDate} onUpdate={onUpdateProfile} onGoTracks={() => onStep("tracks")} exerciseMap={exerciseMap} />}
          </div>
          {tools}
          <footer className="ip-pl-foot">
            {prevStep ? <Button variant="ghost" icon={ArrowLeft} onClick={() => onStep(prevStep)}>{STEPS[prevStep].name}</Button> : <span />}
            <span className="ip-pl-grow" />
            {!(current === "routine" && build.status === "building") && (
              <Button variant="primary" iconRight={nextStep ? ArrowRight : Check} disabled={!canNext} onClick={finish}>{nextLabel}</Button>
            )}
          </footer>
        </section>
      )}

      <RebuildModal
        open={rebuild !== null}
        onClose={() => setRebuildOpen(false)}
        days={days}
        dayIdx={Math.min(rebuild?.day ?? dayIdx, Math.max(0, days.length - 1))}
        dayOnly={rebuild?.day !== undefined}
        scope={rebuild?.scope}
        injured={profile.injuries.some((i) => i.active)}
        currentWeek={qp.currentWeek}
        onRun={(r) => { setRebuildOpen(false); runAI(r); }}
      />

      <SwapExerciseModal
        targetExercise={aiSwapTarget}
        context="plan"
        age={profile.age}
        goals={profile.goals}
        injuries={profile.injuries}
        equipment={profile.equipment}
        excludedEquipmentToday={[]}
        completedExerciseNames={aiSwap ? (shownDays[aiSwap.dayIdx]?.exercises ?? []).map((e) => e.exerciseName) : []}
        exercises={exercises}
        exerciseMap={exerciseMap}
        onClose={() => setAiSwap(null)}
        onOpenDemo={onOpenDemo}
        onConfirmSwap={(ex) => { if (aiSwap) swapTo(aiSwap.dayIdx, aiSwap.exUid, ex); setAiSwap(null); }}
        onPickFromLibrary={() => { if (aiSwap) setPicker({ kind: "swap", ...aiSwap }); setAiSwap(null); }}
      />

      <ExercisePickerModal
        isOpen={libraryOpen || picker !== null}
        exercises={exercises}
        userEquipment={profile.equipment}
        focus={focusOf(profile)}
        onClose={() => { setLibraryOpen(false); setPicker(null); }}
        onSelect={onPick}
        onOpenDemo={onOpenDemo}
        title={picker?.kind === "swap" ? "Swap movement" : libraryOpen ? "Library" : "Add movement"}
        verb={picker?.kind === "swap" ? "Swapped in" : "Added"}
        targetLabel={days.length ? `D${pickerTarget + 1}` : "Day 1"}
        stayOpen={picker?.kind !== "swap"}
        onUndo={picker?.kind === "swap" ? undefined : undoLastAdd}
      />
    </div>
  );
}
