/* Plan how the 12 weeks progress, from the athlete's own description. */
import { AiRequest, InjuryInput, S } from "../types";

export interface ProgressionInput {
  prompt: string;
  goals?: string[];
  experienceLevel?: string;
  injuries?: InjuryInput[];
  tracks?: { name?: string; schedule?: string }[];
  /** The splits chosen on the strength track: phases use these. */
  splits?: string[];
}

const schema = S.obj(
  {
    summary: S.str(),
    phases: S.arr(S.obj({ name: S.str(), weeks: S.int(), splitName: S.str(), light: S.bool(), focus: S.str() }, ["name", "weeks", "splitName", "light"])),
  },
  ["summary", "phases"],
);

export function progressionPrompt({ prompt, goals = [], experienceLevel = "Intermediate", injuries = [], tracks = [], splits = [] }: ProgressionInput): AiRequest {
  const ask = prompt.trim().slice(0, 600);
  return {
    system: "You are an experienced strength coach. Return JSON matching the schema.",
    contents: `Plan how a 12-week training quarter progresses, as phases whose weeks add up to exactly 12. Use as many phases as the request needs (usually 3 to 6, at most 12).
Athlete: ${experienceLevel}; goals ${goals.join(", ")}.
Injuries: ${injuries.length ? injuries.map((i) => `${i.area} (${i.severity})`).join(", ") : "none"}.
Tracks: ${tracks.map((t) => `${t.name} (${t.schedule ?? ""})`).join("; ")}.
What the athlete wants: ${ask}
Splits the athlete chose: ${splits.length ? splits.join(", ") : "Push / Pull / Legs"}.
For each phase give a short name, its number of weeks, the strength split, whether it is a lighter phase, and a one-line focus. The split must be one of the splits the athlete chose, written exactly as above. Only use something else when their request plainly needs it (for example "Hotel gym: dumbbells + bodyweight" for a travel week). Then a 2-sentence summary in plain words.`,
    schema,
  };
}
