/* Blog posts: one file each in src/content/blog/, picked up automatically (like Guide articles).
 * Posts are written for users and are the friendly version of docs/runbook/. A post is a list of
 * blocks: text, plus figures drawn in HTML and CSS (flow charts, swim lanes, a Google Sheet view,
 * tables, a 12-week timeline). Pages: src/components/Blog/. Styles: src/styles/pages/blog.css. */

export type BlogKind = "How it works" | "Behind the build";

/** Icons for a post's card, by name, so content files don't import React. */
export type BlogArt = "sheet" | "plan" | "key" | "watch" | "session" | "server" | "sync" | "tests";

export type FlowNode = {
  title: string;
  body?: string;
  /** mine: the user's own (sheet, script). app: the website. ext: an outside service. off: never happens. */
  tone?: "mine" | "app" | "ext" | "off";
};

export type LaneStep = { lane: number; text: string; note?: string; tone?: "ok" | "stop" };

export type BlogBlock =
  | { type: "p"; text: string }
  | { type: "h"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "callout"; tone?: "info" | "warn" | "ok"; title?: string; text: string }
  | { type: "flow"; nodes: FlowNode[]; arrows?: string[]; caption?: string }
  | { type: "lanes"; lanes: string[]; steps: LaneStep[]; caption?: string }
  | {
      type: "sheet";
      /** The tab shown. */
      tab: string;
      tabs: string[];
      columns: string[];
      rows: (string | number)[][];
      /** Columns after the visible ones that the app keeps hidden, shown as one marker. */
      hidden?: string[];
      caption?: string;
    }
  | { type: "table"; head: string[]; rows: string[][]; caption?: string }
  | { type: "timeline"; weeks: number; spans: { from: number; to: number; label: string; note?: string; light?: boolean }[]; caption?: string }
  | { type: "code"; text: string; caption?: string }
  | { type: "stats"; items: { value: string; label: string }[] };

export type BlogPost = {
  slug: string;
  /** Lower comes first. The lowest is the featured post. */
  order: number;
  kind: BlogKind;
  art: BlogArt;
  title: string;
  summary: string;
  blocks: BlogBlock[];
};

const files = import.meta.glob<{ default: BlogPost }>("../content/blog/*.ts", { eager: true });

export const BLOG_POSTS: BlogPost[] = Object.values(files)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);

/** Minutes to read: about 200 words a minute, plus a little for each figure. */
export function readMinutes(post: BlogPost): number {
  let words = post.summary.split(/\s+/).length;
  let figures = 0;
  for (const b of post.blocks) {
    if (b.type === "p" || b.type === "h" || b.type === "callout") words += b.text.split(/\s+/).length;
    else if (b.type === "list") words += b.items.join(" ").split(/\s+/).length;
    else figures += 1;
  }
  return Math.max(2, Math.round(words / 200 + figures * 0.4));
}

/** The section headings, for the contents list beside a post. */
export const headingsOf = (post: BlogPost) =>
  post.blocks.flatMap((b, i) => (b.type === "h" ? [{ id: `h-${i}`, text: b.text }] : []));
