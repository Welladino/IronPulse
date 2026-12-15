/* Blog post. Shape: BlogPost in src/lib/blog.ts. Source of truth: docs/runbook/01-overview/how-ironpulse-works.md, 05-data-and-security/sign-in-and-security.md. */
import type { BlogPost } from "../../lib/blog";

const post: BlogPost = {
  slug: "no-server",
  order: 60,
  kind: "Behind the build",
  art: "server",
  title: "A gym app with no server",
  summary: "IronPulse is a static website plus a script each person runs in their own Google Sheet. How the pieces fit, how sign-in works with no backend, and what stops a stranger who finds your script's address.",
  blocks: [
    { type: "p", text: "Most apps are a website in front of a company server and a database. IronPulse skips the middle. The website is **static files** on Netlify: HTML, JavaScript and CSS, with no code running on Netlify's side. Each person's data and AI key sit behind an **Apps Script** in their own Google Sheet. There are as many \"backends\" as there are users, and we run none of them." },

    { type: "h", text: "What runs where" },
    {
      type: "flow",
      nodes: [
        { title: "Browser", body: "Every screen and all the logic: plan building, sessions, charts, AI prompts and answer checks. Keeps a working copy in local storage.", tone: "app" },
        { title: "Your Apps Script", body: "Checks the sign-in, reads and writes the sheet, holds the Gemini key, rate-limits.", tone: "mine" },
        { title: "Gemini API", body: "Called only by the script, with the user's key.", tone: "ext" },
      ],
      arrows: ["HTTPS", "HTTPS"],
    },
    {
      type: "table",
      head: ["The browser also fetches (read-only)", "From"],
      rows: [
        ["Exercise library: names, pictures, instructions", "free-exercise-db, via cdn.jsdelivr.net"],
        ["Yoga poses", "A public yoga pose API"],
        ["Fonts", "Google Fonts"],
      ],
      caption: "Nothing personal is sent to these. They're cached in the browser after the first load.",
    },
    { type: "p", text: "The rule of thumb: **the browser does everything that doesn't need a secret.** The script does only what needs the sheet or the key. That keeps the script small, which matters, because every user has to paste a new copy when it changes. The AI prompts, for example, live in the website, so improving a prompt is a normal deploy." },

    { type: "h", text: "Signing in without a backend" },
    { type: "p", text: "The script is deployed as a web app that **Anyone** can reach, because the website has to reach it. So the script itself decides who gets in, using the one thing Google can vouch for: who is looking at the page." },
    {
      type: "lanes",
      lanes: ["You", "IronPulse website", "Google", "Your script"],
      steps: [
        { lane: 0, text: "Press Sign in" },
        { lane: 1, text: "Opens your script's sign-in page", note: "With the address to come back to" },
        { lane: 2, text: "Runs the script as its owner, and says who is viewing" },
        { lane: 3, text: "Is the viewer the sheet's owner?", note: "No: refused, and logged in Access", tone: "ok" },
        { lane: 3, text: "Is the return address IronPulse?", note: "Look-alikes like …netlify.app.evil.com are refused", tone: "ok" },
        { lane: 3, text: "Signs a pass: an expiry time, HMAC-SHA256 with a secret only the script knows" },
        { lane: 1, text: "Receives the pass after the # in the address", note: "Browsers never send that part to a server" },
        { lane: 1, text: "Moves it into this tab's session storage, and clears it from the address" },
        { lane: 0, text: "Signed in for up to 12 hours", tone: "ok" },
      ],
      caption: "Sign-in, step by step. The pass is useless for any other sheet, and can't be edited without breaking its signature.",
    },

    { type: "h", text: "Every request after that" },
    {
      type: "table",
      head: ["Check", "What happens if it fails"],
      rows: [
        ["Pass present, signature valid (compared in constant time)", "Refused: \"invalid session\". Logged in the Access tab."],
        ["Pass not expired", "Refused: \"expired session\". The app asks you to sign in again."],
        ["Under the hourly limit: 60 AI, 600 sync", "Refused until the hour rolls over."],
        ["Request not oversized", "Refused before any work is done."],
      ],
      caption: "Refusals are logged, at most 60 an hour, so nobody can flood your sheet by hammering the address.",
    },
    { type: "p", text: "Two actions need no pass. **ping** answers \"I'm an IronPulse script, this version, and a key is (or isn't) set\", so the setup screen can check your address. **redeem** swaps a one-time sign-in code for a pass (see below). Nothing else." },
    { type: "h", text: "Signed into several Google accounts?" },
    { type: "p", text: "Google opens your sign-in page as your browser's main account. If that isn't the one that owns your sheet, the script refuses. So IronPulse has a second way in: copy the sign-in link, open it in a browser profile where your owner account is the main one, and type the code it shows back into IronPulse. Only sign-in cares about the account. After that, the pass works in any window." },
    { type: "p", text: "The code is 8 characters, only made after the usual owner check, and works **once, within 5 minutes**. Your script keeps only a scrambled copy of it, allows 10 tries an hour, and logs wrong ones in the Access tab." },
    { type: "callout", tone: "ok", title: "Sign out everywhere", text: "Change `SESSION_SECRET` in Script Properties and every pass ever issued stops working at once, on every device." },

    { type: "h", text: "The website's own armour" },
    { type: "p", text: "A static site still needs protecting, mostly from injected scripts. Netlify sends these headers with every page:" },
    {
      type: "table",
      head: ["Header", "What it does here"],
      rows: [
        ["Content-Security-Policy", "Scripts only from the site itself, plus one inline theme script allowed by its exact hash. Connections only to Apps Script, the exercise and yoga catalogues and fonts, so the page can't even reach Gemini. No frames, and the site can't be framed."],
        ["Strict-Transport-Security", "HTTPS only, always."],
        ["X-Content-Type-Options: nosniff", "Files are only treated as what they say they are."],
        ["Referrer-Policy", "Other sites don't learn which page you came from."],
        ["Permissions-Policy", "Camera, microphone, location and payment turned off."],
      ],
    },
    { type: "p", text: "AI replies and exercise names come from outside, so they're always shown as text, never as HTML. Text saved to the sheet is stored as plain text, and exported CSVs get a leading `'` on any cell that a spreadsheet might run as a formula." },

    { type: "h", text: "What it costs to run" },
    { type: "stats", items: [
      { value: "0", label: "servers we run" },
      { value: "0", label: "databases we run" },
      { value: "1", label: "static site on Netlify" },
      { value: "1 per user", label: "Apps Script, in their own Google account" },
    ] },
    { type: "p", text: "The trade-off is setup: about five minutes, once, to copy the sheet, deploy its script and paste a key. In return there's no account to create, nothing to breach centrally, and nothing to lose if IronPulse disappears. How we make sure the script behaves: [How we test an app that runs in your sheet](post:testing)." },
  ],
};

export default post;
