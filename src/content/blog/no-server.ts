/* Blog post. Shape: BlogPost in src/content/blogPosts.ts. Source of truth: docs/runbook/01-overview/how-ironpulse-works.md, 05-data-and-security/sign-in-and-security.md. */
import type { BlogPost } from "../blogPosts";

const post: BlogPost = {
  slug: "no-server",
  order: 60,
  kind: "Behind the build",
  art: "server",
  title: "A gym app with no server",
  summary: "IronPulse is a static website plus a script each person runs in their own Google Sheet. How the pieces fit, how sign-in works with no backend, and what stops a stranger who finds your script's address.",
  blocks: [
    { type: "p", text: "Most apps are a website in front of a company server and a database. IronPulse skips the middle. The website is **static files** on Cloudflare: HTML, JavaScript and CSS. The only code on Cloudflare's side files away messages from the feedback page. Each person's data and AI key sit behind an **Apps Script** in their own Google Sheet. There are as many \"backends\" as there are users, and we run none of them." },

    { type: "h", text: "What runs where" },
    {
      type: "flow",
      nodes: [
        { title: "Browser", body: "Every screen and all the logic: plan building, sessions, charts, AI prompts and answer checks. Keeps a working copy in local storage.", tone: "app" },
        { title: "Your Apps Script", body: "Checks the sign-in, reads and writes the sheet, holds the AI key, rate-limits.", tone: "mine" },
        { title: "AI provider", body: "Google AI Studio or OpenRouter. Called only by the script, with the user's key.", tone: "ext" },
      ],
      arrows: ["HTTPS", "HTTPS"],
    },
    {
      type: "table",
      head: ["The browser also fetches (read-only)", "From"],
      rows: [
        ["Exercise library: names, pictures, instructions", "Versioned static catalogue, external photos and backup APIs"],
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
        { lane: 3, text: "Is the return address IronPulse?", note: "Look-alikes like …workers.dev.evil.com are refused", tone: "ok" },
        { lane: 3, text: "Signs a pass: an expiry time, HMAC-SHA256 with a secret only the script knows" },
        { lane: 1, text: "Receives the pass after the # in the address", note: "Browsers never send that part to a server" },
        { lane: 1, text: "Moves it into this tab's session storage, and clears it from the address" },
        { lane: 0, text: "Signed in for up to 12 hours", tone: "ok" },
      ],
      caption: "Sign-in, step by step. The pass is useless for any other sheet, and can't be edited without breaking its signature.",
    },
    { type: "p", text: "Most people now press **Sign in with Google** instead. Google's account chooser lets you pick the account that owns your sheet, even if another one is first in your browser. Google hands the website a short-lived signed note saying who you are, made for IronPulse only. The website passes it straight to **your script**, which asks Google whether it's genuine and checks the email is the sheet's owner, then signs the same pass. Each note carries a one-time code from your script, so a note made for anyone else's script is useless at yours. On a new browser, the IronPulse website finds your script's address from your Google account (it keeps only that address, under a scrambled account id, never your email), then a second tap signs you in. The sign-in page above is still there as a fallback." },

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
    { type: "p", text: "There's exactly one action that needs no pass: **ping**. It answers \"I'm an IronPulse script, this version, and a key is (or isn't) set\", so the setup screen can check your address. Nothing else." },
    { type: "callout", tone: "ok", title: "Sign out everywhere", text: "Change `SESSION_SECRET` in Script Properties and every pass ever issued stops working at once, on every device." },

    { type: "h", text: "The website's own armour" },
    { type: "p", text: "A static site still needs protecting, mostly from injected scripts. Cloudflare sends these headers with every page:" },
    {
      type: "table",
      head: ["Header", "What it does here"],
      rows: [
        ["Content-Security-Policy", "Scripts only from the site itself, plus one inline theme script allowed by its exact hash. Connections only to Apps Script, the exercise catalogue and fonts, so the page can't even reach an AI provider directly. No frames, and the site can't be framed."],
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
      { value: "1", label: "static site on Cloudflare" },
      { value: "1 per user", label: "Apps Script, in their own Google account" },
    ] },
    { type: "p", text: "The trade-off is setup: about ten minutes, once, to copy the sheet, add a key and deploy the script. In return there's no account to create, nothing to breach centrally, and nothing to lose if IronPulse disappears. How we make sure the script behaves: [How we test an app that runs in your sheet](post:testing)." },
  ],
};

export default post;
