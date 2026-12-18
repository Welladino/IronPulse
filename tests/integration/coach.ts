/* Ask the coach a question the way the AI coach page does, and report how the reply is formatted.
 * Run: npm run test:ai:coach -- --message "Hello"
 * --profile demo uses the demo profile, which has a built 12-week plan and logged workouts.
 * Flags Markdown (**bold**, "* " bullets, # headings) because the coach page shows replies as plain text. */
import { arg, calls, describeCall, requireKey, save } from "./harness"; // first: sets up the browser shims
import { aiCoachChat } from "../../src/ai/client";
import { PROFILES } from "./fixtures/profiles";
import { buildDemoStore } from "../../src/demo/profile";
import { coachPlanText } from "../../src/ai/coachPlan";

requireKey();
const which = arg("profile", "big");
const profile = which === "demo" ? buildDemoStore().profiles[0] : PROFILES[which]?.() ?? PROFILES.big();
const message = arg("message", "Hello");

let reply = "";
let error: string | null = null;
try {
  const r = await aiCoachChat({
    message,
    history: [],
    context: {
      profileName: profile.name,
      age: profile.age,
      experienceLevel: profile.experienceLevel,
      goals: profile.goals,
      unit: profile.unit,
      equipment: profile.equipment,
      injuries: profile.injuries,
      quarterPlan: profile.quarterPlan,
      currentRoutine: profile.routineDays,
      recentWorkouts: profile.workoutHistory.slice(0, 10),
      planText: coachPlanText(profile),
    },
  });
  reply = r.reply;
} catch (err) {
  error = err instanceof Error ? err.message : String(err);
}

const call = calls[0];
console.log(error ? "FAILED" : "OK");
if (call) console.log(`  ${describeCall(call)}`);
if (error) console.log(`  App error: ${error}`);
const markdown = {
  bold: (reply.match(/\*\*[^*]+\*\*/g) ?? []).length,
  bullets: (reply.match(/^\s*[*-]\s+/gm) ?? []).length,
  headings: (reply.match(/^#{1,6}\s/gm) ?? []).length,
};
console.log(`  Markdown in reply: ${markdown.bold} bold, ${markdown.bullets} bullet lines, ${markdown.headings} headings`);
console.log(`\n${reply}\n`);
console.log(`Saved: ${save("coach", { message, error, call, reply, markdown })}`);
process.exit(error ? 1 : 0);
