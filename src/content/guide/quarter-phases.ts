/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "quarter-phases",
  order: 120,
  category: "planning",
  title: "Your 12-week quarter: phases and deload weeks",
  excerpt:
    "Twelve weeks split into phases, each with its own job. Effort climbs through the middle, then a lighter stretch lets your body catch up.",
  keyFacts: ["4 phases in 12 weeks", "Effort rises phase by phase", "Lighter weeks at the end"],
  sections: [
    {
      paragraphs: [
        "Training the same way for months stops working. Planning in phases means each block of weeks has one main job: learn the movements, build volume, push intensity, then recover. You always know why this week looks the way it does.",
      ],
    },
    {
      heading: "What each phase does",
      steps: [
        "Foundation (weeks 1–3): moderate effort around RPE 6.5–7.5. Learn the movements and find your working weights.",
        "Volume (weeks 4–7): one extra working set on the main lifts, around RPE 7.5–8.5. This is where most of the muscle is built.",
        "Peak intensity (weeks 8–10): fewer reps, heavier loads, around RPE 8.5–9.",
        "Deload and recovery (weeks 11–12): a set fewer per exercise and easier effort, around RPE 6–7, with room to re-test a lift.",
      ],
    },
    {
      heading: "Why the deload matters",
      paragraphs: [
        "Tendons, joints and your nervous system recover more slowly than muscle. A planned easy stretch lets them catch up, so the next quarter starts fresh rather than worn down. Most people come out of a deload a little stronger.",
      ],
      callout: { tone: "tip", text: "Feeling great in a deload week is the point. Don't add the sets back." },
    },
    {
      heading: "Volume: counting your work",
      paragraphs: [
        "Volume is the total work you do: usually counted as hard sets per muscle per week. Around 10–20 hard sets per muscle a week suits most people building muscle. More isn't always better; if recovery slips, trim sets before you cut effort.",
      ],
    },
  ],
};

export default article;
