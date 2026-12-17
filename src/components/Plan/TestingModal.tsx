/* Tracks step: the test days row summary and its pop-up, with the AI planning each test day. */
import { useState } from "react";
import { ClipboardCheck, Sparkles } from "lucide-react";
import { QuarterPlanConfig, TestingPlan, UserProfile } from "../../types";
import { Button, Modal, SegmentedControl, Tag, Term, useToast } from "../ui";
import { DEFAULT_TESTING, testById, testPlanFor, testWeeks, testWeeksFor } from "../../lib/testDay";
import { requestTestPlan, withTestPlan } from "../../lib/testPlan";
import { Switch } from "./parts";
import { type Update } from "./trackParts";

/** Test days in card 2: a row like a track, with the AI planning each day. */
export function testingSummary(qp: QuarterPlanConfig) {
  const t = qp.testing ?? DEFAULT_TESTING;
  if (!t.enabled) return "Off · short days to see what's changing, planned by the AI";
  const weeks = testWeeks(qp);
  return `Weeks ${weeks.join(", ")} · ${t.mode === "add" ? "on a spare day" : "instead of a session"} · ${weeks.map((w) => testPlanFor(qp, w).plan.focus).join(", ")}`;
}

export function TestingModal({ open, onClose, profile, onUpdate }: { open: boolean; onClose: () => void; profile: UserProfile; onUpdate: Update }) {
  const qp = profile.quarterPlan;
  const t = qp.testing ?? DEFAULT_TESTING;
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = (patch: Partial<TestingPlan>) =>
    onUpdate((p) => ({ ...p, quarterPlan: { ...p.quarterPlan, testing: { ...(p.quarterPlan.testing ?? DEFAULT_TESTING), ...patch } } }));
  const weeks = testWeeksFor(qp, t.when);
  const planned = weeks.some((w) => t.days?.[String(w)]);

  const plan = async () => {
    setBusy(true);
    try {
      const days = await requestTestPlan(profile, t.when);
      onUpdate((p) => withTestPlan(p, days));
      toast({ tone: "success", title: "Test days planned", body: `${Object.keys(days).length} test days, each with its own focus.` });
    } catch (err) {
      toast({ tone: "error", title: "Couldn't plan the test days", body: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Track"
      title="Test days"
      footer={
        <>
          {t.enabled && <Button icon={Sparkles} disabled={busy} onClick={plan}>{busy ? "Planning…" : planned ? "Plan again with AI" : "Plan with AI"}</Button>}
          <span className="ip-pl-grow" />
          <Button variant="primary" onClick={onClose}>Done</Button>
        </>
      }
    >
      <div className="ip-pl-modal-head">
        <span className="ip-pl-track-ic is-t"><ClipboardCheck /></span>
        <div className="ip-pl-grow"><b>{t.enabled ? "In your plan" : "Off"}</b><span>Short days where you record one result per test, to see what's changing.</span></div>
        <Switch on={t.enabled} label="Test days on" onChange={(v) => set({ enabled: v })} />
      </div>

      <div className="ip-pl-field">
        <span className="ip-select-label">When</span>
        <SegmentedControl<TestingPlan["when"]>
          block
          label="When test days happen"
          value={t.when}
          // Other weeks need a new plan, so the old one is dropped.
          onChange={(v) => set({ when: v, days: v === t.when ? t.days : undefined })}
          options={[{ value: "phase", label: "Start of each phase" }, { value: "monthly", label: "Every 4 weeks" }]}
        />
        <span className="ip-pl-hint">Weeks {weeks.join(", ")}.</span>
      </div>

      <div className="ip-pl-field">
        <span className="ip-select-label">Which day</span>
        <SegmentedControl<TestingPlan["mode"]>
          block
          label="Which day test days go on"
          value={t.mode}
          onChange={(v) => set({ mode: v })}
          options={[{ value: "add", label: "A spare day" }, { value: "replace", label: "Instead of a session" }]}
        />
        <span className="ip-pl-hint">{t.mode === "add" ? "The first day of that week you don't train." : "Takes the place of that week's first session."}</span>
      </div>

      <div className="ip-pl-preview">
        <b>What the AI will do with this</b>
        Plan each <Term id="test-day">test day</Term> around one focus, such as mobility, flexibility, strength or fitness, to suit your goals, gear and injuries.
        Each test comes back on a later test day, so you can see the change. It's planned again when you rebuild your routine.
      </div>

      {t.enabled && (
        <div className="ip-pl-field">
          <span className="ip-select-label">{planned ? "Your test days" : "Until the AI plans them"}</span>
          <div className="ip-pl-tplan">
            {weeks.map((w) => {
              const { plan: day, byAi } = testPlanFor({ ...qp, testing: t }, w);
              return (
                <div key={w} className="ip-pl-tplan-row">
                  <div className="ip-pl-tplan-h"><b>Week {w} · {day.focus}</b>{!byAi && <Tag size="sm">Default</Tag>}</div>
                  {day.why && <p>{day.why}</p>}
                  <small>{day.tests.map((id) => testById.get(id)?.name ?? id).join(" · ")}</small>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
