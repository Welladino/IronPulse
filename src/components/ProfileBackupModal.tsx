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
  Smartphone,
  Copy,
  Share2,
  Watch,
} from "lucide-react";
import { WatchShortcutView } from "./WatchShortcut/WatchShortcutView";
import { getScriptUrl, phoneLink } from "../data/bridge";
import { cx } from "./ui/utils";
import { ExerciseDBItem, FitnessGoal, UserProfile, WeightUnit } from "../types";
import { exportTrainingFile, parseTrainingFile, previewImport, type TrainingImport } from "../data/trainingFile";
import type { SyncState } from "../hooks/useSheetSync";
import { Button, IconButton, Modal, MultiSelect, QrCode, SegmentedControl, Select, Tag, TextField } from "./ui";
import { FEEDBACK_MAX, sendFeedback } from "../data/feedback";
import { AiProviderSection } from "../pages/coach/AiProviderSection";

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
  onClearWorkouts: (id: string) => void;
  onSetUnit: (unit: WeightUnit) => void;
  onImportProfileData: (imported: Partial<UserProfile>) => void;
  onApplyTrainingImport: (imp: TrainingImport) => void;
  /** Turn the Watch shortcut on or off for the active profile. */
  onSetWatchShortcut: (on: boolean) => void;
  exerciseMap: Map<string, ExerciseDBItem>;
}

const STARTER_GOALS: FitnessGoal[] = [
  "Hypertrophy",
  "Strength",
  "Fat Loss",
  "Stamina & Cardio",
  "Flexibility & Mobility",
  "Core Stability",
  "Stabiliser work",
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
  onClearWorkouts,
  onSetUnit,
  onImportProfileData,
  onApplyTrainingImport,
  onSetWatchShortcut,
  exerciseMap,
}) => {
  const [newName, setNewName] = useState("");
  const [newAge, setNewAge] = useState(30);
  const [newGoals, setNewGoals] = useState<FitnessGoal[]>(["Hypertrophy"]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [imp, setImp] = useState<{ name: string; data: TrainingImport } | null>(null);

  const [confirmClear, setConfirmClear] = useState(false);
  // Clearing a profile's workouts: which profile, and the second click that confirms it.
  const [wipeId, setWipeId] = useState<string | null>(null);
  const [wipeAsk, setWipeAsk] = useState(false);
  const [wiped, setWiped] = useState<string | null>(null);

  const [view, setView] = useState<"main" | "feedback" | "import" | "phone" | "watch">("main");
  // Open on your phone: a link to this site with the script's address, shown as a QR code.
  const scriptUrl = getScriptUrl();
  const link = scriptUrl ? phoneLink(scriptUrl) : null;
  const [linkCopied, setLinkCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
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

  const safeName = activeProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const today = new Date().toISOString().slice(0, 10);

  const handleExportBackup = () => {
    triggerDownload(`ironpulse-${safeName}-device-backup-${today}.json`, JSON.stringify(activeProfile, null, 2), "application/json");
    setFeedback({ type: "ok", text: `Downloaded ${activeProfile.name}'s device backup.` });
  };

  const handleExportTraining = () => {
    triggerDownload(`ironpulse-${safeName}-training-${today}.csv`, exportTrainingFile(activeProfile), "text/csv;charset=utf-8;");
    setFeedback({ type: "ok", text: "Downloaded your training file. Open it in Sheets or Excel, or give it to your own AI." });
  };

  const handleTrainingFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = parseTrainingFile(await file.text(), activeProfile, exerciseMap);
      if (!data.routines.length && !data.workouts.length) {
        setFeedback({ type: "err", text: data.problems[0] ?? "Nothing to import in that file. Use a training file or workouts CSV from IronPulse, or one made with the skills." });
        return;
      }
      setFeedback(null);
      setImp({ name: file.name, data });
      setView("import");
    } catch {
      setFeedback({ type: "err", text: "Couldn't read that file. Pick a CSV from IronPulse or one made with the skills." });
    }
  };

  const handleBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<UserProfile>;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid JSON");
      onImportProfileData(parsed);
      setFeedback({ type: "ok", text: `Restored the device backup into ${activeProfile.name}.` });
    } catch {
      setFeedback({ type: "err", text: "Couldn't read that file. Pick a device backup (.json) from IronPulse." });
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

  if (view === "import" && imp) {
    const pv = previewImport(activeProfile, imp.data);
    const cancel = () => { setImp(null); setView("main"); };
    const apply = () => {
      onApplyTrainingImport(imp.data);
      const bits = [pv.routines.length && "routine updated", pv.newWorkouts && `${pv.newWorkouts} workout${pv.newWorkouts === 1 ? "" : "s"} added`].filter(Boolean);
      setFeedback({ type: "ok", text: `Imported into ${activeProfile.name}: ${bits.join(", ")}.` });
      setImp(null);
      setView("main");
    };
    return (
      <Modal
        open
        onClose={onClose}
        size="lg"
        eyebrow="Settings"
        title="Check before importing"
        footer={<>
          <Button variant="ghost" icon={ArrowLeft} onClick={cancel}>Back</Button>
          <Button variant="primary" icon={Check} disabled={!pv.hasChanges} onClick={apply}>{pv.hasChanges ? "Import" : "Nothing to import"}</Button>
        </>}
      >
        <div className="ip-set-view" key="import">
          <p className="ip-modal-lede">From <b>{imp.name}</b> into <b>{activeProfile.name}</b>. Your profile, injuries, tracks and phases stay as they are.</p>
          <section className="ip-modal-sec">
            <h3 className="ip-modal-h">Routine</h3>
            {pv.routines.length ? pv.routines.map((r) => (
              <div key={r.label} className="ip-imp-group">
                <b>{r.label}</b>
                <ul>{r.lines.map((l) => <li key={l}>{l}</li>)}</ul>
              </div>
            )) : <p className="ip-modal-lede">{imp.data.routines.length ? "No changes." : "Not in this file."}</p>}
            {pv.routines.length > 0 && <p className="ip-imp-note">Each routine listed is replaced by the one in the file.</p>}
          </section>
          <section className="ip-modal-sec">
            <h3 className="ip-modal-h">Workouts</h3>
            <p className="ip-modal-lede">
              {pv.newWorkouts ? `${pv.newWorkouts} new workout${pv.newWorkouts === 1 ? "" : "s"} will be added.` : "No new workouts."}
              {pv.skippedWorkouts ? ` ${pv.skippedWorkouts} already here (same day and name) will be skipped.` : ""}
            </p>
          </section>
          {(imp.data.unmatched.length > 0 || imp.data.problems.length > 0) && (
            <section className="ip-modal-sec">
              <h3 className="ip-modal-h">Check these</h3>
              {imp.data.unmatched.length > 0 && (
                <div className="ip-modal-error" role="status"><AlertCircle aria-hidden /><span>Not in the exercise library, so they'll have no picture or muscle info: {imp.data.unmatched.join(", ")}. Fix the names in the file and import again, or import as is.</span></div>
              )}
              {imp.data.problems.map((p) => (
                <div key={p} className="ip-modal-error" role="status"><AlertCircle aria-hidden /><span>{p}</span></div>
              ))}
            </section>
          )}
        </div>
      </Modal>
    );
  }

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
              <p className="ip-modal-lede">Found a bug, missing an exercise, or want something changed? Tell us here. Only what you type is sent. Don't include your AI key.</p>
              <TextField label="Your feedback" multiline rows={7} max={FEEDBACK_MAX} value={fbText} onChange={(v) => { setFbText(v.slice(0, FEEDBACK_MAX)); if (fbState === "error") setFbState("idle"); }} placeholder="What happened, or what would you like?" name="message" />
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

  if (view === "phone" && link) {
    const copyLink = async () => {
      try {
        await navigator.clipboard.writeText(link);
        setLinkCopied(true);
        window.setTimeout(() => setLinkCopied(false), 2500);
      } catch {
        /* The QR code still works. */
      }
    };
    const shareLink = () => { navigator.share({ title: "IronPulse", url: link }).catch(() => {}); };
    return (
      <Modal
        open
        onClose={onClose}
        size="md"
        eyebrow="Settings"
        title="Open on your phone"
        footer={<Button variant="ghost" icon={ArrowLeft} onClick={() => setView("main")}>Back</Button>}
      >
        <div className="ip-set-view ip-set-phone" key="phone">
          <QrCode value={link} label="QR code that opens IronPulse with your script" />
          <p className="ip-modal-lede">Point your phone's camera at the code. IronPulse opens with your script filled in. Tap <b>Sign in</b> with the same Google account.</p>
          <div className="ip-set-phone-acts">
            <Button size="sm" icon={linkCopied ? Check : Copy} onClick={copyLink}>{linkCopied ? "Copied" : "Copy link"}</Button>
            {canShare && <Button size="sm" icon={Share2} onClick={shareLink}>Share link</Button>}
          </div>
          <p className="ip-set-note">The link holds your script's address, not a password. Only you can sign in through it.</p>
        </div>
      </Modal>
    );
  }

  if (view === "watch") {
    return (
      <Modal
        open
        onClose={onClose}
        size="md"
        eyebrow="Settings"
        title="Watch shortcut"
        footer={<Button variant="ghost" icon={ArrowLeft} onClick={() => setView("main")}>Back</Button>}
      >
        <WatchShortcutView on={!!activeProfile.watchShortcut} onTurn={onSetWatchShortcut} />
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

      {/* Open on your phone */}
      {signedIn && link && (
        <section className="ip-modal-sec">
          <button type="button" className="ip-set-fbcard" onClick={() => setView("phone")}>
            <span className="ip-set-fbcard-ic"><Smartphone aria-hidden /></span>
            <span className="ip-set-fbcard-t">
              <b>Open on your phone</b>
              <span>Scan a code to use IronPulse on your phone, without pasting your script's address.</span>
            </span>
            <ChevronRight className="ip-set-fbcard-go" aria-hidden />
          </button>
        </section>
      )}

      {/* Watch shortcut */}
      {signedIn && link && (
        <section className="ip-modal-sec">
          <button type="button" className="ip-set-fbcard" onClick={() => setView("watch")}>
            <span className="ip-set-fbcard-ic"><Watch aria-hidden /></span>
            <span className="ip-set-fbcard-t">
              <b>Watch shortcut</b>
              <span>{activeProfile.watchShortcut ? "On. Run a session from your Apple Watch, one tap per set." : "Run a session from your Apple Watch, one tap per set."}</span>
            </span>
            <ChevronRight className="ip-set-fbcard-go" aria-hidden />
          </button>
        </section>
      )}

      <AiProviderSection />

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

      {/* Training file */}
      <section className="ip-modal-sec ip-modal-divide">
        <h3 className="ip-modal-h">Your training file</h3>
        <p className="ip-modal-lede">One CSV with your profile, plan, routine and every set you've logged. Open it in Sheets or Excel, or talk it through with your own AI (see Skills on the AI coach page), then import the changes here. Importing shows you what will change first.</p>
        <div className="ip-set-two">
          <Button variant="primary" icon={FileSpreadsheet} onClick={handleExportTraining}>Export my training (CSV)</Button>
          <Button variant="secondary" icon={Upload} onClick={() => fileInputRef.current?.click()}>Import a training file</Button>
        </div>
        <input name="training-file" ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={handleTrainingFile} hidden />
      </section>

      {/* Device backup */}
      <section className="ip-modal-sec ip-modal-divide">
        <h3 className="ip-modal-h">Device backup</h3>
        <p className="ip-modal-lede">Everything on this device in one file, including Apple Watch data and chat, which aren't in the training file. Restoring replaces this profile's data with the backup's.</p>
        <div className="ip-set-two">
          <Button variant="secondary" icon={FileJson} onClick={handleExportBackup}>Download device backup</Button>
          <Button variant="secondary" icon={Upload} onClick={() => backupInputRef.current?.click()}>Restore a backup</Button>
        </div>
        <input name="backup-file" ref={backupInputRef} type="file" accept=".json,application/json" onChange={handleBackupFile} hidden />
      </section>

      {/* Clear workout data */}
      {(() => {
        const target = profiles.find((p) => p.id === (wipeId ?? activeProfile.id)) ?? activeProfile;
        const n = target.workoutHistory.length;
        const tests = target.testDays?.length ?? 0;
        const built = n > 0 || tests > 0 || !!target.activeSession || target.routineDays.length > 0 || !!target.quarterPlan.startDate;
        return (
          <section className="ip-modal-sec ip-modal-divide">
            <h3 className="ip-modal-h">Start your training again</h3>
            <p className="ip-modal-lede">Clears a profile's routine, calendar, logged workouts, any session in progress and test day results. Its Profile answers and tracks stay, so you can build a new routine straight away. Chat and Apple Watch data stay too. Download a backup first if you might want any of it back.</p>
            <div className={cx("ip-set-wipe", profiles.length < 2 && "is-solo")}>
              {profiles.length > 1 && (
                <Select<string>
                  block
                  label="Profile"
                  value={target.id}
                  options={profiles.map((p) => ({ value: p.id, label: p.name, hint: `${p.routineDays.length} routine days · ${p.workoutHistory.length} workouts` }))}
                  onChange={(v) => { setWipeId(v); setWipeAsk(false); setWiped(null); }}
                />
              )}
              <div className="ip-set-wipe-act">
                {wiped === target.id ? (
                  <Button variant="ghost" icon={Check} disabled>Cleared</Button>
                ) : wipeAsk ? (
                  <>
                    <Button variant="ghost" onClick={() => setWipeAsk(false)}>Cancel</Button>
                    <Button variant="danger" icon={Trash2} onClick={() => { onClearWorkouts(target.id); setWipeAsk(false); setWiped(target.id); }}>
                      Yes, clear the routine{n ? ` and ${n} workout${n === 1 ? "" : "s"}` : ""}
                    </Button>
                  </>
                ) : (
                  <Button variant="danger-ghost" className="ip-btn-danger-soft" icon={Trash2} disabled={!built} onClick={() => setWipeAsk(true)}>
                    {built ? `Clear ${target.name}'s training` : "Nothing to clear"}
                  </Button>
                )}
              </div>
            </div>
          </section>
        );
      })()}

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
