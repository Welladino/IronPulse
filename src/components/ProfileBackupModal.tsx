import React, { useRef, useState } from "react";
import {
  X,
  UserPlus,
  Check,
  Upload,
  FileSpreadsheet,
  FileJson,
  Trash2,
  Edit3,
  AlertCircle,
  Copy,
  CloudUpload,
  CloudDownload,
  Loader2,
  Link2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { ExerciseDBItem, FitnessGoal, UserProfile, WeightUnit } from "../types";
import { exportProfileToCSV, parseCSVToWorkouts } from "../lib/storage";
import { APPS_SCRIPT_CODE } from "../lib/appsScriptTemplate";

interface ProfileBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  sheetSyncUrl: string;
  autoSyncSheet: boolean;
  lastSheetSyncAt?: string;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string, age: number, goal: FitnessGoal) => void;
  onRenameProfile: (id: string, newName: string) => void;
  onDeleteProfile: (id: string) => void;
  onSetUnit: (unit: WeightUnit) => void;
  onImportProfileData: (imported: Partial<UserProfile>, mode: "json" | "csv") => void;
  onSaveSheetConfig: (url: string, autoSync: boolean) => void;
  onPushToSheet: (urlOverride?: string) => Promise<{ sheetTitle?: string; workoutRows?: number }>;
  onPullFromSheet: (urlOverride?: string) => Promise<{ sheetTitle?: string; count: number }>;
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
  sheetSyncUrl,
  autoSyncSheet,
  lastSheetSyncAt,
  onSelectProfile,
  onAddProfile,
  onRenameProfile,
  onDeleteProfile,
  onSetUnit,
  onImportProfileData,
  onSaveSheetConfig,
  onPushToSheet,
  onPullFromSheet,
  exerciseMap,
}) => {
  const [newName, setNewName] = useState("");
  const [newAge, setNewAge] = useState(30);
  const [newGoal, setNewGoal] = useState<FitnessGoal>("Hypertrophy");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Google Sheets Apps Script state
  const [urlInput, setUrlInput] = useState(sheetSyncUrl);
  const [showGuide, setShowGuide] = useState(!sheetSyncUrl);
  const [copiedCode, setCopiedCode] = useState(false);
  const [syncBusy, setSyncBusy] = useState<"test" | "push" | "pull" | null>(null);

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

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddProfile(newName.trim(), newAge, newGoal);
    setNewName("");
    setFeedback({ type: "ok", text: `Created profile "${newName.trim()}" (${newGoal}).` });
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setFeedback({ type: "err", text: "Could not copy to clipboard." });
    }
  };

  const handleTestSheet = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setSyncBusy("test");
    setFeedback(null);
    try {
      const res = await fetch("/api/sheets/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scriptUrl: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Connection test failed");
      onSaveSheetConfig(trimmed, autoSyncSheet);
      setFeedback({
        type: "ok",
        text: `Connected to Google Sheet "${data.sheetTitle || "Spreadsheet"}".`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to connect Google Sheet.",
      });
    } finally {
      setSyncBusy(null);
    }
  };

  const handlePush = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setSyncBusy("push");
    setFeedback(null);
    try {
      onSaveSheetConfig(trimmed, autoSyncSheet);
      const data = await onPushToSheet(trimmed);
      setFeedback({
        type: "ok",
        text: `Saved all profiles to "${data.sheetTitle || "Google Sheet"}" (${data.workoutRows ?? 0} set rows synced).`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Push to Google Sheet failed.",
      });
    } finally {
      setSyncBusy(null);
    }
  };

  const handlePull = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setSyncBusy("pull");
    setFeedback(null);
    try {
      onSaveSheetConfig(trimmed, autoSyncSheet);
      const data = await onPullFromSheet(trimmed);
      setFeedback({
        type: "ok",
        text:
          data.count > 0
            ? `Loaded ${data.count} profile(s) from "${data.sheetTitle || "Google Sheet"}".`
            : `Connected to "${data.sheetTitle || "Google Sheet"}", but no saved AppState rows found yet. Tap Push to Sheet first.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Load from Google Sheet failed.",
      });
    } finally {
      setSyncBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-settings-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between shrink-0">
          <h2 id="profile-settings-title" className="font-display text-2xl font-bold text-white">
            Profiles, Google Sheets DB & Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6">
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-sm flex items-start gap-2.5 ${
                feedback.type === "ok"
                  ? "bg-lime-400/10 border-lime-400/30 text-lime-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Training Profiles */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-200 mb-3">
              Training Profiles (Different Goals & Ages)
            </h3>
            <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/60">
              {profiles.map((p) => {
                const isActive = p.id === activeProfile.id;
                const isEditing = editingId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    {isEditing ? (
                      <form
                        className="flex-1 flex items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingName.trim()) {
                            onRenameProfile(p.id, editingName.trim());
                          }
                          setEditingId(null);
                        }}
                      >
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                          className="flex-1 min-h-[40px] px-3 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-white focus:outline-none focus:border-lime-400"
                        />
                        <button
                          type="submit"
                          className="min-h-[40px] px-3 rounded-lg bg-lime-400 text-zinc-950 text-xs font-bold"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onSelectProfile(p.id)}
                          className="flex-1 min-h-[44px] flex items-center gap-3 text-left min-w-0"
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                              isActive
                                ? "bg-lime-400 border-lime-400 text-zinc-950"
                                : "border-zinc-700 text-transparent"
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-xs text-zinc-400 truncate">
                              Age {p.age} · {p.goals.slice(0, 2).join(", ")}
                              {p.goals.length > 2 ? ` +${p.goals.length - 2}` : ""} · W{p.quarterPlan.currentWeek}/12
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(p.id);
                              setEditingName(p.name);
                            }}
                            aria-label={`Rename ${p.name}`}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {profiles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteProfile(p.id)}
                              aria-label={`Delete ${p.name}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAdd} className="mt-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Profile name (e.g. Marathon Prep)"
                  className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
                />
                <input
                  type="number"
                  min={13}
                  max={95}
                  value={newAge}
                  onChange={(e) => setNewAge(Number(e.target.value) || 30)}
                  aria-label="Age"
                  placeholder="Age"
                  className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm text-white focus:outline-none focus:border-lime-400"
                />
                <select
                  value={newGoal}
                  onChange={(e) => setNewGoal(e.target.value as FitnessGoal)}
                  aria-label="Primary goal"
                  className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-lime-400"
                >
                  {STARTER_GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={!newName.trim()}
                className="w-full min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4 text-lime-400" />
                Create Profile
              </button>
            </form>
          </div>

          {/* Google Sheets Live DB (Apps Script) */}
          <section className="bg-zinc-950/70 border border-zinc-800 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-lime-400" />
                  Google Sheets Database (Apps Script)
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Sync all profiles, 12-week quarter plans, routines, and workouts to your Sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide((s) => !s)}
                className="min-h-[36px] px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1 shrink-0"
              >
                Setup
                {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {showGuide && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 space-y-2.5 text-xs text-zinc-300">
                <ol className="space-y-1 list-decimal list-inside leading-relaxed">
                  <li>
                    Open a blank spreadsheet at <span className="text-white font-medium">sheets.new</span>.
                  </li>
                  <li>
                    Click <span className="text-white font-medium">Extensions → Apps Script</span>, delete placeholder code, and paste the script below.
                  </li>
                  <li>
                    Click <span className="text-white font-medium">Deploy → New deployment → Web app</span>. Set <span className="text-white font-medium">Execute as: Me</span> and <span className="text-white font-medium">Who has access: Anyone</span>.
                  </li>
                  <li>Copy the Web app URL ending in <span className="font-mono text-lime-300">/exec</span> and paste it below.</li>
                </ol>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-4 h-4 text-lime-400" />
                      Copied Apps Script Code!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-lime-400" />
                      Copy Apps Script Code
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
                />
                <button
                  type="button"
                  onClick={handleTestSheet}
                  disabled={!urlInput.trim() || syncBusy !== null}
                  className="min-h-[44px] px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {syncBusy === "test" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Link2 className="w-4 h-4 text-lime-400" />
                  )}
                  Connect
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handlePush}
                  disabled={!urlInput.trim() || syncBusy !== null}
                  className="min-h-[44px] px-3 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  {syncBusy === "push" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudUpload className="w-4 h-4" />
                  )}
                  Push to Sheet
                </button>
                <button
                  type="button"
                  onClick={handlePull}
                  disabled={!urlInput.trim() || syncBusy !== null}
                  className="min-h-[44px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  {syncBusy === "pull" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudDownload className="w-4 h-4 text-lime-400" />
                  )}
                  Pull from Sheet
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSyncSheet}
                    onChange={(e) => onSaveSheetConfig(urlInput.trim(), e.target.checked)}
                    className="w-4 h-4 rounded accent-lime-400"
                  />
                  Auto-sync when finishing a workout
                </label>
                {lastSheetSyncAt && (
                  <span className="text-[11px] font-mono-num text-zinc-500">
                    Synced {new Date(lastSheetSyncAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Weight Unit */}
          <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
            <div>
              <div className="text-sm font-semibold text-zinc-200">Weight Units</div>
              <div className="text-xs text-zinc-400">Used for logging and charts</div>
            </div>
            <div className="flex p-1 rounded-xl bg-zinc-950 border border-zinc-800">
              {(["kg", "lbs"] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onSetUnit(u)}
                  className={`min-h-[38px] px-4 rounded-lg text-xs font-bold uppercase transition-colors ${
                    activeProfile.unit === u
                      ? "bg-lime-400 text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Local File Export / Import */}
          <div className="pt-4 border-t border-zinc-800 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-200">
                File Export & Import
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Download CSV or JSON files anytime, or import a backup file.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportCSV}
                className="min-h-[48px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 text-lime-400" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportJSON}
                className="min-h-[48px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <FileJson className="w-4 h-4 text-lime-400" />
                Export JSON
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[48px] px-4 rounded-xl border border-dashed border-zinc-700 hover:border-lime-400/60 hover:bg-zinc-800/40 text-zinc-300 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import JSON Backup or CSV Workouts
            </button>
          </div>
        </div>

        <div className="p-4 border-t border-zinc-800 bg-zinc-900 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm transition-colors flex items-center justify-center"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
