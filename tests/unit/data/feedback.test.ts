import { test } from "node:test";
import assert from "node:assert/strict";
import { FEEDBACK_MAX, sendFeedback } from "../../../src/data/feedback";
import worker, { FEEDBACK_MAX as WORKER_MAX, handleFeedback } from "../../../worker/index";

test("feedback posts only the message, email and an empty honeypot, to this site's /api/feedback", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(null, { status: 204 }); }) as typeof fetch;
  try {
    await sendFeedback("x".repeat(FEEDBACK_MAX + 50), "  me@example.com ");
  } finally { globalThis.fetch = real; }
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/feedback");
  const body = JSON.parse(String(calls[0].init.body));
  assert.deepEqual(Object.keys(body).sort(), ["email", "message", "website"]);
  assert.equal(body.message.length, FEEDBACK_MAX);
  assert.equal(body.email, "me@example.com");
  assert.equal(body.website, "");
  assert.equal(FEEDBACK_MAX, WORKER_MAX);
});

test("feedback throws when the site refuses it, so the pop-up can show an error", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response("", { status: 404 })) as typeof fetch;
  try { await assert.rejects(sendFeedback("hi", "")); } finally { globalThis.fetch = real; }
});

// The worker, with a fake D1 database and static files.
const SITE = "https://ironpulse.example.dev";
function fakeEnv() {
  const rows: unknown[][] = [];
  const db = {
    exec: async () => ({}),
    prepare: () => ({ bind: (...v: unknown[]) => ({ bind: () => { throw new Error(); }, run: async () => { rows.push(v); return {}; } }), run: async () => ({}) }),
  };
  return { rows, env: { FEEDBACK: db, ASSETS: { fetch: async () => new Response("file") } } };
}
const post = (body: unknown, origin = SITE, method = "POST") =>
  new Request(`${SITE}/api/feedback`, { method, headers: { Origin: origin, "Content-Type": "application/json" }, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined });

test("the worker stores a message and email, trimmed and capped", async () => {
  const { rows, env } = fakeEnv();
  const r = await handleFeedback(post({ message: ` ${"y".repeat(WORKER_MAX + 9)} `, email: " a@b.co ", website: "" }), env as never, new Date("2026-12-18T10:00:00Z"));
  assert.equal(r.status, 204);
  assert.deepEqual(rows, [["2026-12-18T10:00:00.000Z", "y".repeat(WORKER_MAX), "a@b.co"]]);
});

test("the worker refuses other sites, other methods, empty or oversized messages, and quietly drops bots", async () => {
  const { rows, env } = fakeEnv();
  assert.equal((await handleFeedback(post({ message: "hi" }, "https://evil.example"), env as never)).status, 403);
  assert.equal((await handleFeedback(post(null, SITE, "GET"), env as never)).status, 405);
  assert.equal((await handleFeedback(post({ message: "   " }), env as never)).status, 400);
  assert.equal((await handleFeedback(post("not json"), env as never)).status, 400);
  assert.equal((await handleFeedback(post({ message: "z".repeat(13_000) }), env as never)).status, 413);
  assert.equal((await handleFeedback(post({ message: "buy now", website: "spam.example" }), env as never)).status, 204);
  assert.equal(rows.length, 0);
});

test("every other path is a static file", async () => {
  const { env } = fakeEnv();
  const r = await worker.fetch(new Request(`${SITE}/blog/anything`), env as never);
  assert.equal(await r.text(), "file");
});
