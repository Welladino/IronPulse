/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/02-development/checks-and-tests.md, docs/planning/notes/2026-12-12_settings-coach-and-mobile-check.md. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "testing",
  order: 80,
  kind: "Behind the build",
  art: "tests",
  title: "How we test an app that runs in your sheet",
  summary: "Part of IronPulse runs in Google's cloud under each person's own account, where we can't watch it. So we run the real script on our machines with fake Google services, check security on every deploy, and call the real AI to see how it behaves.",
  blocks: [
    { type: "p", text: "Testing a normal web app is straightforward. Run the server and poke it. IronPulse has an awkward middle piece, an **Apps Script** that runs inside Google, as the user, in their sheet. We can't run thousands of people's scripts, and we can't log into their sheets. What we can do is load the exact same script file on our own machines and give it fake versions of everything Google would provide." },

    { type: "h", text: "Three layers of tests" },
    {
      type: "table",
      head: ["Layer", "Runs", "What it covers"],
      rows: [
        ["Unit", "Every change, offline, in seconds", "Plan logic (track days, 12-week phases, routine per week, keeping hand edits), CSV import and export, the sync merge rules, glossary links, coach reply formatting, the feedback form."],
        ["Security", "Every change, offline, in seconds", "The script's sign-in and session checks, AI limits and key handling, the page's security policy, where the sign-in pass is stored, HTML and formula injection, and a scan for secrets in the code."],
        ["AI", "After changing a prompt, the model or the script", "Real calls to the AI (Google AI Studio or OpenRouter, whichever key is set). It builds a routine for a test profile, or gets one coach reply, and reports time, tokens and whether the app could use the answer."],
      ],
    },
    { type: "p", text: "The first two run before **every deploy**. Cloudflare runs the tests, and only builds the site if they all pass. A failing test means the old version stays live." },
    { type: "code", text: "npm test && npm run build", caption: "The build command on Cloudflare. If `npm test` fails, nothing is published." },

    { type: "h", text: "Running Google's half on our machine" },
    {
      type: "flow",
      nodes: [
        { title: "The real Code.gs", body: "The exact file users paste into their sheet. Not a copy, not a mock.", tone: "mine" },
        { title: "A Node sandbox", body: "Fake Properties, Session, Spreadsheet, Lock, Cache and UrlFetch services, built to behave like Google's.", tone: "app" },
        { title: "Security tests", body: "Sign in as the owner and as a stranger, forge passes, flood it, feed it bad input.", tone: "ext" },
      ],
      arrows: ["loaded into", "driven by"],
      caption: "Because the tests load the real file, a change to the script is tested exactly as users will run it.",
    },
    { type: "p", text: "The fakes let a test set up any situation in one line, such as \"the viewer is not the owner\", \"it's 13 hours later\", \"the AI replies with a cut-off answer\". Here is some of what the security tests check." },
    {
      type: "table",
      head: ["Test", "Expected"],
      rows: [
        ["A stranger opens the sign-in page", "Refused, and logged in Access"],
        ["Return address is `…workers.dev.evil.com`", "Refused"],
        ["A pass with an edited expiry", "Refused: signature doesn't match"],
        ["A pass from another person's script", "Refused: wrong secret"],
        ["An expired pass", "Refused: expired"],
        ["Too many AI requests in an hour", "Refused: over the limit"],
        ["An oversized request", "Refused before calling the AI"],
        ["The AI returns an error containing the key", "The key is masked in what's returned"],
        ["A model name that would change the address", "Ignored: the default model is used, so the key can't be sent elsewhere"],
        ["The AI stops at its token limit", "A plain \"cut off\" message, not half an answer"],
      ],
    },

    { type: "h", text: "Checking the website itself" },
    {
      type: "list",
      items: [
        "**The security policy allows no inline scripts** except the one theme script, and the test checks its hash still matches the real script in the page.",
        "**Every host the code fetches from is allowed by the policy**, so a new image source can't break the site in production.",
        "**The sign-in pass is only ever in session storage**, never in local storage where it would outlive the tab.",
        "**AI text is never rendered as HTML.** A reply containing `<script>` shows up as text.",
        "**Exported CSVs can't run formulas** in a spreadsheet app.",
        "**No keys in the code.** Every tracked file is scanned for Gemini, OpenAI-style and private keys.",
      ],
    },

    { type: "h", text: "Testing the AI, for real" },
    { type: "p", text: "AI answers vary, so the AI tests run the same request several times and measure. They use the app's own code to build the request and check the answer, run the real script in the sandbox, and only the final call goes out to the AI." },
    { type: "code", text: "npm run test:ai:routine -- --profile big --runs 3", caption: "Build a whole plan for the largest realistic test profile, three times." },
    { type: "p", text: "That's how we found the cause of a \"plan cut off\" error. With the old output ceiling of 32,768 tokens, one big plan in three ran out of room, because the model's thinking (this was on Gemini) counts towards the limit. We raised it to 100,000 and ran it again:" },
    {
      type: "table",
      head: ["Run", "Ceiling", "Time", "Tokens used", "Result"],
      rows: [
        ["Before", "32,768", "—", "32,769", "Cut off"],
        ["1", "100,000", "129 s", "38.8k", "Plan used"],
        ["2", "100,000", "130 s", "33.3k", "Plan used"],
        ["3", "100,000", "59 s", "17.4k", "Plan used"],
      ],
      caption: "The big test profile, with several goals, tracks and injuries. Tokens are answer plus thinking.",
    },
    { type: "stats", items: [
      { value: "~70", label: "offline tests on every deploy" },
      { value: "seconds", label: "to run them, with no key or network" },
      { value: "3 of 3", label: "big plans built after the fix" },
    ] },

    { type: "h", text: "What tests can't catch" },
    { type: "p", text: "How it feels on a real phone. Layout and touch still get checked by hand on an iPhone and a desktop, because a sandbox can't tell you that a button sits under Safari's toolbar. If something looks off for you, Settings → **Send feedback** comes straight to us." },
    { type: "p", text: "The full checklist, commands and test folders are in the runbook, in the repository on GitHub. For the architecture these tests protect, see [A gym app with no server](post:no-server)." },
  ],
};

export default post;
