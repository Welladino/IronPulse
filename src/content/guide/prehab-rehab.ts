/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "prehab-rehab",
  order: 130,
  category: "recovery",
  title: "Training around a sore joint: prehab and rehab",
  excerpt:
    "A sore knee or shoulder rarely means stopping. Lighter, slower work and a few targeted drills keep you training while it settles.",
  keyFacts: ["Pain ≤ 3/10 is usually fine", "Slow tempo, lighter load", "Drills in the warm-up"],
  sections: [
    {
      paragraphs: [
        "Rehab is getting an injured area working again. Prehab is the same idea done earlier: short, light drills that strengthen the tissue around a joint before it gets hurt. Both belong at the start of a session, while you're fresh and focused.",
      ],
    },
    {
      heading: "The traffic-light rule",
      bullets: [
        "Green, 0–3 out of 10 discomfort that settles by the next day: keep training the movement.",
        "Amber, 4–5 out of 10, or worse the next morning: lower the load, slow the tempo or shorten the range.",
        "Red, sharp pain, swelling or pain that changes how you move: stop that movement and swap it.",
      ],
    },
    {
      heading: "Tools that help",
      steps: [
        "Isometric holds of 30–45 seconds (like a wall sit for knees) calm a sore tendon and build strength without movement.",
        "Slow eccentrics with a 3-second lowering keep the load joint-friendly.",
        "Swap to a variation that doesn't hurt, such as a box squat or a neutral-grip press, rather than skipping the muscle.",
      ],
      callout: { tone: "caution", text: "See a physio for pain that lasts more than two weeks, wakes you at night, or came with a pop or swelling." },
    },
  ],
};

export default article;
