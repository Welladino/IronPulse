/* Plan how the 12 weeks progress, from the athlete's own description. */
import { AiRequest, InjuryInput, S } from "../types";

export interface ProgressionInput {
  prompt: string;
  goals?: string[];
  experienceLevel?: string;
  injuries?: InjuryInput[];
  tracks?: { name?: string; schedule?: string }[];
}

const schema = S.obj(
  {
    summary: S.str(),
    phases: S.arr(S.obj({ name: S.str(), weeks: S.int(), splitName: S.str(), light: S.bool(), focus: S.str() }, ["name", "weeks", "splitName", "light"])),
  },
  ["summary", "phases"],
);

export function progressionPrompt({ prompt, goals = [], experienceLevel = "Intermediate", injuries = [], tracks = [] }: ProgressionInput): AiRequest {
  const ask = prompt.trim().slice(0, 600);
  return {
    system: "You are an experienced strength coach. Return JSON matching the schema.",
    contents: `Plan how a 12-week training quarter progresses, as 2 to 6 phases whose weeks add up to exactly 12.
Athlete: ${experienceLevel}; goals ${goals.join(", ")}.
Injuries: ${injuries.length ? injuries.map((i) => `${i.area} (${i.severity})`).join(", ") : "none"}.
Tracks: ${tracks.map((t) => `${t.name} (${t.schedule ?? ""})`).join("; ")}.
What the athlete wants: ${ask}
For each phase give a short name, its number of weeks, the strength split (Full Body, Upper / Lower, Push / Pull / Legs, Body Part Split, or a short description such as "Hotel gym: dumbbells + bodyweight"), whether it is a lighter phase, and a one-line focus. Then a 2-sentence summary in plain words.`,
    schema,
  };
}
