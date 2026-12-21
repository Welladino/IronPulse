/* Tracks step, card 3: how the 12 weeks progress (presets, your own phases, or described to the AI). */
import { useState } from "react";
import { ChartNoAxesCombined, Plus, Sparkles, X } from "lucide-react";
import { PhaseDraft, Progression, ProgressionMode, UserProfile } from "../../types";
import { MAX_PHASES, PROGRESSIONS, draftWeeks, phaseClass, progressionDrafts, progressionOf, strengthSplitsOf, syncPhases } from "../../planning/phases";
import { SPLIT_OPTIONS } from "../../planning/tracks";
import { requestProgression } from "../../planning/request";
import { Button, Select, Tag, useToast } from "../../components/ui";
import { PlanCard, Switch } from "./parts";
import { PhaseBar, Stepper, type Update } from "./trackParts";

const AI_EXAMPLES = [
  { label: "Travelling mid-quarter", text: "I'm travelling in weeks 4–5 with only a hotel gym. Build up to push / pull / legs by the end." },
  { label: "Keep it varied", text: "I get bored easily. Change the split every few weeks." },
  { label: "Peak for a test day", text: "I want to test my squat and bench in week 12." },
  { label: "Busy weeks", text: "Busy season in weeks 8–10, keep those sessions under 40 minutes." },
];

/* ---------- Card 3: how the 12 weeks progress ---------- */

export function ProgressCard({ profile, onUpdate }: { profile: UserProfile; onUpdate: Update }) {
  const qp = profile.quarterPlan;
  const prog = progressionOf(qp);
  const splits = strengthSplitsOf(qp.tracks ?? []);
  const split = splits[0];
  const toast = useToast();
  const [ask, setAsk] = useState(prog.aiPrompt ?? "");
  const [asking, setAsking] = useState(false);
  const [askErr, setAskErr] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<{ phases: PhaseDraft[]; summary: string } | null>(null);

  const setProg = (next: Progression, affects = true) =>
    onUpdate((p) => ({ ...p, quarterPlan: syncPhases({ ...p.quarterPlan, progression: next }) }), affects);

  const pick = (mode: ProgressionMode) => {
    if (mode === prog.mode) return;
    if (mode === "custom") setProg({ mode, phases: prog.phases?.length ? prog.phases : progressionDrafts(prog, splits) });
    else if (mode === "ai") setProg({ ...prog, mode, phases: prog.mode === "ai" ? prog.phases : undefined }, !!prog.phases?.length);
    else setProg({ mode });
  };

  const custom = prog.mode === "custom" ? prog.phases ?? [] : [];
  const setCustom = (phases: PhaseDraft[], affects = true) => setProg({ ...prog, mode: "custom", phases }, affects);
  const total = draftWeeks(custom);

  const runAsk = async () => {
    if (!ask.trim()) { setAskErr("Describe what you'd like first."); return; }
    setAsking(true); setAskErr(null);
    try {
      setAiDraft(await requestProgression(profile, ask.trim()));
    } catch (e) {
      setAskErr(e instanceof Error ? e.message : "The AI couldn't plan the weeks this time.");
    } finally {
      setAsking(false);
    }
  };
  const useAi = (edit: boolean) => {
    if (!aiDraft) return;
    setProg(edit ? { mode: "custom", phases: aiDraft.phases } : { mode: "ai", phases: aiDraft.phases, aiPrompt: ask.trim(), aiSummary: aiDraft.summary });
    setAiDraft(null);
    toast({ title: edit ? "Opened in Custom" : "Using the AI's plan", body: "Rebuild your routine to match.", tone: "success" });
  };

  // A phase picks from the splits chosen on the strength track; that is the one place to choose them.
  const splitOptions = (current: string) => {
    const base = splits.map((s) => ({ value: s, label: SPLIT_OPTIONS.find((o) => o.value === s)?.label ?? s }));
    return base.some((o) => o.value === current) ? base : [{ value: current, label: `${current} (not on your track)` }, ...base];
  };

  return (
    <PlanCard icon={ChartNoAxesCombined} title="Choose your 12 weeks progress" sub={`${qp.phases.length} phases · ${splits.join(", ")}`}>
      <div className="ip-pl-pgrid">
        {PROGRESSIONS.map((o) => {
          const on = prog.mode === o.mode;
          const drafts =
            o.mode === "custom" ? (prog.mode === "custom" ? custom : progressionDrafts(prog, splits))
            : o.mode === "ai" ? (prog.mode === "ai" ? prog.phases ?? [] : [])
            : progressionDrafts({ mode: o.mode }, splits);
          return (
            <button key={o.mode} type="button" className="ip-pl-rollopt" aria-pressed={on} onClick={() => pick(o.mode)}>
              <span className="ip-pl-rollopt-t"><span className="ip-pl-radio" /><b>{o.name}</b>{o.tag && <Tag tone="volt" size="sm">{o.tag}</Tag>}</span>
              <p>{o.text}</p>
              <PhaseBar drafts={drafts} empty={o.mode === "ai" ? "Describe it below" : undefined} />
            </button>
          );
        })}
      </div>

      {prog.mode === "custom" && (
        <div className="ip-pl-peditor">
          <div className="ip-pl-peditor-h">
            <span>Your phases</span>
            <span className={total === 12 ? "is-ok" : "is-bad"}>
              {total} of 12 weeks{total === 12 ? " ✓" : total < 12 ? ` · add ${12 - total}` : ` · remove ${total - 12}`}
            </span>
          </div>
          <div className="ip-pl-peditor-bar"><PhaseBar drafts={custom} /></div>
          {custom.map((ph, i) => {
            const set = (change: Partial<PhaseDraft>, affects = true) => setCustom(custom.map((x, j) => (j === i ? { ...x, ...change } : x)), affects);
            return (
              <div key={i} className="ip-pl-prow">
                <i className={phaseClass(i, ph.light)} />
                <input name="phase-name" value={ph.name} aria-label={`Phase ${i + 1} name`} onChange={(e) => set({ name: e.target.value }, false)} />
                <Stepper value={ph.weeks} label="Weeks" min={1} max={12} format={(v) => `${v} wk${v === 1 ? "" : "s"}`} onChange={(v) => set({ weeks: v })} />
                <Select<string> hideLabel block label={`Phase ${i + 1} split`} value={ph.split} options={splitOptions(ph.split)} onChange={(v) => set({ split: v })} />
                <span className="ip-pl-prow-light"><Switch on={ph.light} label={`Phase ${i + 1} lighter`} onChange={(v) => set({ light: v })} />Lighter</span>
                <button type="button" className="ip-iconbtn" aria-label={`Remove phase ${i + 1}`} disabled={custom.length <= 1} onClick={() => setCustom(custom.filter((_, j) => j !== i))}><X /></button>
              </div>
            );
          })}
          <div className="ip-pl-peditor-f">
            <Button size="sm" icon={Plus} disabled={custom.length >= MAX_PHASES} onClick={() => setCustom([...custom, { name: `Phase ${custom.length + 1}`, weeks: Math.max(1, 12 - total), split, light: false }])}>Add phase</Button>
            <span className="ip-pl-grow" />
            <Button size="sm" variant="ghost" icon={Sparkles} onClick={() => pick("ai")}>Ask the AI instead</Button>
          </div>
          <p className="ip-pl-hint">Each phase uses one of the splits on your Strength track. To use another split, add it there.</p>
        </div>
      )}
      {prog.mode === "custom" && total !== 12 && (
        <p className="ip-pl-hint is-warn">Until the weeks add up to 12, the last phase is stretched or cut to fit.</p>
      )}

      {prog.mode === "ai" && (
        <div className="ip-pl-askbox">
          <label className="ip-select-label" htmlFor="ip-pl-ask">What should the 12 weeks look like?</label>
          <textarea name="ai-ask"
            id="ip-pl-ask"
            value={ask}
            maxLength={600}
            placeholder="e.g. I'm travelling in weeks 4–5 and will only have a hotel gym. I'd like a heavier block near the end."
            onChange={(e) => setAsk(e.target.value)}
          />
          <div className="ip-pl-examples">
            {AI_EXAMPLES.map((x) => <button key={x.label} type="button" onClick={() => setAsk(x.text)}>{x.label}</button>)}
          </div>
          <div className="ip-pl-acts">
            <Button size="sm" variant="primary" icon={Sparkles} disabled={asking} onClick={runAsk}>{asking ? "Planning…" : prog.phases?.length ? "Plan it again" : "Plan my 12 weeks"}</Button>
          </div>
          {askErr && <p className="ip-pl-hint is-warn" role="alert">{askErr}</p>}
          {aiDraft && (
            <div className="ip-pl-airesult">
              <b>Here's the plan</b>
              <PhaseBar drafts={aiDraft.phases} />
              {aiDraft.summary && <p>{aiDraft.summary}</p>}
              <div className="ip-pl-acts">
                <Button size="sm" variant="primary" onClick={() => useAi(false)}>Use this</Button>
                <Button size="sm" onClick={() => useAi(true)}>Edit it in Custom</Button>
                <Button size="sm" variant="ghost" onClick={() => setAiDraft(null)}>Discard</Button>
              </div>
            </div>
          )}
          {!aiDraft && prog.phases?.length ? (
            <div className="ip-pl-airesult">
              <b>In use</b>
              <PhaseBar drafts={prog.phases} />
              {prog.aiSummary && <p>{prog.aiSummary}</p>}
              <div className="ip-pl-acts"><Button size="sm" onClick={() => setProg({ mode: "custom", phases: prog.phases })}>Edit it in Custom</Button></div>
            </div>
          ) : null}
        </div>
      )}
    </PlanCard>
  );
}
