/* Day preview: session popup. Plan, recovery, this week and last time. Styles: ./Workout.css. */
import React, { useMemo } from "react";
import { AlertTriangle, CalendarDays, Check, CheckCircle2, Clock, Lightbulb, ListOrdered, PersonStanding, Watch } from "lucide-react";
import { ExerciseDBItem, HealthData, LoggedWorkout, RoutineDay, WeightUnit } from "../../types";
import { watchReadiness } from "../../training/health";
import { lengthUnit } from "../../training/body";
import { formatResult, hasResult, testById } from "../../planning/testDays";
import { formatMuscleName } from "../../catalogue/load";
import {
  RECOVERY_LABEL,
  Recovery,
  WEEKLY_SET_TARGET,
  agoLabel,
  daySets,
  lastTimeFor,
  muscleLastTrained,
  nextTarget,
  recoveryFor,
  weekSetsDone,
  weekStrip,
  worstRecovery,
} from "../../training/readiness";
import { ExerciseThumb } from "../../components/ExerciseThumb";
import { SectionNav, Tag, TermText, cx } from "../../components/ui";
import { setText } from "../../training/timedSets";
import type { Reason } from "../../planning/rationale";
import { ReasonList, TermLine } from "../../components/Reasons";

/** Muscles too small to be worth a weekly bar of their own. */
const MINOR = new Set(["forearms", "neck", "abductors", "adductors", "traps"]);

export function dayRecovery(day: RoutineDay, map: Map<string, ExerciseDBItem>, last: Record<string, number>): Recovery {
  const muscles = new Set(day.exercises.flatMap((pe) => map.get(pe.exerciseId)?.primaryMuscles ?? []));
  return worstRecovery([...muscles].map((m) => recoveryFor(last[m])));
}

export function DayPreviewPanel({
  day,
  dayKey,
  minutes,
  history,
  exerciseMap,
  unit,
  setsDelta,
  alternatives,
  getLast,
  actions,
  health,
  weekPlan,
  pickedAt,
  otherWeek,
  firstWeekday = 0,
  reasonsFor,
}: {
  /** Why each movement is in the day, in its place, with its sets, reps and rest (planning/rationale.ts). */
  reasonsFor?: (index: number) => Reason[];
  /** null for Freestyle. */
  day: RoutineDay | null;
  dayKey: string;
  minutes: number;
  history: LoggedWorkout[];
  exerciseMap: Map<string, ExerciseDBItem>;
  unit: WeightUnit;
  setsDelta: number;
  /** Keys of other days that are fully recovered, suggested when this one isn't. */
  alternatives: string[];
  getLast: (exerciseId: string, name: string) => { weight: number; reps: number } | null;
  /** Buttons on the right of the section row, e.g. "Can't train today?". */
  actions?: React.ReactNode;
  /** Apple Watch data, for sleep / resting HR / HRV in the Ready? section. */
  health?: HealthData;
  /** The week's sessions by weekday (index 0 = Monday), e.g. [["D19"], [], ["D20"], …]. */
  weekPlan?: string[][];
  /** Weekday this day lands on, highlighted in the strip. */
  pickedAt?: number;
  /** Set when showing another week from the calendar: its number and first day. Nothing is done yet there. */
  otherWeek?: { week: number; monday: Date };
  /** The weekday the plan's weeks start on (0 = Monday); the strip starts there. */
  firstWeekday?: number;
}) {
  const watch = useMemo(() => {
    const r = watchReadiness(health);
    if (!r) return null;
    const age = Math.round((Date.now() - new Date(`${r.asOf}T12:00:00`).getTime()) / 86400000);
    // Old numbers say nothing about today.
    if (age > 2) return null;
    return { ...r, label: age <= 0 ? "today" : age === 1 ? "yesterday" : `${age} days ago` };
  }, [health]);

  const now = useMemo(() => new Date(), []);
  const lastTrained = useMemo(() => muscleLastTrained(history, exerciseMap, now), [history, exerciseMap, now]);
  const done = useMemo(() => (otherWeek ? {} : weekSetsDone(history, exerciseMap, now, firstWeekday)), [history, exerciseMap, now, otherWeek, firstWeekday]);
  const strip = useMemo(() => {
    if (!otherWeek) return weekStrip(history, now, firstWeekday);
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(otherWeek.monday);
      date.setDate(date.getDate() + i);
      return { label: date.toLocaleDateString(undefined, { weekday: "short" }), date, done: [] as string[], isToday: false, isPast: false };
    });
  }, [history, now, otherWeek, firstWeekday]);
  const planned = useMemo(() => (day ? daySets(day, exerciseMap, setsDelta) : { all: {}, primary: {} }), [day, exerciseMap, setsDelta]);
  const last = useMemo(() => (day ? lastTimeFor(day, history, now) : null), [day, history, now]);

  const targets = Object.keys(planned.primary);
  const state = day ? worstRecovery(targets.map((m) => recoveryFor(lastTrained[m]))) : "ready";
  const notReady = targets.filter((m) => recoveryFor(lastTrained[m]) !== "ready");
  const fresh = Object.entries(lastTrained)
    .filter(([m, d]) => d >= 5 && !MINOR.has(m))
    .sort((a, b) => b[1] - a[1])
    .map(([m]) => formatMuscleName(m));
  const shortName = day ? day.dayName.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "") : "Freestyle";

  // This week: done sets plus what this day would add, against the target.
  const weekMuscles = [...new Set([...Object.keys(done), ...Object.keys(planned.all)])]
    .filter((m) => !MINOR.has(m) && m !== "other")
    .map((m) => ({ m, did: Math.round(done[m] ?? 0), add: Math.round(planned.all[m] ?? 0) }))
    .filter((r) => r.did + r.add > 0)
    .sort((a, b) => b.did + b.add - (a.did + a.add))
    .slice(0, 9);
  const max = Math.max(WEEKLY_SET_TARGET + 4, ...weekMuscles.map((r) => r.did + r.add));
  const short = weekMuscles.filter((r) => r.did + r.add < WEEKLY_SET_TARGET * 0.6).map((r) => formatMuscleName(r.m));

  const sections = [
    ...(day ? [{ id: "wk-plan", label: "Plan", icon: ListOrdered }] : []),
    ...(day && reasonsFor && day.exercises.length ? [{ id: "wk-why", label: "Why", icon: Lightbulb }] : []),
    { id: "wk-ready", label: "Ready?", icon: PersonStanding },
    { id: "wk-week", label: "This week", icon: CalendarDays },
    ...(day ? [{ id: "wk-last", label: "Last time", icon: Clock }] : []),
  ];
  const totalSets = day ? day.exercises.reduce((a, pe) => a + Math.max(1, (pe.targetSets || 3) + setsDelta), 0) : 0;
  const isTest = !!day?.exercises.some((pe) => pe.testId);
  // A test's last result, from the newest logged test day that has it.
  const lastTest = (id: string) => {
    for (const w of [...history].sort((a, b) => b.date.localeCompare(a.date))) {
      const ex = w.exercises.find((e) => e.testId === id && hasResult(e.test));
      if (ex) return ex.test;
    }
    return undefined;
  };

  return (
    <div key={day?.id ?? "free"} className="ip-wk-fade ip-wk-pv">
      <div className="ip-wk-vhead ip-wk-phead">
        <div className="ip-wk-phead-row">
          <SectionNav items={sections} label="Jump to part of the day preview" />
          {day && actions && <div className="ip-wk-phead-acts">{actions}</div>}
        </div>
      </div>

      {day && (
        <section id="wk-plan" className="ip-wk-sec ip-secnav-target">
          <div className="ip-wk-sec-h"><h3>{isTest ? "Test day" : "Today's plan"}</h3><span>{isTest ? "last result" : "last time → today"}</span></div>
          <div className="ip-wk-plan">
            {day.exercises.map((pe) => {
              const db = exerciseMap.get(pe.exerciseId);
              const def = pe.testId ? testById.get(pe.testId) : undefined;
              if (def) {
                const was = lastTest(def.id);
                return (
                  <div key={pe.uid} className="ip-wk-prow">
                    <ExerciseThumb exercise={db} name={pe.exerciseName} sizeClass="w-12 h-12" />
                    <span className="ip-wk-pmain"><b>{pe.exerciseName}</b><span className="ip-wk-meta">{def.what}</span></span>
                    <span className="ip-wk-pto"><span className="ip-wk-meta">{was ? `last ${formatResult(def, was, unit, lengthUnit(unit))}` : "First time"}</span></span>
                  </div>
                );
              }
              const sets = Math.max(1, (pe.targetSets || 3) + setsDelta);
              const t = nextTarget(getLast(pe.exerciseId, pe.exerciseName), pe.targetReps, unit);
              return (
                <div key={pe.uid} className="ip-wk-prow">
                  <ExerciseThumb exercise={db} name={pe.exerciseName} sizeClass="w-12 h-12" />
                  <span className="ip-wk-pmain">
                    <b>{pe.exerciseName}</b>
                    <span className="ip-wk-meta">
                      {sets} × {pe.targetReps}
                      {db?.primaryMuscles.length ? ` · ${db.primaryMuscles.map(formatMuscleName).join(", ")}` : ""}
                    </span>
                  </span>
                  <span className="ip-wk-pto">
                    {t ? (
                      <>
                        <span className="ip-wk-meta">was {t.was}</span>
                        <span className="ip-wk-pnext">{t.to} <Tag size="sm" tone={t.hold ? "neutral" : "volt"}>{t.change}</Tag></span>
                      </>
                    ) : (
                      <span className="ip-wk-meta">First time</span>
                    )}
                  </span>
                </div>
              );
            })}
            <div className="ip-wk-pfoot"><span>{isTest ? `${day.exercises.length} tests · one result each` : `${day.exercises.length} movements · ${totalSets} sets`}</span><span>~{minutes} min</span></div>
          </div>
        </section>
      )}

      {day && reasonsFor && day.exercises.length > 0 && !day.exercises.some((pe) => pe.testId) && (() => {
        const all = day.exercises.map((_, i) => reasonsFor(i));
        return (
          <section id="wk-why" className="ip-wk-sec ip-secnav-target">
            <div className="ip-wk-sec-h"><h3>Why the day is built this way</h3></div>
            {day.exercises.map((pe, i) => (
              <div key={pe.uid} className="ip-why-sec">
                <h4>{i + 1}. {pe.exerciseName}</h4>
                <ReasonList compact terms={false} reasons={all[i]} />
              </div>
            ))}
            <TermLine reasons={all.flat()} />
          </section>
        );
      })()}

      <div className="ip-wk-duo">
        <section id="wk-ready" className="ip-wk-sec ip-secnav-target">
          <div className="ip-wk-sec-h"><h3>Ready?</h3>{day && <Tag size="sm" tone={state} dot>{RECOVERY_LABEL[state]}</Tag>}</div>
          {!day ? (
            <div className="ip-wk-verdict is-ready">
              <CheckCircle2 aria-hidden />
              <span>
                <b>{fresh.length ? `Freshest right now: ${fresh.slice(0, 4).join(", ")}` : "Everything is fresh"}</b>
                {fresh.length ? "Not trained for 5 days or more. A good focus for a freestyle session." : "No recent training is holding anything back."}
              </span>
            </div>
          ) : state === "ready" ? (
            <div className="ip-wk-verdict is-ready">
              <CheckCircle2 aria-hidden />
              <span><b>Good day for {shortName}</b>Every muscle it targets has had at least 3 days to recover.</span>
            </div>
          ) : (
            <div className="ip-wk-verdict is-recover">
              <AlertTriangle aria-hidden />
              <span>
                <b>{notReady.map(formatMuscleName).join(" and ")} still {state === "tired" ? "tired" : "recovering"}</b>
                Trained {agoLabel(Math.min(...notReady.map((m) => lastTrained[m])))}. Go lighter today
                {alternatives.length ? `, or pick ${alternatives.join(" or ")} instead.` : "."}
              </span>
            </div>
          )}
          {targets.length > 0 && (
            <div className="ip-wk-rd">
              {targets.map((m) => (
                <div key={m}>
                  <span><Tag size="sm" tone={recoveryFor(lastTrained[m])} dot /> {formatMuscleName(m)}</span>
                  <span>{lastTrained[m] !== undefined ? `trained ${agoLabel(lastTrained[m])}` : "not trained lately"}</span>
                </div>
              ))}
            </div>
          )}
          {watch && (
            <div className="ip-wk-watch">
              <span className="ip-wk-watch-h"><Watch aria-hidden /> Apple Watch · {watch.label}</span>
              <div className="ip-wk-watch-g">
                {watch.signals.map((s) => (
                  <div key={s.label} className={cx(s.flag && "is-flag")}>
                    <span><TermText text={s.label} /></span>
                    <b>{s.value}</b>
                    {s.note && <small>{s.note}</small>}
                  </div>
                ))}
              </div>
              {watch.flagged > 0 && day && <span className="ip-hl-fine">Your body is showing signs of low recovery. Consider one set fewer per movement, or swap to something easier.</span>}
            </div>
          )}
        </section>

        <section id="wk-week" className="ip-wk-sec ip-secnav-target">
          <div className="ip-wk-sec-h">
            <h3>{otherWeek ? `Week ${otherWeek.week}` : "This week"}</h3>
            <span>{strip[0].date.toLocaleDateString(undefined, { day: "numeric", month: "short" })} – {strip[6].date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
          </div>
          <div className="ip-wk-strip">
            {strip.map((d) => {
              const wd = (d.date.getDay() + 6) % 7;
              const planned = weekPlan?.[wd] ?? [];
              const picked = pickedAt === wd || (pickedAt === undefined && d.isToday);
              const text = d.done.length ? `${d.done.length} done` : planned.length ? planned.join(" + ") : picked ? (day ? dayKey : "+") : "·";
              return (
                <div key={d.label} className={cx(d.done.length > 0 && "is-done", planned.length > 0 && "is-plan", d.isToday && "is-today", picked && "is-picked")} title={d.done.join(", ") || planned.join(", ") || undefined}>
                  <span>{d.done.length ? <Check aria-label={`${d.done.length} done`} /> : text}</span>
                  {d.label}
                </div>
              );
            })}
          </div>
          <span className="ip-label">Sets per muscle · target {WEEKLY_SET_TARGET}</span>
          {weekMuscles.length ? (
            <div className="ip-wk-vol">
              {weekMuscles.map((r) => (
                <div key={r.m} className={cx("ip-wk-vrow", r.did + r.add < WEEKLY_SET_TARGET * 0.6 && "is-low")}>
                  <span>{formatMuscleName(r.m)}</span>
                  <span className="ip-wk-vbar">
                    <i className="is-add" style={{ width: `${((r.did + r.add) / max) * 100}%` }} />
                    <i className="is-did" style={{ width: `${(r.did / max) * 100}%` }} />
                    <b style={{ left: `${(WEEKLY_SET_TARGET / max) * 100}%` }} />
                  </span>
                  <span className="ip-wk-vnum">{r.did}{r.add ? `+${r.add}` : ""}/{WEEKLY_SET_TARGET}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="ip-wk-note-s">Nothing logged yet this week.</p>
          )}
          {otherWeek && <p className="ip-wk-note-s">Week {otherWeek.week} hasn't started, so the bars show only what {day ? dayKey : "this session"} adds.</p>}
          <div className="ip-mm-legend">
            {!otherWeek && <span><i style={{ background: "var(--ink)", opacity: 1 }} />Done this week</span>}
            {day && <span><i className="ip-wk-swatch-add" />{dayKey} adds</span>}
            <span><i style={{ width: 2, background: "var(--ink-muted)", opacity: 1 }} />Target</span>
          </div>
          {weekMuscles.length > 0 && !otherWeek && (
            <p className="ip-wk-note-s">
              {short.length ? <>Still short this week: <b>{short.join(", ")}</b>.</> : "Every muscle is on track for the week."}
            </p>
          )}
        </section>
      </div>

      {day && (
        <section id="wk-last" className="ip-wk-sec ip-secnav-target">
          <div className="ip-wk-sec-h">
            <h3>Last time</h3>
            {last && <span>{new Date(last.workout.date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span>}
          </div>
          {last ? (
            <>
              <div className="ip-wk-last">
                <div><span className="ip-label">When</span><b>{agoLabel(last.daysAgo)}</b></div>
                <div><span className="ip-label">Time</span><b>{last.workout.durationMinutes} min</b><small>planned ~{minutes}</small></div>
                <div><span className="ip-label">Volume</span><b>{last.workout.totalVolume.toLocaleString()}</b><small>{unit} lifted</small></div>
                <div><span className="ip-label">Joints</span><b className="is-text">{last.workout.jointComfort ?? "Not noted"}</b></div>
              </div>
              {last.best && (
                <div className="ip-wk-best">
                  <span>Best set: <b>{last.best.name} {setText(last.best)}</b></span>
                  {last.isNewBest && <Tag tone="volt">New best</Tag>}
                </div>
              )}
            </>
          ) : (
            <p className="ip-wk-note-s">You haven't done this day yet. Your first session sets the starting point.</p>
          )}
        </section>
      )}
    </div>
  );
}
