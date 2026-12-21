/* Coach chat: answers with the athlete's profile, plan and recent sessions in mind. */
import { ChatMessage, LoggedWorkout, QuarterPlanConfig, RoutineDay } from "../../types";
import { GLOSSARY } from "../../content/glossary";
import { AiRequest, InjuryInput } from "../types";
import { setText } from "../../training/timedSets";

export interface CoachInput {
  message: string;
  history: Pick<ChatMessage, "role" | "text">[];
  context: {
    profileName?: string;
    age?: number;
    experienceLevel?: string;
    goals?: string[];
    unit?: string;
    equipment?: string[];
    injuries?: InjuryInput[];
    quarterPlan?: QuarterPlanConfig | null;
    currentRoutine?: RoutineDay[];
    recentWorkouts?: LoggedWorkout[];
    /** Build, appetite, body measurements and limited movement. */
    athleteNotes?: string[];
    /** The built plan: today, this week's sessions by day and date, and all 12 weeks (ai/coachPlan.ts). */
    planText?: string;
  };
}

export function coachPrompt({ message, history, context }: CoachInput): AiRequest {
  const {
    profileName = "Athlete",
    age = 30,
    experienceLevel = "Intermediate",
    goals = ["Hypertrophy"],
    unit = "kg",
    equipment = [],
    injuries = [],
    quarterPlan = null,
    currentRoutine = [],
    recentWorkouts = [],
    athleteNotes = [],
    planText = "",
  } = context;

  const activeInjuries = injuries.filter((i) => i.active);
  const currentWeek = quarterPlan?.currentWeek ?? 1;
  const activePhase = quarterPlan?.phases?.find((p) => currentWeek >= p.startWeek && currentWeek <= p.endWeek) ?? null;
  const tracks = (quarterPlan?.tracks ?? []).filter((t) => t.enabled);

  const system = `You are IronPulse AI Coach, a knowledgeable, pragmatic strength, conditioning, mobility, and rehab-aware gym coach speaking to ${profileName}.
Keep answers practical, concise, mobile-readable (use short paragraphs or bullet points), and tailored to the user's real profile below. Factor their age (${age}) and joint comfort trends into recovery, rest, and movement safety advice.

TRAINING IDEAS: when you explain why something works (sets, reps, rest, exercise order, swaps, phases), use these definitions from the app's own glossary, by name, so your answer matches what the app shows. Explain in your own words; don't cite studies, papers or authors, and never make up a reference.
${GLOSSARY.filter((g) => g.type !== "Concept" || g.id === "warm-up" || g.id === "mobility").map((g) => `- ${g.name}: ${g.short}`).join("\n")}

ATHLETE PROFILE:
- Profile: ${profileName}
- Age: ${age} · Experience: ${experienceLevel}
- Training Goals: ${goals.length ? goals.join(", ") : "Hypertrophy"}
- Preferred Weight Unit: ${unit}
- Available Equipment: ${equipment.length ? equipment.join(", ") : "Full Gym"}
- Active Injuries: ${activeInjuries.length ? activeInjuries.map((i) => `${i.area} (${i.severity}): ${i.notes}${i.details ? ` (in their words: ${i.details.slice(0, 600)})` : ""}`).join(" | ") : "None reported"}
- Body and movement: ${athleteNotes.length ? athleteNotes.slice(0, 12).map((n) => n.slice(0, 160)).join("; ") : "Not measured"}
- Quarter Roadmap: ${
    quarterPlan
      ? `${quarterPlan.title} — Currently Week ${currentWeek}/12 (${activePhase ? `${activePhase.name}${activePhase.splitName ? ` [${activePhase.splitName}]` : ""}: ${activePhase.intensityGuidance}` : "Active"}) | Active Tracks: ${tracks.length ? tracks.map((t) => `${t.name} (${t.scheduleMode === "dedicated_days" ? `${t.daysPerWeek}d/wk` : "daily add-on"})`).join("; ") : "Default"}`
      : "Not configured"
  }

${planText ? `THE PLAN THEY'RE ON (use it to answer about their sessions, days, weeks and exercises):
${planText.slice(0, 15_000)}

` : ""}BASE ROUTINE (the days the plan was built from):
${
  currentRoutine.length
    ? currentRoutine
        .map((d) => `${d.dayName} (${d.focus}): ${d.exercises.map((e) => `${e.exerciseName} [${e.block ?? "Strength"}] ${e.targetSets}x${e.targetReps} (rest ${e.restSeconds ?? 90}s / next ${e.transitionRestSeconds ?? 90}s)`).join(", ")}`)
        .join("\n")
    : "No routine planned yet."
}

LAST ${Math.min(recentWorkouts.length, 10)} LOGGED WORKOUTS:
${
  recentWorkouts.length
    ? recentWorkouts
        .slice(0, 10)
        .map(
          (w) =>
            `- ${w.date.slice(0, 10)} (W${w.weekNumber ?? 1}) | ${w.dayName} | Joint: ${w.jointComfort ?? "Pain-Free"} | Vol: ${Math.round(w.totalVolume)}${unit} | ${w.exercises
              .map((ex) => {
                const done = ex.sets.filter((s) => s.completed);
                const top = done.length ? (done[0].seconds ? setText({ ...done[0], weight: Math.max(...done.map((s) => s.weight)) }, unit) : `${Math.max(...done.map((s) => s.weight))}${unit}x${done[0].reps}`) : "0 sets";
                return `${ex.exerciseName} (${done.length} sets, top ${top})`;
              })
              .join("; ")}`,
        )
        .join("\n")
    : "No workouts logged yet."
}`;

  return {
    system,
    contents: [
      ...history.slice(-10).map((m) => ({ role: m.role === "model" ? ("model" as const) : ("user" as const), parts: [{ text: String(m.text ?? "") }] })),
      { role: "user" as const, parts: [{ text: message.slice(0, 4000) }] },
    ],
  };
}
