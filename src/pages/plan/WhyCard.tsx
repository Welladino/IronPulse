/* Routine step card, "How we built your plan": the AI's own summary of the plan, then why the plan is built the way it
 * is (planning/rationale.ts). Folded by default. */
import { useState } from "react";
import { BookOpenText, ChevronDown } from "lucide-react";
import type { UserProfile } from "../../types";
import { planRationale } from "../../planning/rationale";
import { Button } from "../../components/ui";
import { ReasonList, TermLine } from "../../components/Reasons";
import { PlanCard } from "./parts";

export function WhyCard({ profile }: { profile: UserProfile }) {
  const [open, setOpen] = useState(false);
  const sections = planRationale(profile);
  const summary = profile.quarterPlan.summary?.trim();
  if (!sections.length && !summary) return null;
  const all = sections.flatMap((s) => s.reasons);
  const headings = [...(summary ? ["The AI's summary"] : []), ...sections.map((s) => s.heading)];
  return (
    <PlanCard
      icon={BookOpenText}
      title="How we built your plan"
      sub={headings.join(" · ")}
      aside={<Button size="sm" variant="primary" icon={ChevronDown} className={open ? "ip-why-open" : undefined} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"}</Button>}
    >
      {open ? (
        <>
          {summary && (
            <section className="ip-why-sec">
              <h4>The AI's summary</h4>
              <p className="ip-why-summary">{summary}</p>
            </section>
          )}
          {sections.map((s) => (
            <section key={s.heading} className="ip-why-sec">
              <h4>{s.heading}</h4>
              <ReasonList reasons={s.reasons} compact terms={false} />
            </section>
          ))}
          {sections.length > 0 && <p className="ip-pl-hint">{summary ? "The AI wrote the summary. The other reasons come from your plan's own settings, not from the AI." : "These reasons come from your plan's own settings, not from the AI."}</p>}
          <TermLine reasons={all} />
        </>
      ) : (
        <p className="ip-pl-hint">{summary ? "The AI's summary, and how your split, phases, weekly sets and tracks were chosen." : "How your split, phases, weekly sets and tracks were chosen."}</p>
      )}
    </PlanCard>
  );
}
