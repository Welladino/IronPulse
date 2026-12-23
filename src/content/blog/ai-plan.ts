/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/04-features/plan.md, 06-ai/ai-requests.md. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "ai-plan",
  order: 20,
  kind: "How it works",
  art: "plan",
  title: "How the AI builds your 12-week plan",
  summary: "Your goals, days, gear and injuries go in, and phases, training days and exercises come out. What we send to the AI, what comes back, and how the app checks it before you see it.",
  blocks: [
    { type: "p", text: "A good plan isn't one workout repeated for three months. It changes as you get fitter, with more volume, then heavier weights, then a lighter week so your body catches up. IronPulse plans a **12-week block** split into phases, and gives each phase its own training days. The AI does the heavy lifting, but it works inside limits the app sets, and the app checks its answer before you ever see it." },

    { type: "h", text: "Four steps, in order" },
    { type: "p", text: "The Plan page is first in the menu because everything else depends on it. You go through four steps:" },
    {
      type: "flow",
      nodes: [
        { title: "1 · Profile", body: "Age, experience, units. Goals, the gear you have, which muscles to give extra work, and any injuries in your own words.", tone: "mine" },
        { title: "2 · Tracks", body: "The kinds of training you want (strength, cardio, stretching, rehab) and how the 12 weeks split into phases." },
        { title: "3 · Routine", body: "The AI builds the days and exercises for every phase. You can edit any of it." },
        { title: "4 · Calendar", body: "The 12 weeks by date, which day trains what, and moving or skipping a day." },
      ],
    },

    { type: "h", text: "Tracks and phases" },
    { type: "p", text: "A **track** is a kind of training. A track can have its own days (stretching on Saturdays) or be an add-on that adds a block to every session (prehab before each lift). The app spreads dedicated days through the week. You can also put two tracks on one day, say strength and cardio on Monday. Each gets its own session that day, lifting first. Cardio and stretching tracks pick a style (steady zone 2 or intervals, slow holds or mobility drills), and rehab is built around your injuries." },
    { type: "p", text: "You choose your splits once, on the strength track (say Upper / Lower and Push / Pull / Legs). Then the 12 weeks are split into phases that use only those splits. You pick a pattern, or describe what you want and let the AI suggest one. Whatever you choose, the app makes sure the phases cover weeks 1 to 12 with no gaps or overlaps. Here's the recommended pattern, **Ease in**:" },
    {
      type: "timeline",
      weeks: 12,
      spans: [
        { from: 1, to: 3, label: "Foundation", note: "Full body" },
        { from: 4, to: 7, label: "Build", note: "Upper / Lower" },
        { from: 8, to: 10, label: "Peak", note: "Push / Pull / Legs" },
        { from: 11, to: 12, label: "Lighter weeks", note: "Full body, easier", light: true },
      ],
      caption: "**Ease in** with Full body, Upper / Lower and Push / Pull / Legs chosen starts with the most general split, moves to the more focused ones as you get fitter, and ends with two lighter weeks. Each phase gets its own days.",
    },
    {
      type: "table",
      head: ["Pattern", "What it does"],
      rows: [
        ["Ease in (recommended)", "Your most general split first, then the more focused ones as you get fitter."],
        ["Same split all quarter", "Your first split from week 1. Only sets and rest change by phase."],
        ["Strength block", "Same split, with reps dropping and weights climbing each phase, then a test week."],
        ["Switch splits", "Take each of your chosen splits in turn, with lighter weeks between blocks."],
        ["Custom", "You set each phase's weeks, split and lighter weeks yourself."],
        ["Ask the AI", "Describe what you want in your own words, and the AI plans the 12 weeks."],
      ],
    },

    { type: "h", text: "What happens when you press Build my routine" },
    { type: "p", text: "Your browser writes the whole request. It gathers your profile, tracks, phases and injuries, your muscle focus with a weekly set target for each muscle, a short summary of your last 12 weeks if you have logged any (sessions a week, days you missed, how your joints felt, how your main lifts moved, test day results), plus a shortlist of exercises from the library that match your gear, and sends it to **your** script, which passes it to your AI provider (Google AI Studio or OpenRouter) with your key." },
    {
      type: "lanes",
      lanes: ["Your browser", "Your script", "The AI"],
      steps: [
        { lane: 0, text: "Builds the prompt", note: "Profile, tracks, phases, injuries, an exercise shortlist, and the exact shape the answer must have" },
        { lane: 0, text: "Sends it with your sign-in pass" },
        { lane: 1, text: "Checks the pass, the hourly limit and the size", note: "60 AI requests an hour, and nothing over 400,000 characters" },
        { lane: 1, text: "Adds your key and calls the AI" },
        { lane: 2, text: "Thinks, then writes every day of every phase", note: "Usually 1–2 minutes for a whole plan" },
        { lane: 1, text: "Returns the answer, or a plain error", note: "If the AI ran out of room, you're told rather than given half a plan" },
        { lane: 0, text: "Checks and repairs the answer", note: "Unknown exercises dropped, names matched to the library" },
        { lane: 0, text: "Shows your routine", tone: "ok" },
      ],
      caption: "One request builds the whole 12 weeks. The prompts ship with the website, so improving them never means editing your script.",
    },
    { type: "stats", items: [
      { value: "1–3 min", label: "for a whole plan" },
      { value: "17k–40k", label: "tokens of thinking and answer, in our tests" },
      { value: "100k", label: "token ceiling, so big plans aren't cut off" },
      { value: "60/hr", label: "AI requests allowed per sheet" },
    ] },
    { type: "p", text: "While it runs you see the steps, a progress bar and a clock. You can leave the page and come back. If the tab is in the background when it's done, its title changes to **✓ Routine ready**." },

    { type: "h", text: "What comes back" },
    { type: "p", text: "The AI is told the exact shape its answer must have, so it can't reply with a chatty paragraph. Here's that shape, shortened:" },
    {
      type: "code",
      text: `{
  "quarterTitle": "Strength base",
  "phases": [
    {
      "name": "Build", "startWeek": 4, "endWeek": 7,
      "splitName": "Upper / Lower", "setsDelta": 1,
      "days": [
        {
          "dayName": "Day 1: Upper Strength", "weekday": 0,
          "exercises": [
            { "exerciseId": "Barbell_Bench_Press_-_Medium_Grip",
              "exerciseName": "Barbell Bench Press - Medium Grip",
              "section": "main", "block": "Compound",
              "targetSets": 4, "targetReps": "6-8",
              "restSeconds": 120, "transitionRestSeconds": 180 }
          ]
        }
      ]
    }
  ]
}`,
      caption: "Simplified. The real answer has every phase and day, warm-ups and finishers, and notes for each phase.",
    },

    { type: "h", text: "How the answer is checked" },
    { type: "p", text: "An AI can be confidently wrong, so the app never trusts the answer as-is:" },
    {
      type: "list",
      ordered: true,
      items: [
        "**The shape is enforced.** The AI must answer in the structure above, and the app reads it strictly.",
        "**Every exercise must exist.** An exercise the library doesn't know is dropped, so you never get a made-up movement with no pictures or instructions.",
        "**Names are matched to the library**, so each exercise has its form demo and the right muscles for your charts.",
        "**It must fit your setup.** Days go on the days you train, one session per track, movements that need equipment you don't have are removed, and rehab or stretching only goes where you put it (warm-up or finisher), for about the minutes you gave.",
        "**Coverage is counted, not assumed.** The app knows which muscles each exercise trains directly, which it only helps, and which it holds steady. Under each week it adds up the sets per muscle across all your tracks, and shows which muscles are short of target and which get hammered on back-to-back days.",
        "**It explains itself.** \"How we built your plan\" covers the split, phases and weekly sets. Each exercise says why it sits where it does, which muscles it works by name, and why its sets, reps and rest. Each swap says what it changes. Those reasons come from rules in the app, not the AI, and link to the glossary we wrote. The coach explains with the same glossary.",
        "**A cut-off answer is refused.** If the AI runs out of room mid-answer, your script says so plainly instead of passing on half a plan.",
        "**Nothing is lost on failure.** If the answer can't be used, you see why, and your profile and tracks stay saved.",
      ],
    },

    { type: "h", text: "Injuries are part of every request" },
    { type: "p", text: "For each injury you note where, how bad, what to avoid (if you know) and **what's going on, in your own words**. That description goes to the routine, to exercise swaps and to the coach, so the AI can work around \"my left knee aches going downstairs\" even if you don't know which movements to skip. Switch an injury off when it's healed. It's kept, but the AI stops planning around it." },
    { type: "callout", tone: "warn", title: "Not medical advice", text: "The AI plans around what you tell it. If something hurts, stop and see a professional. Don't rely on a training plan to diagnose it." },

    { type: "h", text: "Changing your plan later" },
    { type: "table", head: ["You want to…", "Do this"], rows: [
      ["Redo everything", "Rebuild with AI → whole plan, with any extra requests."],
      ["Change just part of it", "Rebuild a month, a week or a single day. A day's own **Rebuild this day** lets you say what to change first."],
      ["Change course mid-plan", "After an injury, for example, rebuild **from your next session on**. What you've done stays, and the rest is planned again."],
      ["Keep your own tweaks", "Tick **Keep movements I added or swapped by hand** before rebuilding. They go back into the same session, and a week you changed on its own keeps its changes."],
      ["Build it yourself", "Start from blank days and pick exercises from the library."],
      ["Change one week only", "A week can have its own version, and the rest of its phase is untouched."],
    ] },
    { type: "p", text: "Changing something that affects the plan, like your gear or an injury, marks the routine as out of date. You choose whether to rebuild or keep it." },
    { type: "p", text: "When your 12 weeks are up, **Start a new 12 weeks** on the Calendar step starts week 1 again this week, on the same weekday your weeks already start on. Your routine and every workout stay, and the calendar's done days start fresh. Then rebuild with AI, and the new plan is built from how the last 12 weeks went." },

    { type: "h", text: "Other things the AI does" },
    { type: "table", head: ["Feature", "What it does"], rows: [
      ["Suggest phases", "Turns a description like \"build to a heavy squat by March\" into 12 weeks of phases."],
      ["Swap an exercise", "Suggests replacements that suit your gear and injuries, with a reason for each. On Plan and in a workout, or pick one from the Library yourself."],
      ["Coach chat", "Answers questions knowing your plan, your week, recent sessions and injuries."],
    ] },
    { type: "p", text: "All of them take the same path, through your browser, your script and your key. More on the key in [Why you bring your own AI key](post:gemini-key)." },
  ],
};

export default post;
