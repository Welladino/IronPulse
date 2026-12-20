/* What changes when one exercise replaces another: which muscles it trains (directly, as a helper, as a
 * stabiliser), the movement pattern, how heavy it can be loaded, and how much balance it asks for. From
 * lib/muscles.ts and lib/exerciseTags.ts; each line names the idea behind it (PRINCIPLES in lib/rationale.ts). */
import type { ExerciseDBItem } from "../types";
import { exerciseTags } from "./exerciseTags";
import { muscleLabel, muscleUse, type Muscle } from "./muscles";
import type { Reason } from "./rationale";

export type SwapMatch = "same" | "close" | "different";

export interface SwapImpact {
  match: SwapMatch;
  /** One plain line for a list of swaps. */
  headline: string;
  reasons: Reason[];
}

const PATTERN: Record<string, string> = {
  squat: "a squat", lunge: "a lunge or single-leg move", hinge: "a hip hinge", "h-push": "a horizontal press", "v-push": "an overhead press",
  "h-pull": "a row", "v-pull": "a vertical pull", olympic: "an Olympic lift", carry: "a carry", core: "a core exercise", isolation: "a single-joint exercise",
  plyo: "a jump", cardio: "cardio", mobility: "a mobility drill", stretch: "a stretch", smr: "foam rolling", yoga: "a yoga pose",
};
const names = (ms: Muscle[]) => { const l = ms.map((m) => muscleLabel(m).toLowerCase()); return l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`; };
const STABLE = ["machine", "cable", "smith machine"];
const singleSide = (n: string) => /one.?arm|single.?arm|one.?leg|single.?leg|one-legged|alternat|lunge|split squat|step.?up|pistol/i.test(n);

/** How a swap from `from` to `to` changes the training. */
export function swapImpact(from: ExerciseDBItem, to: ExerciseDBItem): SwapImpact {
  const a = muscleUse(from);
  const b = muscleUse(to);
  const reasons: Reason[] = [];
  const lost = a.direct.filter((m) => !b.direct.includes(m));
  const gained = b.direct.filter((m) => !a.direct.includes(m));
  const kept = a.direct.filter((m) => b.direct.includes(m));

  if (kept.length) reasons.push({ text: `Still trains your ${names(kept)} directly.`, principle: "selection" });
  if (lost.length) {
    const helped = lost.filter((m) => b.indirect.includes(m));
    const gone = lost.filter((m) => !b.indirect.includes(m));
    if (helped.length) reasons.push({ text: `Your ${names(helped)} only help${helped.length === 1 ? "s" : ""} now, so ${helped.length === 1 ? "it gets" : "they get"} about half the work.`, principle: "volume" });
    if (gone.length) reasons.push({ text: `No longer works your ${names(gone)}. Add a set elsewhere in the week if you want to keep ${gone.length === 1 ? "it" : "them"} trained.`, principle: "volume" });
  }
  if (gained.length) reasons.push({ text: `Adds direct work for your ${names(gained)}.`, principle: "selection" });

  const ta = exerciseTags(from);
  const tb = exerciseTags(to);
  if (a.pattern !== b.pattern) reasons.push({ text: `Changes the movement from ${PATTERN[a.pattern] ?? a.pattern} to ${PATTERN[b.pattern] ?? b.pattern}, so the strength you build carries over less directly to the original.`, principle: "variation" });
  if (ta.role === "main" && tb.role !== "main") reasons.push({ text: "It can't be loaded as heavily, so it builds less maximum strength. Keep reps in the moderate range and work close to your limit for size.", principle: "loadReps" });
  if (ta.role !== "main" && tb.role === "main") reasons.push({ text: "It can be loaded heavier, so it suits lower reps and longer rests.", principle: "restLong" });

  const fromStable = STABLE.includes((from.equipment ?? "").toLowerCase());
  const toStable = STABLE.includes((to.equipment ?? "").toLowerCase());
  if (fromStable && !toStable) reasons.push({ text: "No machine or cable to guide the path: your stabilising muscles work harder, so start a little lighter.", principle: "selection" });
  if (!fromStable && toStable) reasons.push({ text: "A machine or cable guides the path, so less balance is needed. Easier to push hard safely, but the small stabilising muscles do less.", principle: "selection" });
  if (!singleSide(from.name) && singleSide(to.name)) reasons.push({ text: "Works one side at a time: evens out left-right differences and asks more of your hips or trunk to stay balanced.", principle: "stability" });

  const match: SwapMatch = !lost.length && a.pattern === b.pattern ? "same" : kept.length ? "close" : "different";
  const headline = match === "same" ? "Same muscles and movement" : match === "close" ? `Similar: ${lost.length ? `less ${names(lost)}` : `same muscles, different movement`}` : "Different muscles";
  return { match, headline, reasons };
}
