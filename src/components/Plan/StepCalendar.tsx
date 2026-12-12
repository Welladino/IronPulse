/* Plan step 4: when week 1 starts, your training days, the quarter's phases and the 12-week grid. */
import React from "react";
import { ArrowRight } from "lucide-react";
import { UserProfile } from "../../types";
import { getPhaseForWeek } from "../../lib/storage";
import { WEEKDAYS, phaseClass, routineForWeek, scheduleForWeek, shortDate, weekStartDate, weekdaysFor, weeksWithOwnRoutine } from "../../lib/plan";
import { Button, Select, Tag, TermText, TextField } from "../ui";
import { cx } from "../ui/utils";
import { PlanCard } from "./parts";

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);

export function StepCalendar({ profile, startDate, onUpdate, onGoTracks }: {
  profile: UserProfile;
  startDate: string;
  onUpdate: (fn: (p: UserProfile) => UserProfile) => void;
  onGoTracks: () => void;
}) {
  const qp = profile.quarterPlan;
  const own = new Set(weeksWithOwnRoutine(qp));
  const setQp = (patch: Partial<typeof qp>) => onUpdate((p) => ({ ...p, quarterPlan: { ...p.quarterPlan, ...patch } }));
  const thisWeek = routineForWeek(qp, profile.routineDays, qp.currentWeek);
  const thisWeekdays = weekdaysFor(qp, thisWeek);
  const moved = qp.weekMoves?.[String(qp.currentWeek)] ?? {};
  const movedCount = Object.keys(moved).length;

  return (
    <>
      <PlanCard num={1} title="Start week" sub="When week 1 begins, and where you are now">
        <div className="ip-pl-grid2">
          <TextField label="Week 1 starts" type="date" value={startDate} onChange={(v) => v && setQp({ startDate: v })} />
          <Select block label="This week is" value={String(qp.currentWeek)} options={WEEKS.map((w) => ({ value: String(w), label: `Week ${w}`, hint: shortDate(weekStartDate(startDate, w)) }))} onChange={(v) => setQp({ currentWeek: Number(v) })} />
        </div>
      </PlanCard>

      <PlanCard
        num={2}
        title="Your training days"
        sub="Set on the Tracks page. Change a single day in the Routine step."
        aside={<Button size="sm" variant="primary" iconRight={ArrowRight} onClick={onGoTracks}>Change days</Button>}
      >
        <div className="ip-pl-tags">
          {[...thisWeek].sort((a, b) => (thisWeekdays[a.id] ?? 0) - (thisWeekdays[b.id] ?? 0)).map((d) => (
            <Tag key={d.id}>{WEEKDAYS[thisWeekdays[d.id] ?? 0]} · {d.dayName.replace(/^Day \d+:?\s*/, "") || "Day"}</Tag>
          ))}
        </div>
        {movedCount > 0 && (
          <p className="ip-pl-hint">
            This week {movedCount === 1 ? "one session was" : `${movedCount} sessions were`} moved from the Workout page.{" "}
            <button type="button" className="ip-pl-linkbtn" onClick={() => setQp({ weekMoves: { ...qp.weekMoves, [String(qp.currentWeek)]: {} } })}>Put them back</button>
          </p>
        )}
      </PlanCard>

      <PlanCard num={3} title="Phases" sub="How the work changes across the quarter. Change it on the Tracks page.">
        <div className="ip-pl-phtabs" style={{ gridTemplateColumns: qp.phases.map((ph) => `${ph.endWeek - ph.startWeek + 1}fr`).join(" ") }}>
          {qp.phases.map((ph, i) => (
            <div key={ph.id} className="ip-pl-phtab" data-ph={ph.setsDelta < 0 ? "L" : (i % 6) + 1} style={{ cursor: "default" }}>
              <span>Weeks {ph.startWeek}{ph.endWeek > ph.startWeek ? `–${ph.endWeek}` : ""}</span>
              <b><TermText text={ph.name.replace(/^Phase \d+\s*·\s*/, "")} /></b>
              <small>{ph.splitName && <TermText text={ph.splitName} />}</small>
              <small><TermText text={ph.intensityGuidance} /></small>
            </div>
          ))}
        </div>
      </PlanCard>

      <PlanCard
        num={4}
        title="Your 12 weeks"
        sub={<span className="ip-pl-legend"><i className="is-train" />Training <i className="is-deload" />Lighter week <i className="is-now" />This week{own.size > 0 && <><i className="is-own" />Own version</>}</span>}
      >
        <div className="ip-pl-cal" role="grid" aria-label="12-week calendar">
          <span />
          {WEEKDAYS.map((d) => <span key={d} className="ip-pl-cal-hd">{d}</span>)}
          {WEEKS.map((w) => {
            const ph = getPhaseForWeek(qp, w);
            const n = Math.max(0, qp.phases.indexOf(ph));
            const deload = ph.setsDelta < 0;
            const days = routineForWeek(qp, profile.routineDays, w);
            const sched = scheduleForWeek(qp, days, w);
            const byWeekday: string[][] = WEEKDAYS.map(() => []);
            days.forEach((d, k) => { const wd = sched[d.id]; if (wd !== "skip" && wd !== undefined) byWeekday[wd].push(`D${k + 1}`); });
            return (
              <React.Fragment key={w}>
                <span className="ip-pl-cal-wk" title={ph.name}><i className={phaseClass(n, deload)} />W{w}<small>{shortDate(weekStartDate(startDate, w))}</small></span>
                {byWeekday.map((keys, i) => (
                  <span
                    key={i}
                    className={cx("ip-pl-cal-c", keys.length > 0 && (deload ? "is-deload" : "is-train"), w === qp.currentWeek && "is-now", own.has(w) && keys.length > 0 && "is-own")}
                  >
                    {keys.join(" + ")}
                  </span>
                ))}
              </React.Fragment>
            );
          })}
        </div>
      </PlanCard>
    </>
  );
}
