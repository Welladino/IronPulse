/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "slow-eccentric-isometric",
  order: 60,
  category: "methods",
  title: "Slow eccentrics and isometric pauses",
  excerpt:
    "Lowering for 3–4 seconds and pausing at the hardest point removes momentum, builds tendon resilience and spares sore joints.",
  keyFacts: ["3–1–1 tempo", "Lighter loads, same stimulus", "Great for rehab"],
  sections: [
    {
      paragraphs: [
        "Tempo work makes a lighter weight feel heavy by taking away the bounce. Muscles stay under tension longer, and tendons get a controlled, joint-friendly load, which is why physios use it so often.",
      ],
    },
    {
      heading: "How to run a 3–1–1 tempo",
      steps: [
        "Lower the weight smoothly over a full 3-second count.",
        "Pause for 1–2 seconds in the stretched or bottom position, without bouncing.",
        "Drive up under control for about 1 second, without slamming into lockout.",
      ],
    },
    {
      heading: "Best uses",
      bullets: [
        "Tender shoulders, elbows or knees, where heavy loads aggravate things.",
        "Hypertrophy blocks when you're short on heavy equipment.",
        "Learning a new movement pattern, since the slow pace exposes technique faults.",
      ],
      callout: {
        tone: "tip",
        text: "Expect to use 20–30% less weight than usual at the same reps. That's normal.",
      },
    },
  ],
};

export default article;
