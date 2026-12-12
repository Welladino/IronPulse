import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  MessageSquare,
  Send,
  UserPlus,
  Check,
  Upload,
  FileSpreadsheet,
  FileJson,
  Trash2,
  Edit3,
  AlertCircle,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { ExerciseDBItem, FitnessGoal, UserProfile, WeightUnit } from "../types";
import { exportProfileToCSV, parseCSVToWorkouts } from "../lib/storage";
import type { SyncState } from "../lib/useSheetSync";
import { Button, IconButton, Modal, MultiSelect, SegmentedControl, Tag, TextField } from "./ui";
import { FEEDBACK_MAX, sendFeedback } from "../lib/feedback";

interface ProfileBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  sheet?: { id: string; name: string };
  signedIn: boolean;
  syncState: SyncState;
  dirty: boolean;
  lastSheetSyncAt?: string;
  onSyncNow: () => void;
  onSignOut: (clearDevice: boolean) => void;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string, age: number, goals: FitnessGoal[]) => void;
  onRenameProfile: (id: string, newName: string) => void;
  onDeleteProfile: (id: string) => void;
  onSetUnit: (unit: WeightUnit) => void;
  onImportProfileData: (imported: Partial<UserProfile>, mode: "json" | "csv") => void;
  exerciseMap: Map<string, ExerciseDBItem>;
}

const STARTER_GOALS: FitnessGoal[] = [
  "Hypertrophy",
  "Strength",
  "Fat Loss",
  "Stamina & Cardio",
  "Flexibility & Mobility",
  "Core Stability",
  "Injury Rehab",
];

export const ProfileBackupModal: React.FC<ProfileBackupModalProps> = ({
  isOpen,
  onClose,
  profiles,
  activeProfile,
  sheet,
  signedIn,
  syncState,
  dirty,
  lastSheetSyncAt,
  onSyncNow,
  onSignOut,
  onSelectProfile,
  onAddProfile,
  onRenameProfile,
  onDeleteProfile,
  onSetUnit,
  onImportProfileData,
  exerciseMap,
}) => {
  const [newName, setNewName] = useState("");
  const [newAge, setNewAge] = useState(30);
  const [newGoals, setNewGoals] = useState<FitnessGoal[]>(["Hypertrophy"]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [confirmClear, setConfirmClear] = useState(false);

  const [view, setView] = useState<"main" | "feedback">("main");
  const [fbText, setFbText] = useState("");
  const [fbEmail, setFbEmail] = useState("");
  const [fbState, setFbState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  if (!isOpen) return null;

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const safeName = activeProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const filename = `ironpulse-${safeName}-${new Date().toISOString().slice(0, 10)}.json`;
    triggerDownload(filename, JSON.stringify(activeProfile, null, 2), "application/json");
    setFeedback({ type: "ok", text: `Exported ${activeProfile.name}'s full backup (JSON).` });
  };

  const handleExportCSV = () => {
    const safeName = activeProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const filename = `ironpulse-${safeName}-workouts-${new Date().toISOString().slice(0, 10)}.csv`;
    const csv = exportProfileToCSV(activeProfile);
    triggerDownload(filename, csv, "text/csv;charset=utf-8;");
    setFeedback({
      type: "ok",
      text: "Exported workout log CSV (ready for Google Sheets or Excel).",
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith(".csv")) {
        const workouts = parseCSVToWorkouts(text, exerciseMap);
        if (workouts.length === 0) {
          setFeedback({ type: "err", text: "No valid workout rows found in that CSV file." });
          return;
        }
        onImportProfileData({ workoutHistory: workouts }, "csv");
        setFeedback({
          type: "ok",
          text: `Imported ${workouts.length} workout(s) from CSV into ${activeProfile.name}.`,
        });
      } else {
        const parsed = JSON.parse(text) as Partial<UserProfile>;
        if (!parsed || typeof parsed !== "object") {
          throw new Error("Invalid JSON");
        }
        onImportProfileData(parsed, "json");
        setFeedback({
          type: "ok",
          text: `Restored backup data into ${activeProfile.name}.`,
        });
      }
    } catch {
      setFeedback({
        type: "err",
        text: "Could not read that file. Please select a valid IronPulse JSON or CSV export.",
      });
    } finally {
      e.target.value = "";
    }
  };

  const backToSettings = () => { setView("main"); if (fbState === "sent") setFbState("idle"); };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddProfile(newName.trim(), newAge, newGoals);
    setNewName("");
    setFeedback({ type: "ok", text: `Created profile "${newName.trim()}" (${newGoals.join(", ")}).` });
  };

  if (view === "feedback") {
    const canSend = fbText.trim().length > 0 && fbState !== "sending";
    const submit = async () => {
      if (!canSend) return;
      setFbState("sending");
      try {
        await sendFeedback(fbText.trim(), fbEmail);
        setFbText("");
        setFbState("sent");
      } catch {
        setFbState("error");
      }
    };
    return (
      <Modal
        open
        onClose={onClose}
        size="lg"
        eyebrow="Settings"
        title="Send feedback"
        footer={fbState === "sent"
          ? <Button variant="primary" onClick={backToSettings}>Back to settings</Button>
          : <>
              <Button variant="ghost" icon={ArrowLeft} onClick={backToSettings}>Back</Button>
              <Button variant="primary" icon={Send} disabled={!canSend} onClick={submit}>{fbState === "sending" ? "Sending…" : "Send"}</Button>
            </>}
      >
        <div className="ip-set-view" key="feedback">
          {fbState === "sent" ? (
            <div className="ip-set-sent">
              <span className="ip-set-sent-ic"><Check aria-hidden /></span>
              <h3 className="ip-modal-h">Thanks, it's sent</h3>
              <p className="ip-modal-lede">Every message is read. {fbEmail.trim() ? "We'll reply by email if we need more detail." : ""}</p>
            </div>
          ) : (
            <section className="ip-modal-sec">
              <p className="ip-modal-lede">Found a bug, missing an exercise, or want something changed? Tell us here. Only what you type is sent. Don't include your Gemini key.</p>
              <TextField label="Your feedback" multiline rows={7} value={fbText} onChange={(v) => { setFbText(v.slice(0, FEEDBACK_MAX)); if (fbState === "error") setFbState("idle"); }} placeholder="What happened, or what would you like?" name="message" />
              <TextField label="Your email (optional)" type="email" value={fbEmail} onChange={setFbEmail} placeholder="Only if you'd like a reply" name="email" />
              {fbState === "error" && (
                <div className="ip-modal-error" role="alert"><AlertCircle aria-hidden /><span>Couldn't send it. Check your connection and try again.</span></div>
              )}
            </section>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      eyebrow="Settings"
      title="Profiles, Google Sheets & backup"
      footer={<Button variant="primary" onClick={onClose}>Done</Button>}
    >
      <div className="ip-set-view" key="main">
      {feedback && (
        <div className={feedback.type === "ok" ? "ip-modal-ok" : "ip-modal-error"} role="status">
          <AlertCircle aria-hidden />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Training profiles */}
      <section className="ip-modal-sec">
        <h3 className="ip-modal-h">Training profiles</h3>
        <p className="ip-modal-lede">Keep separate plans for different goals or people.</p>
        <div className="ip-set-list">
          {profiles.map((p) => {
            const isActive = p.id === activeProfile.id;
            const isEditing = editingId === p.id;
            return (
              <div key={p.id} className="ip-set-row">
                {isEditing ? (
                  <form
                    className="ip-set-inline"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (editingName.trim()) onRenameProfile(p.id, editingName.trim());
                      setEditingId(null);
                    }}
                  >
                    <input name="profile-name"
                      type="text"
                      className="ip-modal-input"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      aria-label="Profile name"
                      autoFocus
                    />
                    <Button type="submit" size="sm" variant="primary">Save</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                  </form>
                ) : (
                  <>
                    <button type="button" className="ip-set-pick" aria-pressed={isActive ? "true" : "false"} onClick={() => onSelectProfile(p.id)}>
                      <span className="ip-set-radio"><Check aria-hidden /></span>
                      <span className="ip-pick-main">
                        <b>{p.name}</b>
                        <span>
                          Age {p.age} · {p.goals.slice(0, 2).join(", ")}
                          {p.goals.length > 2 ? ` +${p.goals.length - 2}` : ""} · Week {p.quarterPlan.currentWeek} of 12
                        </span>
                      </span>
                    </button>
                    <IconButton size="sm" variant="ghost" icon={Edit3} label={`Rename ${p.name}`} onClick={() => { setEditingId(p.id); setEditingName(p.name); }} />
                    {profiles.length > 1 && (
                      <IconButton size="sm" variant="danger-ghost" icon={Trash2} label={`Delete ${p.name}`} onClick={() => onDeleteProfile(p.id)} />
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAdd} className="ip-set-new">
          <input name="new-profile-name"
            type="text"
            className="ip-modal-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New profile name, e.g. Marathon prep"
            aria-label="New profile name"
          />
          <input name="new-profile-age"
            type="number"
            className="ip-modal-input"
            min={13}
            max={95}
            value={newAge}
            onChange={(e) => setNewAge(Number(e.target.value) || 30)}
            aria-label="Age"
          />
          <MultiSelect<FitnessGoal> label="Goals" hideLabel block min={1} className="ip-set-goal" values={newGoals} onChange={setNewGoals} placeholder="Pick your goals" options={STARTER_GOALS.map((g) => ({ value: g, label: g }))} />
          <Button type="submit" variant="primary" icon={UserPlus} disabled={!newName.trim()}>Create</Button>
        </form>
      </section>

      {/* Your IronPulse sheet */}
      <section className="ip-modal-sec ip-modal-card">
        <div className="ip-set-head">
          <div>
            <h3 className="ip-modal-h">Your IronPulse sheet</h3>
            <p className="ip-modal-lede">
              {sheet ? <>Everything is saved to <b>{sheet.name}</b> in your Google Drive.</> : signedIn ? "Connecting to your sheet…" : "Not connected on this device."}
            </p>
          </div>
          {sheet && (
            <a className="ip-btn ip-btn-ghost ip-btn-sm" href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheet.id)}/edit`} target="_blank" rel="noreferrer noopener">
              <ExternalLink className="ip-icon" aria-hidden />Open
            </a>
          )}
        </div>
        <div className="ip-set-head">
          <span className="ip-set-note">
            {!signedIn ? (
              <Tag size="sm" tone="tired" dot>Signed out</Tag>
            ) : syncState.status === "syncing" ? (
              <Tag size="sm" tone="info" dot>Saving…</Tag>
            ) : syncState.status === "error" || syncState.status === "offline" ? (
              <Tag size="sm" tone="tired" dot>{syncState.status === "offline" ? "Offline" : "Not saved"}</Tag>
            ) : dirty ? (
              <Tag size="sm" tone="recover" dot>Changes waiting</Tag>
            ) : (
              <Tag size="sm" tone="ready" dot>Saved</Tag>
            )}
            {lastSheetSyncAt && ` Last saved ${new Date(lastSheetSyncAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`}
          </span>
          <Button size="sm" variant="primary" icon={syncState.status === "syncing" ? Loader2 : RefreshCw} disabled={!signedIn || syncState.status === "syncing"} onClick={onSyncNow}>Save now</Button>
        </div>
        {syncState.message && (syncState.status === "error" || syncState.status === "offline") && <p className="ip-set-note">{syncState.message}</p>}
      </section>

      {/* Units */}
      <section className="ip-modal-sec ip-modal-divide">
        <h3 className="ip-modal-h">Weight units</h3>
        <p className="ip-modal-lede">Used for logging and charts.</p>
        <SegmentedControl
          block
          label="Weight units"
          value={activeProfile.unit}
          onChange={(u) => onSetUnit(u)}
          options={[{ value: "kg", label: "kg" }, { value: "lbs", label: "lbs" }] as const}
        />
      </section>

      {/* Files */}
      <section className="ip-modal-sec ip-modal-divide">
        <h3 className="ip-modal-h">File export and import</h3>
        <p className="ip-modal-lede">Download a CSV or JSON copy any time, or bring a backup back in.</p>
        <div className="ip-set-two">
          <Button variant="primary" icon={FileSpreadsheet} onClick={handleExportCSV}>Export CSV</Button>
          <Button variant="primary" icon={FileJson} onClick={handleExportJSON}>Export JSON</Button>
        </div>
        <input name="backup-file"
          ref={fileInputRef}
          type="file"
          accept=".json,.csv,application/json,text/csv"
          onChange={handleFileChange}
          hidden
        />
        <button type="button" className="ip-set-drop" onClick={() => fileInputRef.current?.click()}>
          <Upload aria-hidden />
          Import a JSON backup or CSV workouts
        </button>
      </section>

      {/* Feedback */}
      <section className="ip-modal-sec ip-modal-divide">
        <h3 className="ip-modal-h">Feedback</h3>
        <button type="button" className="ip-set-fbcard" onClick={() => { setFbState("idle"); setView("feedback"); }}>
          <span className="ip-set-fbcard-ic"><MessageSquare aria-hidden /></span>
          <span className="ip-set-fbcard-t">
            <b>Send feedback</b>
            <span>Found a bug, missing an exercise, or want something changed? It takes a minute.</span>
          </span>
          <ChevronRight className="ip-set-fbcard-go" aria-hidden />
        </button>
      </section>

      {/* Sign out */}
      <section className="ip-modal-sec ip-modal-divide">
        <h3 className="ip-modal-h">Sign out</h3>
        <p className="ip-modal-lede">
          {confirmClear
            ? "Removes IronPulse data from this browser, including Apple Watch data, which is kept only on this device. Your sheet keeps everything else."
            : "Signing out keeps your data on this device. Clearing also removes it from this browser."}
        </p>
        <div className="ip-set-two">
          <Button variant="danger" icon={LogOut} onClick={() => onSignOut(false)}>Sign out</Button>
          {confirmClear ? (
            <Button variant="danger" icon={Trash2} onClick={() => onSignOut(true)}>{dirty ? "Sign out and lose unsaved changes" : "Yes, sign out and clear"}</Button>
          ) : (
            <Button variant="danger-ghost" className="ip-btn-danger-soft" icon={Trash2} onClick={() => setConfirmClear(true)}>Sign out and clear this device</Button>
          )}
        </div>
      </section>
      </div>
    </Modal>
  );
};
