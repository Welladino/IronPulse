/* The 12-week grid, shared by Plan (step 4) and Workout ("Calendar"). Tap a day to see what's on it. Styles: ./Plan.css. */
import React, { useState } from "react";
import type { RoutineDay, UserProfile } from "../../types";
import { getPhaseForWeek } from "../../lib/storage";
import { WEEKDAYS, nextMonday, phaseClass, routineForWeek, scheduleForWeek, sessionOffset, shortDate, weekStartDate, weeksWithOwnRoutine } from "../../lib/plan";
import { AREA_LABEL, TESTS, testWeeks } from "../../lib/testDay";
import { Button, Modal, Tag, Term, TermText, cx } from "../ui";

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);

/** What's on one calendar square. */
export interface CalendarPick {
  week: number;
  weekday: number;
  /** Routine days on this square, with their D-number. */
  days: { day: RoutineDay; key: string }[];
  /** The test day goes here; it replaces the first of `days`. */
  test: boolean;
}

/** The routine days of a week laid out on weekdays, and the square the test day takes on a test week. */
export function weekLayout(profile: UserProfile, week: number, tests = testWeeks(profile.quarterPlan)) {
  const qp = profile.quarterPlan;
  const days = routineForWeek(qp, profile.routineDays, week);
  const sched = scheduleForWeek(qp, days, week);
  const offset = sessionOffset(qp, profile.routineDays, week);
  const byWeekday: { day: RoutineDay; key: string }[][] = WEEKDAYS.map(() => []);
  days.forEach((d, k) => { const wd = sched[d.id]; if (wd !== "skip" && wd !== undefined) byWeekday[wd].push({ day: d, key: `D${offset + k + 1}` }); });
  // On a test week, the first training day is the suggested test day.
  const testAt = tests.includes(week) ? byWeekday.findIndex((k) => k.length > 0) : -1;
  return { byWeekday, testAt };
}

export const LEGEND = (own: boolean) => (
  <span className="ip-pl-legend"><i className="is-train" />Training <i className="is-deload" />Lighter week <i className="is-now" />This week <i className="is-test" />Test day{own && <><i className="is-own" />Own version</>}</span>
);

export function PlanCalendarGrid({ profile, onPick }: { profile: UserProfile; onPick: (p: CalendarPick) => void }) {
  const qp = profile.quarterPlan;
  const tests = testWeeks(qp);
  const own = new Set(weeksWithOwnRoutine(qp));
  return (
    <div className="ip-pl-cal" role="grid" aria-label="12-week calendar">
      <span />
      {WEEKDAYS.map((d) => <span key={d} className="ip-pl-cal-hd">{d}</span>)}
      {WEEKS.map((w) => {
        const ph = getPhaseForWeek(qp, w);
        const n = Math.max(0, qp.phases.indexOf(ph));
        const deload = ph.setsDelta < 0;
        const { byWeekday, testAt } = weekLayout(profile, w, tests);
        return (
          <React.Fragment key={w}>
            <span className={cx("ip-pl-cal-wk", testAt >= 0 && "is-test")} title={testAt >= 0 ? `${ph.name} · test week` : ph.name}><i className={phaseClass(n, deload)} />W{w}<small>{shortDate(weekStartDate(qp.startDate ?? nextMonday(), w))}</small></span>
            {byWeekday.map((keys, i) => {
              const test = i === testAt;
              const label = test ? "Test" : keys.map((k) => k.key).join(" + ");
              const cls = cx("ip-pl-cal-c", keys.length > 0 && (deload ? "is-deload" : "is-train"), w === qp.currentWeek && "is-now", own.has(w) && keys.length > 0 && "is-own", test && "is-test");
              return keys.length > 0 ? (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  aria-label={`Week ${w}, ${WEEKDAYS[i]}: ${test ? `test day, instead of ${keys[0].key}` : label}`}
                  onClick={() => onPick({ week: w, weekday: i, days: keys, test })}
                >
                  {label}
                </button>
              ) : <span key={i} className={cls} />;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** What a calendar square holds: the session's movements, or the test day and the session it replaces. */
export function CalendarDayModal({ profile, pick, onClose }: { profile: UserProfile; pick: CalendarPick | null; onClose: () => void }) {
  const qp = profile.quarterPlan;
  const [tab, setTab] = useState(0);
  const [seen, setSeen] = useState(pick);
  if (pick !== seen) { setSeen(pick); setTab(0); }
  if (!pick) return <Modal open={false} onClose={onClose} title="" />;

  const ph = getPhaseForWeek(qp, pick.week);
  const date = weekStartDate(qp.startDate ?? nextMonday(), pick.week);
  date.setDate(date.getDate() + pick.weekday);
  const when = date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  const thisWeek = pick.week === qp.currentWeek;
  const shown = pick.days[Math.min(tab, pick.days.length - 1)];
  const replaced = pick.days[0];

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      eyebrow={`Week ${pick.week} · ${when}`}
      title={pick.test ? "Test day" : `${shown.key} · ${shown.day.dayName.replace(/^Day \d+:?\s*/, "") || "Day"}`}
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      <div className="ip-pl-tags">
        <Tag><TermText text={ph.name} /></Tag>
        <Tag><TermText text={ph.intensityGuidance} /></Tag>
      </div>
      {pick.test ? (
        <>
          <p className="ip-modal-lede">
            This week starts a new phase, so you do a <Term id="test-day">test day</Term> instead of {replaced.key} ({replaced.day.dayName.replace(/^Day \d+:?\s*/, "")}).
            Do {replaced.key} on a spare day later in the week, or skip it.
          </p>
          {(["movement", "strength", "fitness", "body"] as const).map((a) => {
            const list = TESTS.filter((t) => t.area === a);
            return (
              <div key={a} className="ip-pl-calday">
                <span className="ip-label">{AREA_LABEL[a]} · {list.length}</span>
                <ul>{list.map((t) => <li key={t.id}><b>{t.name}</b><small>{t.what}</small></li>)}</ul>
              </div>
            );
          })}
        </>
      ) : (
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
                  <b>{e.exerciseName}</b>
                  <small>{Math.max(1, (e.targetSets || 3) + ph.setsDelta)} × {e.targetReps}{e.section && e.section !== "main" ? ` · ${e.section === "warmup" ? "warm-up" : "finisher"}` : ""}</small>
                </li>
              ))}
            </ul>
          </div>
          {ph.setsDelta !== 0 && <p className="ip-pl-hint">Sets include this phase's change ({ph.setsDelta > 0 ? "+" : ""}{ph.setsDelta} per movement).</p>}
        </>
      )}
      <p className="ip-pl-hint">{thisWeek ? "This is this week. Start it from the Workout page." : `To see it with your recovery and last results, open the 12-week calendar on the Workout page.`}</p>
    </Modal>
  );
}

/** The grid and its day pop-up together. */
export function PlanCalendar({ profile }: { profile: UserProfile }) {
  const [pick, setPick] = useState<CalendarPick | null>(null);
  return (
    <>
      <PlanCalendarGrid profile={profile} onPick={setPick} />
      <CalendarDayModal profile={profile} pick={pick} onClose={() => setPick(null)} />
    </>
  );
}
