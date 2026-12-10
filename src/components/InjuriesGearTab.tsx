import React, { useState } from "react";
import {
  ShieldAlert,
  Plus,
  Trash2,
  Check,
  Dumbbell,
  Target,
  AlertTriangle,
  Download,
  User,
} from "lucide-react";
import {
  BiologicalSex,
  DietaryPreference,
  EquipmentOption,
  ExerciseDBItem,
  ExperienceLevel,
  FitnessGoal,
  Injury,
  InjurySeverity,
  UserProfile,
} from "../types";
import { filterExercisesByUserEquipment } from "../lib/exerciseDb";
import { uid } from "../lib/storage";

interface InjuriesGearTabProps {
  profile: UserProfile;
  exercises: ExerciseDBItem[];
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenBackup: () => void;
}

const EQUIPMENT_OPTIONS: EquipmentOption[] = [
  "Full Gym",
  "Barbell",
  "Dumbbells",
  "Cables",
  "Machines",
  "Bodyweight",
  "Kettlebells",
  "Bands",
  "EZ Curl Bar",
];

const GOALS: { id: FitnessGoal; desc: string }[] = [
  { id: "Hypertrophy", desc: "Muscle size · 8–12 rep work" },
  { id: "Strength", desc: "Max force · heavy 3–6 reps" },
  { id: "Fat Loss", desc: "Calorie burn · higher density" },
  { id: "Stamina & Cardio", desc: "Aerobic & work capacity" },
  { id: "Flexibility & Mobility", desc: "Joint range & stretching" },
  { id: "Core Stability", desc: "Bracing, abs & spine support" },
  { id: "Injury Rehab", desc: "Prehab & low-stress control" },
];

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

const QUICK_INJURIES = [
  { area: "Left Shoulder", notes: "Shoulder impingement — avoid heavy overhead pressing" },
  { area: "Lower Back", notes: "Lumbar strain — avoid heavy axial spinal loading" },
  { area: "Right Knee", notes: "Patellar tenderness — prefer controlled depth & hip hinge" },
  { area: "Left Wrist", notes: "Wrist extension discomfort — prefer neutral grip" },
];

export const InjuriesGearTab: React.FC<InjuriesGearTabProps> = ({
  profile,
  exercises,
  onUpdateProfile,
  onOpenBackup,
}) => {
  const [area, setArea] = useState("");
  const [severity, setSeverity] = useState<InjurySeverity>("Moderate");
  const [notes, setNotes] = useState("");

  const availableCount = filterExercisesByUserEquipment(exercises, profile.equipment).length;

  const handleAddInjury = (e: React.FormEvent) => {
    e.preventDefault();
    if (!area.trim()) return;
    const newInjury: Injury = {
      id: uid("inj"),
      area: area.trim(),
      severity,
      notes: notes.trim() || "Avoid aggravating movements",
      active: true,
    };
    onUpdateProfile((prev) => ({
      ...prev,
      injuries: [newInjury, ...prev.injuries],
    }));
    setArea("");
    setNotes("");
    setSeverity("Moderate");
  };

  const toggleInjuryActive = (id: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      injuries: prev.injuries.map((inj) =>
        inj.id === id ? { ...inj, active: !inj.active } : inj
      ),
    }));
  };

  const updateInjurySeverity = (id: string, nextSev: InjurySeverity) => {
    onUpdateProfile((prev) => ({
      ...prev,
      injuries: prev.injuries.map((inj) =>
        inj.id === id ? { ...inj, severity: nextSev } : inj
      ),
    }));
  };

  const removeInjury = (id: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      injuries: prev.injuries.filter((inj) => inj.id !== id),
    }));
  };

  const toggleEquipment = (item: EquipmentOption) => {
    onUpdateProfile((prev) => {
      if (item === "Full Gym") {
        return { ...prev, equipment: ["Full Gym"] };
      }
      const withoutFull = prev.equipment.filter((e) => e !== "Full Gym");
      const exists = withoutFull.includes(item);
      const next = exists
        ? withoutFull.filter((e) => e !== item)
        : [...withoutFull, item];
      return {
        ...prev,
        equipment: next.length === 0 ? ["Bodyweight"] : next,
      };
    });
  };

  const toggleGoal = (goal: FitnessGoal) => {
    onUpdateProfile((prev) => {
      const exists = prev.goals.includes(goal);
      if (exists && prev.goals.length === 1) {
        return prev; // keep at least 1 goal active
      }
      const next = exists
        ? prev.goals.filter((g) => g !== goal)
        : [...prev.goals, goal];
      return { ...prev, goals: next };
    });
  };

  return (
    <div className="space-y-7">
      {/* Header Summary */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Profile, Injuries & Gear
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Configure age, multi-select goals, injuries, and equipment for {profile.name}.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBackup}
          className="min-h-[44px] px-4 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 text-zinc-200 text-sm font-medium flex items-center gap-2"
        >
          <Download className="w-4 h-4 text-lime-400" />
          Profiles & Sheets DB
        </button>
      </div>

      {/* Top Row: Athlete Age / Experience + Multi-Select Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5 text-lime-400 shrink-0" />
            <h2 className="text-lg font-semibold text-white">Profile & Age</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 block">
              <span className="block text-xs text-zinc-400 mb-1">Profile Name</span>
              <input
                type="text"
                value={profile.name}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Age (yrs)</span>
              <input
                type="number"
                min={13}
                max={95}
                value={profile.age}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    age: Math.max(13, Math.min(95, Number(e.target.value) || 30)),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-lime-400"
              />
            </label>
          </div>

          <div>
            <span className="block text-xs text-zinc-400 mb-1.5">
              Experience Level
            </span>
            <div className="grid grid-cols-3 gap-2">
              {EXPERIENCE_LEVELS.map((lvl) => {
                const active = profile.experienceLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      onUpdateProfile((prev) => ({ ...prev, experienceLevel: lvl }))
                    }
                    className={`min-h-[42px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                      active
                        ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Weight (kg)</span>
              <input
                type="number"
                min={35}
                max={220}
                value={profile.weightKg ?? 72}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    weightKg: Math.max(35, Math.min(220, Number(e.target.value) || 72)),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-lime-400"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Height (cm)</span>
              <input
                type="number"
                min={120}
                max={230}
                value={profile.heightCm ?? 174}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    heightCm: Math.max(120, Math.min(230, Number(e.target.value) || 174)),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-lime-400"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Metabolic Sex</span>
              <select
                value={profile.biologicalSex ?? "neutral"}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    biologicalSex: e.target.value as BiologicalSex,
                  }))
                }
                aria-label="Metabolic baseline"
                className="w-full min-h-[44px] px-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="neutral">Neutral</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Diet Style</span>
              <select
                value={profile.dietaryPreference ?? "Balanced"}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    dietaryPreference: e.target.value as DietaryPreference,
                  }))
                }
                aria-label="Dietary preference"
                className="w-full min-h-[44px] px-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
              >
                <option value="Balanced">Balanced</option>
                <option value="High-Protein">High-Protein</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Low-Carb">Low-Carb</option>
                <option value="Dairy-Free">Dairy-Free</option>
              </select>
            </label>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Age, weight, height, and experience guide warm-up volume, joint-friendly exercise choices, rest intervals, and daily nutrition targets.
          </p>
        </section>

        {/* Multi-Select Training Goals */}
        <section className="lg:col-span-7 bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Target className="w-5 h-5 text-lime-400 shrink-0" />
              <h2 className="text-lg font-semibold text-white">
                Training Goals (Select 1 or More)
              </h2>
            </div>
            <span className="text-xs font-mono-num text-zinc-400">
              {profile.goals.length} active
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {GOALS.map((g) => {
              const selected = profile.goals.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleGoal(g.id)}
                  className={`min-h-[54px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? "bg-lime-400/15 border-lime-400/60 text-white"
                      : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{g.id}</div>
                    <div className="text-xs text-zinc-400 truncate mt-0.5">{g.desc}</div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      selected
                        ? "bg-lime-400 border-lime-400 text-zinc-950"
                        : "border-zinc-700 text-transparent"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Row: Active Injuries + Available Equipment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
              <h2 className="text-lg font-semibold text-white">Active Injuries & Limits</h2>
            </div>
            <span className="text-xs font-mono-num text-zinc-400">
              {profile.injuries.filter((i) => i.active).length} active
            </span>
          </div>

          <form onSubmit={handleAddInjury} className="space-y-3 bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Area (e.g. Left Shoulder)"
                className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
              />
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as InjurySeverity)}
                aria-label="Injury severity"
                className="min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
              >
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate</option>
                <option value="Severe">Severe</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (e.g. Avoid overhead pressing)"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
              />
              <button
                type="submit"
                disabled={!area.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 font-bold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Injury
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_INJURIES.map((preset) => (
                <button
                  key={preset.area}
                  type="button"
                  onClick={() => {
                    setArea(preset.area);
                    setNotes(preset.notes);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 transition-colors"
                >
                  + {preset.area}
                </button>
              ))}
            </div>
          </form>

          {profile.injuries.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-400 border border-dashed border-zinc-800 rounded-xl">
              No injuries logged. Add any joint sensitivity above so AI avoids risky lifts and adds prehab drills.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {profile.injuries.map((inj) => (
                <div
                  key={inj.id}
                  className={`py-3.5 flex items-start justify-between gap-3 ${
                    inj.active ? "opacity-100" : "opacity-55"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleInjuryActive(inj.id)}
                      aria-label={`Toggle ${inj.area} active state`}
                      className={`mt-0.5 min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                        inj.active
                          ? "bg-amber-400/15 border-amber-400/50 text-amber-300"
                          : "bg-zinc-950 border-zinc-800 text-zinc-600"
                      }`}
                    >
                      {inj.active ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-white text-base">
                          {inj.area}
                        </span>
                        <span className="text-zinc-600" aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            inj.severity === "Severe"
                              ? "text-rose-400"
                              : inj.severity === "Moderate"
                              ? "text-amber-400"
                              : "text-zinc-300"
                          }`}
                        >
                          {inj.severity}
                        </span>
                        <span className="text-zinc-600" aria-hidden="true">·</span>
                        <span className="text-xs text-zinc-400">
                          {inj.active ? "Active restriction" : "Recovered / Paused"}
                        </span>
                      </div>
                      <p className="text-sm text-zinc-300 mt-1 leading-snug">
                        {inj.notes}
                      </p>
                      <div className="flex items-center gap-1.5 mt-2">
                        {(["Mild", "Moderate", "Severe"] as InjurySeverity[]).map((sev) => (
                          <button
                            key={sev}
                            type="button"
                            onClick={() => updateInjurySeverity(inj.id, sev)}
                            className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                              inj.severity === sev
                                ? "bg-zinc-800 border-zinc-600 text-white"
                                : "bg-transparent border-zinc-800 text-zinc-500 hover:text-zinc-300"
                            }`}
                          >
                            {sev}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeInjury(inj.id)}
                    aria-label={`Remove ${inj.area}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Available Equipment */}
        <section className="lg:col-span-5 bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Dumbbell className="w-5 h-5 text-lime-400 shrink-0" />
              <h2 className="text-lg font-semibold text-white">Available Gear</h2>
            </div>
            {exercises.length > 0 && (
              <span className="text-xs font-mono-num text-zinc-400">
                {availableCount} exercises
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
            {EQUIPMENT_OPTIONS.map((item) => {
              const selected = profile.equipment.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleEquipment(item)}
                  className={`min-h-[46px] px-3.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                      : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <span className="truncate">{item}</span>
                  {selected && <Check className="w-4 h-4 shrink-0 text-lime-400" />}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
