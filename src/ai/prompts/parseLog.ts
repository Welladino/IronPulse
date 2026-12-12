/* Turn a typed note like "3x10 incline press at 22.5kg" into logged sets. */
import { AiRequest, CandidateExercise, S, catalogLines } from "../types";

export interface ParseLogInput {
  text: string;
  unit?: string;
  activeExercises: { id: string; name: string; setCount: number }[];
  candidateExercises: CandidateExercise[];
}

const schema = S.obj(
  {
    summary: S.str(),
    entries: S.arr(
      S.obj(
        {
          exerciseId: S.str(),
          exerciseName: S.str(),
          sets: S.arr(S.obj({ weight: S.num(), reps: S.int(), rpe: S.num() }, ["weight", "reps"])),
        },
        ["exerciseId", "exerciseName", "sets"],
      ),
    ),
  },
  ["summary", "entries"],
);

export function parseLogPrompt({ text, unit = "kg", activeExercises, candidateExercises }: ParseLogInput): AiRequest {
  const activeList = activeExercises.map((e) => `${e.id} | ${e.name} (current sets: ${e.setCount})`).join("\n");
  return {
    system: "Parse natural-language gym set logs into structured exercise matches and sets. Always prefer matching an exercise from ACTIVE WORKOUT EXERCISES if it refers to the same movement.",
    contents: `User typed this workout log note: "${text.slice(0, 1000)}"
Default weight unit: ${unit}

First try to match the exercise(s) to the ACTIVE WORKOUT EXERCISES below. If the user logged an exercise not in the active workout, match it to the GENERAL CATALOG below using the exact id and name.
If the user specifies e.g. "3x10 at 22.5kg", generate 3 set objects each with weight: 22.5 and reps: 10. If they specify "100kg x 5, 5, 4", generate 3 set objects with those reps. If bodyweight / no weight given, use weight: 0.

ACTIVE WORKOUT EXERCISES (id | name):
${activeList || "None"}

GENERAL CATALOG (id | name):
${catalogLines(candidateExercises, 200, true)}`,
    schema,
  };
}
