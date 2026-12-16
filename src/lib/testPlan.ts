/* Asking the AI to plan the quarter's test days (see ai/prompts/testDays.ts). Kept apart from lib/testDay.ts,
 * which has no AI calls, so the demo and tests can use it without the bridge. */
import type { TestDayPlan, TestingPlan, UserProfile } from "../types";
import { aiPlanTestDays } from "../ai/client";
import { DEFAULT_TESTING, TESTS, athleteNotes, hasResult, testWeeksFor } from "./testDay";

/** The AI's test days for this profile, by week, for the given "when" (defaults to the saved one). */
export async function requestTestPlan(p: UserProfile, when?: TestingPlan["when"]): Promise<Record<string, TestDayPlan>> {
  const qp = p.quarterPlan;
  const weeks = testWeeksFor(qp, when ?? qp.testing?.when ?? "phase").map((w) => {
    const ph = qp.phases.find((x) => w >= x.startWeek && w <= x.endWeek) ?? qp.phases[0];
    return { week: w, phase: ph?.name ?? `Week ${w}`, focus: ph?.focus, light: (ph?.setsDelta ?? 0) < 0 };
  });
  const times = new Map<string, number>();
  for (const rec of p.testDays ?? []) for (const [id, r] of Object.entries(rec.results)) if (hasResult(r)) times.set(id, (times.get(id) ?? 0) + 1);
  const days = await aiPlanTestDays({
    experienceLevel: p.experienceLevel,
    goals: p.goals,
    equipment: p.equipment,
    injuries: p.injuries,
    athleteNotes: athleteNotes(p),
    weeks,
    done: [...times].map(([id, n]) => ({ id, times: n })),
    catalogue: TESTS.map((t) => ({ id: t.id, area: t.area, name: t.name, what: t.what, versions: t.variants })),
  });
  return Object.fromEntries(days.map((d) => [String(d.week), { focus: d.focus, why: d.why || undefined, tests: d.tests }]));
}

/** The profile with the AI's test days saved. */
export function withTestPlan(p: UserProfile, days: Record<string, TestDayPlan>, when?: TestingPlan["when"]): UserProfile {
  const t = p.quarterPlan.testing ?? DEFAULT_TESTING;
  return { ...p, quarterPlan: { ...p.quarterPlan, testing: { ...t, when: when ?? t.when, days, plannedAt: new Date().toISOString() } } };
}
