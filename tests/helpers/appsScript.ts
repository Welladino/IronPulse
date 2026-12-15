/* apps-script/Code.gs loaded as-is in a Node sandbox, with fake Google services, for unit and security tests.
 * No network, no key, no sheet: Gemini answers come from `gemini` below, the owner check from `owner`. */
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const ROOT = join(import.meta.dirname, "../..");
const CODE = readFileSync(join(ROOT, "apps-script/Code.gs"), "utf8");

export type GeminiReply = { status: number; body: unknown };
type Fetched = { url: string; headers: Record<string, string>; payload: string };

const bytes = (b: Buffer) => Array.from(b);

export function loadScript(opts: { props?: Record<string, string>; owner?: boolean; sheetName?: string } = {}) {
  const props: Record<string, string> = { GEMINI_API_KEY: "test-key-AIzaFAKE", ...opts.props };
  /** The fake cache keeps entries until their time runs out, on the sandbox's clock (see advanceClock). */
  const cache = new Map<string, { v: string; until: number }>();
  let now = () => Date.now();
  const state = {
    /** Who's looking at the sign-in page: the owner, or someone else. */
    owner: opts.owner ?? true,
    /** What the fake Gemini answers. */
    gemini: (): GeminiReply => ({ status: 200, body: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "ok" }] } }] } }),
    fetched: [] as Fetched[],
  };

  const blob = (data: string | number[]) => {
    const buf = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data.map((n) => n & 255));
    return { getBytes: () => bytes(buf), getDataAsString: () => buf.toString("utf8") };
  };

  const sandbox: Record<string, unknown> = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => props[k] ?? null,
        setProperty: (k: string, v: string) => { props[k] = v; },
      }),
    },
    Utilities: {
      getUuid: () => randomUUID(),
      newBlob: blob,
      base64EncodeWebSafe: (b: number[]) => Buffer.from(b.map((n) => n & 255)).toString("base64url"),
      base64DecodeWebSafe: (s: string) => bytes(Buffer.from(s, "base64url")),
      computeHmacSha256Signature: (text: string, key: string) => bytes(createHmac("sha256", key).update(text, "utf8").digest()),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (s: string) => ({ content: s, setMimeType() { return this; } }),
    },
    HtmlService: { createHtmlOutput: (html: string) => ({ html, setTitle() { return this; } }) },
    Session: {
      getActiveUser: () => ({ getEmail: () => (state.owner ? "owner@example.com" : "") }),
      getEffectiveUser: () => ({ getEmail: () => "owner@example.com" }),
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => { const e = cache.get(k); return e && e.until > now() ? e.v : null; },
        put: (k: string, v: string, seconds = 600) => { cache.set(k, { v, until: now() + seconds * 1000 }); },
        remove: (k: string) => { cache.delete(k); },
      }),
    },
    // No sheet: sign-in logging fails quietly, as Code.gs intends ("logging must never stop a request").
    SpreadsheetApp: { getActiveSpreadsheet: () => (opts.sheetName ? { getId: () => "sheet-id", getName: () => opts.sheetName, getSheetByName: () => { throw new Error("no sheet in tests"); } } : null) },
    UrlFetchApp: {
      fetch: (url: string, o: { headers?: Record<string, string>; payload?: string }) => {
        state.fetched.push({ url, headers: o.headers ?? {}, payload: o.payload ?? "" });
        const r = state.gemini();
        return { getResponseCode: () => r.status, getContentText: () => JSON.stringify(r.body) };
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(CODE, sandbox, { filename: "Code.gs" });
  now = () => vm.runInContext("Date.now()", sandbox) as number;
  const fn = (name: string) => sandbox[name] as (...a: unknown[]) => any;

  return {
    state,
    props,
    fn,
    /** POST a body to doPost and get the parsed JSON back. */
    post(body: unknown) {
      const raw = typeof body === "string" ? body : JSON.stringify(body);
      return JSON.parse(fn("doPost")({ postData: { contents: raw } }).content);
    },
    /** The sign-in page's HTML for a given return address. */
    signIn(returnTo: string) {
      return fn("doGet")({ parameter: { mode: "signin", return: returnTo } }).html as string;
    },
    session: () => fn("makeSession_")() as string,
    /** Move the sandbox's clock forward. */
    advanceClock(ms: number) {
      vm.runInContext(`(function(){ var real = Date.now; Date.now = function(){ return real() + ${ms}; }; })()`, sandbox);
    },
  };
}
