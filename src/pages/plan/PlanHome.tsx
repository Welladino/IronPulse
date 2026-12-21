import type React from "react";
import { TermText } from "../../components/ui";
import { ArrowLeft, ArrowUpRight, CalendarDays, Dumbbell, Layers, Lock, UserRound, ChartNoAxesCombined, History, Trophy, Watch } from "lucide-react";
import type { StepState } from "../../planning/steps";
import "./PlanHome.css";

export function PlanHero({ title, week, phase, phaseTerms, context, onBack, backLabel = "Your plan", children }: {
  title: string; week: number; phase: string; phaseTerms?: boolean; context: string; backLabel?: string; onBack?: () => void;
  /** Extra lines under the week and phase, e.g. the intensity on the Workout page. */
  children?: React.ReactNode;
}) {
  const phaseName = phase.replace(/^Phase \d+\s*·\s*/, "");
  return (
    <header className="ip-plan-hero">
      <div>
        <div className="ip-plan-context">
          {onBack && <button type="button" onClick={onBack}><ArrowLeft size={14} /> {backLabel}</button>}
          <span className="ip-label">{context}</span>
        </div>
        <h1>{title}</h1>
        <p>Week {week} of 12 · {phaseTerms ? <TermText text={phase} /> : phaseName}</p>
        {children && <div className="ip-plan-hero-more">{children}</div>}
      </div>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M60 10 A50 50 0 0 1 81 14.6" transform={`rotate(${i * 30} 60 60)`}
            fill="none" stroke={i < week ? "var(--week-filled)" : "var(--week-empty)"} strokeWidth="9" />
        ))}
        <text x="60" y="69" textAnchor="middle" fill="currentColor" fontSize="30" fontWeight="800">
          {week}<tspan fontSize="14" fill="currentColor" opacity=".78">/12</tspan>
        </text>
      </svg>
    </header>
  );
}

const icons = { you: UserRound, tracks: Layers, routine: Dumbbell, calendar: CalendarDays,
  trends: ChartNoAxesCombined, history: History, tests: Trophy, watch: Watch };
type TileId = keyof typeof icons;
const status = { locked: "Locked", next: "Next up", stale: "Out of date", done: "Done", open: "" };

export function PlanTile({ id, title, summary, state, onOpen }: {
  id: TileId; title: string; summary: string[]; state: StepState; onOpen: () => void;
}) {
  const Icon = icons[id];
  const Mark = state === "locked" ? Lock : ArrowUpRight;
  return (
    <button type="button" className={`ip-plan-tile is-${id}`} disabled={state === "locked"} onClick={onOpen}>
      <span className="ip-plan-tile-top">
        <Icon size={21} />
        {state !== "done" && <span className="ip-label">{status[state]}</span>}
        <Mark size={17} />
      </span>
      <TileArt id={id} />
      <span className="ip-plan-copy">
        <b>{title}</b>
        {summary.filter(Boolean).map((line, i) => <span key={i}>{line}</span>)}
      </span>
    </button>
  );
}

function TileArt({ id }: { id: TileId }) {
  return (
    <svg className="ip-plan-art" aria-hidden="true" viewBox="0 0 110 110" fill="currentColor">
      {id === "trends" && <g>
        {[28, 45, 38, 62, 82].map((height, i) => <rect key={i} x={7 + 20 * i} y={96 - height} width="14" height={height} rx="5" opacity={.3 + .17 * i} />)}
      </g>}
      {id === "history" && <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
        <circle cx="55" cy="55" r="44" opacity=".2" />
        <path d="M14 39A44 44 0 1 1 15 74M10 21L13 41L32 36M55 30V56L74 68" />
      </g>}
      {id === "tests" && <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M27 16H83V39C83 81 27 81 27 39Z" fill="currentColor" fillOpacity=".16" />
        <path d="M27 23H10Q10 52 31 52M83 23H100Q100 52 79 52M55 71V93M35 94H75M43 40L52 49L68 32" />
      </g>}
      {id === "watch" && <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M35 22L39 6H71L75 22M35 88L39 104H71L75 88" opacity=".5" />
        <rect x="22" y="21" width="66" height="68" rx="18" fill="currentColor" fillOpacity=".12" />
        <path d="M31 56H44L51 39L60 70L66 56H79" />
      </g>}
      {id === "you" && Array.from({ length: 6 }, (_, i) => (
        <g key={i} fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="56" cy="38" r={13 + i * 3.5} opacity={1 - i * .14} />
          <path d={`M${12 + i * 4} 94 Q56 ${28 + i * 7} ${100 - i * 4} 94`} opacity={.28 + i * .13} />
        </g>
      ))}
      {id === "tracks" && [43, 30, 17].map((r, i) => (
        <g key={r} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" transform="rotate(-90 55 55)">
          <circle cx="55" cy="55" r={r} opacity=".14" />
          <circle cx="55" cy="55" r={r} strokeDasharray={`${[219, 124, 51][i]} 300`} opacity={1 - i * .18} />
        </g>
      ))}
      {id === "routine" && <g transform="rotate(-35 55 55)">
        <rect x="4" y="51" width="102" height="8" rx="4" />
        {[0, 1, 2].map(i => [-1, 1].map(side => (
          <rect key={side} x={50 + side * (23 + 11 * i)} y={23 + i * 7} width="10" height={64 - i * 14} rx="3" opacity={1 - i * .23} />
        )))}
      </g>}
      {id === "calendar" && Array.from({ length: 25 }, (_, i) => (
        <rect key={i} x={7 + i % 5 * 20} y={16 + Math.floor(i / 5) * 17} width="15" height="12" rx="3" opacity={i % 5 % 2 === 0 && i < 19 ? 1 : .19} />
      ))}
    </svg>
  );
}
