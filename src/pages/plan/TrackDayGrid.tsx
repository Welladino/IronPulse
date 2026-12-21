/* Tracks step, card 1: which weekday each track trains on. */
import { CalendarDays, Check, Dumbbell, Flame, HeartPulse } from "lucide-react";
import { TrainingTrack } from "../../types";
import { WEEKDAYS } from "../../planning/weeks";
import { hasOwnDays, trackDays, weeklySessions, withTrackDays } from "../../planning/schedule";
import { cx } from "../../components/ui/utils";
import { PlanCard } from "./parts";
import { ICON, KIND, iconClass } from "./trackParts";

/* ---------- Card 1: which days you train ---------- */

export function DayGrid({ tracks, setTracks }: { tracks: TrainingTrack[]; setTracks: (t: TrainingTrack[]) => void }) {
  const map = trackDays(tracks);
  const own = tracks.filter(hasOwnDays);
  const every = tracks.filter((t) => t.enabled && !hasOwnDays(t));
  const perDay = WEEKDAYS.map((_, i) => own.filter((t) => map[t.id].includes(i)).length);
  const total = perDay.filter(Boolean).length;

  const toggle = (t: TrainingTrack, day: number) => {
    const fixed = withTrackDays(tracks);
    setTracks(fixed.map((x) => {
      if (x.id !== t.id) return x;
      const days = x.days ?? [];
      const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
      return { ...x, days: next, daysPerWeek: Math.max(1, next.length) };
    }));
  };

  const strength = own.filter((t) => t.type === "Strength & Conditioning").flatMap((t) => map[t.id]);
  const backToBack = WEEKDAYS.map((d, i) => (strength.includes(i) && strength.includes(i + 1) ? `${d}–${WEEKDAYS[i + 1]}` : null)).filter(Boolean);
  const empty = own.filter((t) => map[t.id].length === 0);
  const rest = WEEKDAYS.filter((_, i) => !perDay[i]);
  // Days with more than one session, with the sessions in the order they're done.
  const sessions = weeklySessions(tracks);
  const shared = WEEKDAYS.flatMap((d, i) => (perDay[i] > 1 ? [`${d}: ${sessions.filter((s) => s.weekday === i).map((s) => s.track.name).join(", then ")}`] : []));

  return (
    <PlanCard
      icon={CalendarDays} title="Which days you train"
      sub={WEEKDAYS.filter((_, i) => perDay[i]).join(" · ") || "Choose your training days"}
    >
      {own.length === 0 ? (
        <p className="ip-pl-hint">Turn on a track with its own days, like Strength or Cardio, to pick days.</p>
      ) : (
        <>
          <div className="ip-pl-dgrid" role="grid" aria-label="Training days">
            <span />
            {WEEKDAYS.map((d) => <span key={d} className="ip-pl-dgrid-hd">{d}</span>)}
            {own.map((t) => {
              const Icon = ICON[t.type] ?? Dumbbell;
              const days = map[t.id];
              return (
                <div role="row" key={t.id} className="ip-track-week">
                  <span className="ip-pl-dgrid-lbl">
                    <span className={iconClass(t)}><Icon /></span>
                    <span>{t.name}<small>{days.length} day{days.length === 1 ? "" : "s"}</small></span>
                  </span>
                  {WEEKDAYS.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      className={cx("ip-pl-dcell", `is-${KIND[t.type]}`)}
                      aria-pressed={days.includes(i)}
                      aria-label={`${t.name} on ${d}`}
                      onClick={() => toggle(t, i)}
                    >
                      <Check />
                    </button>
                  ))}
                </div>
              );
            })}
            {every.map((t) => {
              const Icon = ICON[t.type] ?? HeartPulse;
              return (
                <div role="row" key={t.id} className="ip-track-week">
                  <span className="ip-pl-dgrid-lbl">
                    <span className={iconClass(t)}><Icon /></span>
                    <span>{t.name}<small>{t.addonWhen === "finisher" ? "finisher" : "warm-up"}, follows your days</small></span>
                  </span>
                  {WEEKDAYS.map((d, i) => <span key={d} className={cx("ip-pl-dauto", perDay[i] > 0 && "is-on")} aria-hidden />)}
                </div>
              );
            })}
          </div>
          <div className="ip-pl-dsum" aria-hidden>
            <span />
            {perDay.map((n, i) => <span key={i} className={cx(n > 1 && "is-two", n === 1 && "is-train")}>{n === 0 ? "Rest" : n > 1 ? `${n} sessions` : "Train"}</span>)}
          </div>
        </>
      )}
      {empty.length > 0 && (
        <div className="ip-pl-warnline"><Flame /><span>{empty.map((t) => t.name).join(" and ")} {empty.length === 1 ? "has" : "have"} no days yet. Tap a square to add one.</span></div>
      )}
      {own.length > 0 && empty.length === 0 && (backToBack.length > 0 ? (
        <div className="ip-pl-warnline"><Flame /><span>Strength on back-to-back days ({backToBack.join(", ")}). That's fine; the AI won't train the same muscles two days running.</span></div>
      ) : (
        <div className="ip-pl-warnline is-ok"><Check /><span>{total} training day{total === 1 ? "" : "s"}, rest on {rest.length ? rest.join(", ") : "no days"}.{every.length ? ` ${every.map((t) => t.name).join(" and ")} added to every session.` : ""}</span></div>
      ))}
      {shared.length > 0 && (
        <p className="ip-pl-hint">Each track gets its own session on a shared day, done one after the other. {shared.join(". ")}.</p>
      )}
    </PlanCard>
  );
}
