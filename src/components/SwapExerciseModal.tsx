import React, { useState } from "react";
import { X, RefreshCw, Loader2, Info, ArrowRightLeft, AlertCircle } from "lucide-react";
import {
  EquipmentOption,
  ExerciseDBItem,
  FitnessGoal,
  Injury,
  SessionExercise,
  SwapSubstitute,
} from "../types";
import { formatMuscleName, getCandidateExercisesForAI } from "../lib/exerciseDb";
import { ExerciseThumb } from "./ExerciseThumb";

interface SwapExerciseModalProps {
  targetExercise: SessionExercise | null;
  age: number;
  goals: FitnessGoal[];
  injuries: Injury[];
  equipment: EquipmentOption[];
  excludedEquipmentToday: string[];
  completedExerciseNames: string[];
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  onClose: () => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onConfirmSwap: (newExercise: ExerciseDBItem, excludeEquipmentToken?: string) => void;
}

const SWAP_REASONS = [
  "No bench free",
  "Machine taken",
  "No squat rack",
  "Causes pain today",
];

export const SwapExerciseModal: React.FC<SwapExerciseModalProps> = ({
  targetExercise,
  age,
  goals,
  injuries,
  equipment,
  excludedEquipmentToday,
  completedExerciseNames,
  exercises,
  exerciseMap,
  onClose,
  onOpenDemo,
  onConfirmSwap,
}) => {
  const [reason, setReason] = useState<string>("No bench free");
  const [customReason, setCustomReason] = useState("");
  const [excludeForRestOfDay, setExcludeForRestOfDay] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [substitutes, setSubstitutes] = useState<SwapSubstitute[]>([]);

  if (!targetExercise) return null;

  const findDbItem = (id: string, name: string): ExerciseDBItem | undefined => {
    const byId = exerciseMap.get(id);
    if (byId) return byId;
    const lower = name.toLowerCase();
    return exercises.find((e) => e.name.toLowerCase() === lower);
  };

  const inferExcludeToken = (): string | undefined => {
    if (!excludeForRestOfDay) return undefined;
    const r = (customReason || reason).toLowerCase();
    if (r.includes("bench")) return "bench";
    if (r.includes("rack") || r.includes("squat")) return "rack";
    if (targetExercise.equipment) return targetExercise.equipment.toLowerCase();
    return undefined;
  };

  const handleFetchSwaps = async (selectedReason?: string) => {
    const finalReason = (selectedReason ?? customReason.trim()) || reason;
    const excludeToken = inferExcludeToken();
    const effectiveExcluded = excludeToken
      ? Array.from(new Set([...excludedEquipmentToday, excludeToken]))
      : excludedEquipmentToday;

    setLoading(true);
    setError(null);
    try {
      const candidateExercises = getCandidateExercisesForAI(
        exercises,
        equipment,
        targetExercise.primaryMuscles,
        effectiveExcluded
      );

      const res = await fetch("/api/ai/swap-exercise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentExercise: {
            id: targetExercise.exerciseId,
            name: targetExercise.exerciseName,
            block: targetExercise.block,
            primaryMuscles: targetExercise.primaryMuscles,
            equipment: targetExercise.equipment,
          },
          reason: finalReason,
          age,
          goals,
          injuries,
          equipment,
          excludedEquipmentToday: effectiveExcluded,
          completedExerciseNames,
          candidateExercises,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not get swap suggestions");
      }
      setSubstitutes(Array.isArray(data.substitutes) ? data.substitutes.slice(0, 3) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 id="swap-modal-title" className="font-display text-2xl font-bold text-white">
              Swap Exercise
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Replacing {targetExercise.exerciseName} · {targetExercise.block} ·{" "}
              {targetExercise.primaryMuscles.map(formatMuscleName).join(", ")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close swap modal"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-zinc-300">Why swap?</div>
            <div className="grid grid-cols-2 gap-2">
              {SWAP_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setReason(r);
                    setCustomReason("");
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    reason === r && !customReason
                      ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                      : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Or type custom reason (e.g. cable tower busy)..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
            />
            <label className="flex items-center gap-2 text-xs text-zinc-300 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeForRestOfDay}
                onChange={(e) => setExcludeForRestOfDay(e.target.checked)}
                className="w-4 h-4 rounded accent-lime-400"
              />
              Exclude this equipment for the rest of today&apos;s session
            </label>
          </div>

          <button
            type="button"
            onClick={() => handleFetchSwaps()}
            disabled={loading || exercises.length === 0}
            className="w-full min-h-[48px] rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Finding 3 Safe Substitutes...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                {substitutes.length ? "Refresh Suggestions" : "Find 3 Safe Substitutes"}
              </>
            )}
          </button>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {substitutes.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-zinc-400">
                Safe DB Substitutes
              </div>
              {substitutes.map((sub, i) => {
                const dbItem = findDbItem(sub.exerciseId, sub.exerciseName);
                return (
                  <div
                    key={`${sub.exerciseId}_${i}`}
                    className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <ExerciseThumb
                        exercise={dbItem}
                        name={sub.exerciseName}
                        sizeClass="w-12 h-12"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white">
                          {dbItem?.name ?? sub.exerciseName}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {dbItem
                            ? `${dbItem.primaryMuscles.map(formatMuscleName).join(", ")} · ${
                                dbItem.equipment ? formatMuscleName(dbItem.equipment) : "Bodyweight"
                              }`
                            : "Matched substitute"}
                        </div>
                        <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                          {sub.explanation}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {dbItem && (
                        <button
                          type="button"
                          onClick={() => onOpenDemo(dbItem)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Info className="w-4 h-4 text-lime-400" />
                          Form Demo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const token = inferExcludeToken();
                          if (dbItem) {
                            onConfirmSwap(dbItem, token);
                          } else {
                            onConfirmSwap(
                              {
                                id: sub.exerciseId,
                                name: sub.exerciseName,
                                level: "intermediate",
                                equipment: null,
                                primaryMuscles: targetExercise.primaryMuscles,
                                secondaryMuscles: [],
                                instructions: [],
                                category: "strength",
                                images: [],
                              },
                              token
                            );
                          }
                        }}
                        className="flex-1 min-h-[44px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <ArrowRightLeft className="w-4 h-4" />
                        Swap Into Workout
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
