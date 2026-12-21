/* Training days: the last year as a grid of days, one column per week (Monday on top), shaded by the sets done that
 * day. Scrolls sideways on narrow screens and starts at today. Tapping a day shows what was done. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { LoggedWorkout } from "../../types";
import { isoDate } from "../../planning/weeks";

const WEEKS = 53;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Day = { date: string; sets: number; names: string[] };

/** 0 = rest, then 1–3 by completed sets that day. */
export const activityLevel = (sets: number) => (sets === 0 ? 0 : sets < 10 ? 1 : sets < 20 ? 2 : 3);

/** The grid's days, oldest first: 53 Monday-first weeks, ending with the week that holds `today`. */
export function activityDays(history: LoggedWorkout[], today = new Date()): Day[] {
  const byDate = new Map<string, Day>();
  for (const w of history) {
    const date = isoDate(new Date(w.date));
    const day = byDate.get(date) ?? { date, sets: 0, names: [] };
    day.sets += w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completed).length, 0);
    day.names.push(w.dayName);
    byDate.set(date, day);
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (WEEKS - 1) * 7);
  return Array.from({ length: WEEKS * 7 }, (_, i) => {
    const date = isoDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    return byDate.get(date) ?? { date, sets: 0, names: [] };
  });
}

/** Days trained so far this calendar year, and in how many different weeks. */
export function yearToDate(days: Day[], today = new Date()) {
  const year = String(today.getFullYear());
  const trained = days.map((d, i) => ({ ...d, week: Math.floor(i / 7) })).filter((d) => d.names.length && d.date.startsWith(year) && d.date <= isoDate(today));
  return { year, days: trained.length, weeks: new Set(trained.map((d) => d.week)).size };
}

const label = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export function ActivityGraph({ history }: { history: LoggedWorkout[] }) {
  const today = isoDate(new Date());
  const days = useMemo(() => activityDays(history), [history]);
  const ytd = yearToDate(days);
  const scroller = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<Day | null>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const months = Array.from({ length: WEEKS }, (_, w) => {
    const first = days[w * 7].date;
    const prev = w ? days[(w - 1) * 7].date : "";
    return !prev || first.slice(5, 7) !== prev.slice(5, 7) ? MONTHS[Number(first.slice(5, 7)) - 1] : "";
  });

  return (
    <section className="ip-progress-card ip-activity" aria-label="Training days">
      <header>
        <h2>Training days</h2>
        <p>{ytd.days} {ytd.days === 1 ? "day" : "days"} trained in {ytd.year} · {ytd.weeks} {ytd.weeks === 1 ? "week" : "weeks"} with training</p>
      </header>
      <div className="ip-activity-scroll" ref={scroller}>
        <div className="ip-activity-grid" style={{ ["--weeks" as string]: WEEKS }} aria-hidden="true"
          onClick={(e) => {
            const date = (e.target as HTMLElement).dataset.date;
            const day = date && date <= today ? days.find((d) => d.date === date) : undefined;
            setPicked(day && day.date !== picked?.date ? day : null);
          }}>
          {months.map((m, w) => <span key={`m${w}`} className="ip-activity-month" style={{ gridColumn: w + 2 }}>{m}</span>)}
          {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => <span key={`d${i}`} className="ip-activity-wd" style={{ gridRow: i + 2 }}>{d}</span>)}
          {days.map((d, i) => (
            <span key={d.date} data-date={d.date} title={d.date > today ? undefined : `${label(d.date)}${d.names.length ? `: ${d.names.join(", ")} · ${d.sets} sets` : ": rest"}`}
              className={`ip-activity-cell lv${activityLevel(d.sets) || (d.names.length ? 1 : 0)}${d.date === today ? " is-today" : ""}${d.date > today ? " is-future" : ""}${d.date === picked?.date ? " is-picked" : ""}`}
              style={{ gridColumn: Math.floor(i / 7) + 2, gridRow: (i % 7) + 2 }} />
          ))}
        </div>
      </div>
      <footer className="ip-activity-foot">
        <span role="status">
          {picked ? <><b>{label(picked.date)}</b> {picked.names.length ? `${picked.names.join(", ")} · ${picked.sets} sets` : "Rest day"}</> : "Tap a day to see what you did."}
        </span>
        <span className="ip-activity-key" aria-hidden="true">Less {[0, 1, 2, 3].map((l) => <i key={l} className={`ip-activity-cell lv${l}`} />)} More</span>
      </footer>
    </section>
  );
}
