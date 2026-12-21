/* Guide article. Shape: GuideArticle in src/content/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../guideArticles";

const article: GuideArticle = {
  id: "flexibility-vs-mobility",
  order: 50,
  category: "fundamentals",
  title: "Flexibility vs. mobility, and when to stretch",
  excerpt:
    "Flexibility is how far a joint can go passively. Mobility is how much strength and control you have once you're there.",
  keyFacts: ["Passive range = flexibility", "Active control = mobility", "Breathe 4 s in / 6 s out"],
  sections: [
    {
      paragraphs: [
        "You can be flexible without being mobile: plenty of people can be pushed into a deep hamstring stretch but can't hold a deep squat on their own. For lifting, mobility matters more, because you need to control positions under load.",
      ],
    },
    {
      heading: "Use each tool at the right time",
      bullets: [
        "Before lifting: dynamic mobility (arm circles, thoracic rotations, hip CARs) to lubricate joints without tiring the muscles.",
        "After lifting: PNF or static stretching while you're warm.",
        "Recovery days: longer holds or PNF for your tightest areas, with slow nasal breathing (about 4 s in, 6 s out) to help the muscles let go.",
      ],
    },
    {
      heading: "Who benefits most",
      paragraphs: [
        "Desk workers with stiff hips and upper backs, anyone chasing squat depth or comfortable overhead pressing, and lifters who want to keep training well into later decades.",
      ],
    },
  ],
};

export default article;
