/* The 12-week grid, shared by Plan (step 4) and Workout ("Calendar"). Tap a day to see what's on it. Styles: ./Plan.css. */
import React, { useState } from "react";
import type { ExerciseDBItem, RoutineDay, UserProfile } from "../../types";
import { ExerciseThumb } from "../ExerciseThumb";
import { getPhaseForWeek } from "../../lib/storage";
import { WEEKDAYS, dateInWeek, doneInWeek, firstWeekday, nextMonday, weekOrder, phaseClass, weekSessions, scheduleForWeek, sessionOffset, shortDate, weekStartDate, weeksWithOwnRoutine } from "../../lib/plan";
import { useIsPhone } from "../../lib/useIsPhone";
import { isTestDay, testById } from "../../lib/testDay";
import { Button, Modal, Tag, Term, TermText, cx } from "../ui";

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);

/** What's on one calendar square. */
interface CalendarPick {
  week: number;
  weekday: number;
  /** Sessions on this square, with their D-number. */
  days: { day: RoutineDay; key: string }[];
}

/** A week's sessions (test day included) laid out on weekdays. */
function weekLayout(profile: UserProfile, week: number) {
  const qp = profile.quarterPlan;
  const days = weekSessions(qp, profile.routineDays, week);
  const sched = scheduleForWeek(qp, days, week);
  const offset = sessionOffset(qp, profile.routineDays, week);
  const byWeekday: { day: RoutineDay; key: string }[][] = WEEKDAYS.map(() => []);
  days.forEach((d, k) => { const wd = sched[d.id]; if (wd !== "skip" && wd !== undefined) byWeekday[wd].push({ day: d, key: `D${offset + k + 1}` }); });
  return { byWeekday };
}

export const LEGEND = (own: boolean) => (
  <span className="ip-pl-legend">
    <span><i className="is-train" />Training</span>
    <span><i className="is-deload" />Lighter week</span>
    <span><i className="is-now" />This week</span>
    <span><i className="is-test" />Test day</span>
    <span><i className="is-done" />Done</span>
    {own && <span><i className="is-own" />Own version</span>}
  </span>
);

export function PlanCalendarGrid({ profile, onPick }: { profile: UserProfile; onPick: (p: CalendarPick) => void }) {
  const phone = useIsPhone();
  const qp = profile.quarterPlan;
  const own = new Set(weeksWithOwnRoutine(qp));
  // Columns run in the plan's week order: Friday to Thursday when week 1 starts on a Friday.
  const order = weekOrder(firstWeekday(qp));
  return (
    <div className="ip-pl-cal" role="grid" aria-label="12-week calendar">
      <span />
      {order.map((wd) => <span key={wd} className="ip-pl-cal-hd">{WEEKDAYS[wd]}</span>)}
      {WEEKS.map((w) => {
        const ph = getPhaseForWeek(qp, w);
        const n = Math.max(0, qp.phases.indexOf(ph));
        const deload = ph.setsDelta < 0;
        const { byWeekday } = weekLayout(profile, w);
        const testWeek = byWeekday.some((k) => k.some((x) => isTestDay(x.day)));
        return (
          <React.Fragment key={w}>
            <span className={cx("ip-pl-cal-wk", testWeek && "is-test")} title={testWeek ? `${ph.name} · test week` : ph.name}><i className={phaseClass(n, deload)} />W{w}<small>{shortDate(weekStartDate(qp.startDate ?? nextMonday(), w))}</small></span>
            {order.map((i) => {
              const keys = byWeekday[i];
              const test = keys.some((k) => isTestDay(k.day));
              const label = keys.map((k) => (isTestDay(k.day) ? `${k.key} Test` : k.key)).join(" + ");
              const done = keys.length > 0 && keys.every((k) => doneInWeek(profile.workoutHistory, w, k.day.dayName, qp.startedAt));
              const cls = cx("ip-pl-cal-c", keys.length > 0 && (deload ? "is-deload" : "is-train"), w === qp.currentWeek && "is-now", own.has(w) && keys.length > 0 && "is-own", test && "is-test", done && "is-done");
              return keys.length > 0 ? (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  aria-label={`Week ${w}, ${WEEKDAYS[i]}: ${label}${done ? ", done" : ""}`}
                  onClick={() => onPick({ week: w, weekday: i, days: keys })}
                >
                  {phone && test ? "Test" : label}
                </button>
              ) : <span key={i} className={cls} />;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** What a calendar square holds: the session's movements, or the tests on a test day. */
function CalendarDayModal({ profile, pick, onClose, exerciseMap }: { profile: UserProfile; pick: CalendarPick | null; onClose: () => void; exerciseMap?: Map<string, ExerciseDBItem> }) {
  const qp = profile.quarterPlan;
  const [tab, setTab] = useState(0);
  const [seen, setSeen] = useState(pick);
  if (pick !== seen) { setSeen(pick); setTab(0); }
  if (!pick) return <Modal open={false} onClose={onClose} title="" />;

  const ph = getPhaseForWeek(qp, pick.week);
  const date = dateInWeek(qp.startDate ?? nextMonday(), pick.week, pick.weekday);
  const when = date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  const thisWeek = pick.week === qp.currentWeek;
  const shown = pick.days[Math.min(tab, pick.days.length - 1)];

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      eyebrow={`Week ${pick.week} · ${when}`}
      title={`${shown.key} · ${shown.day.dayName.replace(/^Day \d+:?\s*/, "") || "Day"}`}
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      <div className="ip-pl-tags">
        <Tag><TermText text={ph.name} /></Tag>
        <Tag><TermText text={ph.intensityGuidance} /></Tag>
        {doneInWeek(profile.workoutHistory, pick.week, shown.day.dayName, profile.quarterPlan.startedAt) && <Tag tone="ready" dot>Done</Tag>}
      </div>
      {(
        <>
          {pick.days.length > 1 && (
            <div className="ip-pl-tags">
              {pick.days.map((d, i) => <Button key={d.key} size="sm" variant={i === tab ? "primary" : "secondary"} onClick={() => setTab(i)}>{d.key}</Button>)}
            </div>
          )}
          {shown.day.focus && <p className="ip-modal-lede"><TermText text={shown.day.focus} /></p>}
          <div className="ip-pl-calday">
            <ul>
              {shown.day.exercises.map((e) => (
                <li key={e.uid}>
                  <ExerciseThumb exercise={exerciseMap?.get(e.exerciseId)} name={e.exerciseName} sizeClass="w-10 h-10" />
                  <b>{e.exerciseName}</b>
                  <small>{e.testId ? testById.get(e.testId)?.what : `${Math.max(1, (e.targetSets || 3) + ph.setsDelta)} × ${e.targetReps}`}{e.section && e.section !== "main" ? ` · ${e.section === "warmup" ? "warm-up" : "finisher"}` : ""}</small>
                </li>
              ))}
            </ul>
          </div>
          {isTestDay(shown.day)
            ? <p className="ip-pl-hint">A <Term id="test-day">test day</Term>: you record one result per test, compared with your earlier test days.</p>
            : ph.setsDelta !== 0 && <p className="ip-pl-hint">Sets include this phase's change ({ph.setsDelta > 0 ? "+" : ""}{ph.setsDelta} per movement).</p>}
        </>
      )}
      <p className="ip-pl-hint">{thisWeek ? "This is this week. Start it from the Workout page." : `To see it with your recovery and last results, open the 12-week calendar on the Workout page.`}</p>
    </Modal>
  );
}

/** The grid and its day pop-up together. */
export function PlanCalendar({ profile, exerciseMap }: { profile: UserProfile; exerciseMap?: Map<string, ExerciseDBItem> }) {
  const [pick, setPick] = useState<CalendarPick | null>(null);
  return (
    <>
      <PlanCalendarGrid profile={profile} onPick={setPick} />
      <CalendarDayModal profile={profile} pick={pick} onClose={() => setPick(null)} exerciseMap={exerciseMap} />
    </>
  );
}
