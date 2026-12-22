/* Plan step 4: when week 1 starts, your training days, the quarter's phases and the 12-week grid. */
import React, { useState } from "react";
import { ArrowRight, CalendarCheck, CalendarDays, CalendarRange, Layers, RotateCcw, type LucideIcon } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { ExerciseDBItem, UserProfile } from "../../types";
import { WEEKDAYS, dateInWeek, firstWeekday, restartQuarter, weekOrder, weekSessions, shortDate, shortDayName, weekStartDate, weekdaysFor, weeksWithOwnRoutine } from "../../planning/weeks";
import { weeklySessions } from "../../planning/schedule";
import { isTestDay } from "../../planning/testDays";
import { KIND } from "./trackParts";
import { Button, Modal, Select, Tag, TermText, TextField, useToast } from "../../components/ui";
import { PlanCard } from "./parts";
import { LEGEND, PlanCalendar } from "./PlanCalendar";

const WEEKS = Array.from({ length: 12 }, (_, i) => i + 1);
const weekRange = (mon: Date) => {
  const sun = new Date(mon);
  sun.setDate(sun.getDate() + 6);
  return `${shortDate(mon)} – ${shortDate(sun)}`;
};

export function StepCalendar({ profile, startDate, onUpdate, onGoTracks, exerciseMap }: {
  profile: UserProfile;
  exerciseMap?: Map<string, ExerciseDBItem>;
  startDate: string;
  onUpdate: (fn: (p: UserProfile) => UserProfile) => void;
  onGoTracks: () => void;
}) {
  const qp = profile.quarterPlan;
  const own = new Set(weeksWithOwnRoutine(qp));
  const setQp = (patch: Partial<typeof qp>) => onUpdate((p) => ({ ...p, quarterPlan: { ...p.quarterPlan, ...patch } }));
  const thisWeek = weekSessions(qp, profile.routineDays, qp.currentWeek);
  const thisWeekdays = weekdaysFor(qp, thisWeek);
  const moved = qp.weekMoves?.[String(qp.currentWeek)] ?? {};
  const movedCount = Object.keys(moved).length;
  const [restartOpen, setRestartOpen] = useState(false);
  const toast = useToast();
  const phone = useIsPhone();
  const awayKeys = new Set(weeklySessions(qp.tracks ?? []).filter((x) => x.away).map((x) => `${x.weekday}:${x.track.name}`));
  const restart = () => {
    const before = profile.quarterPlan;
    const next = restartQuarter(profile);
    onUpdate((p) => restartQuarter(p));
    setRestartOpen(false);
    toast({
      title: `Week 1 starts ${shortDate(weekStartDate(next.quarterPlan.startDate!, 1))}`,
      body: "Rebuild your routine with AI to plan the next 12 weeks from how the last ones went.",
      tone: "success",
      action: { label: "Undo", onClick: () => onUpdate((p) => ({ ...p, quarterPlan: before })) },
    });
  };

  const nowPhase = qp.phases.find((ph) => qp.currentWeek >= ph.startWeek && qp.currentWeek <= ph.endWeek);
  // On phones the 12 weeks are an ordinary card, first, that opens the week cards in a pop-up.
  const twelve = (
    <PlanCard
      icon={phone ? CalendarRange : undefined}
      title="Your 12 weeks"
      sub={phone ? `Week ${qp.currentWeek} of 12${nowPhase ? ` · ${nowPhase.name.replace(/^Phase \d+\s*·\s*/, "")}` : ""} · ${thisWeek.length} sessions this week` : LEGEND(own.size > 0, qp)}
    >
      {phone && LEGEND(own.size > 0, qp)}
      <PlanCalendar profile={profile} exerciseMap={exerciseMap} />
      <p className="ip-pl-hint">{phone ? "Tap a week to see its sessions." : "Tap a day to see what's on it."}</p>
    </PlanCard>
  );

  return (
    <>
      {phone && twelve}
      <Fold on icon={CalendarDays} title="Start week" sub={`Week 1 starts ${shortDate(weekStartDate(startDate, 1))} · this is week ${qp.currentWeek}`}>
      <section className="ip-calendar-settings">
        <header>
          <h2>Start week</h2>
          <Button size="sm" variant="primary" icon={RotateCcw} onClick={() => setRestartOpen(true)} aria-haspopup="dialog">Start a new 12 weeks</Button>
        </header>
        <div className="ip-pl-grid2">
          <TextField label="Week 1 starts" type="date" value={startDate} onChange={(v) => v && setQp({ startDate: v })}
            hint={`Each week starts on this day: week 1 is ${weekRange(weekStartDate(startDate, 1))}.`} />
          <Select block label="This week is" value={String(qp.currentWeek)} options={WEEKS.map((w) => ({ value: String(w), label: `Week ${w}`, hint: shortDate(weekStartDate(startDate, w)) }))} onChange={(v) => setQp({ currentWeek: Number(v) })} />
        </div>
      </section>
      </Fold>

      <Modal open={restartOpen} onClose={() => setRestartOpen(false)} eyebrow="Calendar" title="Start a new 12 weeks?"
        footer={<><Button variant="ghost" onClick={() => setRestartOpen(false)}>Cancel</Button><Button variant="primary" icon={RotateCcw} onClick={restart}>Start week 1</Button></>}>
        <p>Week 1 starts this Monday and the calendar begins again.</p>
        <ul className="ip-pl-restart">
          <li><b>Stays:</b> your routine, tracks, phases and every logged workout.</li>
          <li><b>Starts fresh:</b> done days on the calendar, this round's moved or skipped days, and weeks you edited on their own.</li>
        </ul>
        <p>Then use <b>Rebuild with AI</b> on the Plan page if you want a new routine. The AI gets a summary of your recent training.</p>
      </Modal>

      <Fold on icon={CalendarCheck} title="Your training days" sub={`${new Set(thisWeek.map((d) => thisWeekdays[d.id])).size} days · ${thisWeek.length} session${thisWeek.length === 1 ? "" : "s"} this week`}>
      <section className="ip-calendar-settings">
        <header>
          <h2>Your training days</h2>
          <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={onGoTracks}>Change days</Button>
        </header>
        {!thisWeek.length && <p className="ip-pl-hint">Set weekdays in Tracks.</p>}
        <>
            {thisWeek.length > 0 && <p className="ip-pl-hint">{new Set(thisWeek.map((d) => thisWeekdays[d.id])).size} training days, {thisWeek.length} session{thisWeek.length === 1 ? "" : "s"} this week. Days and tracks are set on Tracks.</p>}
            {weekOrder(firstWeekday(qp)).map((wd) => {
              const here = thisWeek.filter((d) => thisWeekdays[d.id] === wd);
              const date = shortDate(dateInWeek(startDate, qp.currentWeek, wd));
              if (!here.length) return <div key={wd} className="ip-pl-restday">{WEEKDAYS[wd]} · {date} · rest</div>;
              return (
                <section key={wd} className="ip-pl-wkm-day">
                  <h4>{WEEKDAYS[wd]} <span>{date}</span></h4>
                  <ul className="ip-pl-daylist">
                    {here.map((d) => {
                      const test = isTestDay(d);
                      const track = (qp.tracks ?? []).find((t) => t.name === d.track);
                      const kind = test ? "t" : track ? KIND[track.type] : "s";
                      const away = awayKeys.has(`${wd}:${d.track}`);
                      return (
                        <li key={d.id} className="ip-pl-daycard is-static">
                          <i className={`ip-pl-daycard-bar is-${kind}`} aria-hidden />
                          <span className="ip-pl-daycard-main">
                            <b>{test ? "Test day" : shortDayName(d.dayName)}</b>
                            <span>{test ? shortDayName(d.dayName) : `${track?.name ?? "Training"}${away ? "" : " · at the gym"}`}</span>
                            {away && <span className="ip-pl-daycard-tags"><Tag size="sm" tone="info">No gym</Tag></span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
        </>
        {movedCount > 0 && (
          <p className="ip-pl-hint">
            This week {movedCount === 1 ? "one session was" : `${movedCount} sessions were`} moved from the Workout page.{" "}
            <button type="button" className="ip-pl-linkbtn" onClick={() => setQp({ weekMoves: { ...qp.weekMoves, [String(qp.currentWeek)]: {} } })}>Put them back</button>
          </p>
        )}
      </section>
      </Fold>

      <Fold on={phone} icon={Layers} title="Phases" sub={qp.phases.map((ph) => ph.name.replace(/^Phase \d+\s*·\s*/, "")).join(" · ")}>
      <section className="ip-calendar-settings ip-calendar-phases">
        <h2>Phases</h2>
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
      </section>
      </Fold>

      {!phone && twelve}
    </>
  );
}

/** A settings section folded into a card that opens it in a pop-up (PlanCard in parts.tsx), when `on`. Start week and
 *  training days are always cards; phases only on phones. */
function Fold({ on, icon, title, sub, children }: { on: boolean; icon: LucideIcon; title: string; sub: string; children: React.ReactNode }) {
  return on ? <PlanCard icon={icon} title={title} sub={sub} folded>{children}</PlanCard> : <>{children}</>;
}
