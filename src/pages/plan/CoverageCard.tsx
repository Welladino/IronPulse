/* Routine step, below the day (no header card): how much each muscle gets in the week shown, counting every track, with gaps against the
 * Profile's muscle focus and muscles worked hard on back-to-back days (planning/coverage.ts). */
import type { ExerciseDBItem, RoutineDay, UserProfile } from "../../types";
import { targetsFor, targetReasons, muscleTarget, backToBack, clashText, coverageGaps, effectiveSets, focusOf, priorityMuscles, weeklyLoad } from "../../planning/coverage";
import { MUSCLES, STABILITY_MUSCLES, type Muscle } from "../../catalogue/muscles";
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
  if (!exerciseMap.size || !days.some((d) => d.exercises.length)) return null;
  const f = focusOf(profile);
  const prio = new Set(priorityMuscles(f));
  const placed = days.map((d) => ({ ...d, weekday: weekdayOf[d.id] ?? d.weekday }));
  const phase = profile.quarterPlan.phases.find((ph) => (week ?? profile.quarterPlan.currentWeek) >= ph.startWeek && (week ?? profile.quarterPlan.currentWeek) <= ph.endWeek);
  const targets = targetsFor(profile, phase);
  const why = targetReasons(profile, phase);
  const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const load = weeklyLoad(placed, exerciseMap, phase?.setsDelta);
  const gaps = coverageGaps(load, f, targets);
  const clashes = backToBack(placed, exerciseMap, phase?.setsDelta);
  const gapOf = new Map(gaps.map((g) => [g.muscle, g]));

  const want = (m: Muscle) => muscleTarget(m, f, targets);
  // Every muscle: priorities first, then those below target, then the rest.
  const rank = (id: Muscle) => (prio.has(id) ? 0 : gapOf.has(id) ? 1 : 2);
  const shown = [...MUSCLES].sort((a, b) => rank(a.id) - rank(b.id));

  return (
    <section className="ip-pl-covsec" aria-labelledby="ip-pl-cov-h">
      <div className="ip-pl-covsec-h">
        <div>
          <h3 id="ip-pl-cov-h">Muscles worked {week ? `in week ${week}` : "this week"}</h3>
          <p className="ip-pl-hint">Sets each muscle gets across all your sessions, against a weekly minimum.</p>
        </div>
        <div className="ip-pl-covsec-tags">
          {gaps.length ? <Tag tone="tired" dot>{gaps.length} below target</Tag> : <Tag tone="ready" dot>Every target met</Tag>}
          {clashes.length > 0 && <Tag tone="recover" dot>{clashes.length} back-to-back</Tag>}
        </div>
      </div>
      {targets.main > 0 && (
        <p className="ip-pl-cov-target">
          <b>Weekly minimum:</b> {targets.main} sets for main muscles{prio.size ? `, ${targets.priority} for your priorities` : ""}.
          {why.length > 0 && ` Lower than usual because ${list(why)}.`} Going over is fine.
        </p>
      )}
      <ul className="ip-pl-cov-key" aria-label="How sets are counted">
        <li><i className="is-full" aria-hidden /><b>Main target</b> = 1 set</li>
        <li><i className="is-half" aria-hidden /><b>Helping</b> = ½ set</li>
        <li><i className="is-none" aria-hidden /><b>Steadying</b> = not counted, except for small stabilisers</li>
        <li className="is-note">Resistance work in every track counts. Cardio and stretches don't.</li>
      </ul>
      {clashes.length > 0 && (
        <Callout tone="caution">{clashes.map(clashText).join(". ")}. Muscles need a day or two between hard sessions.</Callout>
      )}
      {(
        <ul className="ip-pl-cov">
          {shown.map((m) => {
            const l = load[m.id];
            const have = effectiveSets(l);
            const target = want(m.id);
            const steadyCovered = f.stability && !prio.has(m.id) && STABILITY_MUSCLES.includes(m.id) && l.stability >= targets.stabilityBySteadying && target > 0;
            const stabiliser = f.stability && !prio.has(m.id) && STABILITY_MUSCLES.includes(m.id) && target > 0;
            const gap = gapOf.get(m.id);
            const pct = steadyCovered ? 100 : target ? Math.min(100, (have / target) * 100) : have ? 100 : 0;
            return (
              <li key={m.id} className={cx(gap && "is-gap")}>
                <span className="ip-pl-cov-name">
                  {m.label}
                  {prio.has(m.id) && <Tag size="sm" tone="volt">Priority</Tag>}
                </span>
                <span className="ip-pl-cov-n">{fmt(have)} sets{target ? <small> · min {target}</small> : null}</span>
                <span className="ip-pl-cov-bar" aria-hidden><i style={{ width: `${pct}%` }} /></span>
                <small className="ip-pl-cov-sub">{l.direct} main · {l.indirect} helping{l.stability ? ` · ${l.stability} steadying` : ""}</small>
                {stabiliser && <small className="ip-pl-cov-sub is-steady">{steadyCovered ? "Covered by steadying work" : `Steadying counts here: ${targets.stabilityBySteadying} steadying sets cover it`}</small>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
