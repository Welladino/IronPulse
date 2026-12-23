# Blog

A public blog on the landing page (top bar → Blog), written for users. The Guide isn't in the public top bar or footer; "Read in the Guide" on a glossary term in a post opens the public Guide at that term. Posts explain how IronPulse works, with diagrams. They're the friendly version of this runbook, so when a change makes a runbook page wrong, check the matching post too.

## Where things are

- **Posts:** `src/content/blog/<slug>.ts`, one file each, exporting a `BlogPost` (`src/content/blogPosts.ts`). Picked up automatically and sorted by `order`.
- **Frame:** the landing page's top bar and footer (`LandingNav`, `LandingFoot` in `pages/welcome/Landing.tsx`). Like all the public pages, it is always in the Night colours.
- **Pages:** `src/pages/guide/BlogPage.tsx` (list and post, with a contents list on desktop). In the landing page's style: serif headings, one numbered row per post instead of cards, and the landing's closing call with **Try the demo**. and `figures.tsx` (the figures). Loaded only when the blog is opened.
- **Styles:** `src/styles/pages/blog.css`.
- **Routing:** the `blog` view in `pages/welcome/Welcome.tsx`. There are no URL routes, so posts can't be linked to directly yet.

## Writing a post

A post is a list of blocks. Text supports `**bold**`, `` `code` `` and links to other posts: `[text](post:slug)`. Gym terms in plain text link to the glossary automatically, and open the Guide.

| Block | Draws |
|---|---|
| `p`, `h`, `list`, `callout` | Text, a section heading (listed in the contents), a list, a note box (info, warn, ok) |
| `flow` | Boxes and arrows in a row, stacked on phones. Tones: `mine` (the user's), `app`, `ext`, `off` (never happens, crossed out) |
| `lanes` | A swim lane diagram: one column per actor, one numbered row per step |
| `sheet` | A Google Sheet: column letters, row numbers, a header row, hidden columns and the tab bar |
| `table` | A plain table |
| `timeline` | Weeks across, phases as bars (lighter weeks dashed) |
| `code`, `stats` | A code block; a row of big numbers |

Wide figures scroll sideways inside their box on phones.

## Checks

`tests/unit/content/blog.test.ts` checks that slugs and orders are unique, every `post:` link goes to a real post, and figures are well formed (sheet rows match their columns, lane steps are in a real lane, timeline spans fit the weeks).

Facts in posts come from this runbook and the code. Numbers that change (limits, test counts, model) should be checked when they change.
