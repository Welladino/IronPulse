/* Test profiles for the AI integration runs. Made with the app's own helpers, so they match what the Plan page saves.
 * No real personal data: names and injury notes are made up. */
import { createBlankProfile } from "../../../src/lib/storage";
import { syncPhases, withTrackDays } from "../../../src/lib/plan";
import { FitnessGoal, UserProfile } from "../../../src/types";

const ALL_GOALS: FitnessGoal[] = ["Hypertrophy", "Strength", "Fat Loss", "Stamina & Cardio", "Flexibility & Mobility", "Core Stability", "Injury Rehab"];

function build(name: string, goals: FitnessGoal[], injuries: UserProfile["injuries"] = []): UserProfile {
  const p = createBlankProfile(name, 30, goals);
  p.experienceLevel = "Intermediate";
  p.equipment = ["Full Gym"];
  p.injuries = injuries;
  const tracks = withTrackDays(p.quarterPlan.tracks ?? []);
  p.quarterPlan = syncPhases({ ...p.quarterPlan, tracks, setup: { you: true, tracks: true } });
  return p;
}

/** The fixtures, by name. Pick one with --profile <name>. */
export const PROFILES: Record<string, () => UserProfile> = {
  /** Like the plan that failed on 2026-12-12: every goal, so strength 3 days + yoga 2 + cardio 1 + a rehab add-on, two sore joints. */
  big: () =>
    build("Test big", ALL_GOALS, [
      { id: "inj_knee", area: "Left knee", severity: "Moderate", notes: "Aches on deep squats.", active: true },
      { id: "inj_ankle", area: "Right ankle", severity: "Moderate", notes: "Old sprain, still tight.", active: true },
    ]),
  /** A small plan: hypertrophy only, strength 3 days plus the add-ons. For comparison. */
  small: () => build("Test small", ["Hypertrophy"]),
};
