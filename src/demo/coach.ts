/* The demo coach's words: the chat Alex already had, and pre-written answers picked by what a new message is about.
 * The landing page's Coach preview shows DEMO_CHAT too, so the two always match. */

/** Alex's earlier chat: [question, coach answer]. */
export const DEMO_CHAT: [string, string] = [
  "My left knee is a bit sore after squats. What should I change this week?",
  "Let's keep training legs without loading the knee. On leg day, swap Barbell Full Squat for a Box Squat to a comfortable depth, and keep the same sets. Romanian Deadlifts and Leg Curls are fine. If the pain is sharp rather than achy, skip leg day and get it checked.",
];

export function demoCoachReply(message: string): string {
  const m = message.toLowerCase();
  if (/knee|shoulder|back|pain|sore|hurt|injur/.test(m))
    return "In the demo I can't read your real history, but here's how I'd normally help: I'd look at which of your planned lifts load that area, suggest swaps that keep the same muscles working, and lower the weight for a week. If the pain is sharp, swelling, or getting worse, stop and see a professional.";
  if (/plateau|stuck|stall|progress|heavier|stronger/.test(m))
    return "Looking at Alex's log, bench has gone up 5 kg in six weeks and reps are holding at 7–8, so it's still moving. When a lift stalls for two weeks, I'd suggest one of: drop 10% and build back up, add a back-off set of 10, or switch to a close variation for the next phase.";
  if (/sleep|tired|recover|hrv|rest day|watch/.test(m))
    return "Alex's watch shows about 7 hours of sleep on average and a steady resting heart rate, so recovery looks fine. On a night under 6 hours, I'd keep the session but cut one set from each lift and skip anything to failure.";
  if (/diet|protein|eat|food|calorie/.test(m))
    return "A good starting point for building muscle is about 1.6–2.2 g of protein per kg of body weight a day, spread over 3–4 meals. I'm a training coach, so for a full diet plan it's worth talking to a dietitian.";
  return "This is the demo, so my answers are pre-written. With your own sheet, I read your plan, your workout history and any injuries you've noted, and answer with your numbers. Try asking about a sore knee, a stalled lift, or sleep.";
}
