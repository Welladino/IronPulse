export type GuideCategory = "fundamentals" | "planning" | "methods" | "splits" | "recovery" | "nutrition";

export const GUIDE_CATEGORY_LABELS: Record<GuideCategory, string> = {
  fundamentals: "How to train",
  planning: "Effort & planning",
  methods: "Training methods",
  splits: "Workout splits",
  recovery: "Injuries & recovery",
  nutrition: "Fuel & nutrition",
};

/** The order the categories appear in the Guide's contents. */
export const GUIDE_CATEGORY_ORDER: GuideCategory[] = ["fundamentals", "planning", "methods", "splits", "recovery", "nutrition"];

export { sectionId } from "./glossary";

export interface ArticleSection {
  heading?: string;
  paragraphs?: string[];
  steps?: string[];
  bullets?: string[];
  callout?: { tone: "tip" | "caution"; text: string };
}

export interface GuideArticle {
  id: string;
  /** Position within its category in the contents (lower first). */
  order: number;
  category: GuideCategory;
  title: string;
  excerpt: string;
  keyFacts: string[];
  sections: ArticleSection[];
}

/** Every article: one file per article in src/content/guide/, collected at build time. */
const files = import.meta.glob<{ default: GuideArticle }>("../content/guide/*.ts", { eager: true });
export const GUIDE_ARTICLES: GuideArticle[] = Object.values(files)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);

export function articleWordCount(article: GuideArticle): number {
  const text = [
    article.excerpt,
    ...article.sections.flatMap((s) => [
      s.heading ?? "",
      ...(s.paragraphs ?? []),
      ...(s.steps ?? []),
      ...(s.bullets ?? []),
      s.callout?.text ?? "",
    ]),
  ].join(" ");
  return text.split(/\s+/).filter(Boolean).length;
}

export function readMinutes(article: GuideArticle): number {
  return Math.max(1, Math.round(articleWordCount(article) / 200));
}
