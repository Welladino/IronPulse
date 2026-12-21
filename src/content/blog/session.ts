/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/04-features/workout.md, src/training/readiness.ts. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "session",
  order: 50,
  kind: "How it works",
  art: "session",
  title: "A session, set by set",
  summary: "From the day preview to the last set: rest timers, swaps when the rack is taken, logging in plain words, and how each session ends up as rows in your sheet.",
  blocks: [
    { type: "p", text: "The plan is the map; the Workout page is where you actually train. It's built for a phone in one hand between sets: big buttons, one exercise at a time, and a rest timer that starts on its own." },

    { type: "h", text: "The shape of a session" },
    {
      type: "flow",
      nodes: [
        { title: "Preview", body: "Today's exercises, last time's numbers, and how recovered you are." },
        { title: "Warm-up", body: "Mobility and lighter sets, plus any add-on blocks like prehab." },
        { title: "Main work", body: "Each set: weight, reps, effort. The rest timer runs between sets.", tone: "mine" },
        { title: "Finisher", body: "Shorter accessory or conditioning work." },
        { title: "Save", body: "How your joints felt, then it's logged and synced.", tone: "app" },
      ],
    },

    { type: "h", text: "Before you start: the day preview" },
    {
      type: "table",
      head: ["Section", "What it shows"],
      rows: [
        ["Today's plan", "The planned exercises, with what you lifted last time next to today's targets."],
        ["Ready?", "Recovery for the muscles you're about to train, from when you last worked them. Trained yesterday is **Tired**, two days ago is **Recovering**, longer is **Ready**. Apple Watch sleep, resting heart rate and HRV are added if you've imported them."],
        ["This week", "Sessions done, and sets per muscle against a target of 10 a week."],
        ["Last time", "The last time you did this day, for a quick comparison."],
        ["Gym crowded", "Skip a piece of gear for this session only, without touching your plan."],
      ],
    },

    { type: "h", text: "Logging a set" },
    { type: "p", text: "Each set has three numbers: weight, reps (or seconds, for timed exercises) and effort. The set to do now sits on a green band, so you can find your place at a glance. Tick it and the rest timer starts: the exercise's own rest between sets, or a longer change-over rest after its last set, so you have time to set up the next one." },
    {
      type: "table",
      head: ["Field", "What to enter", "Example"],
      rows: [
        ["Weight", "In your profile's unit, kg or lbs", "72.5 kg"],
        ["Reps", "How many you did, not how many were planned", "7"],
        ["Secs", "For timed exercises (planks, carries, stretches, foam rolling, cardio), in place of reps: how long it lasted", "45"],
        ["RPE", "How hard it felt, 1–10. 10 means nothing left; 8 means about two more reps were in the tank", "8"],
      ],
    },
    {
      type: "sheet",
      tab: "Sets",
      tabs: ["Profiles", "Workouts", "Chat", "Sets", "Routine", "Injuries", "Access"],
      columns: ["Date", "Workout", "#", "Exercise", "Set", "Weight", "Unit", "Reps", "Seconds", "RPE", "Done"],
      rows: [
        ["2026-12-07", "Push A", 1, "Barbell Bench Press", 1, 72.5, "kg", 8, "", 7.5, "TRUE"],
        ["2026-12-07", "Push A", 1, "Barbell Bench Press", 2, 72.5, "kg", 7, "", 8, "TRUE"],
        ["2026-12-07", "Push A", 1, "Barbell Bench Press", 3, 72.5, "kg", 7, "", 8.5, "TRUE"],
        ["2026-12-07", "Push A", 2, "Incline Dumbbell Press", 1, 26, "kg", 10, "", 7, "TRUE"],
        ["2026-12-07", "Push A", 6, "Plank", 1, 0, "kg", 0, 45, 6, "TRUE"],
      ],
      caption: "The same sets, as they land in your sheet's **Sets** tab after the session syncs (some columns left out).",
    },

    { type: "h", text: "When the rack is taken: swaps" },
    { type: "p", text: "Gyms get busy. Tap **Swap** on any exercise and either pick a replacement from the library or ask the AI. The AI knows your gear and your injuries, so it won't suggest a barbell movement you can't do or one that loads a sore knee, and it explains each suggestion." },
    { type: "p", text: "If a whole piece of gear is out of reach, tick **Skip this gear for the rest of today's session**. Later exercises that need it are steered away from it, for today only." },
    {
      type: "lanes",
      lanes: ["You", "IronPulse", "AI (via your script)"],
      steps: [
        { lane: 0, text: "Tap Swap on Barbell Bench Press" },
        { lane: 1, text: "Shows library options for the same muscles" },
        { lane: 0, text: "Ask the AI instead" },
        { lane: 2, text: "Suggests replacements with reasons", note: "Using your gear list and injuries" },
        { lane: 1, text: "Keeps only exercises that exist in the library" },
        { lane: 0, text: "Pick Dumbbell Bench Press", tone: "ok" },
      ],
    },

    { type: "h", text: "Logging in plain words" },
    { type: "p", text: "If you'd rather type than tap, describe what you did and the AI fills in the sets:" },
    { type: "code", text: "Bench 3x8 at 60kg, last set was hard. Then incline dumbbells 26s for 10, 10, 9." },
    {
      type: "table",
      head: ["Exercise", "Set", "Weight", "Reps", "RPE"],
      rows: [
        ["Barbell Bench Press", "1", "60 kg", "8", "—"],
        ["Barbell Bench Press", "2", "60 kg", "8", "—"],
        ["Barbell Bench Press", "3", "60 kg", "8", "9"],
        ["Incline Dumbbell Press", "1–3", "26 kg", "10, 10, 9", "—"],
      ],
      caption: "Roughly what comes back. You check it before anything is saved.",
    },

    { type: "h", text: "Checking your form" },
    { type: "p", text: "Film a set on your phone, then tap **Form check** at the top of the movement's demo panel. It shows how to film the lift and gives you a prompt to copy into Gemini, ChatGPT or any AI that can watch video, along with your clip. The prompt says how you filmed it, what to look for on that lift, your build and injuries, and the last fix you were given. Paste the answer back if you like: it's saved on that set, and shows under **Your form** next time you do the lift. IronPulse never sees your video." },

    { type: "h", text: "Finishing up" },
    { type: "p", text: "At the end you're asked how your joints felt: **Pain-Free**, **Mild Tightness** or **Flared Up**. That feeds the pain-free share on the Progress page and tells the coach when something needs attention. Then the session is saved to your history and, a few seconds later, to your sheet. You land on Progress → History with the new session at the top, and the day shows as **Done** on the Workout page and in green on the 12-week calendar." },
    {
      type: "list",
      items: [
        "The **Workouts** tab gets one row: date, day, minutes, volume, sets done, joints.",
        "The **Sets** tab gets one row per set.",
        "The Progress page updates: your training days, weekly volume by muscle, strength over time and your streak.",
      ],
    },
    { type: "callout", tone: "info", title: "Units", text: "Weights are kept in your profile's unit. Switching between kg and lbs changes new entries; it doesn't convert old ones." },
    { type: "p", text: "How the session gets from your phone to your sheet, and what happens if you train on two devices: [Two devices, one sheet](post:sync)." },
  ],
};

export default post;
