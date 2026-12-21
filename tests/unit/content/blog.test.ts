/* Blog posts: every link points at a real post, and every figure is well formed.
   Posts are loaded from their files, because src/content/blogPosts.ts uses Vite's import.meta.glob. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import type { BlogPost } from "../../../src/content/blogPosts";

const dir = new URL("../../../src/content/blog/", import.meta.url);
const posts: BlogPost[] = await Promise.all(
  readdirSync(dir).filter((f) => f.endsWith(".ts")).map(async (f) => (await import(new URL(f, dir).href)).default as BlogPost),
);
const slugs = new Set(posts.map((p) => p.slug));

const texts = (p: BlogPost) => p.blocks.flatMap((b) => {
  if (b.type === "p" || b.type === "h" || b.type === "callout") return [b.text];
  if (b.type === "list") return b.items;
  if (b.type === "table") return b.rows.flat();
  if (b.type === "flow") return b.nodes.map((n) => n.body ?? "");
  if (b.type === "lanes") return b.steps.map((s) => `${s.text} ${s.note ?? ""}`);
  return [];
});

describe("blog", () => {
  it("has posts with unique slugs and orders", () => {
    assert.ok(posts.length >= 6);
    assert.equal(slugs.size, posts.length);
    assert.equal(new Set(posts.map((p) => p.order)).size, posts.length);
  });

  for (const p of posts) {
    it(`${p.slug}: links go to real posts, not to itself`, () => {
      for (const t of texts(p)) {
        for (const m of t.matchAll(/\]\(post:([a-z0-9-]+)\)/g)) {
          assert.ok(slugs.has(m[1]), `unknown post "${m[1]}"`);
          assert.notEqual(m[1], p.slug);
        }
        assert.doesNotMatch(t, /\[[^\]]+\](?!\(post:)/, "a [bracketed] title without a (post:slug) link");
      }
    });

    it(`${p.slug}: figures are well formed`, () => {
      for (const b of p.blocks) {
        if (b.type === "sheet") {
          assert.ok(b.tabs.includes(b.tab));
          for (const r of b.rows) assert.equal(r.length, b.columns.length, `row length in ${b.tab}`);
        }
        if (b.type === "table") for (const r of b.rows) assert.equal(r.length, b.head.length);
        if (b.type === "lanes") for (const s of b.steps) assert.ok(s.lane >= 0 && s.lane < b.lanes.length);
        if (b.type === "flow" && b.arrows) assert.ok(b.arrows.length <= b.nodes.length - 1);
        if (b.type === "timeline") for (const s of b.spans) assert.ok(s.from >= 1 && s.to <= b.weeks && s.from <= s.to);
      }
    });
  }
});
