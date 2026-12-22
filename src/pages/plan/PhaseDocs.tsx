/* Phases on the Plan pages. PhaseTimeline: the Routine step's 12 weeks on desktop, one bar of weeks with each phase's
 * name over its weeks. PhaseDocs and PhaseBar: the Calendar step's Phases pop-up, a 12-week bar and a small white card
 * per phase saying how hard it should feel and what it is for. */
import type { QuarterPlanConfig } from "../../types";
import { phaseClass } from "../../planning/phases";
import { TermText, cx } from "../../components/ui";

type Phase = QuarterPlanConfig["phases"][number];
const nameOf = (ph: Phase) => ph.name.replace(/^Phase \d+\s*·\s*/, "");
const weeksOf = (ph: Phase) => `Weeks ${ph.startWeek}${ph.endWeek > ph.startWeek ? `–${ph.endWeek}` : ""}`;

export function PhaseDocs({ phases, currentWeek, selected, onPick, detail, wrap }: {
  phases: Phase[];
  currentWeek: number;
  /** The phase being shown, outlined. */
  selected?: string;
  /** Makes each card a button that picks its phase. */
  onPick?: (id: string) => void;
  /** Adds how hard it should feel and what the phase is for. */
  detail?: boolean;
  /** Cards wrap onto new rows instead of scrolling sideways. */
  wrap?: boolean;
}) {
  return (
    <div className={cx("ip-pl-docs", wrap && "is-wrap")} role={onPick ? "tablist" : undefined} aria-label="Phases">
      {phases.map((ph, n) => {
        const now = currentWeek >= ph.startWeek && currentWeek <= ph.endWeek;
        const light = ph.setsDelta < 0;
        const body = (
          <>
            <span className="ip-pl-doc-top"><i className={phaseClass(n, light)} aria-hidden />{weeksOf(ph)}</span>
            <b>{nameOf(ph)}</b>
            {ph.splitName && <small>{ph.splitName}</small>}
            {detail && ph.intensityGuidance && <small className="ip-pl-doc-int"><TermText text={ph.intensityGuidance} /></small>}
            {detail && ph.focus && <p>{ph.focus}</p>}
            <span className="ip-pl-doc-foot">{now ? "You're here" : light ? "Lighter weeks" : `${ph.endWeek - ph.startWeek + 1} week${ph.endWeek > ph.startWeek ? "s" : ""}`}</span>
          </>
        );
        return onPick ? (
          <button key={ph.id} type="button" role="tab" aria-selected={ph.id === selected} className={cx("ip-pl-doc", now && "is-now")} onClick={(e) => { e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" }); onPick(ph.id); }}>
            {body}
          </button>
        ) : (
          <div key={ph.id} className={cx("ip-pl-doc", now && "is-now")}>{body}</div>
        );
      })}
    </div>
  );
}

/** The 12 weeks as one bar coloured by phase, this week marked. */
export function PhaseBar({ phases, currentWeek }: { phases: Phase[]; currentWeek: number }) {
  return (
    <>
      <div className="ip-pl-glance" aria-hidden>
        {Array.from({ length: 12 }, (_, w) => {
          const n = phases.findIndex((ph) => w + 1 >= ph.startWeek && w + 1 <= ph.endWeek);
          const ph = phases[n];
          return <span key={w} className={cx(ph ? phaseClass(n, ph.setsDelta < 0) : "ip-pl-phX", w + 1 === currentWeek && "is-now")} />;
        })}
      </div>
      <div className="ip-pl-glance-lbl" aria-hidden>{Array.from({ length: 12 }, (_, w) => <span key={w}>{w + 1}</span>)}</div>
    </>
  );
}

/** Desktop Routine: the 12 weeks as one bar, each phase's name and split over its weeks. A week picks that week (and
 *  its phase); a phase name picks the phase. Phases other than the one shown are faded. */
export function PhaseTimeline({ phases, currentWeek, week, phaseId, ownWeeks, onWeek, onPhase }: {
  phases: Phase[];
  currentWeek: number;
  week: number | null;
  phaseId: string;
  ownWeeks: number[];
  onWeek: (w: number) => void;
  onPhase: (id: string) => void;
}) {
  return (
    <section className="ip-pl-tl">
      <div className="ip-pl-tl-h">
        <span className="ip-label">Your 12 weeks{week ? ` · showing week ${week}` : ""}</span>
        <span className="ip-pl-hint">Click a phase to edit it, or a week to see that week's movements</span>
      </div>
      <div className="ip-pl-tl-bar">
        {phases.map((ph, n) => {
          const len = ph.endWeek - ph.startWeek + 1;
          const on = ph.id === phaseId;
          return (
            <div key={ph.id} className={cx("ip-pl-tl-seg", on && "is-on")} style={{ gridColumn: `span ${len}` }}>
              <button type="button" className="ip-pl-tl-name" aria-pressed={on} onClick={() => onPhase(ph.id)}>
                <b>{nameOf(ph)}</b><small>{[on && ph.splitName, weeksOf(ph).replace("Weeks ", "W")].filter(Boolean).join(" · ")}</small>
              </button>
              <div className="ip-pl-tl-weeks" style={{ gridTemplateColumns: `repeat(${len}, minmax(0, 1fr))` }}>
                {Array.from({ length: len }, (_, k) => {
                  const w = ph.startWeek + k;
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-label={`Week ${w}${ownWeeks.includes(w) ? ", its own version" : ""}${w === currentWeek ? ", this week" : ""}`}
                      aria-pressed={w === week}
                      className={cx(phaseClass(n, ph.setsDelta < 0), w === currentWeek && "is-now", ownWeeks.includes(w) && "is-own")}
                      onClick={() => onWeek(w)}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
