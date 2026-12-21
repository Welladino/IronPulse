/* Shared shapes for the AI prompts in ./prompts. Each prompt builds one request that the user's script sends to Gemini. */

/** Gemini's response-schema format (the REST form: type names in capitals). */
type Schema = {
  type: "OBJECT" | "ARRAY" | "STRING" | "INTEGER" | "NUMBER" | "BOOLEAN";
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  description?: string;
};

type ChatTurn = { role: "user" | "model"; parts: { text: string }[] };

export interface AiRequest {
  system?: string;
  contents: string | ChatTurn[];
  /** When set, Gemini must answer with JSON in this shape. */
  schema?: Schema;
  temperature?: number;
  /** Which provider the script should use (Settings → AI provider). Scripts before version 4 ignore it. */
  provider?: "gemini" | "openrouter";
}

export interface CandidateExercise {
  id: string;
  name: string;
  primaryMuscles: string[];
  equipment: string | null;
  level?: string;
  category?: string;
  mechanic?: string | null;
  block?: string;
  /** From catalogue/tags.ts. */
  family?: string;
  tier?: string;
  measure?: string;
  /** Muscles it trains directly, in the finer names of catalogue/muscles.ts (e.g. "Rotator cuff"). */
  targets?: string[];
}

export interface InjuryInput {
  area: string;
  severity: string;
  notes: string;
  details?: string;
  active: boolean;
}

export const S = {
  obj: (properties: Record<string, Schema>, required?: string[], description?: string): Schema => ({ type: "OBJECT", properties, ...(required ? { required } : {}), ...(description ? { description } : {}) }),
  arr: (items: Schema, description?: string): Schema => ({ type: "ARRAY", items, ...(description ? { description } : {}) }),
  str: (description?: string): Schema => ({ type: "STRING", ...(description ? { description } : {}) }),
  int: (description?: string): Schema => ({ type: "INTEGER", ...(description ? { description } : {}) }),
  num: (description?: string): Schema => ({ type: "NUMBER", ...(description ? { description } : {}) }),
  bool: (description?: string): Schema => ({ type: "BOOLEAN", ...(description ? { description } : {}) }),
};

/** "id | name | block | muscles | equipment" lines for a prompt. */
export function catalogLines(list: CandidateExercise[], max: number, short = false): string {
  return list
    .slice(0, max)
    .map((ex) => (short ? `${ex.id} | ${ex.name}` : `${ex.id} | ${ex.name} | ${ex.block ?? ex.category ?? "strength"} | ${ex.primaryMuscles.join(",")} | ${ex.equipment ?? "body only"}`))
    .join("\n");
}
