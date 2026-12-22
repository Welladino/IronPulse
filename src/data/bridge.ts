/* The link to the user's own Apps Script (apps-script/Code.gs): their sheet and their AI key
 * (Gemini or OpenRouter) live behind it.
 * The script's address is remembered on this device. The session lasts 12 hours and is kept for this tab only. */

const URL_KEY = "ironpulse_bridge_url";
const PROVIDER_KEY = "ironpulse_ai_provider";
const SESSION_KEY = "ironpulse_session";
const SESSION_EVENT = "ironpulse:session";

/** The bridge version this app expects. Older scripts get an "Update your script" prompt. */
export const BRIDGE_VERSION = 5;

export class BridgeError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  "not-signed-in": "Your session ended. Sign in again.",
  "rate-limited": "Too many requests this hour. Try again later.",
  "no-key": "Add your AI key (GEMINI_API_KEY, or OPENROUTER_API_KEY) in your script's Script Properties.",
  "bad-key": "Your AI key was refused. Check it in your script's Script Properties.",
  quota: "Your AI quota is used up for now. Try again later.",
  "no-credits": "OpenRouter says there isn't enough credit for this request. Check your balance and the key's credit limit at openrouter.ai, then try again.",
  "ai-busy": "The AI is busy right now. Try again in a few minutes, or switch to another model in your script's Script Properties.",
  "too-large": "That request is too large.",
  busy: "Your sheet is busy. Try again in a moment.",
  "bad-request": "The script didn't understand that request. Is it up to date?",
  "unknown-action": "Your script is out of date. Update it from the setup page.",
  "bad-google-signin": "Google's sign-in couldn't be checked. Try again.",
  "not-owner": "This sheet belongs to another Google account. Sign in with that one.",
};

/** https://script.google.com/macros/s/<id>/exec, or the Workspace form /a/macros/<domain>/s/<id>/exec. */
export function normalizeScriptUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.hostname !== "script.google.com") return null;
    if (!/^\/(a\/macros\/[^/]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)) return null;
    return `${u.origin}${u.pathname}`;
  } catch {
    return null;
  }
}

export type AiProvider = "gemini" | "openrouter";

/** The AI provider chosen in Settings on this device, or null to let the script decide (OpenRouter when its key is set). */
export function getAiProvider(): AiProvider | null {
  try {
    const v = localStorage.getItem(PROVIDER_KEY);
    return v === "gemini" || v === "openrouter" ? v : null;
  } catch {
    return null;
  }
}

export function setAiProvider(p: AiProvider | null) {
  try {
    if (p) localStorage.setItem(PROVIDER_KEY, p);
    else localStorage.removeItem(PROVIDER_KEY);
  } catch {
    // storage blocked
  }
}

export function getScriptUrl(): string | null {
  try {
    return localStorage.getItem(URL_KEY);
  } catch {
    return null;
  }
}

export function setScriptUrl(url: string | null) {
  try {
    if (url) localStorage.setItem(URL_KEY, url);
    else localStorage.removeItem(URL_KEY);
  } catch {
    // storage blocked
  }
}

let memorySession: string | null = null;

function getSession(): string | null {
  if (memorySession) return memorySession;
  try {
    memorySession = sessionStorage.getItem(SESSION_KEY);
  } catch {
    memorySession = null;
  }
  return memorySession;
}

/** When the session runs out, from the token itself. */
function sessionExpiresAt(token = getSession()): number | null {
  if (!token) return null;
  try {
    const body = token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    const exp = JSON.parse(atob(body)).exp;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

export function setSession(token: string | null) {
  memorySession = token;
  try {
    if (token) sessionStorage.setItem(SESSION_KEY, token);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // storage blocked: keep it in memory only
  }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function onSessionChange(fn: () => void) {
  window.addEventListener(SESSION_EVENT, fn);
  return () => window.removeEventListener(SESSION_EVENT, fn);
}

export function isSignedIn(): boolean {
  const exp = sessionExpiresAt();
  return exp !== null && exp > Date.now();
}

/** After the script's sign-in page sends the user back: take the session out of the address bar. */
export function takeSessionFromUrl(): boolean {
  const m = /[#&]ip_session=([^&]+)/.exec(window.location.hash);
  if (!m) return false;
  setSession(decodeURIComponent(m[1]));
  history.replaceState(null, "", window.location.pathname + window.location.search);
  return true;
}

/** "Open on your phone" link: this site, with the script's address after # (never sent to any server).
 *  Opening it on another device offers to use that script there (see takeScriptFromUrl). */
export function phoneLink(url: string): string {
  return `${window.location.origin}/#ip_script=${encodeURIComponent(url)}`;
}

/** The script address from an "Open on your phone" link, if this page was opened with one. Not saved here: the
 *  user confirms it first, since anyone could send a link with their own script. It stays in the address bar until
 *  then (clearScriptFromUrl): the iPhone's code scanner opens links in its own viewer, and "Open in Safari" passes
 *  on the address as it is at that moment. */
export function readScriptFromUrl(): string | null {
  const m = /[#&]ip_script=([^&]+)/.exec(window.location.hash);
  if (!m) return null;
  try {
    return normalizeScriptUrl(decodeURIComponent(m[1]));
  } catch {
    return null;
  }
}

/** Take an "Open on your phone" address out of the address bar, once it's been used or turned down. */
export function clearScriptFromUrl() {
  if (/[#&]ip_script=/.test(window.location.hash)) history.replaceState(null, "", window.location.pathname + window.location.search);
}

/** Go to the script's sign-in page. It sends the user back here with a session. */
export function signIn(url = getScriptUrl()) {
  if (!url) throw new BridgeError("no-url", "Add your script's web app URL first.");
  const back = `${window.location.origin}/`;
  window.location.href = `${url}?mode=signin&return=${encodeURIComponent(back)}`;
}

export function signOut() {
  setSession(null);
}

type Reply = { ok: boolean; error?: string; message?: string } & Record<string, unknown>;

/** Send a request to the script. Plain-text body, no custom headers, no cookies: avoids the browser's CORS pre-check. */
export async function callBridge<T extends Reply = Reply>(action: string, payload: Record<string, unknown> = {}, opts: { url?: string; auth?: boolean } = {}): Promise<T> {
  const url = opts.url ?? getScriptUrl();
  if (!url) throw new BridgeError("no-url", "Connect your IronPulse sheet first.");
  const session = getSession();
  if (opts.auth !== false && !session) throw new BridgeError("not-signed-in", MESSAGES["not-signed-in"]);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      body: JSON.stringify({ ...payload, action, session: opts.auth === false ? undefined : session }),
      credentials: "omit",
      redirect: "follow",
    });
  } catch {
    throw new BridgeError("offline", "Couldn't reach your sheet. Check your connection.");
  }
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    throw new BridgeError("not-json", "Your script didn't answer properly. Check it's deployed as a web app with access set to Anyone.");
  }
  if (!data.ok) {
    const code = data.error ?? "error";
    if (code === "not-signed-in") setSession(null);
    // For these two, the app's own wording says what to do. For no-credits the provider's own words follow it:
    // OpenRouter also refuses when the balance can't cover the longest answer the request allows, or a key's limit.
    const ours = code === "ai-busy" ? MESSAGES[code] : code === "no-credits" ? noCredits(data.message) : undefined;
    throw new BridgeError(code, ours ?? data.message ?? MESSAGES[code] ?? "Your script returned an error.");
  }
  return data;
}

/** The no-credits message, with what OpenRouter said when it said something. */
export function noCredits(said?: string): string {
  const detail = typeof said === "string" ? said.trim() : "";
  if (!detail || /^OpenRouter returned \d+$/.test(detail)) return MESSAGES["no-credits"];
  return `${MESSAGES["no-credits"]} OpenRouter said: "${detail}"`;
}

/** `ai` and `model` come from script version 3 on, `providers` from version 4. */
export type PingReply = Reply & {
  app: string; version: number; hasKey: boolean; ai?: AiProvider; model?: string;
  providers?: Record<AiProvider, { hasKey: boolean; model: string }>;
};

/** Check an address is an IronPulse script before saving it. Needs no sign-in. */
export async function pingScript(url: string): Promise<PingReply> {
  const r = await callBridge<PingReply>("ping", {}, { url, auth: false });
  if (r.app !== "ironpulse") throw new BridgeError("not-ironpulse", "That address isn't an IronPulse script.");
  return r;
}
