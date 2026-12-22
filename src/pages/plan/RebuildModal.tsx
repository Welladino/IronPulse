/* Rebuild with AI: one day, one week, one month, from your next session on, or the whole plan. With `dayOnly` it is the
 * smaller pop-up behind a day's "Rebuild this day" button: that day, a few quick picks and the notes box. */
import { useEffect, useState } from "react";
import { Wand2 } from "lucide-react";
import { RoutineDay } from "../../types";
import { Button, Modal, Select, TEXT_MAX, TextField } from "../../components/ui";

type RebuildScope = "day" | "week" | "month" | "next" | "whole";
export type RebuildRequest = { scope: RebuildScope; dayIdx: number; week: number; month: number; keep: boolean; notes: string };

const SCOPES: { value: RebuildScope; label: string; hint: string }[] = [
  { value: "day", label: "One day", hint: "Swap out a single day's movements" },
  { value: "week", label: "One week", hint: "Give one week its own version" },
  { value: "month", label: "One month", hint: "Four weeks get their own version" },
  { value: "next", label: "From your next session on", hint: "Done sessions stay as they were; the rest of the plan is rebuilt" },
  { value: "whole", label: "Whole plan", hint: "Start fresh: days, phases, everything" },
];
const MONTHS = [0, 1, 2];

/** Quick picks for one day: tapping one adds its line to the notes, tapping again takes it out. */
const DAY_PICKS = [
  { label: "Shorter", text: "Make it shorter, about 40 minutes." },
  { label: "Different movements", text: "Use different movements from the ones in it now." },
  { label: "Easier", text: "Make it easier: fewer sets and a lower effort." },
  { label: "Easier on my injury", text: "Go easy on my injured area: nothing that loads it.", injury: true },
  { label: "No gym", text: "I won't be at the gym: bodyweight and bands only." },
];

export function RebuildModal({ open, onClose, days, dayIdx, currentWeek, onRun, dayOnly, scope, injured }: {
  open: boolean;
  onClose: () => void;
  days: RoutineDay[];
  dayIdx: number;
  currentWeek: number;
  onRun: (r: RebuildRequest) => void;
  /** Just this day: no choice of what to rebuild. */
  dayOnly?: boolean;
  /** What's picked when it opens, e.g. "next" from the out-of-date banner. */
  scope?: RebuildScope;
  /** Has an active injury: offers the "Easier on my injury" pick. */
  injured?: boolean;
}) {
  const [req, setReq] = useState<RebuildRequest>({ scope: "whole", dayIdx, week: currentWeek, month: Math.floor((currentWeek - 1) / 4), keep: true, notes: "" });
  useEffect(() => {
    if (open) setReq((r) => ({ ...r, scope: dayOnly ? "day" : scope ?? (r.scope === "day" ? "whole" : r.scope), notes: dayOnly ? "" : r.notes, dayIdx, week: Math.max(r.week, currentWeek), month: Math.max(r.month, Math.floor((currentWeek - 1) / 4)) }));
  }, [open, dayIdx, currentWeek, dayOnly, scope]);
  const day = days[req.dayIdx];
  const togglePick = (text: string) => set({ notes: req.notes.includes(text) ? req.notes.replace(text, "").replace(/\s{2,}/g, " ").trim() : `${req.notes.trim()} ${text}`.trim().slice(0, TEXT_MAX) });
  const set = (patch: Partial<RebuildRequest>) => setReq((r) => ({ ...r, ...patch }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      className={dayOnly ? undefined : "ip-rebuild-modal"}
      eyebrow={dayOnly ? "Rebuild with AI" : "Plan"}
      title={dayOnly ? `D${req.dayIdx + 1} · ${day?.dayName.replace(/^Day \d+:?\s*/, "") || "Day"}` : "Rebuild with AI"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" icon={Wand2} onClick={() => onRun(req)}>{dayOnly ? "Rebuild this day" : req.scope === "next" ? "Rebuild from next session" : `Rebuild ${SCOPES.find((s) => s.value === req.scope)?.label.toLowerCase()}`}</Button></>}
    >
      <p className="ip-modal-lede">{dayOnly ? "The AI builds this day again with your profile, injuries and tracks as they are now. Tell it what to change, or leave it empty for a fresh take. You can undo it straight after." : "The AI uses your profile, injuries and tracks as they are now. You can undo it straight after."}</p>
      {!dayOnly && <div className="ip-modal-sec">
        <span className="ip-modal-h">What to rebuild</span>
        <div className="ip-opt-grid">
          {SCOPES.map((s) => (
            <button key={s.value} type="button" className="ip-opt" aria-pressed={req.scope === s.value} onClick={() => set({ scope: s.value })}>
              <span className="ip-set-radio" aria-hidden />
              <span className="ip-pick-main"><b>{s.label}</b><span>{s.hint}</span></span>
            </button>
          ))}
        </div>
      </div>}
      {req.scope === "next" && (
        <p className="ip-pl-hint">Weeks you've finished and sessions you've logged this week stay as they were. Your current phase and every phase after it are built again, for example after a new injury.</p>
      )}
      {req.scope === "day" && !dayOnly && (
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
      {dayOnly && (
        <div className="ip-pl-examples" role="group" aria-label="Quick picks">
          {DAY_PICKS.filter((x) => !("injury" in x) || injured).map((x) => <button key={x.label} type="button" aria-pressed={req.notes.includes(x.text) ? "true" : "false"} onClick={() => togglePick(x.text)}>{x.label}</button>)}
        </div>
      )}
      <TextField multiline label="What should change? (optional)" name="rebuild-notes" value={req.notes} placeholder="e.g. More back work, nothing over 50 minutes" onChange={(v) => set({ notes: v })} />
    </Modal>
  );
}
