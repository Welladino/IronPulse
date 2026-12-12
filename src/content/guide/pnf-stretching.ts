/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "pnf-stretching",
  order: 40,
  category: "methods",
  title: "PNF stretching (contract–relax)",
  excerpt:
    "Briefly contract a muscle before relaxing into the stretch, and you'll reach a deeper range faster than holding a passive stretch.",
  keyFacts: ["10 s hold → 6 s push → 20–30 s stretch", "2–3 rounds per side", "20–40% effort"],
  sections: [
    {
      paragraphs: [
        "Proprioceptive neuromuscular facilitation (PNF) uses a short contraction of the stretched muscle to make your nervous system more tolerant of the stretch. After the contraction, the muscle relaxes and you can usually sink a little deeper than you could with a passive hold.",
      ],
    },
    {
      heading: "How to do it",
      steps: [
        "Ease into a mild, pain-free stretch on the target muscle (hamstring, chest, hip flexor) and hold for 10 seconds.",
        "Without moving the joint, gently contract that muscle at 20–40% effort against a strap, wall or your hand for 6 seconds.",
        "Exhale slowly and let all the tension go for 2 seconds.",
        "Move smoothly into the new, deeper range and hold for 20–30 seconds. Repeat 2–3 rounds.",
      ],
    },
    {
      heading: "When to use it",
      paragraphs: [
        "Use it after training or in a dedicated flexibility session, when muscles are warm. It works especially well for tight hamstrings, hips and shoulders.",
      ],
      callout: {
        tone: "caution",
        text: "Never push the contraction to 100% or stretch through sharp joint pain. Moderate tension is all it needs.",
      },
    },
  ],
};

export default article;
