/* Routine step card, "How we built your plan": why the plan is built the way it is (planning/rationale.ts), folded by default. */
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
  if (!sections.length) return null;
  const all = sections.flatMap((s) => s.reasons);
  return (
    <PlanCard
      icon={BookOpenText}
      title="How we built your plan"
      sub={sections.map((s) => s.heading).join(" · ")}
      aside={<Button size="sm" variant="primary" icon={ChevronDown} className={open ? "ip-why-open" : undefined} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"}</Button>}
    >
      {open ? (
        <>
          {sections.map((s) => (
            <section key={s.heading} className="ip-why-sec">
              <h4>{s.heading}</h4>
              <ReasonList reasons={s.reasons} compact terms={false} />
            </section>
          ))}
          <p className="ip-pl-hint">These reasons come from your plan's own settings, not from the AI.</p>
          <TermLine reasons={all} />
        </>
      ) : (
        <p className="ip-pl-hint">How your split, phases, weekly sets and tracks were chosen.</p>
      )}
    </PlanCard>
  );
}
