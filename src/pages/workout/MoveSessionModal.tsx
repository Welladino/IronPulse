/* "Can't train today?": move a session within this week, push the week back, or skip it. Styles: ../Plan/Plan.css (.ip-mv-*). */
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Timer } from "lucide-react";
import { RoutineDay } from "../../types";
import { MoveOption, WEEKDAYS, applyMove, dayInWeek, weekOrder } from "../../planning/weeks";
import { Button, Modal } from "../../components/ui";
import { cx } from "../../components/ui/utils";

type Schedule = Record<string, number | "skip">;

const short = (name: string) => name.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "").trim() || name;

type Choice = MoveOption | "today";

export function MoveSessionModal({ open, onClose, days, schedule: scheduleWd, dayId, today: todayWd, first = 0, doneIds, onApply, onShorter, startWith }: {
  open: boolean;
  onClose: () => void;
  /** This week's days and where each lands. */
  days: RoutineDay[];
  schedule: Schedule;
  dayId: string | null;
  /** Today, 0 = Monday … 6 = Sunday. */
  today: number;
  /** The weekday the plan's weeks start on (0 = Monday); the week runs 7 days from there. */
  first?: number;
  /** Days already trained this week; they stay put. */
  doneIds: Set<string>;
  onApply: (next: Schedule, message: string) => void;
  onShorter?: () => void;
  /** Which choice is picked when it opens. */
  startWith?: Choice;
}) {
  // Worked out in days from the week's first day (0–6), so a Friday-to-Thursday week reads Fri … Thu, and
  // turned back into weekdays when applied.
  const L = weekOrder(first).map((wd) => WEEKDAYS[wd]);
  const schedule = useMemo<Schedule>(() => Object.fromEntries(Object.entries(scheduleWd).map(([k, v]) => [k, v === "skip" ? v : dayInWeek(first, v)])), [scheduleWd, first]);
  const toWeekdays = (s: Schedule): Schedule => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "skip" ? v : (first + v) % 7]));
  const today = dayInWeek(first, todayWd);
  const day = days.find((d) => d.id === dayId) ?? null;
  const at = day ? schedule[day.id] : undefined;
  // A day earlier this week that wasn't trained: do it today or later, or skip it.
  const missed = typeof at === "number" && at < today;
  const from = typeof at === "number" ? (missed ? at : Math.max(today, at)) : today;
  const isToday = !missed && from === today;
  const name = day ? short(day.dayName) : "This session";

  const [option, setOption] = useState<Choice>("tomorrow");
  const [to, setTo] = useState<number>(Math.min(6, from + 1));
  useEffect(() => {
    if (!open) return;
    setOption(startWith ?? (missed ? "today" : from < 6 ? "tomorrow" : "pick"));
    setTo(missed ? Math.min(6, today + 1) : Math.min(6, from + 1));
  }, [open, from, missed, today, startWith]);

  // Only sessions not yet trained move; done ones stay where they were.
  const movable = useMemo(() => {
    const out: Schedule = {};
    for (const [id, wd] of Object.entries(schedule)) if (!doneIds.has(id)) out[id] = wd;
    return out;
  }, [schedule, doneIds]);

  const after = useMemo<Schedule>(() => {
    if (!day) return schedule;
    const moved = option === "today"
      ? applyMove({ ...movable, [day.id]: from }, day.id, from, "pick", today)
      : applyMove({ ...movable, [day.id]: from }, day.id, from, option, to);
    return { ...schedule, ...moved };
  }, [day, schedule, movable, from, option, to]);

  if (!day) return null;

  const cellsFor = (s: Schedule) => L.map((_, w) => days.filter((d) => s[d.id] === w));
  const before = cellsFor(schedule);
  const afterCells = cellsFor(after);
  const changed = (d: RoutineDay) => schedule[d.id] !== after[d.id];

  const doubled = afterCells.findIndex((list) => list.length > 1);
  const pushedOff = option === "push" && days.some((d) => !doneIds.has(d.id) && typeof schedule[d.id] === "number" && (schedule[d.id] as number) >= from && schedule[d.id] === 6);
  const b2b = (() => {
    for (let w = 0; w < 6; w++) {
      const a = afterCells[w], b = afterCells[w + 1];
      if (a.length && b.length && (a.some(changed) || b.some(changed))) return `${short(a[0].dayName)} and ${short(b[0].dayName)} end up back to back (${L[w]}–${L[w + 1]}).`;
    }
    return null;
  })();
  const warning = doubled >= 0
    ? `Two sessions on ${L[doubled]}${pushedOff ? ` because the week runs out on ${L[6]}` : ""}. Fine if you have the time; otherwise pick a rest day.`
    : b2b;

  const nextName = (() => {
    const later = days.filter((d) => d.id !== day.id && !doneIds.has(d.id) && typeof schedule[d.id] === "number" && (schedule[d.id] as number) > from)
      .sort((a, b) => (schedule[a.id] as number) - (schedule[b.id] as number))[0];
    return later ? `${short(later.dayName)} on ${L[schedule[later.id] as number]}` : null;
  })();
  const laterNames = days.filter((d) => !doneIds.has(d.id) && typeof schedule[d.id] === "number" && (schedule[d.id] as number) >= from).map((d) => short(d.dayName));

  const opts: { id: Choice; title: string; text: string; disabled?: boolean }[] = missed ? [
    { id: "today", title: "Do it today", text: `${name} moves to today${before[today].length ? `, alongside ${short(before[today][0].dayName)}` : ""}.` },
    { id: "pick", title: "Pick another day", disabled: today >= 6, text: "Choose a day later this week." },
    { id: "skip", title: "Skip it", text: `Counts as missed this week.${nextName ? ` Next up is ${nextName} as planned.` : ""}` },
  ] : [
    { id: "tomorrow", title: "Move it to tomorrow", disabled: from >= 6, text: from >= 6 ? `${L[6]} is the last day of the week. Pick another day or skip it.` : `${name} moves to ${L[from + 1]}${before[from + 1].length ? `, alongside ${short(before[from + 1][0].dayName)}` : ", which is a rest day"}. The rest of the week stays.` },
    { id: "push", title: "Push the rest of the week back", disabled: from >= 6, text: `${laterNames.join(", ")} each move one day later.` },
    { id: "pick", title: "Pick another day", text: "Choose any day left this week." },
    { id: "skip", title: "Skip it", text: `Counts as missed this week.${nextName ? ` Next up is ${nextName} as planned.` : ""}` },
  ];

  const verb = { today: "Do it today", tomorrow: `Move to ${L[Math.min(6, from + 1)]}`, push: "Push the week back", pick: `Move to ${L[to]}`, skip: isToday ? "Skip today" : "Skip it" }[option];
  const message = { today: `${name} moved to today`, tomorrow: `${name} moved to ${L[Math.min(6, from + 1)]}`, push: "Rest of the week pushed back a day", pick: `${name} moved to ${L[to]}`, skip: `${name} skipped this week` }[option];

  const row = (label: string, cells: RoutineDay[][], mark: boolean) => (
    <>
      <span className="is-lab">{label}</span>
      {cells.map((list, w) => (
        <span
          key={w}
          className={cx("ip-mv-c", list.length > 0 && (list.every((d) => doneIds.has(d.id)) ? "is-done" : "is-s"), mark && list.some(changed) && "is-chg", w === today && "is-today")}
        >
          {list.map((d) => short(d.dayName)).join(" + ")}
        </span>
      ))}
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={`${L[from]} · ${name}`}
      title={missed ? `Missed ${L[from]}'s session?` : isToday ? "Can't train today?" : "Move this session"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <span className="ip-pl-grow" />
          <Button variant="primary" onClick={() => onApply(toWeekdays(after), message)}>{verb}</Button>
        </>
      }
    >
      <p className="ip-modal-lede">Only this week changes. Your plan stays as it is.</p>
      <div className="ip-mv-opts" role="radiogroup" aria-label="What to do with this session">
        {opts.map((o) => (
          <div key={o.id} className={cx("ip-mv-opt", o.disabled && "is-off")} aria-pressed={option === o.id}>
            <button type="button" role="radio" aria-checked={option === o.id} disabled={o.disabled} onClick={() => setOption(o.id)}>
              <span className="ip-pl-radio" />
              <span><b>{o.title}</b><span>{o.text}</span></span>
            </button>
            {o.id === "pick" && option === "pick" && (
              <div className="ip-pl-daypick" role="group" aria-label="Move to">
                {L.map((w, i) => {
                  const off = i < today || i === from || (missed && i === today);
                  const there = before[i].filter((d) => d.id !== day.id);
                  return (
                    <button key={w} type="button" disabled={off} aria-pressed={to === i} onClick={() => setTo(i)}>
                      {w}<small>{i < today ? "Past" : i === from ? (isToday ? "Today" : "Now") : missed && i === today ? "Today" : there.length ? short(there[0].dayName) : "Rest"}</small>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="ip-pl-field">
        <span className="ip-select-label">This week, before and after</span>
        <div className="ip-mv-ba">
          <span />
          {L.map((w) => <span key={w} className="is-hd">{w}</span>)}
          {row("Before", before, false)}
          {row("After", afterCells, true)}
        </div>
      </div>

      {warning && <div className="ip-pl-warnline"><AlertTriangle /><span>{warning}</span></div>}

      {isToday && onShorter && option !== "skip" && (
        <p className="ip-pl-hint" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <Timer style={{ width: 16, height: 16 }} aria-hidden />
          Only have 30 minutes?
          <button type="button" className="ip-pl-linkbtn" onClick={onShorter}>Do a shorter {name} today instead</button>
        </p>
      )}
    </Modal>
  );
}
