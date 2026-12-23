/* Runs the app's AI code in Node the same way the browser does, with one change: instead of posting to the user's
 * deployed Apps Script, the "ai" request goes to apps-script/Code.gs loaded here, whose ai_() calls the AI for real.
 * So a run covers: the app's prompt → the script's AI call (same limits and settings) → the app's parsing.
 *
 * Tests use DeepSeek through OpenRouter (TEST_MODEL), not Gemini. Needs OPENROUTER_API_KEY in .env (optional
 * OPENROUTER_MODEL to try another model). The key is only sent to OpenRouter, in a header, never logged. */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "../..");
export const OUT_DIR = join(HERE, "output");
const FAKE_SCRIPT_URL = "https://script.google.com/macros/s/integration-test/exec";

// ---------- .env ----------
try {
  process.loadEnvFile(join(ROOT, ".env"));
} catch {
  // No .env: the key check below explains what to add.
}

// ---------- Browser bits the app's modules expect ----------
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
const g = globalThis as Record<string, unknown>;
g.localStorage = new MemoryStorage();
g.sessionStorage = new MemoryStorage();
g.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval, location: { hash: "", origin: "http://localhost:3000", hostname: "localhost" }, localStorage: g.localStorage, sessionStorage: g.sessionStorage });
// Signed in to a pretend script, so the app's bridge sends requests.
(g.localStorage as MemoryStorage).setItem("ironpulse_bridge_url", FAKE_SCRIPT_URL);
(g.sessionStorage as MemoryStorage).setItem("ironpulse_session", "integration-test-session");

// ---------- apps-script/Code.gs, loaded as-is ----------
/** The raw AI reply of the most recent call, for the report (finishReason, token counts, time). */
export type GeminiCall = { status: number; ms: number; finishReason?: string; usage?: Record<string, number>; model: string; requestChars: number; raw: unknown };
export const calls: GeminiCall[] = [];

/** The model the AI tests run on: DeepSeek V4.1 Flash, the one the setup page suggests. */
export const TEST_MODEL = process.env.OPENROUTER_MODEL || "deepseek/deepseek-v4.1-flash-1214";

function scriptProps() {
  // Only the OpenRouter key is given to the script, so it never falls back to Gemini.
  const props: Record<string, string | undefined> = { OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || undefined, OPENROUTER_MODEL: TEST_MODEL };
  return { getProperty: (k: string) => props[k] ?? null };
}

/** UrlFetchApp.fetch is synchronous in Apps Script, so this uses curl synchronously. The key goes through stdin, not the command line. */
function urlFetch(url: string, opts: { method?: string; contentType?: string; headers?: Record<string, string>; payload?: string }) {
  mkdirSync(OUT_DIR, { recursive: true });
  const bodyFile = join(OUT_DIR, `.request-${process.pid}.json`);
  writeFileSync(bodyFile, opts.payload ?? "");
  const config = Object.entries(opts.headers ?? {}).map(([k, v]) => `header = "${k}: ${String(v).replace(/"/g, "")}"`).join("\n");
  const started = Date.now();
  let out = "";
  try {
    out = execFileSync(
      "curl",
      ["-sS", "-X", (opts.method ?? "get").toUpperCase(), "-H", `Content-Type: ${opts.contentType ?? "application/json"}`, "--data-binary", `@${bodyFile}`, "--max-time", "360", "-K", "-", "-w", "\n%{http_code}", url],
      { input: config, maxBuffer: 64 * 1024 * 1024, encoding: "utf8" },
    );
  } finally {
    rmSync(bodyFile, { force: true });
  }
  const cut = out.lastIndexOf("\n");
  const body = out.slice(0, cut);
  const status = Number(out.slice(cut + 1)) || 0;
  let raw: unknown = body;
  try { raw = JSON.parse(body); } catch { /* keep text */ }
  const r = raw as { candidates?: { finishReason?: string }[]; usageMetadata?: Record<string, number>; modelVersion?: string; choices?: { finish_reason?: string }[]; usage?: Record<string, number>; model?: string };
  calls.push({
    status,
    ms: Date.now() - started,
    finishReason: r?.candidates?.[0]?.finishReason ?? r?.choices?.[0]?.finish_reason,
    usage: r?.usageMetadata ?? r?.usage,
    model: r?.modelVersion ?? r?.model ?? url.split("/models/")[1]?.split(":")[0] ?? "?",
    requestChars: (opts.payload ?? "").length,
    raw,
  });
  return { getResponseCode: () => status, getContentText: () => body };
}

const sandbox: Record<string, unknown> = {
  PropertiesService: { getScriptProperties: scriptProps },
  UrlFetchApp: { fetch: urlFetch },
  console,
};
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(ROOT, "apps-script/Code.gs"), "utf8"), sandbox, { filename: "Code.gs" });
const scriptAi = sandbox.ai_ as (req: unknown) => { ok: boolean; text?: string; error?: string; message?: string };
export const scriptConstants = { DEFAULT_MODEL: sandbox.DEFAULT_MODEL as string, MAX_OUTPUT_TOKENS: sandbox.MAX_OUTPUT_TOKENS as number };

// ---------- Network: "ai" goes to the script above, everything else (exercise catalogue) to the internet ----------
const realFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url !== FAKE_SCRIPT_URL) return realFetch(input, init);
  const body = JSON.parse(String(init?.body ?? "{}"));
  if (body.action !== "ai") return new Response(JSON.stringify({ ok: false, error: "not-in-test", message: `The test only handles "ai", not "${body.action}".` }));
  return new Response(JSON.stringify(scriptAi(body.request)), { headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

export function requireKey() {
  if (!process.env.OPENROUTER_API_KEY) {
    console.error("Add OPENROUTER_API_KEY to .env in the project root (see .env.example). The tests run on DeepSeek through OpenRouter; OPENROUTER_MODEL is optional.");
    process.exit(2);
  }
}

/** Command-line flags: --profile big --runs 1 */
export function arg(name: string, fallback: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

export function save(name: string, data: unknown) {
  mkdirSync(OUT_DIR, { recursive: true });
  const file = join(OUT_DIR, `${new Date().toISOString().replace(/[:.]/g, "-")}_${name}.json`);
  writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

export function describeCall(c: GeminiCall) {
  // Gemini's names (usageMetadata) or OpenRouter's (usage: prompt_tokens, completion_tokens, reasoning inside it, cost).
  const u = (c.usage ?? {}) as Record<string, unknown>;
  const n = (...keys: string[]) => keys.map((k) => u[k]).find((v) => typeof v === "number") as number | undefined;
  const thinking = n("thoughtsTokenCount") ?? (u.completion_tokens_details as { reasoning_tokens?: number } | undefined)?.reasoning_tokens ?? 0;
  const cost = typeof u.cost === "number" ? ` · cost $${u.cost.toFixed(5)}` : "";
  return [
    `HTTP ${c.status} · ${(c.ms / 1000).toFixed(1)} s · model ${c.model}`,
    `finishReason: ${c.finishReason ?? "—"}`,
    `tokens: prompt ${n("promptTokenCount", "prompt_tokens") ?? "?"} · answer ${n("candidatesTokenCount", "completion_tokens") ?? "?"} (thinking ${thinking}) · total ${n("totalTokenCount", "total_tokens") ?? "?"}${cost} (cap ${scriptConstants.MAX_OUTPUT_TOKENS} for answer + thinking)`,
    `request size: ${c.requestChars.toLocaleString()} chars`,
  ].join("\n  ");
}
