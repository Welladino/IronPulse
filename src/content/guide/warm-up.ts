/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "warm-up",
  order: 30,
  category: "fundamentals",
  title: "A warm-up that prepares you to lift",
  excerpt:
    "Five to ten minutes, in a set order: raise your temperature, move the joints you'll load, then ramp up to working weight.",
  keyFacts: ["5–10 minutes", "General → specific", "2–4 ramp-up sets"],
  sections: [
    {
      paragraphs: [
        "A warm-up isn't a separate workout. Its only job is to get you to your first working set ready to perform. A long static-stretching routine beforehand can blunt strength slightly, so keep the stretching for later.",
      ],
    },
    {
      heading: "The three-step structure",
      steps: [
        "Raise: 3–5 minutes of easy cardio (bike, rower, brisk incline walk) until you're lightly sweating.",
        "Mobilise: 4–6 dynamic drills for the joints you'll load today, such as hip openers and goblet squats for legs, or band pull-aparts and thoracic rotations for upper body.",
        "Ramp: for the first compound lift, do 2–4 lighter sets with fewer reps as the weight climbs, e.g. 50% × 8, 70% × 5, 85% × 2, then working sets.",
      ],
    },
    {
      heading: "Adjust for the day",
      bullets: [
        "Cold gym, early morning or an old injury: add a couple of minutes to the raise and mobilise steps.",
        "Later exercises usually need just one ramp-up set because you're already warm.",
        "Rehab drills from your injury list belong here, before the heavy work.",
      ],
    },
  ],
};

export default article;
