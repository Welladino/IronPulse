/* "Can't train today?": move a day within this week, swap it with another day, push the week back, or skip it.
 * The logic is in planning/weekChange.ts. Styles: ../plan/Plan.css (.ip-mv-*). */
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Timer } from "lucide-react";
import { RoutineDay } from "../../types";
import { WEEKDAYS, dayInWeek, shortDayName, weekOrder } from "../../planning/weeks";
import { WeekAction, WeekSchedule, changeWeek, checkWeek, dayGroup, pushedOff } from "../../planning/weekChange";
import { Button, Modal } from "../../components/ui";
import { cx } from "../../components/ui/utils";

/** "Strength & Conditioning — Push Strength" → the part after the track; "Stretching — Chest" keeps "Stretching". */
const trackOf = (name: string) => {
  const plain = name.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "").replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*·\s*/i, "").trim();
  const parts = plain.split(/\s+[—–]\s+/);
  return parts.length > 1 ? parts[0] : plain;
};

export function MoveSessionModal({ open, onClose, days, schedule: scheduleWd, dayId, today: todayWd, first = 0, doneIds, hardMuscles, onApply, onShorter }: {
  open: boolean;
  onClose: () => void;
  /** This week's days and where each lands. */
  days: RoutineDay[];
  schedule: WeekSchedule;
  dayId: string | null;
  /** Today, 0 = Monday … 6 = Sunday. */
  today: number;
  /** The weekday the plan's weeks start on (0 = Monday); the week runs 7 days from there. */
  first?: number;
  /** Days already trained this week; they stay put. */
  doneIds: Set<string>;
  /** The big muscles a day trains hard (planning/weekChange.ts hardMuscles), for the recovery check. */
  hardMuscles: (day: RoutineDay) => string[];
  onApply: (next: WeekSchedule, message: string) => void;
  onShorter?: () => void;
}) {
  // Worked out in days from the week's first day (0–6), so a Friday-to-Thursday week reads Fri … Thu, and
  // turned back into weekdays when applied.
  const L = weekOrder(first).map((wd) => WEEKDAYS[wd]);
  const schedule = useMemo<WeekSchedule>(() => Object.fromEntries(Object.entries(scheduleWd).map(([k, v]) => [k, v === "skip" ? v : dayInWeek(first, v)])), [scheduleWd, first]);
  const toWeekdays = (s: WeekSchedule): WeekSchedule => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "skip" ? v : (first + v) % 7]));
  const today = dayInWeek(first, todayWd);
  const day = days.find((d) => d.id === dayId) ?? null;
  const at = day ? schedule[day.id] : undefined;
  const from = typeof at === "number" ? at : today;
  // A day earlier this week that wasn't trained: do it today or later, or skip it.
  const missed = from < today;
  const isToday = from === today;
  const byId = useMemo(() => new Map(days.map((d) => [d.id, d])), [days]);
  const muscles = useMemo(() => {
    const cache = new Map<string, string[]>();
    return (id: string) => {
      if (!cache.has(id)) { const d = byId.get(id); cache.set(id, d ? hardMuscles(d) : []); }
      return cache.get(id)!;
    };
  }, [byId, hardMuscles]);

  // Days a move or swap can go to: today or later, not this day. A swap can't take a day that's already trained.
  const canMoveTo = (p: number) => p >= today && p !== from;
  const canSwapWith = (p: number) => canMoveTo(p) && !Object.keys(schedule).some((id) => schedule[id] === p && doneIds.has(id));
  const firstTarget = (ok: (p: number) => boolean) => [missed ? today : from + 1, ...Array.from({ length: 7 }, (_, i) => i)].find((p) => p >= 0 && p < 7 && ok(p));

  const [action, setAction] = useState<WeekAction>("move");
  const [to, setTo] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    const t = firstTarget(canMoveTo);
    setAction(t === undefined ? "skip" : "move");
    setTo(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dayId]);

  const pickAction = (a: WeekAction) => {
    setAction(a);
    if (a === "move" && (to === undefined || !canMoveTo(to))) setTo(firstTarget(canMoveTo));
    if (a === "swap" && (to === undefined || !canSwapWith(to))) setTo(firstTarget(canSwapWith));
  };

  const after = useMemo(() => changeWeek(schedule, doneIds, from, action, to), [schedule, doneIds, from, action, to]);
  if (!day) return null;

  const group = dayGroup(schedule, doneIds, from);
  const ordered = (ids: string[]) => [...ids].sort((a, b) => muscles(b).length - muscles(a).length);
  const mainId = ordered(group)[0] ?? day.id;
  const name = shortDayName(byId.get(mainId)?.dayName ?? day.dayName);
  const extras = ordered(group).slice(1).map((id) => trackOf(byId.get(id)!.dayName));
  const nameOf = (id: string) => shortDayName(byId.get(id)?.dayName ?? "");
  const check = checkWeek(schedule, after, muscles, nameOf, L);

  const anyMove = firstTarget(canMoveTo) !== undefined;
  const anySwap = firstTarget(canSwapWith) !== undefined;
  const actions: { id: WeekAction; title: string; text: string; disabled?: boolean }[] = [
    { id: "move", title: missed ? "Do it later" : "Move it", text: "Tap a day", disabled: !anyMove },
    { id: "swap", title: "Swap days", text: "Trade with another day", disabled: !anySwap },
    { id: "push", title: "Push week back", text: "Everything after moves a day", disabled: from >= 6 || missed },
    { id: "skip", title: "Skip it", text: "Counts as missed" },
  ];
  const picking = action === "move" || action === "swap";
  const target = to !== undefined ? L[to] : "";
  const verb = {
    move: to === today && missed ? "Do it today" : `Move to ${target}`,
    swap: `Swap ${L[from]} and ${target}`,
    push: "Push the week back",
    skip: isToday ? "Skip today" : "Skip it",
  }[action];
  const swapName = to !== undefined ? ordered(dayGroup(schedule, doneIds, to)).map(nameOf)[0] : undefined;
  // A push skips what was on the last day: say which.
  const dropped = action === "push" ? pushedOff(schedule, after) : [];
  const droppedNames = [...new Set(dropped.map(nameOf))].join(" and ");
  const message = {
    move: `${name} moved to ${to === today ? "today" : target}`,
    swap: swapName ? `${name} and ${swapName} swapped` : `${name} moved to ${target}`,
    push: dropped.length ? `Rest of the week pushed back a day; ${L[6]}'s ${droppedNames} skipped` : "Rest of the week pushed back a day",
    skip: `${name} skipped this week`,
  }[action];
  const ready = !picking || (to !== undefined && (action === "move" ? canMoveTo(to) : canSwapWith(to)));

  /** One day of the week: its sessions, today/done/past, and in the "after" strip where moved sessions came from. */
  const tile = (p: number, s: WeekSchedule, mode: "pick" | "after") => {
    const ids = ordered(Object.keys(s).filter((id) => s[id] === p));
    const done = ids.length > 0 && ids.every((id) => doneIds.has(id));
    const moved = mode === "after" ? ids.filter((id) => s[id] !== schedule[id]) : [];
    const pickable = mode === "pick" && (action === "move" ? canMoveTo(p) : canSwapWith(p));
    const state = p === today ? "Today" : done ? "Done" : p < today ? "Past" : null;
    const body = (
      <>
        <span className="ip-mv-wd">{L[p]}{state && <em className={cx(p === today && "is-today")}>{state}</em>}</span>
        <span className="ip-mv-main">
          {ids.length === 0 ? <b className="is-rest">Rest</b> : (
            <>
              <b>{nameOf(ids[0])}</b>
              {ids.slice(1).map((id) => <span key={id} className="ip-mv-chip">+ {muscles(id).length ? nameOf(id) : trackOf(byId.get(id)!.dayName)}</span>)}
            </>
          )}
          {moved.length > 0 && <span className="ip-mv-was">was {[...new Set(moved.map((id) => schedule[id] === "skip" ? "skipped" : L[schedule[id] as number]))].join(", ")}</span>}
        </span>
      </>
    );
    const cls = cx("ip-mv-t", ids.length === 0 && "is-rest", p < today && !done && "is-past", done && "is-done", p === today && "is-now",
      mode === "pick" && p === from && "is-src", mode === "pick" && p === to && "is-target", moved.length > 0 && "is-chg");
    return mode === "pick"
      ? <button key={p} type="button" className={cls} disabled={!pickable} aria-pressed={p === to} onClick={() => setTo(p)}>{body}</button>
      : <div key={p} className={cls}>{body}</div>;
  };
  const days7 = Array.from({ length: 7 }, (_, p) => p);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={`${L[from]} · ${name}${extras.length ? ` + ${extras.join(", ")}` : ""}`}
      title={missed ? `Missed ${L[from]}'s session?` : isToday ? "Can't train today?" : `Move ${L[from]}'s session`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <span className="ip-pl-grow" />
          <Button variant="primary" disabled={!ready} onClick={() => onApply(toWeekdays(after), message)}>{verb}</Button>
        </>
      }
    >
      <p className="ip-modal-lede">Only this week changes. Your plan stays as it is.</p>
      <div className="ip-mv-acts" role="radiogroup" aria-label="What to do with this session">
        {actions.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={action === a.id} disabled={a.disabled} className="ip-mv-act" onClick={() => pickAction(a.id)}>
            <b>{a.title}</b><span>{a.text}</span>
          </button>
        ))}
      </div>

      {picking && (
        <div className="ip-pl-field">
          <span className="ip-select-label">{action === "swap" ? `Swap ${L[from]} with…` : "Move it to…"}</span>
          <div className="ip-mv-strip" role="group" aria-label={action === "swap" ? "Swap with" : "Move to"}>{days7.map((p) => tile(p, schedule, "pick"))}</div>
        </div>
      )}

      <div className="ip-pl-field">
        <span className="ip-select-label">Your week after this</span>
        <div className="ip-mv-strip">{days7.map((p) => tile(p, after, "after"))}</div>
      </div>

      {dropped.length > 0 && (
        <p className="ip-pl-hint">{L[6]}'s {droppedNames} {dropped.length > 1 ? "have" : "has"} no day left this week, so {dropped.length > 1 ? "they're" : "it's"} skipped.</p>
      )}

      {action !== "skip" && ready && (
        <div className={cx("ip-mv-check", check.ok ? "is-ok" : "is-warn")} role="status">
          {check.ok ? <CheckCircle2 aria-hidden /> : <AlertTriangle aria-hidden />}
          <span>{check.text}</span>
        </div>
      )}

      {isToday && onShorter && action !== "skip" && (
        <p className="ip-pl-hint" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <Timer style={{ width: 16, height: 16 }} aria-hidden />
          Only have 30 minutes?
          <button type="button" className="ip-pl-linkbtn" onClick={onShorter}>Do a shorter {name} today instead</button>
        </p>
      )}
    </Modal>
  );
}
