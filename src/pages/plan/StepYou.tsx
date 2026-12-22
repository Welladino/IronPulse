/* Plan step 1: who you are, your goals, gear and injuries. */
import { useState } from "react";
import { UserRound, Target, HeartPulse, Plus, Trash2 } from "lucide-react";
import { EquipmentOption, FitnessGoal, Injury, InjurySeverity, UserProfile } from "../../types";
import { uid } from "../../data/storage";
import { EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS, GOAL_OPTIONS, QUICK_INJURIES } from "../../planning/tracks";
import { Button, IconButton, Modal, MultiSelect, SegmentedControl, Select, TextField } from "../../components/ui";
import { PlanCard, Switch } from "./parts";
import { BodyCard, MovementCard } from "./BodyCards";
import { FocusCard } from "./FocusCard";

const SEVERITY = [
  { value: "Mild" as InjurySeverity, label: "Mild", hint: "Twinges now and then" },
  { value: "Moderate" as InjurySeverity, label: "Moderate", hint: "Limits some movements" },
  { value: "Severe" as InjurySeverity, label: "Severe", hint: "Avoid loading it" },
];

export function StepYou({ profile, onUpdate }: { profile: UserProfile; onUpdate: (fn: (p: UserProfile) => UserProfile, affectsRoutine?: boolean) => void }) {
  const [adding, setAdding] = useState(false);
  /** The injury being edited in the dialog, or null when adding a new one. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [area, setArea] = useState("");
  const [notes, setNotes] = useState("");
  const [details, setDetails] = useState("");
  const [severity, setSeverity] = useState<InjurySeverity>("Moderate");

  const setGear = (next: EquipmentOption[]) => {
    const hadFull = profile.equipment.includes("Full Gym");
    let out = next;
    if (!hadFull && next.includes("Full Gym")) out = ["Full Gym"];
    else if (hadFull && next.length > 1) out = next.filter((g) => g !== "Full Gym");
    onUpdate((p) => ({ ...p, equipment: out.length ? out : ["Bodyweight"] }), true);
  };

  const saveInjury = () => {
    if (!area.trim()) return;
    const fields = { area: area.trim(), severity, notes: notes.trim() || "Avoid movements that hurt", details: details.trim() || undefined };
    if (editingId) patchInjury(editingId, fields);
    else onUpdate((p) => ({ ...p, injuries: [{ id: uid("inj"), ...fields, active: true } as Injury, ...p.injuries] }), true);
    closeAdd();
  };
  const openEdit = (inj: Injury) => {
    setEditingId(inj.id);
    setArea(inj.area);
    setNotes(inj.notes === "Avoid movements that hurt" ? "" : inj.notes);
    setDetails(inj.details ?? "");
    setSeverity(inj.severity);
    setAdding(true);
  };
  const closeAdd = () => { setArea(""); setNotes(""); setDetails(""); setSeverity("Moderate"); setEditingId(null); setAdding(false); };
  const patchInjury = (id: string, patch: Partial<Injury>) =>
    onUpdate((p) => ({ ...p, injuries: p.injuries.map((i) => (i.id === id ? { ...i, ...patch } : i)) }), true);

  const activeCount = profile.injuries.filter((i) => i.active).length;

  return (
    <>
      <PlanCard icon={UserRound} title="About you" sub={[profile.name, profile.age ? `${profile.age} years` : "", profile.experienceLevel, profile.unit].filter(Boolean).join(" · ")}>
        <div className="ip-pl-grid2">
          <TextField label="Name" value={profile.name} placeholder="Your name" onChange={(v) => onUpdate((p) => ({ ...p, name: v }))} />
          <TextField label="Age" numeric value={profile.age || ""} placeholder="e.g. 34" onChange={(v) => onUpdate((p) => ({ ...p, age: Math.max(0, Math.min(95, Number(v.replace(/\D/g, "")) || 0)) }), true)} />
          <Select block label="Experience" value={profile.experienceLevel ?? null} placeholder="Choose your level" options={EXPERIENCE_OPTIONS} onChange={(v) => onUpdate((p) => ({ ...p, experienceLevel: v }), true)} />
          <div className="ip-pl-field">
            <span className="ip-select-label">Units</span>
            <SegmentedControl block label="Units" value={profile.unit} onChange={(v) => onUpdate((p) => ({ ...p, unit: v }))} options={[{ value: "kg", label: "kg" }, { value: "lbs", label: "lbs" }]} />
          </div>
        </div>
      </PlanCard>

      <PlanCard icon={Target} title="Goals and gear" sub={[...profile.goals, ...profile.equipment].join(" · ") || "Choose your goals and equipment"}>
        <div className="ip-pl-grid2">
          <MultiSelect<FitnessGoal> block label="Goals" min={1} values={profile.goals} options={GOAL_OPTIONS} onChange={(v) => onUpdate((p) => ({ ...p, goals: v }), true)} placeholder="Pick your goals" />
          <MultiSelect<EquipmentOption> block label="Gear you can use" min={1} values={profile.equipment} options={EQUIPMENT_OPTIONS} onChange={setGear} placeholder="Pick your gear" />
        </div>
        {(profile.goals.length === 0 || profile.equipment.length === 0 || !profile.experienceLevel) && (
          <p className="ip-pl-hint">Pick your experience, at least one goal and your gear to continue. Nothing is chosen for you.</p>
        )}
        <p className="ip-pl-hint">The routine only uses this gear. On a busy day, “Gym crowded” on the Workout page skips gear for that session only.</p>
      </PlanCard>

      <FocusCard profile={profile} onUpdate={onUpdate} />

      <PlanCard
        icon={HeartPulse} title="Injuries and limits"
        sub={profile.injuries.length ? `${activeCount} active · the routine works around these` : "Anything that hurts or limits you"}
        aside={<Button size="sm" variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add injury</Button>}
        flush
      >
        {profile.injuries.length === 0 ? (
          <div className="ip-pl-empty-row">No injuries added. Add one if something hurts or limits you, and the routine will work around it.</div>
        ) : (
          <div>
            {profile.injuries.map((inj) => (
              <div key={inj.id} className="ip-pl-inj" data-off={!inj.active || undefined}>
                <button type="button" className="ip-pl-inj-main" onClick={() => openEdit(inj)} aria-label={`Edit ${inj.area}`}>
                  <b>{inj.area}</b>
                  <span>{inj.notes}</span>
                  {inj.details && <small>{inj.details}</small>}
                </button>
                <Select<InjurySeverity> hideLabel label={`How bad is ${inj.area}`} value={inj.severity} options={SEVERITY} onChange={(v) => patchInjury(inj.id, { severity: v })} className="ip-pl-inj-sev" />
                <Switch on={inj.active} label={`${inj.area} is active`} onChange={(v) => patchInjury(inj.id, { active: v })} />
                <IconButton size="sm" variant="danger-ghost" icon={Trash2} label={`Remove ${inj.area}`} onClick={() => onUpdate((p) => ({ ...p, injuries: p.injuries.filter((i) => i.id !== inj.id) }), true)} />
              </div>
            ))}
          </div>
        )}
      </PlanCard>

      <BodyCard profile={profile} onUpdate={onUpdate} />
      <MovementCard profile={profile} onUpdate={onUpdate} />

      <Modal
        open={adding}
        onClose={closeAdd}
        size="lg"
        eyebrow="Profile"
        title={editingId ? `Edit ${area || "injury"}` : "Add an injury"}
        footer={<><Button variant="ghost" onClick={closeAdd}>Cancel</Button><Button variant="primary" icon={editingId ? undefined : Plus} disabled={!area.trim()} onClick={saveInjury}>{editingId ? "Save" : "Add injury"}</Button></>}
      >
        <p className="ip-modal-lede">The routine steers away from movements that load it, and adds rehab moves for that joint: range first, then strength, then balance. You can switch it off later without deleting it.</p>
        <Select<string>
          block
          label="Quick pick"
          placeholder="Choose a common one, or fill in below"
          value={QUICK_INJURIES.some((q) => q.area === area) ? area : null}
          options={QUICK_INJURIES.map((q) => ({ value: q.area, label: q.area, hint: q.notes }))}
          onChange={(v) => { const q = QUICK_INJURIES.find((x) => x.area === v); setArea(v); setNotes(q?.notes ?? ""); }}
        />
        <div className="ip-pl-modal-grid">
          <TextField label="Where" value={area} placeholder="e.g. Left shoulder" onChange={setArea} />
          <Select block label="How bad" value={severity} options={SEVERITY} onChange={setSeverity} />
        </div>
        <TextField multiline rows={2} label="What to avoid" hint="Optional. Leave it empty if you're not sure: the AI works it out from the details below." value={notes} placeholder="e.g. Heavy overhead pressing" onChange={setNotes} />
        <TextField
          multiline
          rows={5}
          label="What's going on"
          hint="In your own words: what happened, when it hurts, and anything a doctor or physio told you. The AI uses this to choose what to avoid and what helps."
          value={details}
          placeholder="e.g. Sprained it playing football a year ago. It still feels tight going down stairs and on deep squats, but walking is fine."
          onChange={setDetails}
        />
        <p className="ip-pl-hint">IronPulse suggests exercises. It doesn't diagnose or treat injuries. If a physio gave you exercises, follow theirs first and add what they told you above.</p>
      </Modal>
    </>
  );
}
