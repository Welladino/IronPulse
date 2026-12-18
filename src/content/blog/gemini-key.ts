/* Blog post. Shape: BlogPost in src/lib/blog.ts. Source of truth: docs/runbook/05-data-and-security/sign-in-and-security.md, 06-ai/ai-requests.md. */
import type { BlogPost } from "../../lib/blog";

const post: BlogPost = {
  slug: "gemini-key",
  order: 30,
  kind: "How it works",
  art: "key",
  title: "Why you bring your own Gemini key",
  summary: "IronPulse has no server to hold a shared AI key, so each person brings their own. Where your key is kept, the path every AI request takes, and the guards around it.",
  blocks: [
    { type: "p", text: "Every AI feature in IronPulse, from building your plan to the coach chat, runs on **Gemini**, Google's AI. Most apps pay for AI on your behalf and make the money back through a subscription, ads or your data. IronPulse has no server and no subscription, so it can't do that. Instead you create a free Gemini key in Google AI Studio and give it to your own script. Your AI use runs on your key and is billed to you, not shared with anyone." },
    { type: "callout", tone: "info", title: "What does it cost?", text: "Google AI Studio has a free tier with daily limits, which covers normal use of IronPulse. Limits and prices are set by Google and change from time to time, so check AI Studio for the current ones." },

    { type: "h", text: "Where the key is kept" },
    { type: "p", text: "During setup you paste the key into your script's **Script Properties**: a small settings list that belongs to the script, separate from the sheet's tabs. It's never typed into the website, never stored in your browser, and never written to a cell." },
    {
      type: "table",
      head: ["Script property", "Needed?", "What it does"],
      rows: [
        ["`GEMINI_API_KEY`", "Yes, for AI", "Your key. It only ever leaves the script to go to Google."],
        ["`SESSION_SECRET`", "Made for you", "Signs your sign-in passes. Changing it signs out every device."],
        ["`GEMINI_MODEL`", "No", "Use a different Gemini model. Letters, digits, dots and dashes only."],
        ["`OPENROUTER_API_KEY`", "No", "Use OpenRouter credits instead of a Gemini key. When it's set, the script uses it."],
        ["`OPENROUTER_MODEL`", "No", "Which OpenRouter model. `google/gemini-3.8-flash` if not set."],
        ["`AI_PER_HOUR`", "No", "How many AI requests an hour your script allows. 60 if not set."],
      ],
      caption: "Apps Script → Project Settings → Script Properties.",
    },

    { type: "h", text: "Or use OpenRouter" },
    { type: "p", text: "The free Gemini tier is limited, and when Google is busy a big request like building your 12 weeks can be refused. If you have credits on **OpenRouter**, add `OPENROUTER_API_KEY` to the same Script Properties, and the script sends AI requests there instead. Add `OPENROUTER_MODEL` to pick a model, or leave it out for Gemini 3.8 Flash. The key is kept the same way: in the script, never in the browser. Delete it to go back to Gemini. With both keys set, you can switch between them in **Settings → AI provider**; a provider without a key is greyed out. This needs the latest script: copy it again and redeploy." },

    { type: "h", text: "The path of one request" },
    { type: "p", text: "Here's what happens when you ask the coach a question. The browser never talks to Gemini directly; in fact the website's security policy doesn't even allow it to." },
    {
      type: "lanes",
      lanes: ["Your browser", "Your script", "Google Gemini"],
      steps: [
        { lane: 0, text: "Writes the prompt", note: "Your question, plan, recent sessions, injuries and the last few messages" },
        { lane: 0, text: "Sends it to your script with your sign-in pass", note: "No key: the browser doesn't have one" },
        { lane: 1, text: "Is the pass valid and unexpired?", note: "If not: refused, and logged in the Access tab", tone: "ok" },
        { lane: 1, text: "Under the hourly limit? Under the size limit?", tone: "ok" },
        { lane: 1, text: "Trims the request", note: "Only text, the last 30 messages, instructions capped at 20,000 characters" },
        { lane: 1, text: "Calls Gemini with the key in a header", note: "Never in the address, where it could end up in logs" },
        { lane: 2, text: "Writes the reply" },
        { lane: 1, text: "Masks the key in any error, flags a cut-off reply" },
        { lane: 0, text: "Shows the reply as text", note: "Never as HTML, so a reply can't run code on the page", tone: "ok" },
      ],
      caption: "Every AI feature takes this path. The prompts live in the website; the script only adds the key and the guards.",
    },

    { type: "h", text: "The guards around your key" },
    {
      type: "table",
      head: ["Guard", "Why it's there"],
      rows: [
        ["Only signed-in requests reach Gemini", "Someone who finds your script's address can't spend your quota."],
        ["60 AI requests an hour", "A runaway tab or a bug can't burn through your free tier. Change it with `AI_PER_HOUR`."],
        ["Requests over 400,000 characters refused", "Stops oversized requests before they cost anything."],
        ["Key sent in a header, not the URL", "Addresses end up in logs; headers don't."],
        ["Key masked in error messages", "If Gemini complains, the message that reaches your browser never contains the key."],
        ["Model name checked", "A model name can't be used to send your key somewhere else."],
        ["Room for big answers (100,000 tokens)", "A whole plan fits, so you aren't charged for half an answer that gets thrown away."],
      ],
    },
    { type: "stats", items: [
      { value: "0", label: "places the browser stores your key" },
      { value: "60", label: "AI requests per hour, by default" },
      { value: "400k", label: "character limit per request" },
      { value: "30", label: "chat messages passed on, at most" },
    ] },

    { type: "h", text: "Checking your key is set" },
    { type: "p", text: "When you connect your script, IronPulse asks it a simple question (a \"ping\"): are you an IronPulse script, which version, and is a key set? The answer is yes or no. The script never sends the key itself, even to you." },

    { type: "h", text: "If your key ever leaks" },
    {
      type: "list",
      ordered: true,
      items: [
        "Delete the key in Google AI Studio. It stops working at once.",
        "Create a new one.",
        "Paste it into `GEMINI_API_KEY` in your script's properties. No redeploy needed, and the website doesn't need to know.",
      ],
    },
    { type: "p", text: "For how the rest of the app keeps working without a server, read [A gym app with no server](post:no-server)." },
  ],
};

export default post;
