/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/04-features/plan.md, 06-ai/ai-requests.md,
 * and the code in catalogue/tags.ts, planning/pick.ts and planning/rotation.ts. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "exercise-library",
  order: 25,
  kind: "How it works",
  art: "plan",
  title: "How IronPulse picks from 900 exercises",
  summary: "The library has close to 900 movements. Here's how the app sorts them, which ones it shows the AI, how the AI picks, and how your exercises change from week to week without the AI writing every week.",
  blocks: [
    { type: "p", text: "IronPulse uses a bundled exercise catalogue of **887 gym movements** and 33 of our own, which are stabiliser exercises and band mobility work (shoulder pass-throughs, face pulls, banded hamstring, hip-flexor and lat stretches, ankle and hip mobilisation). Existing demo photos remain external. The new exercises have our own written steps, and movements without a photo get a YouTube search link. That's far more than one plan needs, and most of it is fine for some people and wrong for others. A cable crossover is no use with only dumbbells, and a snatch is the wrong first lift for a beginner. So the app never just hands the AI a list and hopes. It sorts the library, filters it for you, lets the AI choose, then checks and rotates what it chose." },
    {
      type: "flow",
      nodes: [
        { title: "1 · Tag", body: "Every movement gets a pattern, a tier, the joints it loads and how it's measured." },
        { title: "2 · Filter", body: "Only your gear, your level, and what's safe for your injuries. A fair mix of each pattern." },
        { title: "3 · Pick", body: "The AI builds each phase's days from that list, by number." },
        { title: "4 · Check and rotate", body: "The app checks every pick is real, then changes the exercises week by week.", tone: "mine" },
      ],
    },

    { type: "h", text: "1 · Tagging every movement" },
    { type: "p", text: "The library says which muscles a movement works and what equipment it needs. It doesn't say what kind of movement it is, or whether anyone actually does it. So IronPulse adds its own tags to every movement:" },
    {
      type: "table",
      head: ["Tag", "What it says", "Example"],
      rows: [
        ["Pattern", "Squat, hinge, push, pull, lunge, core, carry, cardio, stretch and so on", "Romanian deadlift → hinge"],
        ["Tier", "**Staple** (common and proven), **niche** (fine, less common) or **skip**", "Back squat → staple"],
        ["Joints", "Which joints it loads (knee, back, shoulder, wrist, elbow, hip, ankle, foot)", "Overhead press → shoulder"],
        ["Measured in", "Reps, or time", "Plank → time"],
        ["Role", "Can it lead a session, or is it an accessory, a warm-up, or conditioning", "Deadlift → main lift"],
      ],
    },
    {
      type: "stats",
      items: [
        { value: "264", label: "staples" },
        { value: "553", label: "niche" },
        { value: "70", label: "skipped" },
        { value: "153", label: "timed" },
      ],
    },
    { type: "p", text: "Rules set the tags from each movement's name and fields, and hand-picked lists sit on top, covering the staples, the movements to skip (strongman gear, chains, behind-the-neck lifts, pool and outdoor cardio), and fixes where the rules guess wrong. It's all code, so a wrong tag is a one-line fix, and the tags cost nothing to work out." },

    { type: "h", text: "2 · Filtering it for you" },
    { type: "p", text: "Before the AI sees anything, the app narrows the library to what suits you:" },
    {
      type: "list",
      items: [
        "**Your equipment.** Only movements you can do with what you have.",
        "**Your level.** Beginners get no olympic lifts and no expert-only movements. Advanced lifters get everything.",
        "**Your injuries,** read from your own words. A severe knee injury removes everything that loads the knee, except gentle warm-up and cool-down work. A moderate one leaves only the staples and the rehab moves for that joint, and the AI is told about the injury so it can choose among them.",
        "**A fair mix of each pattern.** A set number per pattern (around 12 squats, 12 hinges, 12 pushes and so on), so one pattern can't crowd out the others. Every staple is always kept, plus anything you've done recently.",
        "**Your goals add room.** Strength adds main lifts, hypertrophy adds isolation work, flexibility adds stretches and mobility drills, and so on.",
      ],
    },
    { type: "p", text: "The rest of each pattern is filled in a mixed order that depends on your profile, so two people with the same answers don't get the same list. Rebuilding your own plan gives the same list again." },

    { type: "h", text: "3 · The AI picks, by number" },
    { type: "p", text: "The filtered list goes to the AI numbered and grouped by pattern, staples first, with each line marked as staple or timed:" },
    {
      type: "code",
      text: "## Hinge (block: Compound)\n201 | Barbell Deadlift | lower back | barbell | staple\n202 | Romanian Deadlift | hamstrings | barbell | staple\n203 | Good Morning | hamstrings | barbell\n…\n## Core (block: Core)\n318 | Plank | abdominals | body only | staple, timed\n…",
      caption: "Part of the list the AI sees. It answers with the number and the exact name.",
    },
    { type: "p", text: "The AI builds each phase's training days from this list, choosing which movements, in what order, with sets, reps and rest. It's told to build mostly from staples, to give timed movements a time instead of reps, and to look through every section, not just the first. Answering with numbers keeps its answer short and hard to misspell." },
    {
      type: "callout",
      tone: "ok",
      title: "Nothing made up",
      text: "The app maps every number back to a real movement in the library. If a pick doesn't match a real movement, it's dropped. An answer that stops part way through (too few days, or days with almost no exercises) is refused, and you're asked to try again, so a broken plan is never saved.",
    },

    { type: "h", text: "4 · A different week, every week" },
    { type: "p", text: "The AI only plans the first week of each phase. Each of its picks becomes a **slot**, such as \"a hinge for the hamstrings\" rather than \"Romanian deadlift, forever\". The app then fills every slot for all 12 weeks, following set rules." },
    {
      type: "list",
      items: [
        "**Main lifts** change to another lift of the same pattern each week (every two weeks for beginners), and one comes back after two weeks or more. In a strength block they hold steady within a phase, so you can add weight.",
        "**Accessories** change every week and don't come back for at least 4 weeks. Nothing appears twice in the same week.",
        "**Warm-ups and cool-downs** change when they can, and may repeat sooner, because there are only so many ankle drills.",
        "The swap keeps the **muscle**, and a timed slot stays timed.",
        "If your equipment has nothing new for a slot, a bodyweight version of the same pattern steps in. If nothing at all is allowed, for example after a new injury, the slot keeps its planned movement and is flagged.",
      ],
    },
    { type: "p", text: "This part is plain code, not AI, on purpose. It follows the rules exactly, can't invent movements, takes a few milliseconds, and keeps the AI's answer small enough to finish in time. It's saved with your plan, so every device shows the same weeks, and weeks you've already done don't change if the rules do." },

    { type: "h", text: "Swapping one exercise" },
    { type: "p", text: "When you ask for a swap on the Plan or Workout page, the AI gets a smaller list of movements that work the same muscles and that your equipment allows, with your injuries in mind. It suggests alternatives, and you pick one. Or skip the AI and choose any movement from the library yourself." },

    { type: "h", text: "What it costs" },
    { type: "p", text: "Sending the whole filtered list makes the routine request bigger, about 14,000 tokens. On a free Google AI Studio key that's free. On OpenRouter with a cheap model, a full 12-week build has cost under two cents in our tests. It all runs through your own script and your own key, like every other AI request in IronPulse." },
  ],
};

export default post;
