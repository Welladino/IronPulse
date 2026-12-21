/* The recent-training summary the AI routine builder gets (src/training/trainingSummary.ts). */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { LoggedWorkout, UserProfile } from "../../../src/types";
import { createBlankProfile } from "../../../src/data/storage";
import { trainingSummary } from "../../../src/training/trainingSummary";
import { routinePrompt } from "../../../src/ai/prompts/routine";

const now = new Date("2026-12-17T12:00:00Z");
const workout = (daysAgo: number, dayName: string, weight: number, comfort: LoggedWorkout["jointComfort"] = "Pain-Free"): LoggedWorkout => ({
  id: `w${daysAgo}`, date: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(), dayName, weekNumber: 1, jointComfort: comfort,
  durationMinutes: 50, totalVolume: 0,
  exercises: [{ uid: "u", exerciseId: "bench", exerciseName: "Bench Press", block: "Compound", primaryMuscles: ["chest"], equipment: null, restSeconds: 90, transitionRestSeconds: 120,
    sets: [{ id: "s", weight, reps: 5, completed: true, rpe: 8 }, { id: "t", weight: weight - 10, reps: 8, completed: true, rpe: 7 }] }],
});

function profile(): UserProfile {
  const p = createBlankProfile("Me");
  return {
    ...p,
    routineDays: [{ id: "a", dayName: "Push", exercises: [] }, { id: "b", dayName: "Legs", exercises: [] }] as never,
    workoutHistory: [
      workout(200, "Push", 40), // older than 12 weeks: left out
      ...Array.from({ length: 8 }, (_, i) => workout(80 - i * 10, "Push", 60 + i * 2.5)),
      { ...workout(15, "Legs", 0, "Flared Up"), exercises: [] },
    ],
  };
}

describe("training summary", () => {
  it("covers sessions, missed days, joints and main lifts from the last 12 weeks", () => {
    const lines = trainingSummary(profile(), now);
    const text = lines.join("\n");
    assert.match(lines[0], /^9 sessions in the last 12 weeks, about 0\.8 a week \(the plan had 2 a week\)/);
    assert.match(text, /Done least: Legs \(1 of 12 weeks\)/);
    assert.match(text, /1 flared up \(flared after Legs\)/);
    assert.match(text, /Bench Press: 60 kg × 5 → 77\.5 kg × 5 \(8 sessions\)/);
    assert.match(text, /Average logged RPE 7\.5/);
  });

  it("is empty for someone with no history", () => {
    assert.deepEqual(trainingSummary(createBlankProfile("Me"), now), []);
  });

  it("goes into the routine prompt only when there is something to say", () => {
    const base = { candidateExercises: [] };
    assert.doesNotMatch(JSON.stringify(routinePrompt(base)), /RECENT TRAINING/);
    assert.match(JSON.stringify(routinePrompt({ ...base, trainingHistory: ["9 sessions"] })), /RECENT TRAINING[^"]*- 9 sessions/);
  });
});

import { activityDays, activityLevel, yearToDate } from "../../../src/pages/progress/ActivityGraph";

describe("training days graph", () => {
  it("lays out 53 Monday-first weeks ending this week, with each day's sets", () => {
    const days = activityDays([workout(1, "Push", 60), workout(1, "Pull", 50)], now);
    assert.equal(days.length, 53 * 7);
    assert.equal(new Date(`${days[0].date}T12:00:00`).getDay(), 1, "starts on a Monday");
    assert.equal(days[days.length - 7].date, "2026-12-14", "the last column is this week");
    const wed = days.find((d) => d.date === "2026-12-16")!;
    assert.deepEqual(wed.names, ["Push", "Pull"]);
    assert.equal(wed.sets, 4);
  });

  it("counts days trained this calendar year only", () => {
    const days = activityDays([workout(1, "Push", 60), workout(3, "Legs", 60), workout(360, "Pull", 60)], now);
    assert.deepEqual(yearToDate(days, now), { year: "2026", days: 2, weeks: 1 });
  });

  it("shades by sets: rest, light, medium, heavy", () => {
    assert.deepEqual([0, 4, 12, 25].map(activityLevel), [0, 1, 2, 3]);
  });
});
