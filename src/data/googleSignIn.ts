/* Sign in with Google. Google's own button (Google Identity Services) gives the app a short-lived signed note (an ID
 * token) for the account the user picks. The note carries one-time codes in its nonce: one from the user's script
 * (so only that script accepts it) and one from the IronPulse site (so the site's sheet lookup accepts it).
 * - The script checks it with Google and returns the usual session (googleSignIn_ in apps-script/Code.gs).
 * - The site (worker/signin.ts) keeps "this Google account → this script address", so a new browser can find the
 *   sheet: sign in with Google, the site returns the address, then a second Google tap signs in to the script.
 * Google's script is loaded only when the sign-in pop-up opens; public/_headers allows accounts.google.com/gsi. */
import { BridgeError, callBridge, getScriptUrl, setScriptUrl, setSession } from "./bridge";
import { GOOGLE_CLIENT_ID } from "./googleClient";

const GSI_SRC = "https://accounts.google.com/gsi/client";

type Gsi = {
  accounts: {
    id: {
      initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; nonce?: string; ux_mode?: "popup"; auto_select?: boolean; itp_support?: boolean; use_fedcm_for_button?: boolean; use_fedcm_for_prompt?: boolean; context?: "signin" }): void;
      renderButton(el: HTMLElement, o: { type?: "standard"; theme?: "outline" | "filled_black" | "filled_blue"; size?: "large"; text?: "signin_with" | "continue_with"; shape?: "pill"; width?: number; logo_alignment?: "left" | "center" }): void;
      prompt(): void;
      cancel(): void;
    };
  };
};
declare global { interface Window { google?: Gsi } }

let loading: Promise<Gsi> | null = null;

/** Load Google's sign-in script once. */
export function loadGoogle(): Promise<Gsi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (loading) return loading;
  loading = new Promise<Gsi>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = GSI_SRC;
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error("no-gsi")));
    s.onerror = () => { loading = null; reject(new Error("no-gsi")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Draw Google's button in `el` for a sign-in carrying `nonce`; `onToken` gets the ID token. With `prompt`, also
 *  offer Google's "Continue as …" card, which can finish without another tap when the browser allows it. */
export async function renderGoogleButton(el: HTMLElement, nonce: string, onToken: (idToken: string) => void, dark: boolean, prompt = false): Promise<void> {
  const g = await loadGoogle();
  g.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (r) => { if (r.credential) onToken(r.credential); },
    nonce,
    ux_mode: "popup",
    auto_select: prompt,
    itp_support: true,
    use_fedcm_for_button: true,
    use_fedcm_for_prompt: true,
    context: "signin",
  });
  el.replaceChildren();
  g.accounts.id.renderButton(el, { type: "standard", theme: dark ? "filled_black" : "outline", size: "large", text: "signin_with", shape: "pill", logo_alignment: "left", width: Math.min(320, Math.max(200, el.clientWidth || 280)) });
  if (prompt) g.accounts.id.prompt();
}

export function cancelGooglePrompt(): void {
  window.google?.accounts?.id?.cancel();
}

/* ---------- The IronPulse site's sheet lookup (worker/signin.ts) ---------- */

async function site<T>(path: string, body?: object): Promise<{ status: number; data: T | null }> {
  const r = await fetch(`/api/signin/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const type = r.headers.get("Content-Type") ?? "";
  return { status: r.status, data: type.includes("application/json") ? await r.json().catch(() => null) as T | null : null };
}

/** A one-time code from the site, or null when the lookup isn't available (e.g. the dev server, or not set up). */
export async function siteCode(): Promise<string | null> {
  try {
    const r = await site<{ code?: string }>("code");
    return r.status === 200 && typeof r.data?.code === "string" ? r.data.code : null;
  } catch { return null; }
}

/** The script linked to the Google account in this note, or null if none is saved. */
export async function findSheet(idToken: string): Promise<string | null> {
  let r;
  try { r = await site<{ script?: string; error?: string }>("find", { idToken }); } catch {
    throw new BridgeError("offline", "Couldn't reach IronPulse to find your sheet. Check your connection and try again.");
  }
  if (r.status === 404 && r.data?.error === "no-sheet") return null;
  if (r.status !== 200 || typeof r.data?.script !== "string") throw new BridgeError("bad-google-signin", "Couldn't look up your sheet. Try again.");
  return r.data.script;
}

/** Remember this script for the Google account in the note. Best effort: sign-in works without it. */
export async function saveSheetLink(idToken: string, script: string): Promise<void> {
  try { await site("save", { idToken, script }); } catch { /* next sign-in tries again */ }
}

/** Forget the script saved for the Google account in the note. */
export async function forgetSheetLink(idToken: string): Promise<void> {
  const r = await site("forget", { idToken }).catch(() => null);
  if (!r || r.status !== 204) throw new BridgeError("bad-google-signin", "Couldn't forget your sheet. Try again.");
}

/* ---------- The user's script ---------- */

const oldScript = () => new BridgeError("unknown-action", "Your script is an older version without Google sign-in. Update it from the setup page, or use your sheet's sign-in page for now.");

/** A one-time code from the script, for the next Google sign-in to it. */
export async function scriptCode(url: string): Promise<string> {
  try {
    const r = await callBridge<{ ok: boolean; nonce?: string }>("signin-nonce", {}, { url, auth: false });
    if (!r.nonce) throw oldScript();
    return r.nonce;
  } catch (err) {
    if (err instanceof BridgeError && err.code === "unknown-action") throw oldScript();
    throw err;
  }
}

/** Trade Google's note for a session from the user's script (which is then saved as this device's script).
 *  Throws BridgeError with a message to show. */
export async function signInWithGoogle(idToken: string, url = getScriptUrl() ?? undefined): Promise<void> {
  try {
    const r = await callBridge<{ ok: boolean; session?: string }>("signin-google", { idToken }, { url, auth: false });
    if (!r.session) throw new BridgeError("bad-google-signin", "Your script didn't send a session back. Try again.");
    // Remember the script first: the app opens as soon as the session is set.
    if (url) setScriptUrl(url);
    setSession(r.session);
  } catch (err) {
    if (err instanceof BridgeError && err.code === "unknown-action") throw oldScript();
    throw err;
  }
}

/** Apps' built-in browsers (Instagram, Facebook and the like), where Google blocks sign-in. */
export function inAppBrowser(ua = navigator.userAgent): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|; wv\)/i.test(ua);
}
