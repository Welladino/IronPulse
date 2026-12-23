# Guide and glossary

## Guide (`pages/guide/TrainingGuideTab.tsx`)

A small wiki: articles grouped by topic, plus a Glossary A–Z. It's in the app menu. Before sign-in it opens only from a glossary term in a blog post (no sign-in needed); it's not in the landing page's top bar or footer. It's loaded only when opened, so it doesn't slow the first page load.

### Articles

- One file per article in `src/content/guide/<id>.ts`, exporting a `GuideArticle` (`content/guideArticles.ts`): title, category, order, excerpt, key facts and sections.
- They're collected automatically with Vite's `import.meta.glob`. Adding a file adds the article; no list to update.
- Contents order: by category (`GUIDE_CATEGORY_ORDER`), then by each article's `order`. Previous and Next follow the same order.
- "In your plan" blocks (`content/guidePlan.ts`) connect an article to the reader's own plan, with a link to the right page.
- Articles are code, not database rows. They ship with each deploy and are served as static files.

To add one: copy an existing article file, change the id, title, category and order, write the sections, and run `npm test` (it checks glossary links still point at real sections).

## Glossary (`content/glossary.ts`)

Short definitions for gym terms (RPE, deload, PNF and so on). Each term has aliases and points at a Guide article and, optionally, a section heading.

- `<Term id="rpe">` shows a term with a dotted underline: hover or focus for a tooltip, click to open the article at that section. On touch screens a tap opens a bottom sheet.
- `<TermText text="…">` finds terms in plain text by name and alias and marks the **first** mention of each.
- Coach replies use the same marking, once per reply.

When adding UI text with a gym term in it, wrap it in `<TermText>` or `<Term>`.
