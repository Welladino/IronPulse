/* The 12 weeks in phases: progressions, phase drafts and the split each phase uses. */
import { PhaseDraft, Progression, ProgressionMode, QuarterPhase, QuarterPlanConfig, TrainingTrack } from "../types";

/* ---------- Progression ---------- */

export const PROGRESSIONS: { mode: ProgressionMode; name: string; text: string; tag?: string }[] = [
  { mode: "ease", name: "Ease in", tag: "Recommended", text: "Start with your most general chosen split, then move through the others." },
  { mode: "same", name: "Same split all quarter", text: "Your chosen split from week 1. Only sets and rest change by phase." },
  { mode: "block", name: "Strength block", text: "Same split; reps drop and weights climb each phase, then a test week." },
  { mode: "switch", name: "Switch splits", text: "Cycle through your chosen splits, with lighter weeks between blocks." },
  { mode: "custom", name: "Custom", text: "Set each phase yourself: how many weeks, which split, and lighter weeks." },
  { mode: "ai", name: "Ask the AI", text: "Describe what you want in your own words, and the AI plans the 12 weeks." },
];

export const D = (name: string, weeks: number, split: string, light = false, focus?: string): PhaseDraft => ({ name, weeks, split, light, focus });

/** Splits from the most general to the most focused: "Ease in" walks through the chosen ones in this order. */
const SPLIT_RANK = ["Full Body", "Upper / Lower", "Athletic Hybrid", "Push / Pull / Legs", "Arnold Split", "Body-Part (Bro) Split", "Mobility & Rehab Focus"];
const splitRank = (s: string) => { const i = SPLIT_RANK.indexOf(s); return i < 0 ? SPLIT_RANK.length : i; };

/** Splits `weeks` into `n` near-equal parts, the larger parts first. */
const shareWeeks = (weeks: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(weeks / n) + (i < weeks % n ? 1 : 0));

/**
 * The phases a progression gives. Every preset uses only the splits chosen on the strength track (there is one
 * place to choose splits), and the number of phases follows how many splits there are.
 */
export function progressionDrafts(prog: Progression | undefined, chosen: string[] | string): PhaseDraft[] {
  const list = [...new Set((Array.isArray(chosen) ? chosen : [chosen]).filter(Boolean))];
  const splits = list.length ? list : ["Push / Pull / Legs"];
  const split = splits[0];
  switch (prog?.mode ?? "ease") {
    case "same": return [D("Base", 4, split), D("Build", 3, split), D("Peak", 3, split), D("Lighter weeks", 2, split, true)];
    case "block": return [D("Volume", 4, split, false, "8–12 reps, moderate weights"), D("Strength", 4, split, false, "4–6 reps, heavier"), D("Peak", 3, split, false, "1–3 reps on the main lifts"), D("Test week", 1, split, true, "Test your main lifts")];
    case "switch": {
      // Use every chosen split. Three blocks for up to three splits; more choices mean shorter blocks.
      const count = Math.max(3, splits.length);
      const lengths = shareWeeks(12, count);
      return lengths.flatMap((weeks, i) => {
        const split = splits[i % splits.length];
        const name = `Block ${String.fromCharCode(65 + i)}`;
        return weeks > 1 ? [D(name, weeks - 1, split), D("Lighter", 1, split, true)] : [D(name, 1, split, false)];
      });
    }
    case "custom":
    case "ai":
      if (prog?.phases?.length) return prog.phases;
      return progressionDrafts({ mode: "ease" }, splits);
    default: {
      // Ease in: a 3-week foundation in the most general chosen split, then the remaining choices and 2 lighter weeks.
      const ordered = [...splits].sort((a, b) => splitRank(a) - splitRank(b));
      const base = ordered[0];
      const build = ordered.length > 1 ? ordered.slice(1) : [ordered[0], ordered[0]];
      const weeks = shareWeeks(7, Math.min(7, build.length));
      const names = build.length === 2 ? ["Build", "Peak"] : build.map((_, i) => `Build ${i + 1}`);
      return [D("Foundation", 3, base), ...weeks.map((w, i) => D(names[i], w, build[i])), D("Lighter weeks", 2, base, true)];
    }
  }
}

export const draftWeeks = (drafts: PhaseDraft[]) => drafts.reduce((a, p) => a + p.weeks, 0);

/** Phases for the calendar and the AI. Weeks are squeezed or stretched to fit 12. */
function draftsToPhases(drafts: PhaseDraft[]): QuarterPhase[] {
  const list = drafts.filter((d) => d.weeks > 0);
  let week = 1;
  return list.map((d, i) => {
    const last = i === list.length - 1;
    const start = Math.min(week, 12);
    const end = last ? 12 : Math.min(12, start + d.weeks - 1);
    week = end + 1;
    return {
      id: `ph_${i + 1}`,
      name: `Phase ${i + 1} · ${d.name}`,
      startWeek: start,
      endWeek: Math.max(start, end),
      splitName: d.split,
      focus: d.focus || (d.light ? "Lighter loads to recover" : `${d.split} split`),
      intensityGuidance: d.light ? "RPE 6–7 · one set fewer" : i === 0 ? "RPE 6.5–7.5 · learn the movements" : "RPE 7.5–8.5 · add weight when reps allow",
      setsDelta: d.light ? -1 : 0,
      restMultiplier: d.light ? 0.9 : 1,
    };
  });
}

/** The splits chosen on the strength track, in the order picked. */
export function strengthSplitsOf(tracks: TrainingTrack[]): string[] {
  const strength = tracks.find((t) => t.enabled && t.type === "Strength & Conditioning");
  return strength?.splitStyles.length ? [...strength.splitStyles] : ["Push / Pull / Legs"];
}

export function mainSplitOf(tracks: TrainingTrack[]): string {
  return strengthSplitsOf(tracks)[0];
}

/** Most phases a plan can have: one a week. */
export const MAX_PHASES = 12;

/** The progression in use; older plans map from their rollout setting. */
export function progressionOf(qp: QuarterPlanConfig): Progression {
  return qp.progression ?? { mode: qp.splitProgressionMode === "immediate" ? "same" : "ease" };
}

/** The plan with its phases rebuilt from the progression and the strength split. */
export function syncPhases(qp: QuarterPlanConfig): QuarterPlanConfig {
  const drafts = progressionDrafts(progressionOf(qp), strengthSplitsOf(qp.tracks ?? []));
  return { ...qp, phases: draftsToPhases(drafts) };
}

/** Colour class for a phase bar segment. */
export const phaseClass = (i: number, light: boolean) => (light ? "ip-pl-phL" : `ip-pl-ph${(i % 6) + 1}`);

/** Short label for a split in a narrow bar. */
export const shortSplit = (split: string) =>
  ({ "Full Body": "FB", "Upper / Lower": "UL", "Push / Pull / Legs": "PPL", "Arnold Split": "AS", "Body-Part (Bro) Split": "BP", "Athletic Hybrid": "AH", "Mobility & Rehab Focus": "MOB" } as Record<string, string>)[split] ?? split.slice(0, 3).toUpperCase();
