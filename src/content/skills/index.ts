/* Skills listed on the AI coach page. Add a file here and list it below. */
import { trainingCoach } from "./trainingCoach";
import { workoutImport } from "./workoutImport";
import type { AiSkill } from "./types";

export const AI_SKILLS: AiSkill[] = [trainingCoach, workoutImport];
export { skillFile } from "./types";
export type { AiSkill } from "./types";
