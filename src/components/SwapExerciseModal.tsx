import { aiSwapExercise } from "../ai/client";
import React, { useState } from "react";
import { RefreshCw, Loader2, Info, ArrowRightLeft, AlertCircle, Library } from "lucide-react";
import {
  EquipmentOption,
  ExerciseDBItem,
  FitnessGoal,
  Injury,
  SessionExercise,
  SwapSubstitute,
} from "../types";
import { formatMuscleName } from "../catalogue/load";
import { getCandidateExercisesForAI } from "../catalogue/candidates";
import { ExerciseThumb } from "./ExerciseThumb";
import { Button, Chip, Modal, Tag } from "./ui";
import { ReasonList } from "./Reasons";
import { swapImpact } from "../planning/rationale";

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
  /** Pick the replacement yourself from the Library instead. */
  onPickFromLibrary?: () => void;
  /** "plan": swapping in the routine, not during a session (no "skip this gear today", other reasons). */
  context?: "session" | "plan";
}

const SWAP_REASONS = [
  "No bench free",
  "Machine taken",
  "No squat rack",
  "Causes pain today",
];
const PLAN_REASONS = [
  "Want something different",
  "Don't have the gear",
  "Causes pain",
  "Too hard for now",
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
  onPickFromLibrary,
  context = "session",
}) => {
  const plan = context === "plan";
  const reasons = plan ? PLAN_REASONS : SWAP_REASONS;
  const [reason, setReason] = useState<string>(reasons[0]);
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

      const data = await aiSwapExercise({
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
      });
      setSubstitutes(data.substitutes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Swap movement"
      eyebrow={`Replacing ${targetExercise.exerciseName}`}
    >
      <p className="ip-modal-lede">
        {targetExercise.block} · {targetExercise.primaryMuscles.map(formatMuscleName).join(", ")}
      </p>

      <section className="ip-modal-sec">
        <span className="ip-label">Why swap?</span>
        <div className="ip-chiprow">
          {reasons.map((r) => (
            <Chip key={r} selected={reason === r && !customReason} onClick={() => { setReason(r); setCustomReason(""); }}>
              {r}
            </Chip>
          ))}
        </div>
        <input name="swap-reason"
          type="text"
          className="ip-modal-input"
          value={customReason}
          onChange={(e) => setCustomReason(e.target.value)}
          placeholder={plan ? "Or type your own reason, e.g. hurts my wrist" : "Or type your own reason, e.g. cable tower busy"}
          aria-label="Your own reason"
        />
        {!plan && (
          <label className="ip-checkbox">
            <input name="swap-exclude-today" type="checkbox" checked={excludeForRestOfDay} onChange={(e) => setExcludeForRestOfDay(e.target.checked)} />
            Skip this gear for the rest of today&apos;s session
          </label>
        )}
      </section>

      <Button
        variant="primary"
        block
        icon={loading ? Loader2 : RefreshCw}
        onClick={() => handleFetchSwaps()}
        disabled={loading || exercises.length === 0}
      >
        {loading ? "Finding 3 safe swaps…" : substitutes.length ? "Refresh suggestions" : "Find 3 safe swaps"}
      </Button>
      {onPickFromLibrary && (
        <Button variant="ghost" block icon={Library} onClick={onPickFromLibrary}>Choose from the Library instead</Button>
      )}

      {error && (
        <div className="ip-modal-error" role="alert">
          <AlertCircle aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {substitutes.length > 0 && (
        <section className="ip-modal-sec">
          <span className="ip-label">Safe swaps</span>
          {substitutes.map((sub, i) => {
            const dbItem = findDbItem(sub.exerciseId, sub.exerciseName);
            const current = exerciseMap.get(targetExercise.exerciseId);
            const impact = dbItem && current ? swapImpact(current, dbItem) : null;
            return (
              <div key={`${sub.exerciseId}_${i}`} className="ip-pick-card">
                <div className="ip-pick">
                  <ExerciseThumb exercise={dbItem} name={sub.exerciseName} sizeClass="w-12 h-12" />
                  <div className="ip-pick-main">
                    <b>{dbItem?.name ?? sub.exerciseName}</b>
                    <span>
                      {dbItem
                        ? `${dbItem.primaryMuscles.map(formatMuscleName).join(", ")} · ${dbItem.equipment ? formatMuscleName(dbItem.equipment) : "Bodyweight"}`
                        : "Matched swap"}
                    </span>
                  </div>
                </div>
                <p>{sub.explanation}</p>
                {impact && (
                  <details className="ip-swap-impact">
                    <summary>
                      <Tag size="sm" tone={impact.match === "same" ? "ready" : impact.match === "close" ? "info" : "recover"}>{impact.headline}</Tag>
                      <span>What changes</span>
                    </summary>
                    <ReasonList compact reasons={impact.reasons} />
                  </details>
                )}
                <div className="ip-pick-actions">
                  {dbItem && (
                    <Button size="sm" variant="ghost" icon={Info} onClick={() => onOpenDemo(dbItem)}>Form demo</Button>
                  )}
                  <Button
                    size="sm"
                    variant="primary"
                    icon={ArrowRightLeft}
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
                  >
                    {plan ? "Swap in" : "Swap into workout"}
                  </Button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </Modal>
  );
};
