import { test } from "node:test";
import assert from "node:assert/strict";
import { FEEDBACK_MAX, sendFeedback } from "../../src/lib/feedback";

test("feedback posts only the form name, message, email and an empty honeypot, to this site", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response("", { status: 200 }); }) as typeof fetch;
  try {
    await sendFeedback("x".repeat(FEEDBACK_MAX + 50), "  me@example.com ");
  } finally { globalThis.fetch = real; }
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/");
  const body = new URLSearchParams(String(calls[0].init.body));
  assert.deepEqual([...body.keys()].sort(), ["bot-field", "email", "form-name", "message"]);
  assert.equal(body.get("form-name"), "feedback");
  assert.equal(body.get("message")!.length, FEEDBACK_MAX);
  assert.equal(body.get("email"), "me@example.com");
  assert.equal(body.get("bot-field"), "");
});

test("feedback throws when the site refuses it, so the pop-up can show an error", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response("", { status: 404 })) as typeof fetch;
  try { await assert.rejects(sendFeedback("hi", "")); } finally { globalThis.fetch = real; }
});

test("index.html has the hidden Netlify form with the same fields", async () => {
  const { readFileSync } = await import("node:fs");
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const form = html.match(/<form name="feedback"[\s\S]*?<\/form>/)?.[0] ?? "";
  assert.match(form, /data-netlify="true"/);
  for (const f of ["message", "email", "bot-field"]) assert.match(form, new RegExp(`name="${f}"`));
});
