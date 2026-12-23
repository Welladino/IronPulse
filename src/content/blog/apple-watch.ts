/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/04-features/progress-and-apple-watch.md, src/training/health.ts. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "apple-watch",
  order: 40,
  kind: "How it works",
  art: "watch",
  title: "Apple Watch data, without an app",
  summary: "Export from the Health app, pick the file in IronPulse, and see sleep, resting heart rate and HRV next to your training. It's read on your device and never leaves it.",
  blocks: [
    { type: "p", text: "Your watch knows things your training log doesn't, like how long you slept, whether your resting heart rate is up and how your heart-rate variability is trending. Put those next to your sessions and you can see why a Tuesday felt heavy. Apple doesn't let websites read Health data directly, so IronPulse uses the export file the Health app can make." },

    { type: "h", text: "Getting your data in" },
    {
      type: "flow",
      nodes: [
        { title: "Health app", body: "Profile picture → **Export All Health Data**. The iPhone makes `export.zip`." },
        { title: "Move the file", body: "AirDrop it to your computer, or keep it on the phone." },
        { title: "Pick it in IronPulse", body: "Progress → Apple Watch → Import. Big exports take a minute, so keep the tab open.", tone: "app" },
      ],
      caption: "Do it again whenever you want fresher numbers. The card shows how old your last import is.",
    },

    { type: "h", text: "What happens to the file" },
    { type: "p", text: "The zip can be several gigabytes, with years of heart-rate readings. IronPulse never uploads it. Your browser opens it with its own built-in unzipper and reads it as a **stream**, a piece at a time, so even a huge file doesn't fill your phone's memory. As it goes, it keeps a small summary of the **last 120 days** and throws the rest away." },
    {
      type: "flow",
      nodes: [
        { title: "export.zip", body: "Everything Health has recorded." },
        { title: "Your browser", body: "Unzips and reads it piece by piece. Keeps a 120-day summary.", tone: "app" },
        { title: "This device", body: "The summary is saved in this browser's storage.", tone: "mine" },
      ],
      arrows: ["Read locally", "Saved locally"],
    },
    {
      type: "flow",
      nodes: [
        { title: "Your sheet", body: "Never written there.", tone: "off" },
        { title: "The AI", body: "Never sent in a prompt.", tone: "off" },
        { title: "Any server", body: "Never uploaded.", tone: "off" },
      ],
      caption: "Where it doesn't go. Because it stays on the device, a second phone or laptop needs its own import.",
    },

    { type: "h", text: "What's kept" },
    {
      type: "table",
      head: ["Kept", "How", "Shown as"],
      rows: [
        ["Sleep", "Time asleep per night", "7-day average vs your 30-day average"],
        ["Resting heart rate", "One reading per day", "7-day average vs 30-day"],
        ["HRV", "Heart-rate variability, daily", "7-day average vs 30-day"],
        ["Watch workouts", "Start, length, calories, average and peak heart rate", "A list, matched to your IronPulse sessions"],
      ],
      caption: "Only the last 120 days, and only these. Steps, location, medical records and everything else in the export are skipped.",
    },
    { type: "stats", items: [
      { value: "6h 59m", label: "sleep, 7-day average" },
      { value: "57 bpm", label: "resting heart rate" },
      { value: "52 ms", label: "HRV, 7-day average" },
      { value: "17", label: "watch workouts matched to sessions" },
    ] },

    { type: "h", text: "Matching watch workouts to your sessions" },
    { type: "p", text: "If you start a Strength Training workout on your watch while you lift, IronPulse lines it up with the session you logged by **time**. The session then shows your average and peak heart rate and calories, so you can see which days were hardest on your heart, not just your muscles." },

    { type: "h", text: "How it shapes today's session" },
    { type: "p", text: "Before a session, the Workout page shows **Ready?**, which says how recovered the muscles you're about to train are, from when you last worked them. With watch data imported, it adds three signals from last night and flags any that look off against your own normal." },
    {
      type: "table",
      head: ["Signal", "Flagged when", "Why it matters"],
      rows: [
        ["Sleep", "Under 6 hours", "Short sleep lowers strength and focus the next day."],
        ["Resting heart rate", "5 bpm or more above your usual", "Often a sign of fatigue, stress or illness coming on."],
        ["HRV", "15% or more below your usual", "A drop suggests your body hasn't recovered yet."],
      ],
      caption: "Your usual is your own recent average, not a number for the general population.",
    },
    { type: "p", text: "If you look tired, IronPulse suggests going lighter. It's a nudge, not a rule. You decide." },
    { type: "callout", tone: "info", title: "One device at a time", text: "Watch data lives on the device you imported it on. That's the trade for never uploading it. Import on each device you train from." },
    { type: "p", text: "More on what's stored where is in [Your training lives in a Google Sheet you own](post:your-sheet)." },
  ],
};

export default post;
