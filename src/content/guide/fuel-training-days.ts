/* Guide article. Shape: GuideArticle in src/lib/guideArticles.ts. Add a new article as a new file here; it is picked up automatically. */
import type { GuideArticle } from "../../lib/guideArticles";

const article: GuideArticle = {
  id: "fuel-training-days",
  order: 20,
  category: "nutrition",
  title: "How much protein and carbs you need on training days",
  excerpt:
    "Protein stays steady every day; carbs follow the work. Here's how to set your daily numbers without planning every meal.",
  keyFacts: ["1.6–2.2 g/kg protein", "Carbs scale with training", "~0.4 g/kg protein per meal"],
  sections: [
    {
      paragraphs: [
        "You don't need a meal plan to eat well for training. You need a few daily numbers and a list of foods that help you hit them. Get protein right first, then let carbs and calories move with how hard the day is.",
      ],
    },
    {
      heading: "Protein: same target every day",
      paragraphs: [
        "Most lifters do best between 1.6 and 2.2 g of protein per kg of bodyweight. Aim near the top of that range if you're dieting, over 45, or eating mostly plant protein. Muscle repair runs for 24–48 hours after a session, so rest days need the same protein as training days.",
      ],
      bullets: [
        "Split it over 3–5 feedings of roughly 0.4 g/kg each (about 25–45 g for most people).",
        "Have one of those feedings in the 2 hours after training.",
        "Lean sources (chicken, white fish, egg whites, Greek yogurt, whey) give the most protein per calorie.",
      ],
    },
    {
      heading: "Carbs: scale with the session",
      paragraphs: [
        "Carbs are your training fuel. On rest and mobility days you need fewer; on lifting days you need more; on long cardio, interval or double-session days you need the most. Put a good share of the day's carbs in the few hours either side of training.",
      ],
    },
    {
      heading: "Fats and fibre",
      paragraphs: [
        "Keep fat around 25–30% of calories and never very low, because hormones depend on it. Aim for about 14 g of fibre per 1,000 kcal, but keep the meal right before training lighter in both fat and fibre so it digests quickly.",
      ],
      callout: {
        tone: "tip",
        text: "A simple daily check: protein at every meal, most of your carbs around training, and fibre from vegetables, fruit and whole grains.",
      },
    },
  ],
};

export default article;
