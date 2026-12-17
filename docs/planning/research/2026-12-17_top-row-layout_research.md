# Research Brief

## Topic
- top-row-layout

## Question
- On desktop, Workout and Plan use two panels side by side, and they feel cluttered. Can they look more modern without that layout, while phones stay as they are?

## Summary
- The user's idea: turn the left panel into a slim row across the top, and put the right panel under it at full width, with no card around it.
  - A quarter of the top row holds the title, subtitle and buttons.
  - The other three quarters are the options (days, movements or steps) as a carousel of cards.
- Mockup: `mockups/2026-12-17_top-row-layout.html`. It's desktop only and uses main's own stylesheets, so only the top row and the page frame are new.

## Sources
- An earlier exploration of an Apple Health-style redesign. It was built in phases, then dropped in favour of main's UI. All of it is on the branch `backup/calmer-layout`, including the brief, the mockups and the code.
- What we learned from it: stacking everything in one column made desktop pages long and uneven. Phones were fine.

## Findings
- **Workout, picking a day:**
  - The carousel holds the days and Freestyle.
  - The old bottom bar (summary and Start) moves into the title quarter.
  - The day preview becomes the bottom panel, unchanged.
  - Open choice: once the panel is full width, should Ready? and This week sit side by side?
- **Workout, during a session:**
  - The carousel holds the movements, with set dots. It replaces the "All movements" list.
  - The title quarter holds the time, totals, tools and Finish.
  - The logger and the form demo both have to live in the bottom panel. The two options are side by side or stacked.
- **Plan:**
  - The carousel holds the four steps. Four cards fit without scrolling, and each keeps its lock and status tags.
  - The step editor becomes the bottom panel.
  - Open choice: should the step's cards sit two to a row (good for Profile and Tracks) or one under another as now?
- **Nothing is lost.** Pop-ups, tool sheets, tips and views stay as they are; only where things sit changes.

## Recommendation
- Not built. The user redesigned the pages themselves instead: Plan opens on an overview of tiles, and each step opens full width; Workout shows the days as cards and opens the day preview in a pop-up (commits 8b40625, bfa2e46).
- The mockups were removed on 2026-12-17 and are in git history only.

## Open Questions
- Workout preview: keep Ready? and This week stacked as today, or side by side?
- Session: logger and form demo side by side, or stacked?
- Plan: step cards two to a row, or one under another?
- Does the top row stay in view while scrolling (sticky), or scroll away?

## Variations (2026-12-17)
- Mockup: `mockups/2026-12-17_layout-variations.html`. It was made after asking how Apple and workout apps would lay out these pages. Every variation keeps main's content below the top area unchanged.
- **Workout, picking a day:**
  - **A. Title beside the cards:** the first mockup. A quarter for the title, the rest a carousel.
  - **B. Large title, then a row of cards:** Apple-style. The title and buttons sit on one line, and the days are equal cards across the full width. When you scroll, a slim bar appears at the top with the picked day and Start.
  - **C. Compact pills:** the days as one row of pills with a recovery dot. The preview starts higher on the page.
  - **D. Week board:** seven columns, Mon to Sun, with each session on its day and rest days shown.
- **Workout, during a session:**
  - **1. One movement at a time:** the movement cards, then the logger and form demo side by side.
  - **2. Every movement in one list:** the Strong / Hevy style. Each movement is a card with its sets, and the form demo sits in a narrow column that stays in view.
- **Plan:**
  - **1. Step cards:** the four steps as equal cards.
  - **2. Step tabs:** the four steps as tabs under the title.
- In both Plan variations, the step's cards sit two to a row.
