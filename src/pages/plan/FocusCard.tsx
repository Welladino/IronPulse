/* Profile step card: which muscles get extra work (planning/coverage.ts). Stability work follows the "Stabiliser work" goal. */
import { Check, Crosshair } from "lucide-react";
import type { MuscleEmphasis, UserProfile } from "../../types";
import { DEFAULT_FOCUS, focusOf, focusSummary } from "../../planning/coverage";
import { MUSCLES, STABILITY_MUSCLES, type Muscle, type MuscleRegion } from "../../catalogue/muscles";
import { SegmentedControl, cx } from "../../components/ui";
import { PlanCard } from "./parts";

const EMPHASIS: { value: MuscleEmphasis; label: string }[] = [
  { value: "balanced", label: "Balanced" },
  { value: "upper", label: "Upper body" },
  { value: "lower", label: "Lower body" },
  { value: "custom", label: "Custom" },
];

const HINT: Record<MuscleEmphasis, string> = {
  balanced: "Every area gets about the same work. You can still pick a few muscles below for extra.",
  upper: "More sets for chest, back, shoulders and arms. Legs get enough to keep what you have.",
  lower: "More sets for glutes, quads, hamstrings and calves. Upper body gets enough to keep what you have.",
  custom: "Only the muscles you pick get extra work. Pick at least one.",
};

const REGIONS: { region: MuscleRegion; label: string }[] = [
  { region: "upper", label: "Upper body" },
  { region: "core", label: "Core" },
  { region: "lower", label: "Lower body" },
];

export function FocusCard({ profile, onUpdate }: { profile: UserProfile; onUpdate: (fn: (p: UserProfile) => UserProfile, affectsRoutine?: boolean) => void }) {
  const f = focusOf(profile);
  const set = (patch: Partial<typeof f>) => onUpdate((p) => ({ ...p, muscleFocus: { ...DEFAULT_FOCUS, ...focusOf(p), ...patch } }), true);
  const toggle = (m: Muscle) => set({ muscles: f.muscles.includes(m) ? f.muscles.filter((x) => x !== m) : [...f.muscles, m] });

  return (
    <PlanCard icon={Crosshair} title="Muscle focus" sub={focusSummary(f)}>
      <div className="ip-pl-field">
        <span className="ip-select-label">Where to put extra work</span>
        <SegmentedControl block label="Where to put extra work" value={f.emphasis} onChange={(v) => set({ emphasis: v })} options={EMPHASIS} />
        <span className="ip-pl-hint">{HINT[f.emphasis]}</span>
      </div>

      <div className="ip-pl-field">
        <span className="ip-select-label">Muscles to prioritise{f.emphasis === "custom" ? "" : " (optional)"}</span>
        {REGIONS.map(({ region, label }) => (
          <div key={region} className="ip-pl-focusrow">
            <span>{label}</span>
            <div className="ip-pl-mcards">
              {MUSCLES.filter((m) => m.region === region).map((m) => {
                const on = f.muscles.includes(m.id);
                const steady = STABILITY_MUSCLES.includes(m.id);
                return (
                  <button key={m.id} type="button" aria-pressed={on} className={cx("ip-pl-mcard", on && "is-on")} onClick={() => toggle(m.id)}>
                    <span className="ip-pl-mcard-text"><b>{m.label}</b>{steady && <small>Stabiliser</small>}</span>
                    <span className="ip-pl-mcard-check" aria-hidden>{on && <Check />}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <span className="ip-pl-hint">Stabilisers are small muscles that steady your joints and are easy to miss.</span>
        {f.emphasis === "custom" && f.muscles.length === 0 && <p className="ip-pl-hint is-warn">Pick at least one muscle, or choose Balanced.</p>}
      </div>

      <p className="ip-pl-hint">
        {f.stability
          ? "Stabiliser work is on: rotator cuff, glute medius, hip adductors and deep core get a little work each week. Turn it off in your goals."
          : "Add Stabiliser work to your goals to give the small muscles that steady your joints a little work each week."}
      </p>
    </PlanCard>
  );
}
