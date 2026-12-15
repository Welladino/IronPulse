/* Sign in with a one-time code, for people signed into several Google accounts. Google opens the script's
 * sign-in page as the browser's main account, which may not own the sheet. So the user opens the sign-in page
 * where the owner's account is the main one (another browser profile), and types the code it shows here.
 * The script's "redeem" action swaps the code for a session. Styles: ./SignInCode.css */
import { useState } from "react";
import { Check, ClipboardCopy, Hash, Loader2, LogIn } from "lucide-react";
import { getScriptUrl, signInLink, signInWithCode } from "../../lib/bridge";
import { Button, TextField } from "../ui";

export function SignInCode({ url }: { /** The script's address; defaults to the one saved on this device. */ url?: string | null }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scriptUrl = url ?? getScriptUrl();

  const copyLink = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(signInLink(scriptUrl));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Couldn't copy the link.");
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithCode(code, scriptUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign in with that code.");
      setBusy(false);
    }
  };

  return (
    <div className="ip-sic">
      <p>Google opens the sign-in page as your browser's main account. If that isn't the one that owns your sheet:</p>
      <ol>
        <li>Copy the sign-in link and open it in a browser profile or window where that account is the main one.</li>
        <li>Type the code it shows here. It works once, for 5 minutes.</li>
      </ol>
      <Button size="sm" icon={copied ? Check : ClipboardCopy} disabled={!scriptUrl} onClick={copyLink}>{copied ? "Link copied" : "Copy sign-in link"}</Button>
      <form className="ip-sic-row" onSubmit={(e) => { e.preventDefault(); if (code.trim() && !busy) void submit(); }}>
        <TextField icon={Hash} label="Sign-in code" hideLabel name="signin-code" value={code} onChange={(v) => { setCode(v); setError(null); }} placeholder="K7PM-Q2XD" />
        <Button type="submit" variant="primary" icon={busy ? Loader2 : LogIn} disabled={!code.trim() || busy || !scriptUrl}>{busy ? "Checking…" : "Sign in"}</Button>
      </form>
      {error && <p className="ip-sic-err" role="alert">{error}</p>}
    </div>
  );
}
