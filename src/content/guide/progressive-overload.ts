/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "progressive-overload",
  order: 10,
  category: "planning",
  title: "Progressive overload, RPE and deload weeks",
  excerpt:
    "Muscle and stamina adapt when the demand rises a little at a time over weeks. Maxing out every session doesn't do it.",
  keyFacts: ["Working sets at RPE 7–9", "Log reps and load", "Deload in weeks 11–12"],
  sections: [
    {
      paragraphs: [
        "Your body adapts to what you ask of it. If you lift the same weight for the same reps forever, you get very good at that and stop changing. Progressive overload means nudging the demand up in small, repeatable steps: a little more weight, one more rep, one more set, or cleaner technique at the same load.",
        "The catch is that the steps need to be small enough to recover from. That's where effort ratings and planned easy weeks come in.",
      ],
    },
    {
      heading: "Use RPE to judge effort",
      paragraphs: [
        "RPE (rate of perceived exertion) scores a set from 1 to 10 by how many reps you had left. RPE 10 means nothing left; RPE 8 means you could have done about two more clean reps.",
      ],
      bullets: [
        "Most working sets belong at RPE 7–8.5, with 1–3 reps left in reserve.",
        "Save RPE 9–10 for the last set of an isolation exercise or a planned test day.",
        "If RPE climbs at the same load week after week, you're under-recovered, not getting weaker.",
      ],
    },
    {
      heading: "A simple progression rule",
      steps: [
        "Pick a rep range for each exercise, e.g. 8–12.",
        "Start at a weight you can lift for the bottom of the range at RPE 7–8.",
        "Add reps each week until every set reaches the top of the range cleanly.",
        "Then add the smallest weight jump available and drop back to the bottom of the range.",
      ],
    },
    {
      heading: "Order each workout",
      paragraphs: [
        "Warm-up and rehab first, then heavy compound lifts while you're fresh, then isolation work, then core or conditioning, and finish with flexibility. Keep long rests (90–180 s) between heavy sets so you can keep performing; use the transition timer to set up the next station.",
      ],
    },
    {
      heading: "Take deloads seriously",
      paragraphs: [
        "Every 8–12 weeks, plan a lighter week: drop one set per exercise and ease the load or effort. Tendons and your nervous system recover more slowly than muscle, and a deload lets them catch up so the next block starts strong.",
      ],
      callout: {
        tone: "tip",
        text: "IronPulse's 12-week quarter puts the deload in Phase 4 (weeks 11–12) and cuts a set for you automatically.",
      },
    },
  ],
};

export default article;
