/* Find your sheet with Google (/api/signin/*). On a browser that doesn't know your script yet, Sign in with Google
 * asks here for the script linked to your Google account. After each Google sign-in to a script, the app saves that
 * link here. Each row is: a keyed hash of your Google account id (never the email) and your script's address.
 * A script address gives no access on its own: the script still checks every sign-in itself.
 *
 * Every lookup, save or delete needs a Google ID token for IronPulse's client that carries a one-time code from
 * /api/signin/code in its nonce. Tokens sent to someone else's script carry that script's code instead, so they
 * can't be used here (and Google only gives IronPulse tokens on IronPulse's own addresses).
 * Needs the SIGNIN_SECRET secret (`npx wrangler secret put SIGNIN_SECRET`); without it these routes answer 503. */
import { GOOGLE_CLIENT_ID } from "../src/data/googleClient";

interface D1Statement { bind(...values: unknown[]): D1Statement; run(): Promise<unknown>; first<T = Record<string, unknown>>(): Promise<T | null> }
interface D1Database { prepare(sql: string): D1Statement; exec(sql: string): Promise<unknown> }
export interface SigninEnv { FEEDBACK: D1Database; SIGNIN_SECRET?: string }

const CODE_MINUTES = 15;
const BODY_MAX = 6_000;
const SCHEMA = "CREATE TABLE IF NOT EXISTS sheet_links (account TEXT PRIMARY KEY, script TEXT NOT NULL, updated_at TEXT NOT NULL)";
let tableReady = false;

/** The same addresses the app accepts (normalizeScriptUrl in src/data/bridge.ts). */
export const SCRIPT_RE = /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/;

const reply = (status: number, body?: object) =>
  new Response(body ? JSON.stringify(body) : null, {
    status,
    headers: { "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" },
  });

const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmac(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
}
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** A one-time code for the next Google sign-in: time-rand-signature, no dots (the app joins it to the script's code
 *  with a dot). Signed, not stored. */
export async function makeCode(secret: string, now = Date.now()): Promise<string> {
  const rand = b64url(crypto.getRandomValues(new Uint8Array(12)).buffer as ArrayBuffer);
  const body = `${now.toString(36)}-${rand}`;
  return `${body}-${await hmac(secret, "code:" + body)}`;
}

/** Whether a token's nonce starts with a code from makeCode that is still fresh. */
export async function checkCode(secret: string, nonce: string, now = Date.now()): Promise<boolean> {
  const code = nonce.split(".")[0];
  const m = /^([0-9a-z]{1,12})-([A-Za-z0-9_-]{16})-([A-Za-z0-9_-]{43})$/.exec(code);
  if (!m) return false;
  const made = parseInt(m[1], 36);
  if (!(made <= now + 60_000 && now - made <= CODE_MINUTES * 60_000)) return false;
  return sameText(m[3], await hmac(secret, `code:${m[1]}-${m[2]}`));
}

/** Ask Google whether the token is genuine and for IronPulse; returns the account id (sub) or null. */
async function googleAccount(idToken: unknown, secret: string, now: number): Promise<string | null> {
  if (typeof idToken !== "string" || idToken.length < 100 || idToken.length > 4096 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(idToken)) return null;
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken));
  if (!r.ok) return null;
  const info = await r.json() as Record<string, unknown>;
  if (info.aud !== GOOGLE_CLIENT_ID) return null;
  if (info.iss !== "accounts.google.com" && info.iss !== "https://accounts.google.com") return null;
  if (!(Number(info.exp) * 1000 > now)) return null;
  if (typeof info.sub !== "string" || !info.sub) return null;
  if (!(await checkCode(secret, String(info.nonce ?? ""), now))) return null;
  return info.sub;
}

export async function handleSignin(request: Request, env: SigninEnv, now = Date.now()): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (request.method !== "POST") return reply(405, { error: "post-only" });
  // Only the IronPulse page itself: browsers always set Origin on a POST.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply(403, { error: "wrong-origin" });
  const secret = env.SIGNIN_SECRET;
  if (!secret || secret.length < 32) return reply(503, { error: "not-set-up" });

  if (path === "/api/signin/code") return reply(200, { code: await makeCode(secret, now) });

  const raw = await request.text();
  if (raw.length > BODY_MAX) return reply(413, { error: "too-long" });
  let data: { idToken?: unknown; script?: unknown };
  try { data = JSON.parse(raw); } catch { return reply(400, { error: "bad-json" }); }
  const sub = await googleAccount(data.idToken, secret, now);
  if (!sub) return reply(401, { error: "bad-google-signin" });
  const account = await hmac(secret, "account:" + sub);
  if (!tableReady) { await env.FEEDBACK.exec(SCHEMA); tableReady = true; }

  if (path === "/api/signin/find") {
    const row = await env.FEEDBACK.prepare("SELECT script FROM sheet_links WHERE account = ?").bind(account).first<{ script: string }>();
    return row && SCRIPT_RE.test(row.script) ? reply(200, { script: row.script }) : reply(404, { error: "no-sheet" });
  }
  if (path === "/api/signin/save") {
    const script = typeof data.script === "string" ? data.script : "";
    if (!SCRIPT_RE.test(script)) return reply(400, { error: "bad-script" });
    await env.FEEDBACK.prepare("INSERT INTO sheet_links (account, script, updated_at) VALUES (?, ?, ?) ON CONFLICT(account) DO UPDATE SET script = excluded.script, updated_at = excluded.updated_at")
      .bind(account, script, new Date(now).toISOString()).run();
    return reply(204);
  }
  if (path === "/api/signin/forget") {
    await env.FEEDBACK.prepare("DELETE FROM sheet_links WHERE account = ?").bind(account).run();
    return reply(204);
  }
  return reply(404, { error: "not-found" });
}
