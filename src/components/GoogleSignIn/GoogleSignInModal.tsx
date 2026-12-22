/* The sign-in pop-up: Google's button first (data/googleSignIn.ts), and the sheet's own sign-in page as a fallback.
 * Google's account chooser lets the user pick the sheet's account even when another one is first in the browser.
 * - Script known on this browser: one Google tap signs in to it (and saves the link for other browsers).
 * - Not known: the first tap asks the IronPulse site for the sheet linked to that Google account, the second signs
 *   in to it (Google's "Continue as …" card can make that one automatic).
 * - purpose "forget": a Google tap removes the saved link.
 * Styles: ./GoogleSignIn.css. */
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button, Modal, Spinner } from "../ui";
import { cancelGooglePrompt, findSheet, forgetSheetLink, inAppBrowser, renderGoogleButton, saveSheetLink, scriptCode, signInWithGoogle, siteCode } from "../../data/googleSignIn";

type Step = "loading" | "ready" | "checking" | "no-google" | "no-sheet" | "no-lookup" | "forgotten";

export function GoogleSignInModal({ open, onClose, url, onSignedIn, onOldWay, onSetup, purpose = "signin" }: {
  open: boolean;
  onClose: () => void;
  /** The script to sign in to; when left out, the sheet is looked up from the Google account. */
  url?: string;
  onSignedIn?: () => void;
  /** Go to the sheet's own sign-in page instead (the page leaves the app). Only offered when the script is known. */
  onOldWay?: () => void;
  /** Start the setup steps, offered when no sheet is linked to the Google account. */
  onSetup?: () => void;
  purpose?: "signin" | "forget";
}) {
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>("loading");
  const [error, setError] = useState<string | null>(null);
  // The script found for this Google account on a browser that didn't know it.
  const [found, setFound] = useState<string | null>(null);
  // Bumped to fetch fresh one-time codes after a failed try.
  const [round, setRound] = useState(0);
  const inApp = inAppBrowser();
  const done = useRef(onSignedIn);
  done.current = onSignedIn;

  useEffect(() => { if (open) { setFound(null); setError(null); setRound(0); } }, [open]);

  const target = url ?? found ?? undefined;

  useEffect(() => {
    if (!open || inApp) return;
    let live = true;
    setStep("loading");
    const fail = (err: unknown) => {
      if (!live) return;
      setError(err instanceof Error && err.message ? err.message : "Sign-in didn't work. Try again.");
      setRound((n) => n + 1);
    };
    (async () => {
      // One-time codes: the site's (for the sheet lookup) and the script's (for signing in to it).
      const [site, script] = await Promise.all([siteCode(), purpose === "signin" && target ? scriptCode(target) : Promise.resolve(null)]);
      if (!live) return;
      if (!script && !site) { setStep("no-lookup"); return; }
      const nonce = [site, script].filter(Boolean).join(".");
      await new Promise((r) => setTimeout(r, 0)); // let the box get its width
      if (!live || !box.current) return;
      await renderGoogleButton(box.current, nonce, async (token) => {
        if (!live) return;
        setStep("checking");
        setError(null);
        try {
          if (purpose === "forget") {
            await forgetSheetLink(token);
            if (live) setStep("forgotten");
          } else if (target) {
            await signInWithGoogle(token, target);
            if (site && !found) void saveSheetLink(token, target);
            if (live) done.current?.();
          } else {
            const script = await findSheet(token);
            if (!live) return;
            if (script) setFound(script); else setStep("no-sheet");
          }
        } catch (err) { fail(err); }
      }, document.documentElement.dataset.theme === "night", !!found);
      if (live) setStep("ready");
    })().catch((err) => {
      if (!live) return;
      if (err instanceof Error && err.message === "no-gsi") setStep("no-google");
      else { setError(err instanceof Error ? err.message : "Couldn't start sign-in."); setStep("no-google"); }
    });
    return () => { live = false; cancelGooglePrompt(); };
  }, [open, inApp, target, purpose, round, found]);

  const forget = purpose === "forget";
  const lede = forget
    ? "Pick your Google account to remove the sheet address IronPulse saved for it. Your sheet and script aren't touched."
    : found
      ? "Found your sheet. Tap once more to open it."
      : "Pick the Google account that owns your IronPulse sheet. Your script checks it's you.";

  return (
    <Modal open={open} onClose={onClose} size="sm" eyebrow="Your sheet" title={forget ? "Forget my sheet" : "Sign in"}
      footer={<Button variant="ghost" onClick={onClose}>{step === "forgotten" ? "Done" : "Cancel"}</Button>}>
      <p className="ip-modal-lede">{lede}</p>
      {inApp ? (
        <div className="ip-gsi-note"><AlertTriangle aria-hidden /><span>Google doesn't allow sign-in inside this app's browser. Open this page in Safari or Chrome, then sign in.</span></div>
      ) : (
        <div className="ip-gsi">
          <div ref={box} className="ip-gsi-btn" hidden={step !== "ready"} />
          {step === "loading" && <Spinner />}
          {step === "checking" && <span className="ip-gsi-wait"><Spinner /> {forget ? "Forgetting…" : target ? "Checking with your sheet…" : "Finding your sheet…"}</span>}
          {step === "no-google" && <div className="ip-gsi-note"><AlertTriangle aria-hidden /><span>Google's sign-in didn't load. Check your connection{onOldWay && target ? ", or use the sign-in page below" : ""}.</span></div>}
          {step === "forgotten" && <div className="ip-gsi-note is-ok"><CheckCircle2 aria-hidden /><span>Done. A new browser will ask for your script's address or a link from a signed-in device.</span></div>}
          {step === "no-lookup" && <div className="ip-gsi-note"><AlertTriangle aria-hidden /><span>{forget ? "This can't be done here right now. Try again on the IronPulse website." : "Add your script's address first, or open the link from Settings → Open on your phone on a device where you're signed in."}</span></div>}
          {step === "no-sheet" && (
            <div className="ip-gsi-note"><AlertTriangle aria-hidden /><span>
              No sheet is linked to this Google account yet. If you've set up IronPulse, open the link from Settings → Open on your phone on a device where you're signed in. It's linked after that.
            </span></div>
          )}
        </div>
      )}
      {error && <div className="ip-gsi-note is-err" role="alert"><AlertTriangle aria-hidden /><span>{error}</span></div>}
      {!forget && (step === "no-sheet" || step === "no-lookup") && onSetup && (
        <div className="ip-gsi-actions"><Button variant="primary" onClick={onSetup}>Start setup</Button></div>
      )}
      {!forget && target && onOldWay && (
        <p className="ip-gsi-alt">
          Prefer the old way? <button type="button" className="ip-pl-linkbtn" onClick={onOldWay}>Use your sheet's sign-in page</button>
        </p>
      )}
    </Modal>
  );
}
