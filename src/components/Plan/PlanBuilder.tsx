/* The Plan page: four steps on the left, the step you're editing on the right. Styles: ./Plan.css. */
import { useEffect, useMemo, useRef, useState } from "react";
import { PanelRail } from "../PanelRail";
import { UserRound, Layers, Dumbbell, CalendarDays, ArrowLeft, ArrowRight, Check, Library, Lock, Wand2 } from "lucide-react";
import { ExerciseDBItem, PlanSubTab, RoutineDay, UserProfile } from "../../types";
import { uid, getPhaseForWeek, createDefaultTrainingTracks } from "../../lib/storage";
import {
  STEP_ORDER, StepId, StepState, blankDays, hasRoutine, keepHandEdits, nextMonday, patchSetup, planSetup,
  plannedFromExercise, requestRoutine, routineForWeek, stepStates, syncPhases, trainingWeekdays, weekdaysFor, weeksWithOwnRoutine,
} from "../../lib/plan";
import { requestTestPlan, withTestPlan } from "../../lib/testPlan";
import { Button, InfoFacts, InfoSection, PageInfo, Tag, useToast } from "../ui";
import { cx } from "../ui/utils";
import { ExercisePickerModal } from "../ExercisePickerModal";
import { StepYou } from "./StepYou";
import { StepTracks } from "./StepTracks";
import { StepRoutine } from "./StepRoutine";
import { setBuild, useBuild } from "./buildStore";
import { StepCalendar } from "./StepCalendar";
import { RebuildModal, RebuildRequest } from "./RebuildModal";
import { useIsPhone } from "../../lib/useIsPhone";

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

/** True until the Plan page has opened once in this visit to the app. */
let firstVisit = true;

type PickerMode = { kind: "add"; dayIdx: number } | { kind: "swap"; dayIdx: number; exUid: string } | null;

type Props = {
  profile: UserProfile;
  step: PlanSubTab;
  onStep: (s: PlanSubTab) => void;
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  onUpdateProfile: (fn: (p: UserProfile) => UserProfile) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onStartDayWorkout: (day: RoutineDay) => void;
};

export function PlanBuilder({ profile, step, onStep, exercises, exerciseMap, onUpdateProfile, onOpenDemo, onStartDayWorkout }: Props) {
  const toast = useToast();
  const qp = profile.quarterPlan;
  const states = stepStates(profile);
  const setup = planSetup(profile);

  // The first time the page opens, go to the first unfinished step (or the routine once all are done).
  // After that, keep whichever step was chosen, unless it's locked.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const target = STEP_ORDER.find((id) => states[id] === "next" || states[id] === "stale") ?? "routine";
    if (firstVisit || states[step] === "locked") onStep(target);
    firstVisit = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const current: StepId = states[step] === "locked" ? "you" : step;
  // A new step starts at the top: the editor card scrolls on its own on desktop, the page scrolls when the cards stack.
  const editorRef = useRef<HTMLElement>(null);
  const shownStep = useRef(current);
  useEffect(() => {
    if (shownStep.current === current) return;
    shownStep.current = current;
    const el = editorRef.current;
    if (!el) return;
    if (el.scrollHeight > el.clientHeight) { el.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const top = el.getBoundingClientRect().top + window.scrollY - 96;
    if (window.scrollY > top) window.scrollTo({ top, behavior: "smooth" });
  }, [current]);

  const [editWeek, setEditWeek] = useState<number | null>(null);
  const [dayIdx, setDayIdx] = useState(0);
  const build = useBuild();
  const [rebuildOpen, setRebuildOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const phone = useIsPhone();
  const [panelOpen, setPanelOpen] = useState(false);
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
    const label = !req ? "Building your routine…" : scope === "day" ? `Rebuilding D${req.dayIdx + 1}…` : scope === "week" ? `Rebuilding week ${req.week}…` : scope === "month" ? `Rebuilding weeks ${req.month * 4 + 1}–${req.month * 4 + 4}…` : "Rebuilding your plan…";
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
      const extra = [
        req?.notes?.trim(),
        scope === "day" ? `Only day ${req!.dayIdx + 1} ("${baseForDay[req!.dayIdx]?.dayName}", focus ${baseForDay[req!.dayIdx]?.focus || "any"}) is being replaced; keep the same number of days.` : "",
        phase ? `This is for ${scope === "week" ? `week ${req!.week}` : `weeks ${req!.month * 4 + 1}-${req!.month * 4 + 4}`} (${phase.name}: ${phase.focus}).` : "",
        scope === "day" && phaseId ? `The day belongs to ${sqp.phases[phaseIndexOf(phaseId)]?.name} (${sqp.phases[phaseIndexOf(phaseId)]?.splitName}).` : "",
      ].filter(Boolean).join(" ");
      const built = await requestRoutine(synced, exercises, exerciseMap, { targetPhaseSplit: phase?.splitName ?? "", extraInstructions: extra });
      const keep = req?.keep ?? false;
      const daysForPhase = (i: number) => built.phaseDays[i] ?? built.phaseDays[built.phaseDays.length - 1] ?? [];
      const all = built.phaseDays.flat();

      if (scope === "whole") {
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
        const list = daysForPhase(phaseIndexOf(phaseId));
        const fresh = list[i] ?? list[0];
        setDays((cur) => cur.map((d, n) => (n === i ? { ...d, dayName: fresh.dayName, focus: fresh.focus, exercises: keep ? keepHandEdits([d], [fresh])[0].exercises : fresh.exercises } : d)));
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
        title: !req ? "Your routine is ready" : scope === "day" ? `D${req.dayIdx + 1} rebuilt` : scope === "week" ? `Week ${req.week} rebuilt` : scope === "month" ? `Weeks ${req.month * 4 + 1}–${req.month * 4 + 4} rebuilt` : "Plan rebuilt",
        body: !req && built.phaseDays.length > 1
          ? `${built.phaseDays.length} phases · ${all.reduce((a, d) => a + d.exercises.length, 0)} movements`
          : `${daysForPhase(0).length} days · ${daysForPhase(0).reduce((a, d) => a + d.exercises.length, 0)} movements`,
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
  const onPick = (ex: ExerciseDBItem) => {
    if (picker?.kind === "swap") {
      setDays((list) => list.map((d, n) => (n === picker.dayIdx ? { ...d, exercises: d.exercises.map((e) => (e.uid === picker.exUid ? { ...plannedFromExercise(ex, profile.goals), targetSets: e.targetSets, restSeconds: e.restSeconds } : e)) } : d)));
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
      toast({ title: "Your plan is set", body: "The Workout page now follows it." });
      return;
    }
    if (nextStep) onStep(nextStep);
  };
  const doneCount = STEP_ORDER.filter((id) => states[id] === "done").length;
  const nextLabel = current === "you" ? "Save and continue to Tracks" : current === "tracks" ? "Continue to Routine" : current === "routine" ? "Continue to Calendar" : setup.calendar ? "Save calendar" : "Finish plan";
  const profileReady = profile.goals.length > 0 && profile.equipment.length > 0 && !!profile.experienceLevel;
  const canNext = current === "you" ? profileReady : current !== "routine" || days.length > 0;

  const summaryFor = (id: StepId): string[] => {
    if (states[id] === "locked") return ["Finish the step before to unlock"];
    if (id === "you") return setup.you ? [`${profile.goals.join(", ")}`, `${profile.injuries.filter((i) => i.active).length} active injur${profile.injuries.filter((i) => i.active).length === 1 ? "y" : "ies"} · ${profile.equipment.length} gear`] : ["Not filled in yet"];
    if (id === "tracks") {
      const on = (qp.tracks ?? []).filter((t) => t.enabled);
      return setup.tracks ? [on.map((t) => t.name).join(", ") || "No tracks on"] : ["Pick what you train"];
    }
    if (id === "routine") return hasRoutine(profile) ? [phaseIds.length > 1 ? `${phaseIds.length} phases · ${days.length} days now` : `${days.length} days · ${days.reduce((a, d) => a + d.exercises.length, 0)} movements`, ...(ownWeeks.length ? [`Weeks ${ownWeeks.join(", ")} have their own version`] : [])] : ["Empty until you build it"];
    return setup.calendar ? [`Week ${qp.currentWeek} of 12 · ${getPhaseForWeek(qp, qp.currentWeek).name.replace(/^Phase \d+\s*·\s*/, "")}`] : ["Set your weekdays"];
  };

  const meta = STEPS[current];
  const allDone = doneCount === 4;

  const rail = !phone && (
    <PanelRail label="Plan" panel="plan-settings" open={panelOpen} onToggle={() => setPanelOpen(!panelOpen)}>
      {STEP_ORDER.map((id) => {
        const Icon = { you: UserRound, tracks: Layers, routine: Dumbbell, calendar: CalendarDays }[id];
        return (
          <button key={id} type="button" title={STEPS[id].name} aria-label={STEPS[id].name}
            disabled={states[id] === "locked"} aria-current={id === current} onClick={() => onStep(id)}>
            <Icon size={19} />
          </button>
        );
      })}
      <button type="button" title="Library" aria-label="Library" onClick={() => setLibraryOpen(true)}><Library size={19} /></button>
      {hasRoutine(profile) && (
        <button type="button" title="Rebuild with AI" aria-label="Rebuild with AI" disabled={build.status === "building"}
          onClick={() => setRebuildOpen(true)}><Wand2 size={19} /></button>
      )}
    </PanelRail>
  );

  return (
    <div className="ip-pl">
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

      {!panelOpen && rail}
      <aside id="plan-settings" className="ip-pl-pane ip-pl-left">
        {/* The card stretches to the editor's height; this inner part stays pinned while the page scrolls. */}
        <div className="ip-pl-left-in">
        <header className="ip-pl-ed-head ip-pl-head">
          {panelOpen && rail}
          <div>
            <span className="ip-label">Plan · {qp.title}</span>
            <h1 className="ip-pl-h1">{allDone ? "Your plan" : "Let's plan"}</h1>
            <p>Week {qp.currentWeek} of 12 · {getPhaseForWeek(qp, qp.currentWeek).name}</p>
          </div>
          <Tag tone={allDone ? "ready" : "volt"}>{doneCount} of 4 done</Tag>
        </header>
        <nav className="ip-pl-steps" aria-label="Plan steps">
          {STEP_ORDER.map((id, n) => {
            const st = states[id];
            const tag = TAG[st];
            return (
              <button
                key={id}
                type="button"
                className={cx("ip-pl-step", `is-${st}`)}
                aria-current={id === current ? "step" : undefined}
                aria-disabled={st === "locked" || undefined}
                onClick={() => st !== "locked" && onStep(id)}
              >
                <span className="ip-pl-step-n">{st === "done" && id !== current ? <Check /> : n + 1}</span>
                <span className="ip-pl-step-main">
                  <span className="ip-pl-step-t">
                    <b>{STEPS[id].name}</b>
                    {st === "locked" ? <Tag size="sm"><Lock className="ip-pl-lock" />Locked</Tag> : tag && <Tag size="sm" tone={tag.tone}>{tag.label}</Tag>}
                  </span>
                  {summaryFor(id).map((line) => <span key={line} className="ip-pl-step-sum">{line}</span>)}
                </span>
              </button>
            );
          })}
        </nav>
        {!phone && <div className="ip-pl-tools">
          <Button size="sm" variant="ghost" icon={Library} onClick={() => setLibraryOpen(true)}>Library</Button>
          {hasRoutine(profile) && <Button size="sm" variant="ghost" icon={Wand2} disabled={build.status === "building"} onClick={() => setRebuildOpen(true)}>Rebuild with AI</Button>}
        </div>}
        </div>
      </aside>

      <section ref={editorRef} className="ip-pl-pane ip-pl-right" aria-labelledby="ip-pl-title">
        <header className="ip-pl-ed-head">
          <div>
            {editWeek !== null && current === "routine" && <span className="ip-label">Editing week {editWeek} only</span>}
            <h2 id="ip-pl-title">{meta.title}</h2>
            <p>{meta.lede}</p>
          </div>
          {TAG[states[current]] && <Tag tone={TAG[states[current]]!.tone}>{TAG[states[current]]!.label}</Tag>}
        </header>
        <div className="ip-pl-ed-body" key={current}>
          {current === "you" && <StepYou profile={profile} onUpdate={update} />}
          {current === "tracks" && <StepTracks profile={profile} onUpdate={update} onGoProfile={() => onStep("you")} />}
          {current === "routine" && (
            <StepRoutine
              profile={profile}
              days={days}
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
              onPhase={(id) => { setPickedPhase(id); setDayIdx(0); }}
              onBuildAI={() => runAI(null)}
              onBuildByHand={buildByHand}
              onRebuildDay={(i) => runAI({ scope: "day", dayIdx: i, week: qp.currentWeek, month: 0, keep: true, notes: "" })}
              onOpenRebuild={() => setRebuildOpen(true)}
              onKeepStale={() => { onUpdateProfile((p) => patchSetup(p, { routineStale: false })); toast({ title: "Kept your routine as it is", tone: "info" }); }}
              onSetDays={setDays}
              onAdd={(i) => setPicker({ kind: "add", dayIdx: i })}
              onSwap={(i, exUid) => setPicker({ kind: "swap", dayIdx: i, exUid })}
              onRemove={removeMove}
              onAddDay={addDay}
              onRemoveDay={removeDay}
              onOpenDemo={onOpenDemo}
              onStartDay={onStartDayWorkout}
            />
          )}
          {current === "calendar" && <StepCalendar profile={profile} startDate={startDate} onUpdate={onUpdateProfile} onGoTracks={() => onStep("tracks")} />}
        </div>
        <footer className="ip-pl-foot">
          {prevStep ? <Button variant="ghost" icon={ArrowLeft} onClick={() => onStep(prevStep)}>{STEPS[prevStep].name}</Button> : <span />}
          <span className="ip-pl-grow" />
          {!(current === "routine" && build.status === "building") && (
            <Button variant="primary" iconRight={nextStep ? ArrowRight : Check} disabled={!canNext} onClick={finish}>{nextLabel}</Button>
          )}
        </footer>
      </section>

      <RebuildModal
        open={rebuildOpen}
        onClose={() => setRebuildOpen(false)}
        days={days}
        dayIdx={Math.min(dayIdx, Math.max(0, days.length - 1))}
        currentWeek={qp.currentWeek}
        onRun={(r) => { setRebuildOpen(false); runAI(r); }}
      />

      <ExercisePickerModal
        isOpen={libraryOpen || picker !== null}
        exercises={exercises}
        userEquipment={profile.equipment}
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
