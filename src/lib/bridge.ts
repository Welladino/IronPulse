/* The link to the user's own Apps Script (apps-script/Code.gs): their sheet and their Gemini key live behind it.
 * The script's address is remembered on this device. The session lasts 12 hours and is kept for this tab only. */

const URL_KEY = "ironpulse_bridge_url";
const SESSION_KEY = "ironpulse_session";
const SESSION_EVENT = "ironpulse:session";

/** The bridge version this app expects. Older scripts get an "Update your script" prompt. */
export const BRIDGE_VERSION = 2;

export class BridgeError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  "not-signed-in": "Your session ended. Sign in again.",
  "rate-limited": "Too many requests this hour. Try again later.",
  "no-key": "Add your Gemini key in Settings, under Your IronPulse sheet.",
  "bad-key": "Your Gemini key was refused. Paste a new one in Settings, under Your IronPulse sheet.",
  "bad-key-format": "That doesn't look like a Gemini key. Copy the whole key from Google AI Studio.",
  quota: "Your Gemini quota is used up for now. Try again later.",
  "too-large": "That request is too large.",
  busy: "Your sheet is busy. Try again in a moment.",
  "bad-request": "The script didn't understand that request. Is it up to date?",
  "unknown-action": "Your script is out of date. Update it from the setup page.",
  "bad-code": "That code didn't work. Open the sign-in page again for a new one.",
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

export function getSession(): string | null {
  if (memorySession) return memorySession;
  try {
    memorySession = sessionStorage.getItem(SESSION_KEY);
  } catch {
    memorySession = null;
  }
  return memorySession;
}

/** When the session runs out, from the token itself. */
export function sessionExpiresAt(token = getSession()): number | null {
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

/** The script's sign-in page for this app. */
export function signInLink(url = getScriptUrl()): string {
  if (!url) throw new BridgeError("no-url", "Add your script's web app URL first.");
  return `${url}?mode=signin&return=${encodeURIComponent(`${window.location.origin}/`)}`;
}

/** Go to the script's sign-in page. It sends the user back here with a session. */
export function signIn(url = getScriptUrl()) {
  window.location.href = signInLink(url);
}

/** Sign in with the one-time code from the sign-in page, opened in another window or browser profile. */
export async function signInWithCode(code: string, url = getScriptUrl()): Promise<void> {
  if (!url) throw new BridgeError("no-url", "Connect your IronPulse sheet first.");
  let r: Reply & { session?: string };
  try {
    r = await callBridge<Reply & { session?: string }>("redeem", { code }, { url, auth: false });
  } catch (err) {
    if (err instanceof BridgeError && err.code === "unknown-action") {
      throw new BridgeError(err.code, "Your script is too old for sign-in codes. Update it, or sign in with the button.");
    }
    throw err;
  }
  if (typeof r.session !== "string" || !r.session) throw new BridgeError("bad-code", "Your script didn't send a session back.");
  setSession(r.session);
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
    throw new BridgeError(code, data.message ?? MESSAGES[code] ?? "Your script returned an error.");
  }
  return data;
}

export type PingReply = Reply & { app: string; version: number; hasKey: boolean };

/** Check an address is an IronPulse script before saving it. Needs no sign-in. */
export async function pingScript(url: string): Promise<PingReply> {
  const r = await callBridge<PingReply>("ping", {}, { url, auth: false });
  if (r.app !== "ironpulse") throw new BridgeError("not-ironpulse", "That address isn't an IronPulse script.");
  return r;
}

/** Save a Gemini key to the user's own script. The script checks it with Google first and never sends it back. */
export async function saveGeminiKey(key: string): Promise<void> {
  try {
    await callBridge("setkey", { key: key.trim() });
  } catch (err) {
    if (err instanceof BridgeError && err.code === "unknown-action") {
      throw new BridgeError(err.code, "Your script is too old to take a key from here. Add GEMINI_API_KEY in the script's Script Properties, or update the script.");
    }
    throw err;
  }
}
