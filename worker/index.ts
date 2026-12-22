/* The Cloudflare Worker in front of the site. Almost every request is a static file from dist/ (wrangler.jsonc sends
 * only /api/* here first). The one thing it does itself: store feedback from Settings in the FEEDBACK D1 database.
 * It also links Google accounts to script addresses for Sign in with Google (./signin.ts, /api/signin/*).
 * It holds no training data: only what a person types into the feedback page (a message and an optional email),
 * and, per Google account, a keyed hash of its id and the script's address.
 * Read messages in the Cloudflare dashboard: Storage & Databases → D1 → ironpulse-feedback → Console:
 *   SELECT * FROM feedback ORDER BY id DESC; */

import { handleSignin } from "./signin";

/** The few Cloudflare types this file uses, so it type-checks without the Workers type package. */
interface D1Statement { bind(...values: unknown[]): D1Statement; run(): Promise<unknown>; first<T = Record<string, unknown>>(): Promise<T | null> }
interface D1Database { prepare(sql: string): D1Statement; exec(sql: string): Promise<unknown> }
interface Env { ASSETS: { fetch(request: Request): Promise<Response> }; FEEDBACK: D1Database; SIGNIN_SECRET?: string }

export const FEEDBACK_MAX = 4000;
const EMAIL_MAX = 200;
const BODY_MAX = 12_000;

const SCHEMA = "CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, message TEXT NOT NULL, email TEXT NOT NULL DEFAULT '')";
let tableReady = false;

const reply = (status: number, body?: object) =>
  new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: { "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
  });

export async function handleFeedback(request: Request, env: Env, now = new Date()): Promise<Response> {
  if (request.method !== "POST") return reply(405, { error: "post-only" });
  // Only the IronPulse page itself may send it: browsers always set Origin on a POST.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply(403, { error: "wrong-origin" });
  const raw = await request.text();
  if (raw.length > BODY_MAX) return reply(413, { error: "too-long" });
  let data: { message?: unknown; email?: unknown; website?: unknown };
  try { data = JSON.parse(raw); } catch { return reply(400, { error: "bad-json" }); }
  // A hidden field people never see: bots that fill it in are told it worked, and nothing is stored.
  if (typeof data.website === "string" && data.website.trim()) return reply(204);
  const message = typeof data.message === "string" ? data.message.trim().slice(0, FEEDBACK_MAX) : "";
  if (!message) return reply(400, { error: "empty" });
  const email = typeof data.email === "string" ? data.email.trim().slice(0, EMAIL_MAX) : "";
  if (!tableReady) { await env.FEEDBACK.exec(SCHEMA); tableReady = true; }
  await env.FEEDBACK.prepare("INSERT INTO feedback (created_at, message, email) VALUES (?, ?, ?)").bind(now.toISOString(), message, email).run();
  return reply(204);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname === "/api/feedback") {
      try { return await handleFeedback(request, env); } catch { return reply(500, { error: "not-saved" }); }
    }
    if (new URL(request.url).pathname.startsWith("/api/signin/")) {
      try { return await handleSignin(request, env); } catch { return reply(500, { error: "signin-failed" }); }
    }
    return env.ASSETS.fetch(request);
  },
};
