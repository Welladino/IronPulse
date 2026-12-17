/* Plan step 2: which days you train, your tracks, and how the 12 weeks progress. */
import React, { useState } from "react";
import { CalendarDays, Layers, ChartNoAxesCombined, Check, ChevronDown, ChevronRight, ClipboardCheck, Dumbbell, Flame, Flower2, HeartPulse, Minus, Plus, Sparkles, Trash2, X } from "lucide-react";
import { PhaseDraft, Progression, ProgressionMode, QuarterPlanConfig, TestingPlan, SplitStyle, TrainingMethod, TrainingTrack, TrainingTrackType, UserProfile } from "../../types";
import { uid } from "../../lib/storage";
import {
  GOAL_OPTIONS, METHOD_OPTIONS, PROGRESSIONS, SPLIT_OPTIONS, TRACK_PRESETS, WEEKDAYS,
  dayList, draftWeeks, hasOwnDays, mainSplitOf, phaseClass, presetFor, progressionDrafts, progressionOf,
  requestProgression, spreadTrackDays, syncPhases, trackDays, withTrackDays,
} from "../../lib/plan";
import { Button, Modal, MultiSelect, SegmentedControl, Select, Tag, Term, TermText, TextField, useToast } from "../ui";
import { DEFAULT_TESTING, testById, testPlanFor, testWeeks, testWeeksFor } from "../../lib/testDay";
import { requestTestPlan, withTestPlan } from "../../lib/testPlan";
import { cx } from "../ui/utils";
import { PlanCard, Switch } from "./parts";

const ICON: Record<TrainingTrackType, React.ComponentType<{ className?: string }>> = {
  "Strength & Conditioning": Dumbbell,
  "Stamina & Cardio": Flame,
  "Injury Rehab & Mobility": HeartPulse,
  "Yoga & Flexibility": Flower2,
};
const KIND: Record<TrainingTrackType, string> = {
  "Strength & Conditioning": "s",
  "Stamina & Cardio": "c",
  "Injury Rehab & Mobility": "m",
  "Yoga & Flexibility": "y",
};
const iconClass = (t: TrainingTrack) => `ip-pl-track-ic is-${KIND[t.type] === "y" ? "m" : KIND[t.type]}`;

const AI_EXAMPLES = [
  { label: "Travelling mid-quarter", text: "I'm travelling in weeks 4–5 with only a hotel gym. Build up to push / pull / legs by the end." },
  { label: "Keep it varied", text: "I get bored easily. Change the split every few weeks." },
  { label: "Peak for a test day", text: "I want to test my squat and bench in week 12." },
  { label: "Busy weeks", text: "Busy season in weeks 8–10, keep those sessions under 40 minutes." },
];

type Update = (fn: (p: UserProfile) => UserProfile, affectsRoutine?: boolean) => void;

/** One-line description of a track for its row. */
function summary(t: TrainingTrack, days: number[]) {
  if (!t.enabled) return "Off — not in your week";
  if (!hasOwnDays(t)) return `${t.addonMinutes ?? 10}-min ${t.addonWhen === "finisher" ? "finisher" : "warm-up"} every session`;
  return days.length ? `${days.length} day${days.length === 1 ? "" : "s"}: ${dayList(days)}` : "No days picked yet";
}

/** A bar of the 12 weeks, one coloured segment per phase. */
export function PhaseBar({ drafts, empty }: { drafts: PhaseDraft[]; empty?: string }) {
  if (!drafts.length) return <div className="ip-pl-phasebar"><span className="ip-pl-phX">{empty ?? "—"}</span></div>;
  return (
    <div className="ip-pl-phasebar" style={{ gridTemplateColumns: drafts.map((d) => `${Math.max(1, d.weeks)}fr`).join(" ") }}>
      {drafts.map((d, i) => (
        <span key={i} className={phaseClass(i, d.light)} title={`${d.name} · ${d.weeks} week${d.weeks === 1 ? "" : "s"} · ${d.split}`}>
          {d.weeks >= 2 ? (d.light ? "Lighter" : d.split.replace("Push / Pull / Legs", "PPL").replace("Body-Part (Bro) Split", "Body part")) : ""}
        </span>
      ))}
    </div>
  );
}

function Stepper({ value, label, min, max, onChange, format }: { value: number; label: string; min: number; max: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <div className="ip-pl-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus /></button>
      <output aria-live="polite">{format(value)}</output>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus /></button>
    </div>
  );
}

/* ---------- Card 1: which days you train ---------- */

function DayGrid({ tracks, setTracks }: { tracks: TrainingTrack[]; setTracks: (t: TrainingTrack[]) => void }) {
  const map = trackDays(tracks);
  const own = tracks.filter(hasOwnDays);
  const every = tracks.filter((t) => t.enabled && !hasOwnDays(t));
  const perDay = WEEKDAYS.map((_, i) => own.filter((t) => map[t.id].includes(i)).length);
  const total = perDay.filter(Boolean).length;

  const toggle = (t: TrainingTrack, day: number) => {
    const fixed = withTrackDays(tracks);
    setTracks(fixed.map((x) => {
      if (x.id !== t.id) return x;
      const days = x.days ?? [];
      const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
      return { ...x, days: next, daysPerWeek: Math.max(1, next.length) };
    }));
  };

  const strength = own.filter((t) => t.type === "Strength & Conditioning").flatMap((t) => map[t.id]);
  const backToBack = WEEKDAYS.map((d, i) => (strength.includes(i) && strength.includes(i + 1) ? `${d}–${WEEKDAYS[i + 1]}` : null)).filter(Boolean);
  const empty = own.filter((t) => map[t.id].length === 0);
  const rest = WEEKDAYS.filter((_, i) => !perDay[i]);

  return (
    <PlanCard
      icon={CalendarDays} title="Which days you train"
      sub={WEEKDAYS.filter((_, i) => perDay[i]).join(" · ") || "Choose your training days"}
      aside={<Button size="sm" variant="primary" onClick={() => setTracks(spreadTrackDays(tracks))}>Spread them for me</Button>}
    >
      {own.length === 0 ? (
        <p className="ip-pl-hint">Turn on a track with its own days, like Strength or Cardio, to pick days.</p>
      ) : (
        <>
          <div className="ip-pl-dgrid" role="grid" aria-label="Training days">
            <span />
            {WEEKDAYS.map((d) => <span key={d} className="ip-pl-dgrid-hd">{d}</span>)}
            {own.map((t) => {
              const Icon = ICON[t.type] ?? Dumbbell;
              const days = map[t.id];
              return (
                <div role="row" key={t.id} className="ip-track-week">
                  <span className="ip-pl-dgrid-lbl">
                    <span className={iconClass(t)}><Icon /></span>
                    <span>{t.name}<small>{days.length} day{days.length === 1 ? "" : "s"}</small></span>
                  </span>
                  {WEEKDAYS.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      className={cx("ip-pl-dcell", `is-${KIND[t.type]}`)}
                      aria-pressed={days.includes(i)}
                      aria-label={`${t.name} on ${d}`}
                      onClick={() => toggle(t, i)}
                    >
                      <Check />
                    </button>
                  ))}
                </div>
              );
            })}
            {every.map((t) => {
              const Icon = ICON[t.type] ?? HeartPulse;
              return (
                <div role="row" key={t.id} className="ip-track-week">
                  <span className="ip-pl-dgrid-lbl">
                    <span className={iconClass(t)}><Icon /></span>
                    <span>{t.name}<small>{t.addonWhen === "finisher" ? "finisher" : "warm-up"}, follows your days</small></span>
                  </span>
                  {WEEKDAYS.map((d, i) => <span key={d} className={cx("ip-pl-dauto", perDay[i] > 0 && "is-on")} aria-hidden />)}
                </div>
              );
            })}
          </div>
          <div className="ip-pl-dsum" aria-hidden>
            <span />
            {perDay.map((n, i) => <span key={i} className={cx(n > 1 && "is-two", n === 1 && "is-train")}>{n === 0 ? "Rest" : n > 1 ? "2 sessions" : "Train"}</span>)}
          </div>
        </>
      )}
      {empty.length > 0 && (
        <div className="ip-pl-warnline"><Flame /><span>{empty.map((t) => t.name).join(" and ")} {empty.length === 1 ? "has" : "have"} no days yet. Tap a square to add one.</span></div>
      )}
      {own.length > 0 && empty.length === 0 && (backToBack.length > 0 ? (
        <div className="ip-pl-warnline"><Flame /><span>Strength on back-to-back days ({backToBack.join(", ")}). That's fine; the AI won't train the same muscles two days running.</span></div>
      ) : (
        <div className="ip-pl-warnline is-ok"><Check /><span>{total} training day{total === 1 ? "" : "s"}, rest on {rest.length ? rest.join(", ") : "no days"}.{every.length ? ` ${every.map((t) => t.name).join(" and ")} added to every session.` : ""}</span></div>
      ))}
    </PlanCard>
  );
}

/* ---------- Card 3: how the 12 weeks progress ---------- */

function ProgressCard({ profile, onUpdate }: { profile: UserProfile; onUpdate: Update }) {
  const qp = profile.quarterPlan;
  const prog = progressionOf(qp);
  const split = mainSplitOf(qp.tracks ?? []);
  const toast = useToast();
  const [ask, setAsk] = useState(prog.aiPrompt ?? "");
  const [asking, setAsking] = useState(false);
  const [askErr, setAskErr] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<{ phases: PhaseDraft[]; summary: string } | null>(null);

  const setProg = (next: Progression, affects = true) =>
    onUpdate((p) => ({ ...p, quarterPlan: syncPhases({ ...p.quarterPlan, progression: next }) }), affects);

  const pick = (mode: ProgressionMode) => {
    if (mode === prog.mode) return;
    if (mode === "custom") setProg({ mode, phases: prog.phases?.length ? prog.phases : progressionDrafts(prog, split) });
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

  const splitOptions = (current: string) => {
    const base = SPLIT_OPTIONS.map((o) => ({ value: o.value as string, label: o.label }));
    return base.some((o) => o.value === current) ? base : [{ value: current, label: current }, ...base];
  };

  return (
    <PlanCard icon={ChartNoAxesCombined} title="Choose your 12 weeks progress" sub={`${qp.phases.length} phases · ${split}`}>
      <div className="ip-pl-pgrid">
        {PROGRESSIONS.map((o) => {
          const on = prog.mode === o.mode;
          const drafts =
            o.mode === "custom" ? (prog.mode === "custom" ? custom : progressionDrafts(prog, split))
            : o.mode === "ai" ? (prog.mode === "ai" ? prog.phases ?? [] : [])
            : progressionDrafts({ mode: o.mode }, split);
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
            <Button size="sm" icon={Plus} disabled={custom.length >= 8} onClick={() => setCustom([...custom, { name: `Phase ${custom.length + 1}`, weeks: Math.max(1, 12 - total), split, light: false }])}>Add phase</Button>
            <span className="ip-pl-grow" />
            <Button size="sm" variant="ghost" icon={Sparkles} onClick={() => pick("ai")}>Ask the AI instead</Button>
          </div>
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

/* ---------- The step ---------- */

/** Test days in card 2: a row like a track, with the AI planning each day. */
function testingSummary(qp: QuarterPlanConfig) {
  const t = qp.testing ?? DEFAULT_TESTING;
  if (!t.enabled) return "Off · short days to see what's changing, planned by the AI";
  const weeks = testWeeks(qp);
  return `Weeks ${weeks.join(", ")} · ${t.mode === "add" ? "on a spare day" : "instead of a session"} · ${weeks.map((w) => testPlanFor(qp, w).plan.focus).join(", ")}`;
}

function TestingModal({ open, onClose, profile, onUpdate }: { open: boolean; onClose: () => void; profile: UserProfile; onUpdate: Update }) {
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

export function StepTracks({ profile, onUpdate, onGoProfile }: { profile: UserProfile; onUpdate: Update; onGoProfile?: () => void }) {
  const tracks = profile.quarterPlan.tracks ?? [];
  const [editId, setEditId] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const map = trackDays(tracks);
  const testing = profile.quarterPlan.testing ?? DEFAULT_TESTING;

  const setTracks = (next: TrainingTrack[]) =>
    onUpdate((p) => ({ ...p, quarterPlan: syncPhases({ ...p.quarterPlan, tracks: next } as QuarterPlanConfig) }), true);
  const patch = (id: string, change: Partial<TrainingTrack>) => setTracks(withTrackDays(tracks).map((t) => (t.id === id ? { ...t, ...change } : t)));

  const add = (type: TrainingTrackType) => {
    const id = uid("trk");
    const base = { ...presetFor(type).defaults, id };
    setTracks(withTrackDays([...withTrackDays(tracks), base]));
    setMore(false);
    setEditId(id);
  };

  const editing = tracks.find((t) => t.id === editId) ?? null;
  const goalLabels = profile.goals.map((g) => GOAL_OPTIONS.find((o) => o.value === g)?.label ?? g);

  return (
    <>
      <DayGrid tracks={tracks} setTracks={setTracks} />

      <PlanCard icon={Layers} title="Your tracks" sub={`${tracks.filter((t) => t.enabled).length + (testing.enabled ? 1 : 0)} active`} flush>
        <div className="ip-pl-rows ip-track-list">
          {tracks.map((t) => {
            const Icon = ICON[t.type] ?? Dumbbell;
            return (
              <div key={t.id} className={cx("ip-pl-trow", !t.enabled && "is-off")}>
                <button type="button" className="ip-pl-trow-open" onClick={() => { setMore(false); setEditId(t.id); }} aria-label={`Change ${t.name}`}>
                  <span className={iconClass(t)}><Icon /></span>
                  <span className="ip-pl-trow-main">
                    <b><TermText text={t.name} /></b>
                    <span><TermText text={summary(t, map[t.id] ?? [])} /></span>
                  </span>
                  {t.enabled && !hasOwnDays(t) && <Tag className="ip-track-session" tone="ready" size="sm">Every session</Tag>}
                  <ChevronRight className="ip-pl-trow-go" aria-hidden />
                </button>
                <Switch on={t.enabled} label={`${t.name} track on`} onChange={(v) => patch(t.id, { enabled: v })} />
              </div>
            );
          })}
          <div className={cx("ip-pl-trow", !testing.enabled && "is-off")}>
            <button type="button" className="ip-pl-trow-open" onClick={() => setTestOpen(true)} aria-label="Change test days">
              <span className="ip-pl-track-ic is-t"><ClipboardCheck /></span>
              <span className="ip-pl-trow-main">
                <b>Test days</b>
                <span>{testingSummary(profile.quarterPlan)}</span>
              </span>
              <ChevronRight className="ip-pl-trow-go" aria-hidden />
            </button>
            <Switch
              on={testing.enabled}
              label="Test days on"
              onChange={(v) => {
                onUpdate((p) => ({ ...p, quarterPlan: { ...p.quarterPlan, testing: { ...(p.quarterPlan.testing ?? DEFAULT_TESTING), enabled: v } } }));
                if (v) setTestOpen(true);
              }}
            />
          </div>
        </div>
        <div className="ip-pl-addtiles">
          {TRACK_PRESETS.map((p) => {
            const have = tracks.some((t) => t.type === p.type);
            return (
              <button key={p.type} type="button" className="ip-pl-addtile" disabled={have} onClick={() => add(p.type)}>
                <b>{have ? <Check /> : <Plus />}{p.label}</b>
                <span>{have ? "In your tracks" : p.blurb}</span>
              </button>
            );
          })}
        </div>
      </PlanCard>

      <ProgressCard profile={profile} onUpdate={onUpdate} />
      <TestingModal open={testOpen} onClose={() => setTestOpen(false)} profile={profile} onUpdate={onUpdate} />

      <Modal
        open={!!editing}
        onClose={() => setEditId(null)}
        size="lg"
        eyebrow="Track"
        title={editing ? `Set up ${editing.name}` : "Set up track"}
        footer={editing && (
          <>
            <Button variant="danger" icon={Trash2} disabled={tracks.length <= 1} onClick={() => { setTracks(tracks.filter((x) => x.id !== editing.id)); setEditId(null); }}>Remove track</Button>
            <span className="ip-pl-grow" />
            <Button variant="primary" onClick={() => setEditId(null)}>Done</Button>
          </>
        )}
      >
        {editing && (() => {
          const own = editing.scheduleMode === "dedicated_days";
          const days = map[editing.id] ?? [];
          const others = tracks.filter((t) => t.id !== editing.id && hasOwnDays(t));
          const isStrength = editing.type === "Strength & Conditioning";
          const preview = !editing.enabled
            ? "This track is off, so the AI leaves it out."
            : own
              ? `${editing.name} on ${days.length ? dayList(days) : "no days yet"}. ${isStrength ? `The split changes with your progression (${PROGRESSIONS.find((o) => o.mode === progressionOf(profile.quarterPlan).mode)?.name}).` : "These sessions keep their own focus all quarter."}`
              : `A ${editing.addonMinutes ?? 10}-minute ${editing.addonWhen === "finisher" ? "finisher at the end" : "warm-up at the start"} of every session, listed under "${editing.addonWhen === "finisher" ? "Finisher" : "Warm-up"}" in each day.`;
          return (
            <>
              <div className="ip-pl-modal-head">
                <span className={iconClass(editing)}>{React.createElement(ICON[editing.type] ?? Dumbbell)}</span>
                <div className="ip-pl-grow"><b>{editing.enabled ? "In your week" : "Off"}</b><span>{presetFor(editing.type).blurb}</span></div>
                <Switch on={editing.enabled} label={`${editing.name} track on`} onChange={(v) => patch(editing.id, { enabled: v })} />
              </div>

              <div className="ip-pl-field">
                <span className="ip-select-label">How it fits your week</span>
                <SegmentedControl
                  block
                  label={`How ${editing.name} fits your week`}
                  value={editing.scheduleMode}
                  onChange={(v) => patch(editing.id, { scheduleMode: v, days: v === "dedicated_days" ? undefined : editing.days })}
                  options={[{ value: "dedicated_days", label: "Its own days" }, { value: "daily_addon", label: "Part of every session" }]}
                />
              </div>

              {own ? (
                <div className="ip-pl-field">
                  <span className="ip-select-label">Your days</span>
                  <div className="ip-pl-daypick">
                    {WEEKDAYS.map((d, i) => {
                      const on = days.includes(i);
                      const other = others.find((t) => (map[t.id] ?? []).includes(i));
                      return (
                        <button key={d} type="button" aria-pressed={on} onClick={() => patch(editing.id, { days: on ? days.filter((x) => x !== i) : [...days, i].sort((a, b) => a - b), daysPerWeek: Math.max(1, days.length + (on ? -1 : 1)) })}>
                          {d}<small>{on ? editing.name : other ? other.name : "Rest"}</small>
                        </button>
                      );
                    })}
                  </div>
                  <span className="ip-pl-hint">{days.length} day{days.length === 1 ? "" : "s"} a week. Same as the grid on the Tracks page.</span>
                </div>
              ) : (
                <div className="ip-pl-modal-grid">
                  <div className="ip-pl-field">
                    <span className="ip-select-label">When</span>
                    <SegmentedControl
                      block
                      label="When in the session"
                      value={editing.addonWhen ?? "warmup"}
                      onChange={(v) => patch(editing.id, { addonWhen: v })}
                      options={[{ value: "warmup", label: "Warm-up" }, { value: "finisher", label: "Finisher" }]}
                    />
                  </div>
                  <div className="ip-pl-field">
                    <span className="ip-select-label">Minutes</span>
                    <Stepper value={editing.addonMinutes ?? 10} label="Minutes" min={5} max={30} format={(v) => `${v} min`} onChange={(v) => patch(editing.id, { addonMinutes: v })} />
                  </div>
                </div>
              )}

              <div className="ip-pl-field">
                <span className="ip-select-label">Built for your goals</span>
                <div className="ip-pl-tags">
                  {goalLabels.map((g) => <Tag key={g} size="sm">{g}</Tag>)}
                  {onGoProfile && <button type="button" className="ip-pl-linkbtn" onClick={() => { setEditId(null); onGoProfile(); }}>Change in Profile</button>}
                </div>
              </div>

              <div className="ip-pl-preview"><b>What the AI will do with this</b>{preview}</div>

              <div className={cx("ip-pl-more", more && "is-open")}>
                <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>
                  <span><b style={{ color: "var(--ink)" }}>More options</b> · split, methods, notes</span>
                  <ChevronDown />
                </button>
                {more && (
                  <div className="ip-pl-more-body">
                    <div className="ip-pl-modal-grid">
                      <MultiSelect<SplitStyle> block label={isStrength ? "Split for the focused weeks" : "Style"} min={1} values={editing.splitStyles} options={SPLIT_OPTIONS} onChange={(v) => patch(editing.id, { splitStyles: v })} />
                      <MultiSelect<TrainingMethod> block label="Methods" min={1} values={editing.trainingMethods} options={METHOD_OPTIONS} onChange={(v) => patch(editing.id, { trainingMethods: v })} />
                    </div>
                    <TextField label="Notes for the AI" value={editing.notes ?? ""} placeholder="e.g. Keep sessions under an hour" onChange={(v) => patch(editing.id, { notes: v })} />
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </Modal>
    </>
  );
}
