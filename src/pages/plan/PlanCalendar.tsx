/* The 12-week grid, shared by Plan (step 4) and Workout ("Calendar"). Tap a day to see what's on it. Styles: ./Plan.css. */
import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { ExerciseDBItem, RoutineDay, UserProfile } from "../../types";
import { ExerciseThumb } from "../../components/ExerciseThumb";
import { getPhaseForWeek } from "../../data/storage";
import { WEEKDAYS, dateInWeek, doneInWeek, firstWeekday, nextMonday, weekOrder, weekSessions, scheduleForWeek, dayNumbers, dayOffset, shortDate, shortDayName, weekStartDate, weeksWithOwnRoutine } from "../../planning/weeks";
import { phaseClass } from "../../planning/phases";
import { hasOwnDays, weeklySessions } from "../../planning/schedule";
import { useIsPhone } from "../../hooks/useIsPhone";
import { KIND } from "./trackParts";
import { stripDayPrefix } from "../workout/weekView";
import { isTestDay, testById } from "../../planning/testDays";
import { Button, Callout, Modal, SegmentedControl, Tag, Term, TermText, cx } from "../../components/ui";
import { isDemo } from "../../demo/mode";

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);

/** What's on one calendar square. */
interface CalendarPick {
  week: number;
  weekday: number;
  /** Sessions on this square, with their D-number. */
  days: { day: RoutineDay; key: string }[];
  /** Which of them to show first (picked from the phone's week pop-up). */
  start?: number;
}

/** A week's sessions (test day included) laid out on weekdays. */
function weekLayout(profile: UserProfile, week: number) {
  const qp = profile.quarterPlan;
  const days = weekSessions(qp, profile.routineDays, week);
  const sched = scheduleForWeek(qp, days, week);
  // Sessions planned on the same weekday share a day number (D1 for Monday's strength, cardio and stretching).
  const numbers = dayNumbers(qp, days, dayOffset(qp, profile.routineDays, week));
  const byWeekday: { day: RoutineDay; key: string }[][] = WEEKDAYS.map(() => []);
  days.forEach((d) => { const wd = sched[d.id]; if (wd !== "skip" && wd !== undefined) byWeekday[wd].push({ day: d, key: `D${numbers[d.id]}` }); });
  return { byWeekday };
}

/** Sessions done away from the gym, as "weekday:track name" (planning/schedule.ts weeklySessions). */
function awaySet(qp: UserProfile["quarterPlan"]): Set<string> {
  return new Set(weeklySessions(qp.tracks ?? []).filter((s) => s.away).map((s) => `${s.weekday}:${s.track.name}`));
}

/** Another track's warm-up or finisher inside a session, as "Stretching finisher". */
function addonsIn(day: RoutineDay): string[] {
  const out = new Set<string>();
  for (const e of day.exercises) {
    if (!e.track || e.track === day.track || (e.section !== "warmup" && e.section !== "finisher")) continue;
    const what = e.section === "warmup" ? "warm-up" : "finisher";
    // "Session warm-up", not "Session warm-up warm-up".
    out.add(e.track.toLowerCase().endsWith(what) ? e.track : `${e.track} ${what}`);
  }
  return [...out];
}

const TRACK_LABEL: Record<string, string> = { s: "Strength", c: "Cardio", f: "Stretching", m: "Rehab", t: "Test day" };

/** When the plan has more than one kind of session or a no-gym day: what the strips and outline mean. */
function sessionKeys(qp: UserProfile["quarterPlan"]) {
  const kinds = [...new Set((qp.tracks ?? []).filter(hasOwnDays).map((t) => KIND[t.type]))];
  const away = awaySet(qp).size > 0;
  return (
    <>
      {kinds.length > 1 && kinds.map((k) => <span key={k}><i className={`is-strip is-${k}`} />{TRACK_LABEL[k]}</span>)}
      {away && <span><i className="is-away" />No gym</span>}
      {kinds.length > 1 && <span className="ip-pl-legend-note">One strip per session on a day</span>}
    </>
  );
}

/** A session's track colour key (KIND in trackParts.tsx): from its track, or strength when it has none. */
function trackKind(qp: UserProfile["quarterPlan"], day: RoutineDay): string {
  const t = (qp.tracks ?? []).find((x) => x.name === day.track);
  return t ? KIND[t.type] : "s";
}

/** The calendar's one legend: what the squares mean, then (with `qp`) the session strips and no-gym outline. */
export const LEGEND = (own: boolean, qp?: UserProfile["quarterPlan"]) => (
  <span className="ip-pl-legend">
    <span><i className="is-train" />Training</span>
    <span><i className="is-deload" />Lighter week</span>
    <span><i className="is-now" />This week</span>
    <span><i className="is-test" />Test day</span>
    <span><i className="is-done" />Done</span>
    {own && <span><i className="is-own" />Own version</span>}
    {qp && sessionKeys(qp)}
  </span>
);

export function PlanCalendarGrid({ profile, onPick }: { profile: UserProfile; onPick: (p: CalendarPick) => void }) {
  const phone = useIsPhone();
  if (phone) return <PhoneWeeks profile={profile} onPick={onPick} />;
  const qp = profile.quarterPlan;
  const own = new Set(weeksWithOwnRoutine(qp));
  const away = awaySet(qp);
  // Columns run in the plan's week order: Friday to Thursday when week 1 starts on a Friday.
  const order = weekOrder(firstWeekday(qp));
  return (
    <>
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
              // One label per day number; a day with several sessions shows one strip per session.
              const label = [...new Set(keys.map((k) => (isTestDay(k.day) ? `${k.key} Test` : k.key)))].join(" + ");
              const names = keys.map((k) => (isTestDay(k.day) ? "Test day" : stripDayPrefix(k.day.dayName))).join(", ");
              const done = keys.length > 0 && keys.every((k) => doneInWeek(profile.workoutHistory, w, k.day.dayName, qp.startedAt));
              const isAway = (k: { day: RoutineDay }) => away.has(`${i}:${k.day.track}`);
              const anyAway = keys.some(isAway);
              const cls = cx("ip-pl-cal-c", anyAway && "is-away", keys.length > 0 && (deload ? "is-deload" : "is-train"), w === qp.currentWeek && "is-now", own.has(w) && keys.length > 0 && "is-own", test && "is-test", done && "is-done");
              return keys.length > 0 ? (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  aria-label={`Week ${w}, ${WEEKDAYS[i]}: ${label}${keys.length > 1 ? ` (${keys.length} sessions: ${names})` : ""}${anyAway ? ", no gym" : ""}${done ? ", done" : ""}`}
                  title={keys.length > 1 ? names : undefined}
                  onClick={() => onPick({ week: w, weekday: i, days: keys })}
                >
                  {phone && test ? "Test" : label}
                  {keys.length > 1 && (
                    <span className="ip-pl-cal-parts" aria-hidden>
                      {keys.map((k) => <i key={k.day.id} className={cx(`is-${isTestDay(k.day) ? "t" : trackKind(qp, k.day)}`, isAway(k) && "is-away")} />)}
                    </span>
                  )}
                </button>
              ) : <span key={i} className={cls} />;
            })}
          </React.Fragment>
        );
      })}
    </div>
    {isDemo() && (
      <div className="ip-pl-cal-demo">
        <Callout tone="tip">Demo: this calendar is an example. It shows one mix of tracks, days and test days, and doesn't change when you edit the tracks.</Callout>
      </div>
    )}
    </>
  );
}

/** Phones: one card per week with its seven days (a strip per session); tapping one opens the week's sessions. */
function PhoneWeeks({ profile, onPick }: { profile: UserProfile; onPick: (p: CalendarPick) => void }) {
  const qp = profile.quarterPlan;
  const [open, setOpen] = useState<number | null>(null);
  const away = awaySet(qp);
  const order = weekOrder(firstWeekday(qp));
  const start = qp.startDate ?? nextMonday();
  const kindOf = (d: RoutineDay) => (isTestDay(d) ? "t" : trackKind(qp, d));
  const phaseName = (w: number) => { const ph = getPhaseForWeek(qp, w); return ph.setsDelta < 0 ? "Lighter week" : ph.name.replace(/^Phase \d+\s*·\s*/, ""); };
  const done = (w: number, d: RoutineDay) => doneInWeek(profile.workoutHistory, w, d.dayName, qp.startedAt);

  const shown = open === null ? null : weekLayout(profile, open).byWeekday;
  const sunday = (w: number) => { const d = new Date(weekStartDate(start, w)); d.setDate(d.getDate() + 6); return d; };
  return (
    <>
      <ul className="ip-pl-wklist" aria-label="12-week calendar">
        {WEEKS.map((w) => {
          const ph = getPhaseForWeek(qp, w);
          const deload = ph.setsDelta < 0;
          const { byWeekday } = weekLayout(profile, w);
          const now = w === qp.currentWeek;
          return (
            <li key={w}>
              <button type="button" className={cx("ip-pl-wkcard", now && "is-now", deload && "is-light")} aria-haspopup="dialog" onClick={() => setOpen(w)}
                aria-label={`Week ${w}, ${phaseName(w)}, starts ${shortDate(weekStartDate(start, w))}${now ? ", this week" : ""}: ${byWeekday.flat().length} sessions`}>
                <span className="ip-pl-wkcard-h">
                  <i className={phaseClass(Math.max(0, qp.phases.indexOf(ph)), deload)} aria-hidden />
                  <b>Week {w}</b>
                  <span>{phaseName(w)} · {shortDate(weekStartDate(start, w))}{now ? " · this week" : ""}</span>
                  <ChevronRight aria-hidden />
                </span>
                <span className="ip-pl-wkcard-days" aria-hidden>
                  {order.map((i) => {
                    const keys = byWeekday[i];
                    return (
                      <span key={i} className={cx("ip-pl-wkday", keys.length > 0 && "is-on", keys.some((k) => isTestDay(k.day)) && "is-test", keys.length > 0 && keys.every((k) => done(w, k.day)) && "is-done")}>
                        {WEEKDAYS[i].slice(0, 1)}
                        <span className="ip-pl-wkday-st">{keys.map((k) => <i key={k.day.id} className={cx(`is-${kindOf(k.day)}`, away.has(`${i}:${k.day.track}`) && "is-away")} />)}</span>
                      </span>
                    );
                  })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Modal
        open={open !== null && !!shown}
        onClose={() => setOpen(null)}
        size="lg"
        eyebrow={open !== null ? `${phaseName(open)} · ${shortDate(weekStartDate(start, open))} – ${shortDate(sunday(open))}` : ""}
        title={open !== null ? `Week ${open}${open === qp.currentWeek ? " · this week" : ""}` : ""}
        footer={<Button variant="primary" onClick={() => setOpen(null)}>Done</Button>}
      >
        {open !== null && shown && (
          <>
            <p className="ip-modal-lede">{shown.filter((k) => k.length).length} training days · {shown.flat().length} sessions</p>
            {order.filter((i) => shown[i].length).map((i) => (
              <section key={i} className="ip-pl-wkm-day">
                <h4>{[...new Set(shown[i].map((k) => k.key))].join(" + ")} · {WEEKDAYS[i]} {shortDate(dateInWeek(start, open, i))}</h4>
                <ul className="ip-pl-daylist">
                  {shown[i].map((k, n) => {
                    const kind = kindOf(k.day);
                    return (
                      <li key={k.day.id}>
                        <button type="button" className="ip-pl-daycard" aria-haspopup="dialog" onClick={() => onPick({ week: open, weekday: i, days: shown[i], start: n })}>
                          <i className={`ip-pl-daycard-bar is-${kind}`} aria-hidden />
                          <span className="ip-pl-daycard-main">
                            <b>{isTestDay(k.day) ? "Test day" : shortDayName(k.day.dayName)}</b>
                            <span>{TRACK_LABEL[kind] ?? "Training"} · {k.day.exercises.length} {isTestDay(k.day) ? "test" : "movement"}{k.day.exercises.length === 1 ? "" : "s"}</span>
                            {(away.has(`${i}:${k.day.track}`) || done(open, k.day)) && (
                              <span className="ip-pl-daycard-tags">
                                {away.has(`${i}:${k.day.track}`) && <Tag size="sm" tone="info">No gym</Tag>}
                                {done(open, k.day) && <Tag size="sm" tone="ready">Done</Tag>}
                              </span>
                            )}
                          </span>
                          <ChevronRight className="ip-pl-trow-go" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </Modal>
    </>
  );
}

/** What a calendar square holds: the session's movements, or the tests on a test day. */
function CalendarDayModal({ profile, pick, onClose, exerciseMap }: { profile: UserProfile; pick: CalendarPick | null; onClose: () => void; exerciseMap?: Map<string, ExerciseDBItem> }) {
  const qp = profile.quarterPlan;
  const [tab, setTab] = useState(pick?.start ?? 0);
  const phone = useIsPhone();
  const [seen, setSeen] = useState(pick);
  if (pick !== seen) { setSeen(pick); setTab(pick?.start ?? 0); }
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
      title={`${shown.key} · ${phone && !isTestDay(shown.day) ? shortDayName(shown.day.dayName) : shown.day.dayName.replace(/^Day \d+:?\s*/, "") || "Day"}`}
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      <div className="ip-pl-tags">
        <Tag><TermText text={ph.name} /></Tag>
        <Tag><TermText text={ph.intensityGuidance} /></Tag>
        {doneInWeek(profile.workoutHistory, pick.week, shown.day.dayName, profile.quarterPlan.startedAt) && <Tag tone="ready" dot>Done</Tag>}
        {!isTestDay(shown.day) && awaySet(qp).size > 0 && (awaySet(qp).has(`${pick.weekday}:${shown.day.track}`) ? <Tag tone="info" dot>No gym</Tag> : <Tag dot>At the gym</Tag>)}
        {addonsIn(shown.day).map((a) => <Tag key={a} tone="volt">+ {a}</Tag>)}
      </div>
      {(
        <>
          {pick.days.length > 1 && phone && (
            <SegmentedControl<string>
              label="Sessions this day"
              value={String(Math.min(tab, pick.days.length - 1))}
              onChange={(v) => setTab(Number(v))}
              options={pick.days.map((d, i) => {
                const kind = isTestDay(d.day) ? "t" : trackKind(qp, d.day);
                const same = pick.days.filter((x) => (isTestDay(x.day) ? "t" : trackKind(qp, x.day)) === kind).length > 1;
                return { value: String(i), label: same ? shortDayName(d.day.dayName) : TRACK_LABEL[kind] ?? "Session" };
              })}
            />
          )}
          {pick.days.length > 1 && !phone && (
            <div className="ip-pl-tags">
              {pick.days.map((d, i) => <Button key={d.day.id} size="sm" variant={i === tab ? "primary" : "secondary"} onClick={() => setTab(i)}>{isTestDay(d.day) ? "Test day" : stripDayPrefix(d.day.dayName)}</Button>)}
            </div>
          )}
          {shown.day.focus && <p className="ip-modal-lede"><TermText text={shown.day.focus} /></p>}
          <div className="ip-pl-calday">
            <ul>
              {shown.day.exercises.map((e, n) => (
                <React.Fragment key={e.uid}>
                {phone && shown.day.exercises.some((x) => x.section && x.section !== "main") && (n === 0 || (shown.day.exercises[n - 1].section ?? "main") !== (e.section ?? "main")) && (
                  <li className="ip-pl-calday-grp">{e.section === "warmup" ? "Warm-up" : e.section === "finisher" ? "Finisher" : "Main work"}</li>
                )}
                <li>
                  <ExerciseThumb exercise={exerciseMap?.get(e.exerciseId)} name={e.exerciseName} sizeClass="w-10 h-10" />
                  <b>{e.exerciseName}</b>
                  <small>{e.testId ? testById.get(e.testId)?.what : `${Math.max(1, (e.targetSets || 3) + ph.setsDelta)} × ${e.targetReps}`}{!phone && e.section && e.section !== "main" ? ` · ${e.section === "warmup" ? "warm-up" : "finisher"}` : ""}</small>
                </li>
                </React.Fragment>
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
