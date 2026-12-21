/* Every AI feature goes through here: the request is sent to the user's own script, which adds their Gemini key.
 * Answers are checked before the app uses them: anything that doesn't match the expected shape is rejected. */
import { BridgeError, callBridge, getAiProvider } from "../data/bridge";
import { AiRequest, CandidateExercise } from "./types";
import { routineCatalogue, routinePrompt, RoutineInput } from "./prompts/routine";
import { progressionPrompt, ProgressionInput } from "./prompts/progression";
import { swapPrompt, SwapInput } from "./prompts/swap";
import { parseLogPrompt, ParseLogInput } from "./prompts/parseLog";
import { coachPrompt, CoachInput } from "./prompts/coach";
import { testDaysPrompt, TestDaysInput } from "./prompts/testDays";
import { demoCoachReply } from "../demo/coach";
import { isDemo } from "../demo/mode";

const DEMO_ONLY = "The demo's AI answers are pre-written, so this one isn't available. Set up your own IronPulse to use it.";

async function ask(req: AiRequest): Promise<string> {
  if (isDemo()) throw new BridgeError("demo", DEMO_ONLY);
  const provider = getAiProvider();
  const r = await callBridge<{ ok: boolean; text: string }>("ai", { request: provider ? { ...req, provider } : req });
  return typeof r.text === "string" ? r.text : "";
}

async function askJson<T>(req: AiRequest): Promise<T> {
  const text = await ask(req);
  try {
    const data = JSON.parse(text.trim());
    if (data && typeof data === "object") return data as T;
  } catch {
    // fall through
  }
  throw new BridgeError("ai-bad-answer", "The AI's answer was cut off or malformed. Try again.");
}

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** Only keep exercises that really exist in the list we offered (by id, or by exact name). */
function known(candidates: CandidateExercise[]) {
  const ids = new Set(candidates.map((c) => c.id));
  const names = new Map(candidates.map((c) => [c.name.toLowerCase(), c]));
  return (id: unknown, name: unknown): CandidateExercise | null => {
    if (typeof id === "string" && ids.has(id)) return candidates.find((c) => c.id === id) ?? null;
    if (typeof name === "string") return names.get(name.toLowerCase()) ?? null;
    return null;
  };
}

type RawExercise = { exerciseId?: string; exerciseName?: string } & Record<string, unknown>;
type RawDay = { exercises?: RawExercise[] } & Record<string, unknown>;
type RawPhase = { days?: RawDay[] } & Record<string, unknown>;

/** Like known(), but the routine's AI answers with catalogue numbers ("203" or "#203"); ids and names still work. */
export function knownByNumber(catalogue: CandidateExercise[]) {
  const byIdOrName = known(catalogue);
  return (id: unknown, name: unknown): CandidateExercise | null => {
    const m = typeof id === "number" ? String(id) : typeof id === "string" ? id.trim().replace(/^#/, "") : "";
    if (/^\d+$/.test(m)) {
      const hit = catalogue[Number(m) - 1];
      // A number and a name that disagree: trust the name when it is a real movement, as numbers are easier to slip on.
      const byName = typeof name === "string" ? byIdOrName(null, name) : null;
      if (hit) return byName && byName.id !== hit.id ? byName : hit;
    }
    return byIdOrName(id, name);
  };
}

export async function aiGenerateRoutine(input: RoutineInput) {
  const data = await askJson<{ quarterTitle?: string; routineSummary?: string; phases?: RawPhase[]; days?: RawDay[] }>(routinePrompt(input));
  const find = knownByNumber(routineCatalogue(input.candidateExercises));
  const cleanDay = (d: RawDay) => ({
    ...d,
    exercises: arr<RawExercise>(d.exercises).flatMap((ex) => {
      const hit = find(ex.exerciseId, ex.exerciseName);
      return hit ? [{ ...ex, exerciseId: hit.id, exerciseName: hit.name }] : [];
    }),
  });
  return {
    quarterTitle: typeof data.quarterTitle === "string" ? data.quarterTitle : undefined,
    routineSummary: typeof data.routineSummary === "string" ? data.routineSummary : undefined,
    phases: arr<RawPhase>(data.phases).slice(0, 12).map((ph) => ({ ...ph, days: arr<RawDay>(ph.days).slice(0, Math.max(7, input.weeklySessions?.length ?? 0)).map(cleanDay) })),
    days: arr<RawDay>(data.days).slice(0, Math.max(7, input.weeklySessions?.length ?? 0)).map(cleanDay),
  };
}

export async function aiPlanProgression(input: ProgressionInput) {
  if (!input.prompt.trim()) throw new BridgeError("empty", "Describe what you'd like the 12 weeks to look like.");
  const data = await askJson<{ summary?: string; phases?: unknown[] }>(progressionPrompt(input));
  return {
    summary: typeof data.summary === "string" ? data.summary : "",
    phases: arr<{ name?: string; weeks?: number; splitName?: string; light?: boolean; focus?: string }>(data.phases).slice(0, 12),
  };
}

/** The test days for the quarter: one per test week, with only known test ids. Weeks the AI leaves out are dropped. */
export async function aiPlanTestDays(input: TestDaysInput): Promise<{ week: number; focus: string; why: string; tests: string[] }[]> {
  const data = await askJson<{ days?: unknown[] }>(testDaysPrompt(input));
  const ids = new Set(input.catalogue.map((t) => t.id));
  const weeks = new Set(input.weeks.map((w) => w.week));
  const out = arr<{ week?: unknown; focus?: unknown; why?: unknown; tests?: unknown }>(data.days).flatMap((d) => {
    const week = Number(d.week);
    const tests = [...new Set(arr<unknown>(d.tests).filter((t): t is string => typeof t === "string" && ids.has(t)))].slice(0, 8);
    if (!weeks.has(week) || !tests.length) return [];
    return [{ week, focus: typeof d.focus === "string" && d.focus.trim() ? d.focus.trim().slice(0, 40) : "Tests", why: typeof d.why === "string" ? d.why.trim().slice(0, 200) : "", tests }];
  });
  if (!out.length) throw new BridgeError("ai-bad-answer", "The AI didn't plan any test days. Try again.");
  return out;
}

export async function aiSwapExercise(input: SwapInput) {
  if (!input.candidateExercises.length) throw new BridgeError("empty", "No other movements fit your equipment.");
  if (isDemo()) {
    const picks = input.candidateExercises.filter((c) => c.id !== input.currentExercise.id).slice(0, 3);
    return { substitutes: picks.map((c) => ({ exerciseId: c.id, exerciseName: c.name, explanation: "Demo suggestion: works similar muscles with the equipment you have. With your own sheet, the AI explains why for your plan." })) };
  }
  const data = await askJson<{ substitutes?: { exerciseId?: string; exerciseName?: string; explanation?: string }[] }>(swapPrompt(input));
  const find = known(input.candidateExercises);
  const substitutes = arr<{ exerciseId?: string; exerciseName?: string; explanation?: string }>(data.substitutes)
    .flatMap((s) => {
      const hit = find(s.exerciseId, s.exerciseName);
      return hit && hit.id !== input.currentExercise.id ? [{ exerciseId: hit.id, exerciseName: hit.name, explanation: String(s.explanation ?? "").slice(0, 300) }] : [];
    })
    .slice(0, 3);
  return { substitutes };
}

export async function aiParseLog(input: ParseLogInput) {
  if (!input.text.trim()) throw new BridgeError("empty", "Please enter what you lifted.");
  const data = await askJson<{ summary?: string; entries?: { exerciseId?: string; exerciseName?: string; sets?: { weight?: number; reps?: number; rpe?: number }[] }[] }>(parseLogPrompt(input));
  const find = known([...input.activeExercises.map((a) => ({ id: a.id, name: a.name, primaryMuscles: [], equipment: null })), ...input.candidateExercises]);
  const num = (v: unknown, lo: number, hi: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
  };
  const entries = arr<{ exerciseId?: string; exerciseName?: string; sets?: { weight?: number; reps?: number; rpe?: number }[] }>(data.entries).flatMap((e) => {
    const hit = find(e.exerciseId, e.exerciseName);
    if (!hit) return [];
    const sets = arr<{ weight?: number; reps?: number; rpe?: number }>(e.sets)
      .slice(0, 20)
      .map((s) => ({ weight: num(s.weight, 0, 1000), reps: Math.round(num(s.reps, 0, 200)), ...(s.rpe != null ? { rpe: num(s.rpe, 1, 10) } : {}) }))
      .filter((s) => s.reps > 0);
    return sets.length ? [{ exerciseId: hit.id, exerciseName: hit.name, sets }] : [];
  });
  return { summary: typeof data.summary === "string" ? data.summary : "", entries };
}

export async function aiCoachChat(input: CoachInput) {
  if (!input.message.trim()) throw new BridgeError("empty", "Message cannot be empty.");
  if (isDemo()) {
    await new Promise((r) => setTimeout(r, 700));
    return { reply: demoCoachReply(input.message) };
  }
  const reply = await ask(coachPrompt(input));
  return { reply: reply.trim() || "I couldn't come up with an answer just now. Try again." };
}
