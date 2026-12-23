/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/01-overview, 03-user-setup, 05-data-and-security. */
import type { BlogPost } from "../blogPosts";

const TABS = ["Profiles", "Workouts", "Chat", "Sets", "Routine", "Injuries", "Access"];

const post: BlogPost = {
  slug: "your-sheet",
  order: 10,
  kind: "How it works",
  art: "sheet",
  title: "Your training lives in a Google Sheet you own",
  summary: "No IronPulse database and no IronPulse account. Here's what the website does, what your sheet holds, tab by tab, and why only you can sign in.",
  blocks: [
    { type: "p", text: "Most fitness apps keep your workouts on their own servers. If the company shuts down, changes its prices or has a data breach, your history goes with it. IronPulse works the other way round. **There is no IronPulse server and no shared database.** Your data lives in a Google Sheet in your own Drive, and the website is only the screen you look at it through." },

    { type: "h", text: "Three parts, and only one holds your data" },
    { type: "p", text: "When you use IronPulse, three things are involved. Only the middle one is a place your data is kept, and it's yours." },
    {
      type: "flow",
      nodes: [
        { title: "This website", body: "Draws every screen, builds your plan, runs your session. Static files from Cloudflare, with nothing stored on a server.", tone: "app" },
        { title: "Your Google Sheet + script", body: "Holds your profiles, plan, every set and your coach chat. Its script holds your AI key.", tone: "mine" },
        { title: "The AI", body: "Google AI Studio or OpenRouter. Only your script calls it, with your own key, when you ask for something.", tone: "ext" },
      ],
      arrows: ["Saves & loads", "AI requests"],
      caption: "The website talks to your sheet through a small script that comes with your copy of the sheet. Nothing in between keeps a copy.",
    },
    { type: "p", text: "The script is a thin bridge. It only does the jobs that need your sheet or a secret, which are checking that it's really you, saving and loading your data, and calling the AI with your key. Everything else, from drawing charts to checking an AI answer, happens in your browser." },

    { type: "h", text: "Where each piece of data lives" },
    {
      type: "table",
      head: ["Data", "Where it's kept", "Notes"],
      rows: [
        ["Profiles, plan, workouts, chat", "Your browser **and** your sheet", "Kept in step both ways. The sheet is the copy that survives a cleared browser or a new phone."],
        ["Apple Watch summary", "Your browser only", "Read from the export file on your device. Never uploaded, never in the sheet."],
        ["AI key", "Your script's settings", "Not in the browser, not in the sheet's cells."],
        ["Sign-in", "This browser tab", "Lasts up to 12 hours and ends when the tab closes."],
        ["Guide, glossary, AI prompts", "The website's code", "They update with the app. You never edit your script for them."],
      ],
    },

    { type: "h", text: "What your sheet looks like" },
    { type: "p", text: "Open your IronPulse sheet and you'll find seven tabs. The left-hand columns are written for people, with dates, names and numbers you can sort, filter and chart. Every workout is one row." },
    {
      type: "sheet",
      tab: "Workouts",
      tabs: TABS,
      columns: ["Date", "Profile", "Day", "Week", "Minutes", "Volume", "Unit", "Exercises", "Sets done", "Joints", "Deleted"],
      rows: [
        ["2026-12-11", "Alex", "Legs", 7, 48, 9120, "kg", 4, 17, "Pain-Free", "FALSE"],
        ["2026-12-09", "Alex", "Pull A", 7, 44, 7385, "kg", 4, 17, "Pain-Free", "FALSE"],
        ["2026-12-07", "Alex", "Push A", 7, 52, 6840, "kg", 4, 17, "Mild Tightness", "FALSE"],
        ["2026-12-04", "Alex", "Legs", 6, 50, 8875, "kg", 4, 16, "Pain-Free", "FALSE"],
      ],
      hidden: ["Updated", "workoutId", "profileId", "json"],
      caption: "The **Workouts** tab. The striped strip stands for the hidden columns the app reads back, an id and the full workout as data.",
    },
    { type: "p", text: "Each set gets its own row too, in the **Sets** tab, so you can chart a single lift over time without the app." },
    {
      type: "sheet",
      tab: "Sets",
      tabs: TABS,
      columns: ["Date", "Profile", "Workout", "Week", "#", "Exercise", "Block", "Set", "Weight", "Unit", "Reps", "Seconds", "RPE", "Done"],
      rows: [
        ["2026-12-07", "Alex", "Push A", 7, 1, "Barbell Bench Press", "Main", 1, 72.5, "kg", 8, "", 7.5, "TRUE"],
        ["2026-12-07", "Alex", "Push A", 7, 1, "Barbell Bench Press", "Main", 2, 72.5, "kg", 7, "", 8, "TRUE"],
        ["2026-12-07", "Alex", "Push A", 7, 2, "Incline Dumbbell Press", "Main", 1, 26, "kg", 10, "", 7, "TRUE"],
        ["2026-12-07", "Alex", "Push A", 7, 6, "Plank", "Core", 1, 0, "kg", 0, 45, 6, "TRUE"],
      ],
      caption: "The **Sets** tab has one row per set, with weight, reps (or seconds for timed exercises) and RPE (how hard it felt, out of 10). The Seconds column comes with the latest script.",
    },
    {
      type: "table",
      head: ["Tab", "One row per", "What it's for"],
      rows: [
        ["Profiles", "profile", "Name, goals, gear, injuries, which week you're in."],
        ["Workouts", "logged session", "The session summary above. The app reads the hidden columns."],
        ["Chat", "coach message", "Your conversation with the AI coach."],
        ["Sets", "set", "A readable copy of every set, rebuilt on each save."],
        ["Routine", "planned exercise", "Your 12-week plan, with phase, day, exercise, sets, reps and rest."],
        ["Injuries", "injury", "Where, how bad, what to avoid, and your own description."],
        ["Access", "sign-in or refused request", "Who connected, and when. The newest 500."],
      ],
    },
    { type: "callout", tone: "info", title: "Make changes in the app, not the sheet", text: "The readable tabs are rewritten each time the app saves, so an edit typed straight into a cell is replaced. Read, sort, filter and chart as much as you like, but change things in IronPulse." },

    { type: "h", text: "Nothing is hard-deleted" },
    { type: "p", text: "When you delete a workout or a chat message in the app, its row stays in the sheet with **Deleted** ticked. That's how a second device learns it was deleted rather than thinking it's missing, and it means a slip of the thumb is never the end of your history. Cells are also stored as plain text, so nothing you type in the app can turn into a spreadsheet formula." },

    { type: "h", text: "Why only you can sign in" },
    { type: "p", text: "Your script is published so the website can reach it, which means anyone who learns its address can send it requests. Every request without a valid sign-in is refused. To get a sign-in, Google has to confirm that the person looking is **the owner of the sheet**. A friend with the address, or a bot that guessed it, gets nothing." },
    { type: "p", text: "The **Access** tab lets you check this for yourself:" },
    {
      type: "sheet",
      tab: "Access",
      tabs: TABS,
      columns: ["At", "Event", "Details"],
      rows: [
        ["2026-12-12 07:41", "Signed in", "to https://ironpulse.ironpulse-b51.workers.dev"],
        ["2026-12-11 22:03", "Request refused", "expired session · sync"],
        ["2026-12-10 18:15", "Sign-in refused: not the owner", "to https://ironpulse.ironpulse-b51.workers.dev"],
        ["2026-12-09 06:58", "Signed in", "to https://ironpulse.ironpulse-b51.workers.dev"],
      ],
      caption: "The **Access** tab, newest first. Refused requests are logged too, at most 60 an hour so the sheet can't be flooded.",
    },
    { type: "p", text: "The technical side of sign-in is in [A gym app with no server](post:no-server). In short, Google confirms who you are, your script signs a pass that lasts up to 12 hours, and the website keeps that pass only in the open tab." },

    { type: "h", text: "What never goes in your sheet" },
    {
      type: "list",
      items: [
        "**Apple Watch data.** It's read from the export file in your browser, summarised, and kept on that device only. See [Apple Watch data, without an app](post:apple-watch).",
        "**Your sign-in pass.** It lives in the browser tab and ends when you close it.",
        "**Your AI key, in a cell.** It's in the script's own settings (Script Properties), which the sheet's tabs can't show and the website can't read.",
      ],
    },

    { type: "h", text: "If you stop using IronPulse" },
    { type: "p", text: "Nothing to cancel and nothing to export from us. Your sheet stays in your Drive with every workout in it, readable without the app. If you want it gone, delete the sheet. There's no other copy anywhere." },
    { type: "callout", tone: "ok", title: "In one line", text: "The website is the screen, your sheet is the storage, and your Google account is the lock." },
  ],
};

export default post;
