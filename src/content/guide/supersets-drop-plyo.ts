/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "supersets-drop-plyo",
  order: 70,
  category: "methods",
  title: "Supersets, drop sets and plyometrics",
  excerpt:
    "These techniques pack more work into less time or recruit fast-twitch fibres. Use them selectively, not every session.",
  keyFacts: ["Supersets save time", "Drop sets finish isolation work", "Plyos go early"],
  sections: [
    {
      heading: "Supersets (A1 / A2)",
      paragraphs: [
        "Pair two exercises that don't compete for the same muscles, such as a dumbbell row with a push-up, and alternate them with 30–45 s between. You get similar quality in close to half the time.",
      ],
    },
    {
      heading: "Drop sets",
      paragraphs: [
        "On the final set of a safe isolation exercise (curls, lateral raises, cable pushdowns), go close to failure, drop the weight 20–30%, and do 6–8 more clean reps. It's a useful plateau-breaker for hypertrophy.",
      ],
      callout: {
        tone: "caution",
        text: "Keep drop sets off heavy spinal-loading lifts like barbell squats and deadlifts. Fatigue erodes technique fast.",
      },
    },
    {
      heading: "Plyometrics and power",
      paragraphs: [
        "Jumps, throws and light speed work train you to produce force quickly. Do them right after the warm-up while your nervous system is fresh: low reps, full rest, maximum intent.",
      ],
    },
  ],
};

export default article;
