/* Machine or bench taken: three safe swaps for one exercise. */
import { AiRequest, CandidateExercise, InjuryInput, S, catalogLines } from "../types";

export interface SwapInput {
  currentExercise: { id: string; name: string; block?: string; primaryMuscles?: string[]; equipment?: string | null };
  reason?: string;
  age?: number;
  goals?: string[];
  injuries?: InjuryInput[];
  equipment?: string[];
  excludedEquipmentToday?: string[];
  completedExerciseNames?: string[];
  candidateExercises: CandidateExercise[];
}

const schema = S.obj(
  {
    substitutes: S.arr(
      S.obj({ exerciseId: S.str(), exerciseName: S.str(), explanation: S.str("1-sentence explanation why this swap works safely.") }, ["exerciseId", "exerciseName", "explanation"]),
    ),
  },
  ["substitutes"],
);

export function swapPrompt(input: SwapInput): AiRequest {
  const { currentExercise: cur, reason = "Equipment taken", age = 30, goals = ["Hypertrophy"], injuries = [], equipment = [], excludedEquipmentToday = [], completedExerciseNames = [], candidateExercises } = input;
  const activeInjuries = injuries.filter((i) => i.active);
  return {
    system: "You are a sports physical therapist and strength coach at the gym. Suggest 3 safe, practical exercise swaps from the exact catalog provided with crisp 1-sentence explanations. Do not cite studies, papers or authors.",
    contents: `The user (Age ${age}, Goals: ${goals.join(", ")}) needs to swap out: "${cur.name}" (Block: ${cur.block || "Strength"}, Primary muscles: ${(cur.primaryMuscles || []).join(", ")}, Equipment: ${cur.equipment || "body only"}).
Swap Reason: ${reason}
Available Equipment: ${equipment.length ? equipment.join(", ") : "Full Gym"}
Temporarily Unavailable Equipment Today (MUST NOT require these): ${excludedEquipmentToday.length ? excludedEquipmentToday.join(", ") : "None"}
Already Completed / In Workout Today (avoid duplicates): ${completedExerciseNames.join(", ") || "None"}
Active Injuries to STRICTLY protect:
${activeInjuries.length ? activeInjuries.map((i) => `- ${i.area} (${i.severity}): ${i.notes}${i.details ? ` | In their words: ${i.details.slice(0, 600)}` : ""}`).join("\n") : "None"}

Pick EXACTLY 3 safe substitute exercises from the catalog below that hit the same primary muscles / training role while strictly avoiding the swap reason, unavailable equipment today, and active injuries. Use EXACT id and name from the catalog.

CATALOG (id | name | block | primaryMuscles | equipment):
${catalogLines(candidateExercises, 260)}`,
    schema,
  };
}
