/* A short summary of recent training for the AI routine builder: how often the person trained, which days they
 * missed, how their joints felt, how the main lifts moved and what changed on test days. Plain lines, kept short. */
import type { LoggedWorkout, UserProfile } from "../types";
import { formatResult, hasResult, isTestDay, testById } from "../planning/testDays";
import { setText } from "./timedSets";

const WEEKS = 12;
const DAY = 86_400_000;

/** Heaviest completed set of a movement in one workout (bodyweight moves: most reps). */
function topSet(w: LoggedWorkout, exerciseId: string) {
  const sets = w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.completed));
  if (!sets.length) return null;
  return sets.reduce((best, s) => (s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best));
}

export function trainingSummary(p: UserProfile, now = new Date()): string[] {
  const since = now.getTime() - WEEKS * 7 * DAY;
  const recent = p.workoutHistory
    .filter((w) => new Date(w.date).getTime() >= since)
    .sort((a, b) => a.date.localeCompare(b.date));
  const out: string[] = [];

  if (recent.length) {
    const firstDay = new Date(recent[0].date).getTime();
    const weeks = Math.max(1, Math.min(WEEKS, Math.ceil((now.getTime() - firstDay) / (7 * DAY))));
    const planned = p.routineDays.filter((d) => !isTestDay(d)).length;
    out.push(`${recent.length} sessions in the last ${weeks} week${weeks === 1 ? "" : "s"}, about ${(recent.length / weeks).toFixed(1)} a week${planned ? ` (the plan had ${planned} a week)` : ""}`);

    // Days of the current routine that were done least often.
    const counts = p.routineDays.filter((d) => !isTestDay(d)).map((d) => ({ name: d.dayName, n: recent.filter((w) => w.dayName === d.dayName).length }));
    const missed = counts.filter((c) => c.n < weeks * 0.6).sort((a, b) => a.n - b.n).slice(0, 3);
    if (missed.length) out.push(`Done least: ${missed.map((c) => `${c.name} (${c.n} of ${weeks} weeks)`).join(", ")}`);

    const comfort = { "Pain-Free": 0, "Mild Tightness": 0, "Flared Up": 0 };
    recent.forEach((w) => { if (w.jointComfort) comfort[w.jointComfort]++; });
    if (comfort["Mild Tightness"] || comfort["Flared Up"]) {
      const flared = [...new Set(recent.filter((w) => w.jointComfort === "Flared Up").map((w) => w.dayName))];
      out.push(`Joints: ${comfort["Pain-Free"]} pain-free, ${comfort["Mild Tightness"]} mildly tight, ${comfort["Flared Up"]} flared up${flared.length ? ` (flared after ${flared.join(", ")})` : ""}`);
    }

    // Main lifts: first and latest top set, for the movements done most often.
    const seen = new Map<string, { name: string; n: number }>();
    recent.forEach((w) => w.exercises.forEach((e) => {
      if (e.block !== "Compound" || !e.sets.some((s) => s.completed)) return;
      const cur = seen.get(e.exerciseId) ?? { name: e.exerciseName, n: 0 };
      seen.set(e.exerciseId, { ...cur, n: cur.n + 1 });
    }));
    const lifts = [...seen.entries()].filter(([, v]) => v.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 8);
    const lines = lifts.map(([id, { name, n }]) => {
      const done = recent.filter((w) => topSet(w, id));
      const a = topSet(done[0], id)!, b = topSet(done[done.length - 1], id)!;
      const fmt = (s: { weight: number; reps: number; seconds?: number }) => setText(s, p.unit);
      return `${name}: ${fmt(a)} → ${fmt(b)} (${n} sessions)`;
    });
    if (lines.length) out.push(`Main lifts, first and latest top set: ${lines.join("; ")}`);

    const rpes = recent.flatMap((w) => w.exercises.flatMap((e) => e.sets.filter((s) => s.completed && s.rpe).map((s) => s.rpe!)));
    if (rpes.length >= 5) out.push(`Average logged RPE ${(rpes.reduce((x, y) => x + y, 0) / rpes.length).toFixed(1)}`);
  }

  // Test days: the latest result of each test, with the one before it.
  const days = [...(p.testDays ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const latest = new Map<string, string[]>();
  days.forEach((d) => Object.entries(d.results).forEach(([id, r]) => {
    const def = testById.get(id);
    if (!def || !hasResult(r)) return;
    latest.set(id, [...(latest.get(id) ?? []), formatResult(def, r, p.unit)].slice(-2));
  }));
  const tests = [...latest.entries()].slice(0, 8).map(([id, [a, b]]) => `${testById.get(id)!.name} ${b ? `${a} → ${b}` : a}`);
  if (tests.length) out.push(`Test days, earlier → latest: ${tests.join("; ")}`);

  return out;
}
