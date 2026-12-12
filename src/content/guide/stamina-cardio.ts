/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "stamina-cardio",
  order: 80,
  category: "fundamentals",
  title: "Building stamina: Zone 2 base vs. HIIT",
  excerpt:
    "Endurance runs on two engines: a steady aerobic base that speeds recovery between sets, and intervals that raise your ceiling.",
  keyFacts: ["Zone 2: 25–45 min conversational", "HIIT: 10–20 min intervals", "Separate from heavy legs"],
  sections: [
    {
      heading: "Zone 2: the aerobic base",
      paragraphs: [
        "Work at about 60–70% of max heart rate, a pace where you can still speak in short sentences. It builds capillaries and mitochondria, which help you recover faster between hard sets and sessions. Two or three 30–45 minute sessions a week make a noticeable difference.",
      ],
    },
    {
      heading: "HIIT and conditioning circuits",
      paragraphs: [
        "Alternate 20–40 s of hard effort (sled, rower, assault bike, kettlebell swings) with 40–80 s of easy recovery for 6–10 rounds. It's demanding, so once or twice a week is plenty alongside lifting.",
      ],
    },
    {
      heading: "Fitting it around lifting",
      bullets: [
        "Keep max-effort intervals away from the hours before heavy squats or deadlifts.",
        "Short finishers after lifting are fine; long, hard sessions are better on their own day or 6+ hours apart.",
        "Zone 2 is gentle enough to do on most days, including after an upper-body session.",
      ],
    },
  ],
};

export default article;
