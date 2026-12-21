/* Rebuild with AI: one day, one week, one month or the whole plan. */
import { useEffect, useState } from "react";
import { Wand2 } from "lucide-react";
import { RoutineDay } from "../../types";
import { Button, Modal, Select } from "../../components/ui";

type RebuildScope = "day" | "week" | "month" | "whole";
export type RebuildRequest = { scope: RebuildScope; dayIdx: number; week: number; month: number; keep: boolean; notes: string };

const SCOPES: { value: RebuildScope; label: string; hint: string }[] = [
  { value: "day", label: "One day", hint: "Swap out a single day's movements" },
  { value: "week", label: "One week", hint: "Give one week its own version" },
  { value: "month", label: "One month", hint: "Four weeks get their own version" },
  { value: "whole", label: "Whole plan", hint: "Start fresh: days, phases, everything" },
];
const MONTHS = [0, 1, 2];

export function RebuildModal({ open, onClose, days, dayIdx, currentWeek, onRun }: {
  open: boolean;
  onClose: () => void;
  days: RoutineDay[];
  dayIdx: number;
  currentWeek: number;
  onRun: (r: RebuildRequest) => void;
}) {
  const [req, setReq] = useState<RebuildRequest>({ scope: "whole", dayIdx, week: currentWeek, month: Math.floor((currentWeek - 1) / 4), keep: true, notes: "" });
  useEffect(() => {
    if (open) setReq((r) => ({ ...r, dayIdx, week: Math.max(r.week, currentWeek), month: Math.max(r.month, Math.floor((currentWeek - 1) / 4)) }));
  }, [open, dayIdx, currentWeek]);
  const set = (patch: Partial<RebuildRequest>) => setReq((r) => ({ ...r, ...patch }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      eyebrow="Plan"
      title="Rebuild with AI"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" icon={Wand2} onClick={() => onRun(req)}>Rebuild {SCOPES.find((s) => s.value === req.scope)?.label.toLowerCase()}</Button></>}
    >
      <p className="ip-modal-lede">The AI uses your profile, injuries and tracks as they are now. You can undo it straight after.</p>
      <div className="ip-modal-sec">
        <span className="ip-modal-h">What to rebuild</span>
        <div className="ip-opt-grid">
          {SCOPES.map((s) => (
            <button key={s.value} type="button" className="ip-opt" aria-pressed={req.scope === s.value} onClick={() => set({ scope: s.value })}>
              <span className="ip-set-radio" aria-hidden />
              <span className="ip-pick-main"><b>{s.label}</b><span>{s.hint}</span></span>
            </button>
          ))}
        </div>
      </div>
      {req.scope === "day" && (
        <Select block label="Which day" value={String(req.dayIdx)} options={days.map((d, i) => ({ value: String(i), label: `D${i + 1} · ${d.dayName}`, hint: d.focus }))} onChange={(v) => set({ dayIdx: Number(v) })} />
      )}
      {req.scope === "week" && (
        <Select
          block
          label="Which week"
          value={String(req.week)}
          options={Array.from({ length: 12 }, (_, i) => i + 1).map((w) => ({ value: String(w), label: `Week ${w}`, hint: w < currentWeek ? "Already done" : w === currentWeek ? "This week" : undefined, disabled: w < currentWeek }))}
          onChange={(v) => set({ week: Number(v) })}
        />
      )}
      {req.scope === "month" && (
        <Select
          block
          label="Which month"
          value={String(req.month)}
          options={MONTHS.map((m) => ({ value: String(m), label: `Weeks ${m * 4 + 1}–${m * 4 + 4}`, hint: m * 4 + 4 < currentWeek ? "Already done" : undefined, disabled: m * 4 + 4 < currentWeek }))}
          onChange={(v) => set({ month: Number(v) })}
        />
      )}
      <label className="ip-checkbox"><input name="rebuild-keep" type="checkbox" checked={req.keep} onChange={(e) => set({ keep: e.target.checked })} />Keep movements I added or swapped by hand</label>
      <label className="ip-field">
        <span>What should change? (optional)</span>
        <textarea name="rebuild-notes" className="ip-modal-input ip-pl-textarea" rows={3} value={req.notes} placeholder="e.g. More back work, nothing over 50 minutes" onChange={(e) => set({ notes: e.target.value })} />
      </label>
    </Modal>
  );
}
