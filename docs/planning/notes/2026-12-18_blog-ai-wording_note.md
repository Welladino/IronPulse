# Implementation Note

## Topic
- blog-ai-wording

## Context
- Before making the repo public, the user noticed two problems in the blog:
  - list bullets and numbers didn't show;
  - several posts named Gemini as the AI, although OpenRouter is now a second provider.
- We agreed the changes in chat first. The README rewrite comes next, separately.

## Decision
- **Bullets:** the CSS reset removes list markers. `.ip-bl-list` now sets `list-style: disc` (`decimal` for numbered lists), with muted, bold markers.
- **"Why you bring your own AI key"** (was "…Gemini key"):
  - It keeps the `gemini-key` address, at the user's request, so existing links work.
  - It now covers both providers, with a table of what each costs and is good for.
  - The two keys are listed as "one of the two keys".
  - A new "Using both" section explains Settings → AI provider. With no choice made, the script uses OpenRouter.
  - The request path says "the AI", and the leak steps cover both keys.
- **Other posts:** "Gemini" became "the AI" or "AI provider (Google AI Studio or OpenRouter)" in:
  - How the AI builds your plan
  - A gym app with no server
  - Your sheet
  - How we test
- **Left as they are:**
  - Script property names such as `GEMINI_API_KEY`, which are the real names.
  - The form check's "Gemini, ChatGPT or Claude", which refers to the user's own chat app.
  - The key scan naming Gemini keys.
  - The cut-off story, now marked "this was on Gemini".
- The feedback page now says "Don't include your AI key".

## Impact
- Changed:
  - `src/styles/pages/blog.css`
  - five posts in `src/content/blog/`
  - `ProfileBackupModal.tsx`
- Typecheck, build and `npm test` pass (223).
- Not checked in the browser.

## Follow-Ups
- Rewrite the README for a public repo. The outline is agreed in chat, but contributions, screenshots and the live link are still to decide.
- `Code.gs` has a leftover comment ("OpenRouter wins when its key is set") above `aiProviders_`. Remove it in the next script change.
