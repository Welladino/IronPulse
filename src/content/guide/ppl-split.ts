/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "ppl-split",
  order: 100,
  category: "splits",
  title: "Push / pull / legs (PPL)",
  excerpt:
    "Grouping by movement pattern gives pressing, pulling and lower-body work a clean focus and predictable recovery.",
  keyFacts: ["3 or 6 days/week", "Clean movement grouping", "Very adaptable"],
  sections: [
    {
      heading: "The three days",
      bullets: [
        "Push: chest, front and side delts, triceps (presses, dips, lateral raises, pushdowns).",
        "Pull: lats, upper back, rear delts, biceps (pulldowns, rows, face pulls, curls).",
        "Legs: quads, hamstrings, glutes, calves and core.",
      ],
    },
    {
      heading: "Three or six days?",
      paragraphs: [
        "Running it once a week (3 days) is a solid intermediate routine. Running it twice (6 days) doubles frequency and volume, which suits experienced lifters with good sleep and recovery. A popular middle ground is PPL + upper + lower for five days.",
      ],
    },
  ],
};

export default article;
