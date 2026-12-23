/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/05-data-and-security/storage-and-sync.md, src/data/sync.ts. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "sync",
  order: 70,
  kind: "Behind the build",
  art: "sync",
  title: "Two devices, one sheet",
  summary: "Log on your phone at the gym, plan on your laptop at home. How IronPulse keeps a device and your sheet in step, decides what's new and what was deleted, and never loses a workout.",
  blocks: [
    { type: "p", text: "IronPulse works from a copy of your data in the browser, so screens open instantly and a session keeps working when the gym's signal drops. Your sheet is the shared copy. Sync is the part that keeps the two in step, and it has one job above all others, to **never lose a workout**." },

    { type: "h", text: "When it syncs" },
    {
      type: "table",
      head: ["Moment", "Why"],
      rows: [
        ["Right after you sign in", "Pick up anything another device saved."],
        ["8 seconds after a change", "Long enough to batch a few quick edits into one save."],
        ["When you switch away with unsaved changes", "Phones often close a tab in the background, so save before that happens."],
        ["When you come back after 2 minutes or more", "Another device may have saved in the meantime."],
      ],
    },
    { type: "p", text: "While a sync runs, a small **Syncing** badge with a spinner shows in the top bar. You can keep using the app, and edits made meanwhile go out with the next sync." },

    { type: "h", text: "One sync, step by step" },
    {
      type: "lanes",
      lanes: ["This device", "Your script", "Your sheet"],
      steps: [
        { lane: 0, text: "Asks for everything", note: "With your sign-in pass" },
        { lane: 1, text: "Checks the pass and the hourly limit", tone: "ok" },
        { lane: 2, text: "Profiles, workouts and chat are read from the hidden columns" },
        { lane: 0, text: "Merges sheet + device", note: "Using the rules below, and a note of what the sheet held last time" },
        { lane: 0, text: "Anything changed here? If not, done", tone: "ok" },
        { lane: 0, text: "Sends only new or changed workouts and new messages" },
        { lane: 1, text: "Writes them, then rebuilds the readable tabs", note: "Sets, Routine and Injuries" },
        { lane: 0, text: "Remembers what the sheet now holds", tone: "ok" },
      ],
      caption: "A pull, a merge, and a push only if this device had changes.",
    },

    { type: "h", text: "The hard part, telling new from deleted" },
    { type: "p", text: "Say your laptop has a workout your sheet doesn't. Did you just log it on the laptop, or did you delete it on your phone yesterday? Both look the same. The trick is a third copy, **what the sheet held at the last sync**. With it, every case has a clear answer." },
    {
      type: "table",
      head: ["The workout is…", "In the last sync?", "So…", "Result"],
      rows: [
        ["On this device, not the sheet", "No", "It's new here", "**Kept**, and sent to the sheet"],
        ["On this device, not the sheet", "Yes, unchanged here", "Another device deleted it", "**Dropped** here too"],
        ["On this device, not the sheet", "Yes, but edited here", "Edited here after the delete", "**Kept** (your edit wins)"],
        ["On the sheet, not this device", "No", "Another device added it", "**Added** here"],
        ["On the sheet, not this device", "Yes", "You deleted it here", "**Stays deleted**"],
        ["On both", "—", "Edited here since the last sync?", "This device's copy if yes, the sheet's if no"],
      ],
      caption: "Workouts are matched by id. Chat messages follow the same rules, so clearing the chat on one device clears it everywhere.",
    },

    { type: "h", text: "Plan and settings" },
    { type: "p", text: "Your plan and settings are one piece rather than a list, so the rule is simpler. **If this device has unsaved changes, its version wins. Otherwise the sheet's does.** Edit the plan on your laptop, and your phone picks it up the next time it syncs." },

    { type: "h", text: "Rules that keep you safe" },
    {
      type: "list",
      items: [
        "**A fresh device takes the sheet.** A new phone with nothing on it can't overwrite your history with emptiness. Until your data arrives it shows **Loading your training** instead of an empty plan, so there's nothing to edit by mistake.",
        "**Linking a sheet for the first time never deletes anything.** Both sides are kept.",
        "**Apple Watch data always stays put.** It's never in the sheet, so sync never touches it.",
        "**Edits made while a sync is running win**, and go out with the next sync.",
        "**Deleted means marked, not removed.** The row stays in the sheet with Deleted ticked, which is exactly what lets other devices tell \"deleted\" from \"new\".",
      ],
    },
    { type: "callout", tone: "info", title: "Tested rule by rule", text: "Each rule in the table above has its own automated test, so a change to the merge can't quietly break one. More in [How we test an app that runs in your sheet](post:testing)." },

    { type: "h", text: "What's kept in the browser" },
    {
      type: "table",
      head: ["What", "Where", "How long"],
      rows: [
        ["All profiles, with plan, workouts, chat, settings and watch summary", "Local storage", "Until you clear it or sign out and clear"],
        ["What the sheet held at the last sync", "Local storage", "Replaced on every sync"],
        ["Your script's address", "Local storage", "So you don't paste it again"],
        ["Your sign-in pass", "Session storage", "This tab only, gone when it closes"],
        ["The exercise library", "Local storage", "Refreshed now and then"],
        ["Sun or Night", "Local storage", "Read before the page paints, so it doesn't flash"],
      ],
    },
    { type: "p", text: "Settings also has two files. Your **training file** is one CSV with your profile, plan, routine and every logged set. Open it in a spreadsheet or talk it through with your own AI, then import the changes, and IronPulse shows what will change first. A **device backup** keeps everything on this device, Apple Watch data and chat included." },
  ],
};

export default post;
