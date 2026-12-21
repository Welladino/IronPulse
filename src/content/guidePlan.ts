/* "In your plan": ties a Guide article to the reader's own plan, with a link back into the app.
 * Returns null when the article has nothing to say about this profile. */
import { PlanSubTab, UserProfile } from "../types";
import { getPhaseForWeek } from "../data/storage";
import { WEEKDAYS } from "../planning/weeks";
import { hasOwnDays, isAddon, trackDays } from "../planning/schedule";
import { mainSplitOf } from "../planning/phases";
import { watchReadiness } from "../training/health";

export type AppLink = { tab: "plan"; sub: PlanSubTab } | { tab: "workout" } | { tab: "dashboard" };
type InYourPlan = { text: string; link?: { label: string; to: AppLink } };

const days = (ds: number[]) => ds.map((d) => WEEKDAYS[d]).join(", ");
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function inYourPlan(articleId: string, p: UserProfile): InYourPlan | null {
  const qp = p.quarterPlan;
  const tracks = (qp.tracks ?? []).filter((t) => t.enabled);
  const map = trackDays(qp.tracks ?? []);
  const phase = getPhaseForWeek(qp, qp.currentWeek);
  const split = mainSplitOf(qp.tracks ?? []).toLowerCase();
  const methods = (m: string) => tracks.filter((t) => t.trainingMethods.some((x) => x.toLowerCase().includes(m)));
  const sessionLine = (t: (typeof tracks)[number]) =>
    isAddon(t)
      ? `${hasOwnDays(t) ? `trains on ${days(map[t.id] ?? [])} and ` : ""}adds ${t.addonMinutes ?? 10} minutes ${t.addonWhen === "finisher" ? "at the end of" : "to the start of"} ${hasOwnDays(t) ? "your other sessions" : "every session"}`
      : `trains on ${days(map[t.id] ?? [])}`;
  const toTracks = { label: "Open Plan › Tracks", to: { tab: "plan", sub: "tracks" } as AppLink };
  const toCalendar = { label: "Open Plan › Calendar", to: { tab: "plan", sub: "calendar" } as AppLink };

  switch (articleId) {
    case "progressive-overload":
    case "quarter-phases": {
      const deload = qp.phases.find((ph) => ph.setsDelta < 0);
      return {
        text: `You're in week ${qp.currentWeek} of 12, in ${phase.name}. The target effort is ${phase.intensityGuidance}.${deload ? ` Your lighter weeks are ${deload.startWeek}–${deload.endWeek}.` : ""}`,
        link: toCalendar,
      };
    }
    case "pnf-stretching":
    case "flexibility-vs-mobility": {
      const ts = methods("pnf").length ? methods("pnf") : tracks.filter((t) => t.type === "Stretching & Flexibility");
      if (!ts.length) return { text: "None of your tracks include stretching yet. Add a Stretching track to fit it in.", link: toTracks };
      return { text: `${ts.map((t) => `Your ${t.name} track ${sessionLine(t)}`).join(". ")}.`, link: toTracks };
    }
    case "slow-eccentric-isometric":
    case "prehab-rehab": {
      const injuries = p.injuries.filter((i) => i.active).map((i) => i.area.toLowerCase());
      const ts = tracks.filter((t) => t.type === "Injury Rehab & Mobility");
      if (!injuries.length && !ts.length) return null;
      const parts = [
        injuries.length ? `You've marked your ${list(injuries)} as sore. Use the traffic-light rule above to decide how hard to push it.` : "",
        ts.length ? `${ts.map((t) => `Your ${t.name} track ${sessionLine(t)}`).join(". ")}.` : "",
      ].filter(Boolean);
      return { text: parts.join(" "), link: injuries.length ? { label: "Open Plan › Profile", to: { tab: "plan", sub: "you" } } : toTracks };
    }
    case "warm-up": {
      const ts = tracks.filter((t) => isAddon(t) && (t.addonWhen ?? "warmup") === "warmup");
      if (!ts.length) return null;
      return { text: `Your warm-up includes ${list(ts.map((t) => `${t.addonMinutes ?? 10} min of ${t.name}`))}, before the main lifts.`, link: toTracks };
    }
    case "stamina-cardio": {
      const ts = tracks.filter((t) => t.type === "Stamina & Cardio");
      if (!ts.length) return { text: "You don't have a cardio track yet. Add a Stamina & Cardio track to plan it around your lifting.", link: toTracks };
      return { text: `${ts.map((t) => `Your ${t.name} track ${sessionLine(t)}`).join(". ")}.`, link: toTracks };
    }
    case "ppl-split":
    case "upper-lower-fullbody":
    case "arnold-split": {
      const days = p.routineDays.length;
      const name = phase.splitName ?? split;
      if (!days) return null;
      const match =
        (articleId === "ppl-split" && /push|pull|legs/i.test(name)) ||
        (articleId === "upper-lower-fullbody" && /upper|lower|full/i.test(name)) ||
        (articleId === "arnold-split" && /arnold/i.test(name));
      return {
        text: match ? `Your routine uses this: ${name}, ${days} days a week.` : `Your routine uses ${name} right now, ${days} days a week.`,
        link: { label: "Open Plan › Routine", to: { tab: "plan", sub: "routine" } },
      };
    }
    case "recovery-signals": {
      const r = watchReadiness(p.health);
      if (!r) return { text: "Import an Apple Health export to see your sleep, resting heart rate and HRV on the Workout page.", link: { label: "Open Progress", to: { tab: "dashboard" } } };
      return {
        text: `Your latest watch data (${r.asOf}): ${r.signals.map((s) => `${s.label.toLowerCase()} ${s.value}`).join(", ")}.${r.flagged ? " Some of it is below your usual, so consider an easier day." : " All within your usual range."}`,
        link: { label: "Open Workout", to: { tab: "workout" } },
      };
    }
    default:
      return null;
  }
}
