/* The block a movement belongs to (compound, isolation, core, cardio, flexibility, rehab) and its default rest. */
import { ExerciseDBItem, FitnessGoal, LiftingBlock } from "../types";

export function classifyExerciseBlock(ex?: ExerciseDBItem | null): LiftingBlock {
  if (!ex) return "Targeted Isolation";
  const cat = (ex.category || "").toLowerCase();
  const name = ex.name.toLowerCase();
  const muscles = ex.primaryMuscles.map((m) => m.toLowerCase());

  if (cat === "stretching") {
    if (
      name.includes("shoulder") ||
      name.includes("rotator") ||
      name.includes("band") ||
      name.includes("scap") ||
      name.includes("rehab")
    ) {
      return "Rehab & Mobility";
    }
    return "Flexibility";
  }
  if (cat === "cardio" || cat === "plyometrics") {
    return "Stamina & Cardio";
  }
  if (muscles.includes("abdominals")) {
    return "Core";
  }
  if ((ex.mechanic || "").toLowerCase() === "compound") {
    return "Compound";
  }
  return "Targeted Isolation";
}

export function getDefaultRestForBlock(
  block: LiftingBlock,
  goals: FitnessGoal[] = []
): { restSeconds: number; transitionRestSeconds: number } {
  const isStrength = goals.includes("Strength");
  const isFatLossOrStamina =
    goals.includes("Fat Loss") || goals.includes("Stamina & Cardio");

  switch (block) {
    case "Compound":
      return {
        restSeconds: isStrength ? 150 : isFatLossOrStamina ? 90 : 120,
        transitionRestSeconds: isStrength ? 150 : 120,
      };
    case "Targeted Isolation":
      return {
        restSeconds: isStrength ? 90 : isFatLossOrStamina ? 45 : 75,
        transitionRestSeconds: 90,
      };
    case "Core":
      return { restSeconds: 45, transitionRestSeconds: 60 };
    case "Stamina & Cardio":
      return { restSeconds: 30, transitionRestSeconds: 60 };
    case "Rehab & Mobility":
    case "Flexibility":
      return { restSeconds: 30, transitionRestSeconds: 45 };
  }
}
