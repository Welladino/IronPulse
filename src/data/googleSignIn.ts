/* Sign in with Google. Google's own button (Google Identity Services) gives the app a short-lived signed note (an ID
 * token) for the account the user picks. The app sends it only to the user's own script, which asks Google whether
 * it's genuine, checks it was made for IronPulse and that the account owns the sheet, then returns the usual
 * session (googleSignIn_ in apps-script/Code.gs). IronPulse keeps no account or email.
 * Google's script is loaded only when the sign-in pop-up opens; public/_headers allows accounts.google.com/gsi. */
import { BridgeError, callBridge, getScriptUrl, setScriptUrl, setSession } from "./bridge";

/** IronPulse's OAuth web client (Google Cloud project ironpulse-prod-1). Public, not a secret; the same value is
 *  GOOGLE_CLIENT_ID in Code.gs. */
export const GOOGLE_CLIENT_ID = "1015530083915-ir4isksu5osricbodf7fqk55kemm5hsr.apps.googleusercontent.com";
const GSI_SRC = "https://accounts.google.com/gsi/client";

type Gsi = {
  accounts: {
    id: {
      initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: "popup"; auto_select?: boolean; itp_support?: boolean; use_fedcm_for_button?: boolean; context?: "signin" }): void;
      renderButton(el: HTMLElement, o: { type?: "standard"; theme?: "outline" | "filled_black" | "filled_blue"; size?: "large"; text?: "signin_with" | "continue_with"; shape?: "pill"; width?: number; logo_alignment?: "left" | "center" }): void;
      disableAutoSelect(): void;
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

/** Draw Google's button in `el`; `onToken` gets the ID token when the user picks an account. */
export async function renderGoogleButton(el: HTMLElement, onToken: (idToken: string) => void, dark: boolean): Promise<void> {
  const g = await loadGoogle();
  g.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (r) => { if (r.credential) onToken(r.credential); },
    ux_mode: "popup",
    auto_select: false,
    itp_support: true,
    use_fedcm_for_button: true,
    context: "signin",
  });
  el.replaceChildren();
  g.accounts.id.renderButton(el, { type: "standard", theme: dark ? "filled_black" : "outline", size: "large", text: "signin_with", shape: "pill", logo_alignment: "left", width: Math.min(320, Math.max(200, el.clientWidth || 280)) });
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
    if (err instanceof BridgeError && err.code === "unknown-action") {
      throw new BridgeError("unknown-action", "Your script is an older version without Google sign-in. Update it from the setup page, or use your sheet's sign-in page for now.");
    }
    throw err;
  }
}

/** Apps' built-in browsers (Instagram, Facebook and the like), where Google blocks sign-in. */
export function inAppBrowser(ua = navigator.userAgent): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|; wv\)/i.test(ua);
}
