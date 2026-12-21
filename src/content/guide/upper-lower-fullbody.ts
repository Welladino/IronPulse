/* Guide article. Shape: GuideArticle in src/content/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../guideArticles";

const article: GuideArticle = {
  id: "upper-lower-fullbody",
  order: 90,
  category: "splits",
  title: "Full-body and upper/lower splits",
  excerpt:
    "Full-body hits every pattern 2–3 times a week in fewer visits; upper/lower spreads the work over four balanced sessions.",
  keyFacts: ["Full body: 2–3 days/wk", "Upper/lower: 4 days/wk", "Best for busy schedules"],
  sections: [
    {
      heading: "Full body (2–3 days)",
      paragraphs: [
        "Each session includes one squat or hinge, one push, one pull, and one or two core or mobility finishers. Each muscle gets frequent practice and a missed session costs little.",
      ],
    },
    {
      heading: "Upper / lower (4 days)",
      paragraphs: [
        "Run Upper A, Lower A, rest, Upper B, Lower B, with A days built around heavier compounds and B days around volume and accessories. It leaves room for dedicated stretching or stamina days.",
      ],
    },
    {
      heading: "Who it suits",
      bullets: [
        "Beginners learning the main lifts.",
        "Anyone training 2–4 days a week around work and family.",
        "Multi-track athletes combining lifting with cardio or mobility tracks.",
      ],
    },
  ],
};

export default article;
