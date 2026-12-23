/* Why the plan looks the way it does, in plain words: the split and phases, the order of a day's exercises, and each
 * exercise's sets, reps and rest. Worked out from the plan itself by rules, not by the AI. Each reason names the
 * idea behind it (PRINCIPLES), which links to our own glossary entry. The end of the file explains swaps. */
import type { ExerciseDBItem, MuscleFocus, PlannedExercise, QuarterPhase, RoutineDay, UserProfile } from "../types";
import { TARGETS, targetsFor, muscleTarget, effectiveSets, focusOf, priorityMuscles, weeklyLoad, DEFAULT_FOCUS } from "./coverage";
import { STABILITY_MUSCLES, muscleLabel, muscleUse, type Muscle, type MuscleUse } from "../catalogue/muscles";
import { exerciseTags } from "../catalogue/tags";
import { ANATOMY, anatomyList, forMovement } from "../catalogue/anatomy";
import { hasOwnDays, isAddon, trackDays } from "./schedule";
import { progressionOf, PROGRESSIONS } from "./phases";

/** The idea behind a reason. Each points to the glossary term that explains it (content/glossary.ts), which the coach
 *  also uses; corePractice has none. */
export const PRINCIPLES = {
  selection: "direct-sets",
  warmup: "warm-up",
  bigFirst: "exercise-order",
  priorityFirst: "exercise-order",
  powerFresh: "plyometrics",
  stretchLast: "exercise-order",
  cardioApart: "concurrent-training",
  volume: "volume",
  frequency: "training-frequency",
  loadReps: "rep-range",
  restLong: "rest-periods",
  restShort: "rest-periods",
  progression: "progressive-overload",
  phases: "phase",
  deload: "deload",
  stability: "stability-work",
  variation: "exercise-variation",
  corePractice: undefined,
} satisfies Record<string, string | undefined>;

export type Principle = keyof typeof PRINCIPLES;

export interface Reason {
  text: string;
  principle: Principle;
}

export interface RationaleSection {
  heading: string;
  reasons: Reason[];
}

/** The glossary terms behind a set of reasons, each once. */
export function termsFor(reasons: Reason[]): string[] {
  return [...new Set(reasons.map((r) => PRINCIPLES[r.principle]).filter((t): t is string => !!t))];
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** Muscle names inside a sentence: "chest, front shoulders and triceps". */
const muscles = (ms: Muscle[]) => list(ms.map((m) => muscleLabel(m).toLowerCase()));

/* ---------- The whole plan ---------- */

/** How many times a week a split trains each muscle, given its training days. */
export function timesPerWeek(split: string, days: number): number {
  const per: Record<string, number> = {
    "Full Body": 1, "Upper / Lower": 2, "Push / Pull / Legs": 3, "Arnold Split": 3, "Body-Part (Bro) Split": 5, "Athletic Hybrid": 2,
  };
  const n = per[split];
  return n ? Math.max(1, Math.round((days / n) * 10) / 10) : 0;
}

/** Why the split, the phases, the weekly sets and the mix of tracks, from the saved plan. */
export function planRationale(p: UserProfile): RationaleSection[] {
  const qp = p.quarterPlan;
  const tracks = (qp.tracks ?? []).filter((t) => t.enabled);
  const map = trackDays(qp.tracks ?? []);
  const strength = tracks.find((t) => t.type === "Strength & Conditioning" && hasOwnDays(t));
  const strengthDays = strength ? (map[strength.id] ?? []).length : 0;
  const out: RationaleSection[] = [];

  // Split and frequency.
  if (strength && strengthDays) {
    const splits = [...new Set(qp.phases.map((ph) => ph.splitName).filter((s): s is string => !!s))];
    const reasons: Reason[] = splits.map((s) => {
      const t = timesPerWeek(s, strengthDays);
      if (!t) return { text: `${s}: built around your own description of the phase.`, principle: "frequency" as Principle };
      const often = t >= 2 ? `each muscle about ${t === Math.round(t) ? t : t.toFixed(1)} times a week, which grows more muscle than once a week` : `each muscle about once a week. Twice tends to grow more, so this split works best with more days or as a short phase`;
      return { text: `${s} on ${strengthDays} strength day${strengthDays === 1 ? "" : "s"} trains ${often}.`, principle: "frequency" as Principle };
    });
    if (splits.length > 1) reasons.push({ text: `The split changes between phases (${list(splits)}), which keeps the main lifts but varies the rest. Changing everything too often can slow strength gains, so each split runs for several weeks.`, principle: "variation" });
    out.push({ heading: "Your split", reasons });
  }

  // Phases.
  const prog = progressionOf(qp);
  const progName = PROGRESSIONS.find((o) => o.mode === prog.mode)?.name ?? "Your phases";
  const light = qp.phases.filter((ph) => ph.setsDelta < 0);
  const phaseReasons: Reason[] = [
    { text: `${progName}: ${qp.phases.length} phases over 12 weeks (${qp.phases.map((ph) => ph.name.replace(/^Phase \d+\s*·\s*/, "")).join(", ")}). Each phase has its own job, so the training keeps moving forward instead of staying the same for 12 weeks.`, principle: "phases" },
  ];
  if (light.length) phaseReasons.push({ text: `${light.map((ph) => `Weeks ${ph.startWeek}${ph.endWeek > ph.startWeek ? `–${ph.endWeek}` : ""}`).join(" and ")} ${light.length === 1 ? "is" : "are"} lighter, with a set fewer per exercise, so tiredness built up over the hard weeks can clear before the next block.`, principle: "deload" });
  phaseReasons.push({ text: "Inside each phase, weights go up when you reach the top of the rep range with 1 to 3 reps left in the tank.", principle: "progression" });
  out.push({ heading: "Your 12 weeks", reasons: phaseReasons });

  // Weekly sets from the muscle focus.
  const f = focusOf(p);
  const prio = priorityMuscles(f).filter(m => !STABILITY_MUSCLES.includes(m)).map(muscleLabel);
  const stabiliserPriorities = priorityMuscles(f).filter(m => STABILITY_MUSCLES.includes(m));
  const targets = targetsFor(p);
  const volume: Reason[] = [{
    text: !targets.main ? "No dedicated strength track is selected, so there are no weekly lifting-volume targets." : `Approximate weekly targets: ${targets.main} sets for main muscles${prio.length ? `, and ${targets.priority} for your priorities (${list(prio).toLowerCase()})` : ""}. Targets reflect your experience, goals, strength days and recovery; lighter phases use less. Do not push through pain to hit a number.`,
    principle: "volume",
  }];
  if (targets.main && (f.emphasis === "upper" || f.emphasis === "lower")) volume.push({ text: `The ${f.emphasis === "upper" ? "lower" : "upper"} body gets about ${targets.maintain} sets a week per muscle as a maintenance estimate while the extra work goes to the ${f.emphasis} body.`, principle: "volume" });
  if (targets.main && stabiliserPriorities.length) volume.push({ text: `Targeted stability work aims for about ${muscleTarget(stabiliserPriorities[0], f, targets)} sets a week or fewer per area (${list(stabiliserPriorities.map(muscleLabel)).toLowerCase()}).`, principle: "stability" });
  if (f.stability && targets.stability) volume.push({ text: "Foundational stability work covers rotator cuff, glute medius, hip adductors and obliques. Other functional areas can be selected as priorities or included when relevant.", principle: "stability" });
  out.push({ heading: "How much work", reasons: volume });

  // Tracks working together.
  const mix: Reason[] = [];
  const cardio = tracks.find((t) => t.type === "Stamina & Cardio");
  if (cardio) mix.push({ text: hasOwnDays(cardio) ? "Cardio has its own day, away from heavy leg days, because lots of hard cardio next to lifting can hold back strength and muscle." : "Cardio is short and comes after the lifting, so the lifts get you fresh.", principle: "cardioApart" });
  const prep = tracks.filter((t) => (t.type === "Injury Rehab & Mobility" || t.type === "Stretching & Flexibility") && isAddon(t));
  for (const t of prep) mix.push(t.addonWhen === "finisher"
    ? { text: `${t.name} comes at the end of ${hasOwnDays(t) ? "your other sessions" : "each session"}, where long stretches and holds don't take anything away from the lifts.`, principle: "stretchLast" }
    : { text: `${t.name} is the warm-up of ${hasOwnDays(t) ? "your other sessions" : "every session"}: a few minutes of movement before lifting improves how you perform, and short drills don't tire you out.`, principle: "warmup" });
  if (mix.length) out.push({ heading: "How your tracks fit together", reasons: mix });
  return out;
}

/* ---------- Order within a day ---------- */

const PREP = ["mobility", "stretch", "smr"];
const POWER = ["plyo", "olympic"];
const BIG = ["squat", "hinge", "lunge", "h-push", "v-push", "h-pull", "v-pull"];

/** Why an exercise sits where it does in its day. */
export function orderReason(day: RoutineDay, index: number, exerciseMap: Map<string, ExerciseDBItem>, focus?: MuscleFocus): Reason {
  const e = day.exercises[index];
  const ex = exerciseMap.get(e.exerciseId);
  const use = ex ? muscleUse(ex) : undefined;
  const section = e.section ?? "main";
  if (section === "warmup") {
    // Name the lift it prepares for: the first main exercise that uses the same muscles.
    const mine = use ? [...use.direct, ...use.indirect] : [];
    for (const x of day.exercises.filter((y) => (y.section ?? "main") === "main")) {
      const xe = exerciseMap.get(x.exerciseId);
      if (!xe) continue;
      const u = muscleUse(xe);
      const shared = mine.filter((m) => u.direct.includes(m) || u.indirect.includes(m));
      if (shared.length) return { text: `In the warm-up: it gets your ${muscles(shared)} moving before ${x.exerciseName}, which uses them, so your first working sets feel better and go better.`, principle: "warmup" };
    }
    return { text: "In the warm-up: it gets your joints and muscles ready, so the first working sets feel better and go better.", principle: "warmup" };
  }
  if (!use) return { text: "Added by hand, so the app doesn't know enough about it to say why it's here.", principle: "corePractice" };
  if (section === "finisher" || PREP.includes(use.pattern)) {
    if (PREP.includes(use.pattern)) return { text: "At the end: long stretches and holds right before lifting can sap a little strength, so they come after.", principle: "stretchLast" };
    return { text: "A finisher: done once the lifting is over, so it doesn't take energy from the main work.", principle: "cardioApart" };
  }
  const earlier = day.exercises.slice(0, index).filter((x) => (x.section ?? "main") === "main");
  const earlierUse = earlier.map((x) => ({ x, u: exerciseMap.get(x.exerciseId) ? muscleUse(exerciseMap.get(x.exerciseId)!) : undefined }));
  const prio = new Set(focus ? priorityMuscles(focus) : []);
  if (POWER.includes(use.pattern)) return { text: "Early in the session: jumps and fast lifts need you fresh, and fatigue makes them slower and riskier.", principle: "powerFresh" };
  if (BIG.includes(use.pattern)) {
    if (!earlier.some((x) => { const u = exerciseMap.get(x.exerciseId); return u && BIG.includes(muscleUse(u).pattern); })) {
      return { text: `The day's first big lift: it works your ${muscles(use.direct)} with the heaviest weights, so it goes first while you're fresh and gets your best sets.`, principle: "bigFirst" };
    }
    return { text: "A big lift after the first one: still early enough to go heavy, before the smaller exercises.", principle: "bigFirst" };
  }
  if (use.pattern === "core") return { text: "Core work after the lifts: a tired trunk early on would make the heavy lifts less steady.", principle: "corePractice" };
  if (use.pattern === "carry" || use.pattern === "cardio") return { text: "Conditioning near the end, so it doesn't take energy from the lifting.", principle: "cardioApart" };
  // Isolation and other single-joint work.
  const shared = earlierUse.find(({ u }) => u && BIG.includes(u.pattern) && use.direct.some((m) => u.direct.includes(m) || u.indirect.includes(m)));
  const prioHere = use.direct.find((m) => prio.has(m));
  if (prioHere && !shared && index <= 2) return { text: `${muscleLabel(prioHere)} is one of your priorities, so its exercise comes early, while you're fresh.`, principle: "priorityFirst" };
  if (shared) {
    const m = use.direct.find((d) => shared.u!.direct.includes(d) || shared.u!.indirect.includes(d))!;
    return { text: `After ${shared.x.exerciseName}, which already worked your ${lower(muscleLabel(m))}. The big lift goes first so it gets your full strength; this one adds more ${lower(muscleLabel(m))} work without needing heavy weights.`, principle: "bigFirst" };
  }
  return { text: "A smaller, single-joint exercise after the big lifts: it adds work for one muscle once the heavy sets are done.", principle: "bigFirst" };
}

/** Exercises that come before a big lift for the same muscles, which makes that lift harder. Priorities are fine. */
export function orderWarnings(day: RoutineDay, exerciseMap: Map<string, ExerciseDBItem>, focus?: MuscleFocus): { uid: string; text: string }[] {
  const prio = new Set(focus ? priorityMuscles(focus) : []);
  const main = day.exercises.filter((x) => (x.section ?? "main") === "main");
  const out: { uid: string; text: string }[] = [];
  main.forEach((x, i) => {
    const ex = exerciseMap.get(x.exerciseId);
    if (!ex) return;
    const u = muscleUse(ex);
    if (BIG.includes(u.pattern) || POWER.includes(u.pattern) || PREP.includes(u.pattern)) return;
    const later = main.slice(i + 1).find((y) => {
      const ye = exerciseMap.get(y.exerciseId);
      if (!ye) return false;
      const yu = muscleUse(ye);
      return BIG.includes(yu.pattern) && u.direct.some((m) => !prio.has(m) && (yu.direct.includes(m) || yu.indirect.includes(m)));
    });
    if (later) out.push({ uid: x.uid, text: `${x.exerciseName} comes before ${later.exerciseName}, which uses the same muscles, so ${later.exerciseName} will feel harder. Move it after, unless that's on purpose.` });
  });
  return out;
}

/* ---------- Sets, reps and rest ---------- */

/** The top of a rep range ("8-12" → 12), or null for timed work and tests. */
export function repTop(reps: string): number | null {
  if (/s\b|sec|min|breath|test/i.test(reps)) return null;
  const nums = (reps.match(/\d+/g) ?? []).map(Number);
  return nums.length ? Math.max(...nums) : null;
}

/** "rotator cuff (infraspinatus and teres minor)": a group with the real muscles a movement works in it. */
const named = (ms: Muscle[], ex?: ExerciseDBItem) => list(ms.map((m) => `${lower(muscleLabel(m))} (${anatomyList(m, ex)})`));

/** What a lesser-known group is and does, e.g. the deep core: the real muscles in it, which of them this movement
 *  mainly works, and their job. */
function groupExplainer(m: Muscle, ex?: ExerciseDBItem): string {
  const all = ANATOMY[m].muscles;
  const here = forMovement(m, ex);
  const label = lower(muscleLabel(m));
  const several = all.length > 1;
  const job = `${several ? "Their" : "Its"} job is to ${here.does}.`;
  if (!several) return `The ${label}'s job is to ${here.does}.`;
  const full = anatomyList(m);
  return here.muscles === all
    ? `Your ${label} is the ${full}. ${job}`
    : `Your ${label} is the ${full}; this works mainly the ${anatomyList(m, ex)}. ${here.muscles.length > 1 ? "Their" : "Its"} job is to ${here.does}.`;
}

/** Why this exercise, and why its sets, reps and rest, given the week it sits in. Says which real muscles it works,
 *  and treats small stabilising muscles and timed holds differently from lifts for strength and size. */
export function prescriptionReasons(e: PlannedExercise, week: RoutineDay[], exerciseMap: Map<string, ExerciseDBItem>, phase?: QuarterPhase, p?: UserProfile): Reason[] {
  const ex = exerciseMap.get(e.exerciseId);
  const out: Reason[] = [];
  const use: MuscleUse | undefined = ex ? muscleUse(ex) : undefined;
  const lifting = !!use && !PREP.includes(use.pattern);
  const top = repTop(e.targetReps);
  const timed = top === null && /\d+\s*s\b|sec|min/i.test(e.targetReps);
  // Only small stabilising muscles (rotator cuff, deep core, glute medius…): trained for control, not for size.
  const stability = !!use && use.direct.length > 0 && use.direct.every((m) => STABILITY_MUSCLES.includes(m));

  // What it works, with the real muscles' names.
  if (use && use.direct.length) {
    if (!lifting) out.push({ text: `Moves your ${named(use.direct, ex)}.`, principle: "selection" });
    else {
      out.push({ text: `Works your ${named(use.direct, ex)} directly.`, principle: "selection" });
      if (use.indirect.length) out.push({ text: `Helped by your ${named(use.indirect, ex)}.`, principle: "selection" });
      if (use.stabilisers.length) out.push({ text: `Held steady by your ${named(use.stabilisers.slice(0, 3), ex)}.`, principle: "selection" });
      for (const m of use.direct.filter((d) => STABILITY_MUSCLES.includes(d)).slice(0, 2)) out.push({ text: groupExplainer(m, ex), principle: "stability" });
    }
  }

  // Reps, or how long to hold.
  if (lifting && top !== null) {
    if (stability) out.push({ text: `${e.targetReps} reps with a light weight or band: small stabilising muscles respond to control and endurance, so move slowly and stop each set with about 3 reps left.`, principle: "stability" });
    else if (top <= 6) out.push({ text: `${e.targetReps} reps: heavy sets close to your limit build the most maximum strength.`, principle: "loadReps" });
    else if (top <= 15) out.push({ text: `${e.targetReps} reps: moderate weights for enough reps build muscle well, as long as each set ends with only 1 to 3 reps left.`, principle: "loadReps" });
    else out.push({ text: `${e.targetReps} reps: lighter weights for more reps still build muscle when sets are hard, and are easier on joints.`, principle: "loadReps" });
  }
  if (lifting && timed) out.push({ text: `Holds of ${e.targetReps}: long enough to practise keeping the position while you breathe normally. End the set when your form slips, not when the clock says so.`, principle: "stability" });

  if (lifting && use!.direct.length) {
    const load = weeklyLoad(week, exerciseMap, phase?.setsDelta);
    const m: Muscle = use!.direct[0];
    const total = effectiveSets(load[m]);
    const target = muscleTarget(m, p ? focusOf(p) : DEFAULT_FOCUS, p ? targetsFor(p, phase) : TARGETS);
    out.push({
      text: `${Math.max(1, e.targetSets + (phase?.setsDelta ?? 0))} sets here. Across the week your ${lower(muscleLabel(m))} ${/s$/.test(muscleLabel(m)) ? "get" : "gets"} about ${Number.isInteger(total) ? total : total.toFixed(1)} sets${!target ? "" : total >= target ? `, at or above the ${target} aimed for` : `, under the ${target} aimed for`}${phase && phase.setsDelta < 0 ? ". This is a lighter phase, so one set fewer than usual" : ""}.`,
      principle: "volume",
    });
  }

  // Rest.
  if (e.restSeconds >= 120) out.push({ text: `${Math.round(e.restSeconds / 6) / 10} minutes' rest: longer rests let you lift heavier on the next set, which builds more strength.`, principle: "restLong" });
  else if (lifting && (stability || timed)) out.push({ text: `${e.restSeconds} seconds' rest: light work on small muscles recovers quickly, so a short rest is enough.`, principle: "restShort" });
  else if (lifting && BIG.includes(use!.pattern)) out.push({ text: `${e.restSeconds} seconds' rest: enough to keep the next set strong while the session keeps moving. Rest a little longer if your reps drop by more than two.`, principle: "restShort" });
  else if (lifting) out.push({ text: `${e.restSeconds} seconds' rest: enough for a smaller exercise, and it keeps the session moving.`, principle: "restShort" });

  // How to progress.
  if (lifting && top !== null) {
    const range = (e.targetReps.match(/\d+/g) ?? []).map(Number);
    if (stability) out.push({ text: "To progress: add reps up to about 15 to 20, then slow the lowering to 3 seconds, and only then use a slightly heavier weight or a stronger band.", principle: "progression" });
    else out.push({ text: range.length > 1 ? `To progress: when you get ${Math.max(...range)} reps on every set with a rep or two left, add a little weight and start again at ${Math.min(...range)}.` : `To progress: when every set feels like it had 2 or more reps left, add a little weight.`, principle: "progression" });
  }
  if (lifting && timed) out.push({ text: "To progress: add 5 to 10 seconds a hold once every set stays steady to the end, then make the position a little harder.", principle: "progression" });
  return out;
}

/* ---------- Swaps ----------
 * What changes when one exercise replaces another: which muscles it trains (directly, as a helper, as a
 * stabiliser), the movement pattern, how heavy it can be loaded, and how much balance it asks for. Each line names
 * the idea behind it (PRINCIPLES above). */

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
  plyo: "a jump", cardio: "cardio", mobility: "a mobility drill", stretch: "a stretch", smr: "foam rolling",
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
