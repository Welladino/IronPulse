import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Plus,
  Trash2,
  Check,
  Loader2,
  AlertCircle,
  Dumbbell,
  HeartPulse,
  Flame,
  Flower2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  SplitProgressionMode,
  SplitStyle,
  TrainingMethod,
  TrainingTrack,
  TrainingTrackType,
  UserProfile,
} from "../types";
import { uid } from "../lib/storage";

interface TrainingTracksViewProps {
  profile: UserProfile;
  exerciseCount: number;
  aiLoading: boolean;
  aiError: string | null;
  aiSummary: string | null;
  onUpdateTracks: (tracks: TrainingTrack[]) => void;
  onSetRolloutMode: (mode: SplitProgressionMode) => void;
  onGenerateCombined: () => void;
}

const SPLIT_OPTIONS: SplitStyle[] = [
  "Full Body",
  "Upper / Lower",
  "Push / Pull / Legs",
  "Arnold Split",
  "Body-Part (Bro) Split",
  "Athletic Hybrid",
  "Mobility & Rehab Focus",
];

const METHOD_OPTIONS: { id: TrainingMethod; hint: string }[] = [
  { id: "Traditional Straight Sets", hint: "Progressive overload" },
  { id: "PNF Stretching (Contract-Relax)", hint: "6s contract + 20s relax" },
  { id: "Yoga Flow & Breathwork", hint: "Asanas & breath holds" },
  { id: "Slow Eccentric & Isometric", hint: "3-4s tempo tendon control" },
  { id: "Supersets & Circuits", hint: "Paired time-saving sets" },
  { id: "Plyometrics & Power", hint: "Explosive speed drills" },
  { id: "Drop Sets & Finishers", hint: "Metabolic isolation overload" },
  { id: "HIIT & Zone 2 Cardio", hint: "Intervals & aerobic base" },
];

const TRACK_PRESETS: {
  type: TrainingTrackType;
  label: string;
  defaults: Omit<TrainingTrack, "id">;
}[] = [
  {
    type: "Strength & Conditioning",
    label: "Strength Track",
    defaults: {
      name: "Strength & Conditioning",
      type: "Strength & Conditioning",
      enabled: true,
      scheduleMode: "dedicated_days",
      daysPerWeek: 3,
      goals: ["Hypertrophy", "Strength"],
      splitStyles: ["Upper / Lower", "Push / Pull / Legs"],
      trainingMethods: ["Traditional Straight Sets", "Slow Eccentric & Isometric"],
      notes: "Compound lifts first, then targeted isolation",
    },
  },
  {
    type: "Yoga & Flexibility",
    label: "Yoga & PNF Track",
    defaults: {
      name: "Yoga, PNF & Flexibility",
      type: "Yoga & Flexibility",
      enabled: true,
      scheduleMode: "dedicated_days",
      daysPerWeek: 2,
      goals: ["Flexibility & Mobility"],
      splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["Yoga Flow & Breathwork", "PNF Stretching (Contract-Relax)"],
      notes: "Yoga poses + contract-relax stretching for mobility",
    },
  },
  {
    type: "Stamina & Cardio",
    label: "Stamina Track",
    defaults: {
      name: "Stamina & Conditioning",
      type: "Stamina & Cardio",
      enabled: true,
      scheduleMode: "dedicated_days",
      daysPerWeek: 1,
      goals: ["Stamina & Cardio", "Fat Loss"],
      splitStyles: ["Athletic Hybrid"],
      trainingMethods: ["HIIT & Zone 2 Cardio", "Supersets & Circuits"],
      notes: "Aerobic base and high-output work capacity",
    },
  },
  {
    type: "Injury Rehab & Mobility",
    label: "Rehab Track",
    defaults: {
      name: "Injury Rehab & Prehab",
      type: "Injury Rehab & Mobility",
      enabled: true,
      scheduleMode: "daily_addon",
      daysPerWeek: 1,
      goals: ["Injury Rehab", "Core Stability"],
      splitStyles: ["Mobility & Rehab Focus"],
      trainingMethods: ["Slow Eccentric & Isometric", "PNF Stretching (Contract-Relax)"],
      notes: "Joint prep and stability drills before lifts",
    },
  },
];

function getTrackIcon(type: TrainingTrackType) {
  switch (type) {
    case "Strength & Conditioning":
      return Dumbbell;
    case "Yoga & Flexibility":
      return Flower2;
    case "Stamina & Cardio":
      return Flame;
    case "Injury Rehab & Mobility":
      return HeartPulse;
  }
}

export const TrainingTracksView: React.FC<TrainingTracksViewProps> = ({
  profile,
  exerciseCount,
  aiLoading,
  aiError,
  aiSummary,
  onUpdateTracks,
  onSetRolloutMode,
  onGenerateCombined,
}) => {
  const tracks = profile.quarterPlan.tracks ?? [];
  const rolloutMode = profile.quarterPlan.splitProgressionMode ?? "gradual";
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);

  const editingTrack = tracks.find((t) => t.id === editingTrackId) ?? null;

  useEffect(() => {
    if (!editingTrackId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditingTrackId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingTrackId]);

  const updateTrack = (id: string, patch: Partial<TrainingTrack>) => {
    onUpdateTracks(
      tracks.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  };

  const toggleTrackSplit = (track: TrainingTrack, split: SplitStyle) => {
    const exists = track.splitStyles.includes(split);
    const next = exists
      ? track.splitStyles.length > 1
        ? track.splitStyles.filter((s) => s !== split)
        : track.splitStyles
      : [...track.splitStyles, split];
    updateTrack(track.id, { splitStyles: next });
  };

  const toggleTrackMethod = (track: TrainingTrack, method: TrainingMethod) => {
    const exists = track.trainingMethods.includes(method);
    const next = exists
      ? track.trainingMethods.length > 1
        ? track.trainingMethods.filter((m) => m !== method)
        : track.trainingMethods
      : [...track.trainingMethods, method];
    updateTrack(track.id, { trainingMethods: next });
  };

  const handleAddPreset = (preset: (typeof TRACK_PRESETS)[number]) => {
    const created: TrainingTrack = {
      ...preset.defaults,
      id: uid("trk"),
    };
    onUpdateTracks([...tracks, created]);
    setEditingTrackId(created.id);
  };

  const handleRemoveTrack = (id: string) => {
    if (tracks.length <= 1) return;
    if (editingTrackId === id) setEditingTrackId(null);
    onUpdateTracks(tracks.filter((t) => t.id !== id));
  };

  const activeTracks = tracks.filter((t) => t.enabled);
  const dedicatedDays = activeTracks
    .filter((t) => t.scheduleMode === "dedicated_days")
    .reduce((acc, t) => acc + (t.daysPerWeek || 1), 0);
  const addonCount = activeTracks.filter((t) => t.scheduleMode === "daily_addon").length;

  return (
    <div className="space-y-7">
      {/* Unboxed Summary Header + Primary Generate Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white">
            Weekly Pillars for {profile.name}
          </h2>
          <p className="text-sm text-zinc-400">
            Combine strength, yoga, stamina, and rehab into one weekly schedule.
          </p>
          <p className="text-xs font-mono-num text-lime-400 pt-0.5">
            {activeTracks.length} active · {Math.min(7, dedicatedDays)} dedicated days/wk
            {addonCount > 0 ? ` + ${addonCount} daily add-on` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerateCombined}
          disabled={aiLoading || activeTracks.length === 0 || exerciseCount === 0}
          className="min-h-[48px] px-5 rounded-2xl bg-lime-400 hover:bg-lime-300 disabled:opacity-45 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          {aiLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Building Weekly Plan...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Weekly Plan
            </>
          )}
        </button>
      </div>

      {aiError && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{aiError}</span>
        </div>
      )}

      {aiSummary && (
        <div className="p-4 rounded-2xl bg-lime-400/10 border border-lime-400/25 text-sm text-lime-200">
          {aiSummary}
        </div>
      )}

      {/* Calm 2-Option Quarter Rollout */}
      <div className="space-y-2.5">
        <div className="text-xs font-medium text-zinc-400">
          Quarter Rollout (Weeks 1–12)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSetRolloutMode("gradual")}
            className={`min-h-[56px] px-4 py-3.5 rounded-2xl border text-left transition-colors ${
              rolloutMode === "gradual"
                ? "bg-lime-400/10 border-lime-400/60 text-white"
                : "bg-zinc-900/70 border-zinc-800/80 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            <div className="text-sm font-semibold">Gradual Quarter Ramp</div>
            <div className="text-xs text-zinc-400 mt-0.5">
              Start foundational in Weeks 1–3, then phase in specialized splits.
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSetRolloutMode("immediate")}
            className={`min-h-[56px] px-4 py-3.5 rounded-2xl border text-left transition-colors ${
              rolloutMode === "immediate"
                ? "bg-lime-400/10 border-lime-400/60 text-white"
                : "bg-zinc-900/70 border-zinc-800/80 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            <div className="text-sm font-semibold">Start All Immediately</div>
            <div className="text-xs text-zinc-400 mt-0.5">
              Run every active track and selected split from Week 1.
            </div>
          </button>
        </div>
      </div>

      {/* Airy Single-Elevation Track List */}
      <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl divide-y divide-zinc-800/70">
        {tracks.map((track) => {
          const Icon = getTrackIcon(track.type);
          const summaryParts = [
            ...track.trainingMethods.slice(0, 2),
            ...(track.type !== "Yoga & Flexibility" ? track.splitStyles.slice(0, 2) : []),
          ];

          return (
            <div
              key={track.id}
              className={`p-5 sm:px-6 flex items-center justify-between gap-4 transition-opacity ${
                track.enabled ? "opacity-100" : "opacity-55"
              }`}
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => updateTrack(track.id, { enabled: !track.enabled })}
                  aria-label={`Toggle ${track.name}`}
                  className={`mt-0.5 w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    track.enabled
                      ? "bg-lime-400/15 text-lime-400"
                      : "bg-zinc-950 text-zinc-500"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h3 className="text-base font-bold text-white truncate">
                      {track.name}
                    </h3>
                    <span className="text-xs font-mono-num font-semibold text-lime-400 shrink-0">
                      {track.enabled
                        ? track.scheduleMode === "dedicated_days"
                          ? `${track.daysPerWeek}d / wk`
                          : "Daily add-on"
                        : "Paused"}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-400 truncate">
                    {track.type} · {summaryParts.join(" · ")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingTrackId(track.id)}
                  aria-label={`Configure ${track.name}`}
                  className="min-h-[44px] px-3.5 rounded-xl bg-zinc-950/70 hover:bg-zinc-800 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-lime-400" />
                  <span className="hidden sm:inline">Configure</span>
                </button>
                {tracks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTrack(track.id)}
                    aria-label={`Delete ${track.name}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-zinc-950/70 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Clean Add Track Row */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-zinc-500 mr-1">Add Track:</span>
        {TRACK_PRESETS.map((preset) => (
          <button
            key={preset.type}
            type="button"
            onClick={() => handleAddPreset(preset)}
            className="min-h-[40px] px-3.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-lime-400" />
            {preset.label}
          </button>
        ))}
      </div>

      {/* Track Configuration Sheet / Modal */}
      {editingTrack && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Configure ${editingTrack.name}`}
          onClick={() => setEditingTrackId(null)}
        >
          <div
            className="w-full sm:max-w-xl bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-3xl p-6 max-h-[88vh] flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-lime-400">
                  {editingTrack.type}
                </div>
                <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                  Configure Track
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTrackId(null)}
                aria-label="Close track settings"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-6 pr-1">
              {/* Track Name */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">Track Title</span>
                <input
                  type="text"
                  value={editingTrack.name}
                  onChange={(e) =>
                    updateTrack(editingTrack.id, { name: e.target.value })
                  }
                  className="w-full min-h-[46px] px-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-sm font-semibold text-white focus:outline-none focus:border-lime-400"
                />
              </label>

              {/* Weekly Scheduling */}
              <div className="space-y-3">
                <span className="block text-xs font-medium text-zinc-400">
                  Weekly Scheduling
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateTrack(editingTrack.id, { scheduleMode: "dedicated_days" })
                    }
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      editingTrack.scheduleMode === "dedicated_days"
                        ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    Dedicated Days
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTrack(editingTrack.id, { scheduleMode: "daily_addon" })
                    }
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      editingTrack.scheduleMode === "daily_addon"
                        ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    Daily Warm-Up / Finisher
                  </button>
                </div>

                {editingTrack.scheduleMode === "dedicated_days" && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-zinc-400">Days per week</span>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            updateTrack(editingTrack.id, { daysPerWeek: n })
                          }
                          className={`w-10 h-10 rounded-xl font-mono-num text-xs font-bold border transition-colors ${
                            editingTrack.daysPerWeek === n
                              ? "bg-lime-400 border-lime-400 text-zinc-950"
                              : "bg-zinc-950 border-zinc-800 text-zinc-300"
                          }`}
                        >
                          {n}d
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-select Splits */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-400">
                  Split Styles (Select 1 or More)
                </span>
                <div className="flex flex-wrap gap-2">
                  {SPLIT_OPTIONS.map((sp) => {
                    const sel = editingTrack.splitStyles.includes(sp);
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => toggleTrackSplit(editingTrack, sp)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                          sel
                            ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                            : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {sel && <Check className="w-3.5 h-3.5" />}
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-select Training Methods */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-400">
                  Training Methods & Techniques
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {METHOD_OPTIONS.map((m) => {
                    const sel = editingTrack.trainingMethods.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleTrackMethod(editingTrack, m.id)}
                        className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                          sel
                            ? "bg-sky-400/15 border-sky-400/60 text-white"
                            : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{m.id}</div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {m.hint}
                          </div>
                        </div>
                        {sel && <Check className="w-4 h-4 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Notes */}
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-400">
                  Notes for AI Coach
                </span>
                <input
                  type="text"
                  value={editingTrack.notes ?? ""}
                  onChange={(e) =>
                    updateTrack(editingTrack.id, { notes: e.target.value })
                  }
                  placeholder="e.g., Focus on hip openers and thoracic mobility"
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => setEditingTrackId(null)}
              className="w-full min-h-[48px] rounded-2xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm transition-colors shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
