/* The sign-in pop-up: Google's button first (data/googleSignIn.ts), and the sheet's own sign-in page as a fallback.
 * Google's account chooser lets the user pick the sheet's account even when another one is first in the browser.
 * Styles: ./GoogleSignIn.css. */
import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button, Modal, Spinner } from "../ui";
import { inAppBrowser, renderGoogleButton, signInWithGoogle } from "../../data/googleSignIn";

export function GoogleSignInModal({ open, onClose, url, onSignedIn, onOldWay }: {
  open: boolean;
  onClose: () => void;
  /** The script to sign in to; the saved one when left out. */
  url?: string;
  onSignedIn: () => void;
  /** Go to the sheet's own sign-in page instead (the page leaves the app). */
  onOldWay: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "checking" | "no-google">("loading");
  const [error, setError] = useState<string | null>(null);
  const inApp = inAppBrowser();
  // The latest callback, so a new one from the parent doesn't redraw Google's button.
  const done = useRef(onSignedIn);
  done.current = onSignedIn;

  useEffect(() => {
    if (!open || inApp) return;
    let live = true;
    setState("loading");
    setError(null);
    // Wait a frame so the pop-up's box exists and has its width.
    const t = window.setTimeout(() => {
      if (!box.current) return;
      renderGoogleButton(box.current, async (token) => {
        if (!live) return;
        setState("checking");
        setError(null);
        try {
          await signInWithGoogle(token, url);
          if (live) done.current();
        } catch (err) {
          if (!live) return;
          setError(err instanceof Error ? err.message : "Sign-in didn't work. Try again.");
          setState("ready");
        }
      }, document.documentElement.dataset.theme === "night")
        .then(() => { if (live) setState("ready"); })
        .catch(() => { if (live) setState("no-google"); });
    }, 0);
    return () => { live = false; window.clearTimeout(t); };
  }, [open, url, inApp]);

  return (
    <Modal open={open} onClose={onClose} size="sm" eyebrow="Your sheet" title="Sign in"
      footer={<Button variant="ghost" onClick={onClose}>Cancel</Button>}>
      <p className="ip-modal-lede">Pick the Google account that owns your IronPulse sheet. Your script checks it's you; IronPulse keeps no account.</p>
      {inApp ? (
        <div className="ip-gsi-note"><AlertTriangle aria-hidden /><span>Google doesn't allow sign-in inside this app's browser. Open this page in Safari or Chrome, then sign in.</span></div>
      ) : (
        <div className="ip-gsi">
          <div ref={box} className="ip-gsi-btn" hidden={state === "checking" || state === "no-google"} />
          {state === "loading" && <Spinner />}
          {state === "checking" && <span className="ip-gsi-wait"><Spinner /> Checking with your sheet…</span>}
          {state === "no-google" && <div className="ip-gsi-note"><AlertTriangle aria-hidden /><span>Google's sign-in didn't load. Check your connection, or use the sign-in page below.</span></div>}
        </div>
      )}
      {error && <div className="ip-gsi-note is-err" role="alert"><AlertTriangle aria-hidden /><span>{error}</span></div>}
      <p className="ip-gsi-alt">
        Prefer the old way? <button type="button" className="ip-pl-linkbtn" onClick={onOldWay}>Use your sheet's sign-in page</button>
      </p>
    </Modal>
  );
}
