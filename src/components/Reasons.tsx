/* A list of reasons (lib/rationale.ts, lib/swapImpact.ts). Gym terms in them link to the glossary, and the ideas
 * behind them are listed as glossary terms underneath. Styles: ./Reasons.css. */
import type { Reason } from "../lib/rationale";
import { termsFor } from "../lib/rationale";
import { Term, TermText } from "./ui";

/** `terms={false}` leaves the glossary line out, when a card shows one line for several groups of reasons. */
export function ReasonList({ reasons, compact, terms = true }: { reasons: Reason[]; compact?: boolean; terms?: boolean }) {
  if (!reasons.length) return null;
  return (
    <div className="ip-reasons">
      <ul className={compact ? "is-compact" : undefined}>
        {reasons.map((r, i) => <li key={i}><TermText text={r.text} /></li>)}
      </ul>
      {terms && <TermLine reasons={reasons} />}
    </div>
  );
}

/** "More on this: Exercise order · Rest between sets", linking to the glossary. */
export function TermLine({ reasons }: { reasons: Reason[] }) {
  const ids = termsFor(reasons);
  if (!ids.length) return null;
  return (
    <p className="ip-reasons-terms">
      More on this:{" "}
      {ids.map((id, i) => <span key={id}>{i > 0 && " · "}<Term id={id} /></span>)}
    </p>
  );
}
