import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemoStore } from "../../../src/demo/profile";
import { coachPlanText } from "../../../src/ai/coachPlan";
import { coachPrompt } from "../../../src/ai/prompts/coach";
import { createBlankProfile } from "../../../src/data/storage";

test("the coach gets this week's sessions by day and every week of the plan", () => {
  const p = buildDemoStore().profiles[0];
  const t = coachPlanText(p, new Date(2026, 11, 18));
  assert.match(t, /^Today: Fri/);
  assert.match(t, new RegExp(`THIS WEEK \\(week ${p.quarterPlan.currentWeek}`));
  assert.match(t, /Weeks? 1/);
  assert.match(t, /Week 12|Weeks \d+–12/);
  for (const d of p.routineDays) assert.ok(t.includes(d.exercises[0].exerciseName));
  const sys = coachPrompt({ message: "hi", history: [], context: { planText: t } }).system ?? "";
  assert.ok(sys.includes("THE PLAN THEY'RE ON"));
});

test("with nothing built, the coach is told so", () => {
  assert.equal(coachPlanText(createBlankProfile("Me")), "No routine built yet.");
});
