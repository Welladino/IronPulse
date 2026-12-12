/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "arnold-split",
  order: 110,
  category: "splits",
  title: "The Arnold split",
  excerpt:
    "Six days a week, pairing opposing upper-body muscles, so every major group is trained twice weekly at high volume.",
  keyFacts: ["6 days/week", "Antagonist pairings", "High volume"],
  sections: [
    {
      paragraphs: [
        "Made famous by Arnold Schwarzenegger, the split pairs muscles that oppose each other, so one rests while the other works, and gives legs their own day.",
      ],
    },
    {
      heading: "The rotation",
      steps: [
        "Days 1 and 4, chest and back: alternate bench or incline presses with rows and pulldowns.",
        "Days 2 and 5, shoulders and arms: overhead press, lateral raises, curls and triceps extensions.",
        "Days 3 and 6, legs and core: squats, hinges, leg press, curls, calves and bracing work. Day 7 is rest or light mobility.",
      ],
    },
    {
      heading: "Is it for you?",
      paragraphs: [
        "It suits intermediate and advanced lifters who want extra arm and shoulder volume and can recover from six sessions a week.",
      ],
      callout: {
        tone: "caution",
        text: "It's hard on joints and recovery. If sleep or joint comfort slips, move to upper/lower or add a mid-week rest day.",
      },
    },
  ],
};

export default article;
