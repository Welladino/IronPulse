/* Routine step, below the day (no header card): how much each muscle gets in the week shown, counting every track, with gaps against the
 * Profile's muscle focus and muscles worked hard on back-to-back days (planning/coverage.ts). */
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ExerciseDBItem, RoutineDay, UserProfile } from "../../types";
import { targetsFor, muscleTarget, backToBack, clashText, coverageGaps, effectiveSets, focusOf, priorityMuscles, weeklyLoad } from "../../planning/coverage";
import { MUSCLES, STABILITY_MUSCLES, muscleLabel, type Muscle } from "../../catalogue/muscles";
import { Callout, Tag } from "../../components/ui";
import { cx } from "../../components/ui/utils";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function CoverageCard({ profile, days, weekdayOf, exerciseMap, week }: {
  profile: UserProfile;
  days: RoutineDay[];
  weekdayOf: Record<string, number>;
  exerciseMap: Map<string, ExerciseDBItem>;
  week: number | null;
}) {
  const [all, setAll] = useState(false);
  if (!exerciseMap.size || !days.some((d) => d.exercises.length)) return null;
  const f = focusOf(profile);
  const prio = new Set(priorityMuscles(f));
  const placed = days.map((d) => ({ ...d, weekday: weekdayOf[d.id] ?? d.weekday }));
  const phase = profile.quarterPlan.phases.find((ph) => (week ?? profile.quarterPlan.currentWeek) >= ph.startWeek && (week ?? profile.quarterPlan.currentWeek) <= ph.endWeek);
  const targets = targetsFor(profile, phase);
  const load = weeklyLoad(placed, exerciseMap, phase?.setsDelta);
  const gaps = coverageGaps(load, f, targets);
  const clashes = backToBack(placed, exerciseMap, phase?.setsDelta);
  const gapOf = new Map(gaps.map((g) => [g.muscle, g]));

  const want = (m: Muscle) => muscleTarget(m, f, targets);
  const shown = MUSCLES.filter((m) => all || prio.has(m.id) || gapOf.has(m.id));

  return (
    <section className="ip-pl-covsec" aria-labelledby="ip-pl-cov-h">
      <div className="ip-pl-covsec-h">
        <div>
          <h3 id="ip-pl-cov-h">Muscles worked {week ? `in week ${week}` : "this week"}</h3>
          <p className="ip-pl-hint">Sets each muscle gets across all your sessions, against estimated weekly targets.</p>
        </div>
        <div className="ip-pl-covsec-tags">
          {gaps.length ? <Tag tone="tired" dot>{gaps.length} below target</Tag> : <Tag tone="ready" dot>Every target met</Tag>}
          {clashes.length > 0 && <Tag tone="recover" dot>{clashes.length} back-to-back</Tag>}
        </div>
      </div>
      {clashes.length > 0 && (
        <Callout tone="caution">{clashes.map(clashText).join(". ")}. Muscles need a day or two between hard sessions.</Callout>
      )}
      {shown.length === 0 ? (
        <p className="ip-pl-hint">All tracked targets are met. Show every muscle to see them.</p>
      ) : (
        <ul className="ip-pl-cov">
          {shown.map((m) => {
            const l = load[m.id];
            const have = effectiveSets(l);
            const target = want(m.id);
            const steadyCovered = f.stability && !prio.has(m.id) && STABILITY_MUSCLES.includes(m.id) && l.stability >= targets.stabilityBySteadying && target > 0;
            const gap = gapOf.get(m.id);
            const pct = steadyCovered ? 100 : target ? Math.min(100, (have / target) * 100) : have ? 100 : 0;
            return (
              <li key={m.id} className={cx(gap && "is-gap")}>
                <span className="ip-pl-cov-name">
                  {m.label}
                  {prio.has(m.id) && <Tag size="sm" tone="volt">Priority</Tag>}
                </span>
                <span className="ip-pl-cov-n">{fmt(have)}{target ? ` / ${target}` : ""} sets{steadyCovered && have < target ? " · steadying coverage met" : ""}</span>
                <span className="ip-pl-cov-bar" aria-hidden><i style={{ width: `${pct}%` }} /></span>
                <small className="ip-pl-cov-sub">{l.direct} direct · {l.indirect} helping{l.stability ? ` · ${l.stability} steadying` : ""}</small>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className="ip-pl-linkbtn ip-pl-cov-more" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? "Show only priorities and gaps" : "Show every muscle"} <ChevronDown style={{ transform: all ? "rotate(180deg)" : undefined }} />
      </button>
      <p className="ip-pl-hint">
        Sets where the muscle is the target count in full; sets where it helps count half. Steadying sets (holding a joint still) are shown but not counted, except for{" "}
        {STABILITY_MUSCLES.map(muscleLabel).join(", ").toLowerCase()}, where plenty of them counts as covered. Resistance work in every track counts. Cardio and stretches don't.
      </p>
    </section>
  );
}
