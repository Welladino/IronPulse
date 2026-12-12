/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "recovery-signals",
  order: 140,
  category: "recovery",
  title: "Reading recovery: sleep, HRV and soreness",
  excerpt:
    "Your body tells you when it's ready for a hard day. Sleep, resting heart rate, HRV and how sore you feel are the signals worth watching.",
  keyFacts: ["7–9 h sleep", "HRV trend, not one night", "48–72 h per muscle"],
  sections: [
    {
      paragraphs: [
        "Training is the stimulus; recovery is when you actually get fitter. If recovery falls behind, the same sessions start to feel harder and progress stalls.",
      ],
    },
    {
      heading: "HRV and resting heart rate",
      paragraphs: [
        "Heart rate variability (HRV) is the small variation in time between heartbeats. Higher than your usual usually means you're well recovered; a few days well below it, often with a higher resting heart rate, suggests stress, poor sleep or illness. Compare your 7-day average to your 30-day average, not one night to another.",
      ],
    },
    {
      heading: "Soreness and muscle recovery",
      paragraphs: [
        "A muscle trained hard generally needs 48–72 hours before it's trained hard again. Mild soreness is fine to train through; soreness that changes how you move means give it another day or train something else.",
      ],
      callout: { tone: "tip", text: "Two low-HRV days and poor sleep? Keep the session, drop a set from each lift and stop at RPE 7." },
    },
  ],
};

export default article;
