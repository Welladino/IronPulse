/* Plan the quarter's test days: a focus and a few tests for each test week, chosen from the app's tests. */
import { AiRequest, InjuryInput, S } from "../types";

export interface TestCatalogueItem {
  id: string;
  area: string;
  name: string;
  what: string;
  versions?: string[];
}

export interface TestDaysInput {
  experienceLevel?: string;
  goals?: string[];
  equipment?: string[];
  injuries?: InjuryInput[];
  /** Body and movement notes (lib/testDay.ts athleteNotes). */
  athleteNotes?: string[];
  /** The test weeks, with the phase each one starts. */
  weeks: { week: number; phase: string; focus?: string; light?: boolean }[];
  /** Tests done before, by id, with how many times. */
  done?: { id: string; times: number }[];
  catalogue: TestCatalogueItem[];
}

const schema = S.obj(
  {
    days: S.arr(S.obj({ week: S.int(), focus: S.str(), why: S.str(), tests: S.arr(S.str()) }, ["week", "focus", "why", "tests"])),
  },
  ["days"],
);

export function testDaysPrompt({ experienceLevel = "Intermediate", goals = [], equipment = [], injuries = [], athleteNotes = [], weeks, done = [], catalogue }: TestDaysInput): AiRequest {
  const active = injuries.filter((i) => i.active);
  return {
    system: "You are an experienced strength coach planning short test days. Return JSON matching the schema.",
    contents: `Plan the test days for a 12-week training quarter. A test day is a short session (20 to 35 minutes) where the athlete records one result per test instead of doing sets.

Athlete: ${experienceLevel}; goals ${goals.join(", ") || "general fitness"}.
Equipment: ${equipment.join(", ") || "not given"}.
Injuries: ${active.length ? active.map((i) => `${i.area} (${i.severity})${i.notes ? `: ${i.notes}` : ""}`).join("; ") : "none"}.
Notes: ${athleteNotes.length ? athleteNotes.join("; ") : "none"}.
Tests done before: ${done.length ? done.map((d) => `${d.id} ×${d.times}`).join(", ") : "none yet"}.

Test weeks:
${weeks.map((w) => `- Week ${w.week}: start of "${w.phase}"${w.focus ? ` (${w.focus})` : ""}${w.light ? ", a lighter phase" : ""}`).join("\n")}

Tests you can use (use these ids only):
${catalogue.map((t) => `- ${t.id} [${t.area}] ${t.name}: ${t.what}${t.versions ? `. Versions: ${t.versions.join(", ")}` : ""}`).join("\n")}

Rules:
- One test day per test week, using exactly those week numbers.
- Give each test day one focus, such as Mobility, Flexibility, Strength, Fitness or Body, or a pair that fits in one session. Vary the focus from one test day to the next, leaning towards what matters most for the goals.
- Pick 3 to 6 tests from the list for each day, all fitting its focus.
- Every test you use should come back on a later test day, so the athlete can see the change. Tests done before count as a first time.
- Leave out tests that need equipment the athlete doesn't have, unless one of its versions works, and tests that load an injured area.
- Don't put the heavy strength tests (squat5, press5, hinge5) in a lighter phase.
- "why": one plain sentence for the athlete on why these tests, under 25 words.`,
    schema,
    temperature: 0.4,
  };
}
