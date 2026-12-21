/* Glossary links and formatted AI replies. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { GLOSSARY, sectionId, splitTerms } from "../../../src/content/glossary";
import type { GuideArticle } from "../../../src/content/guideArticles";

// The app collects articles with Vite's import.meta.glob; Node loads the same files directly.
const GUIDE_DIR = join(import.meta.dirname, "../../../src/content/guide");
const GUIDE_ARTICLES: GuideArticle[] = await Promise.all(
  readdirSync(GUIDE_DIR).filter((f) => f.endsWith(".ts")).map(async (f) => (await import(join(GUIDE_DIR, f))).default),
);
import { RichText } from "../../../src/components/ui/RichText/RichText";

const ids = (text: string, skip?: Set<string>) => splitTerms(text, skip).filter((p) => typeof p !== "string").map((p) => (p as { id: string }).id);

describe("glossary", () => {
  it("links every term to an article and section that exist", () => {
    for (const t of GLOSSARY) {
      const art = GUIDE_ARTICLES.find((a) => a.id === t.article);
      assert.ok(art, `${t.id}: no article "${t.article}"`);
      if (t.section) assert.ok(art!.sections.some((s) => s.heading && sectionId(s.heading) === sectionId(t.section!)), `${t.id}: no section "${t.section}"`);
    }
  });

  it("marks only the first mention of a term", () => {
    assert.deepEqual(ids("RPE 7, then RPE 8"), ["rpe"]);
  });

  it("skips terms already marked nearby", () => {
    assert.deepEqual(ids("RPE 7", new Set(["rpe"])), []);
  });

  it("keeps the rest of the text exactly", () => {
    const text = "Use RPE and a deload week.";
    assert.equal(splitTerms(text).map((p) => (typeof p === "string" ? p : p.text)).join(""), text);
  });
});

describe("coach reply formatting", () => {
  const html = (t: string) => renderToStaticMarkup(React.createElement(RichText, { text: t }));

  it("turns Markdown into bold, lists and paragraphs, with no symbols left", () => {
    const out = html("Hi **there**.\n\n* one\n* two\n\n1. first\n2. second\n\n## Next\nDone");
    assert.match(out, /<strong>there<\/strong>/);
    assert.match(out, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
    assert.match(out, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
    assert.match(out, /class="ip-rich-h">Next/);
    assert.ok(!/\*\*|^\* |##/m.test(out.replace(/<[^>]+>/g, "\n")));
  });

  it("leaves lone asterisks and maths alone", () => {
    assert.match(html("3 * 4 = 12"), /3 \* 4 = 12/);
  });

  it("marks glossary terms once per reply, even across paragraphs", () => {
    assert.equal((html("RPE matters.\n\nKeep RPE at 7.").match(/class="ip-term"/g) ?? []).length, 1);
  });
});
