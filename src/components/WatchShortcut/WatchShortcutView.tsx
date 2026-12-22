/* Settings → Watch shortcut: turn it on for this profile, and get what the shortcut asks for when it's added
 * (the script's address and the shortcut key). The shortcut itself is public/shortcuts/IronPulse.shortcut,
 * built by scripts/watch-shortcut/build.mjs. How it works: docs/runbook/04-features/watch-shortcut.md. */
import { useEffect, useState } from "react";
import { Check, Copy, Download, RefreshCw } from "lucide-react";
import { BridgeError, callBridge, getScriptUrl } from "../../data/bridge";
import { Button } from "../ui";

export const SHORTCUT_FILE = "/shortcuts/IronPulse.shortcut";

export function WatchShortcutView({ on, onTurn }: { on: boolean; onTurn: (on: boolean) => void }) {
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"key" | "url" | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const url = getScriptUrl();

  const fetchKey = async (reset = false) => {
    setBusy(true);
    setError(null);
    try {
      const r = await callBridge<{ ok: boolean; key: string }>("watchkey", { reset });
      setKey(r.key);
    } catch (e) {
      setError(e instanceof BridgeError && e.code === "unknown-action"
        ? "Your script is older than the Watch shortcut. Paste the new Code.gs into your script and deploy a new version, then try again."
        : e instanceof Error ? e.message : "Couldn't get the shortcut key.");
    } finally {
      setBusy(false);
      setConfirmNew(false);
    }
  };

  useEffect(() => {
    if (on) void fetchKey();
  }, [on]);

  const copy = async (what: "key" | "url", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      // Clipboard blocked: the text is on screen to copy by hand.
    }
  };

  if (!on) {
    return (
      <div className="ip-set-view ip-set-watch" key="watch">
        <p className="ip-modal-lede">Run a session from your Apple Watch: start it, then one tap per set. Each set is saved to your sheet as you go, and the session shows in History the next time you open IronPulse.</p>
        <p className="ip-modal-lede">Turning it on saves your next sessions (this week and next) in your sheet, where your script hands them to the Watch.</p>
        <div className="ip-set-phone-acts">
          <Button variant="primary" onClick={() => onTurn(true)}>Turn on</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="ip-set-view ip-set-watch" key="watch">
      <ol className="ip-set-steps">
        <li>On your iPhone, open this page and tap <b>Get the shortcut</b>, then <b>Add Shortcut</b>.</li>
        <li>When it asks, paste your <b>script address</b>, then your <b>shortcut key</b> (both below).</li>
        <li>On your Watch, open Shortcuts and run <b>IronPulse</b>, or add it to a watch face.</li>
      </ol>
      <div className="ip-set-phone-acts">
        <a className="ip-btn ip-btn-primary" href={SHORTCUT_FILE}><Download className="ip-icon ip-icon-sm" aria-hidden />Get the shortcut</a>
      </div>

      <div className="ip-set-field">
        <span className="ip-label">Script address</span>
        <code className="ip-set-key">{url ?? "Not connected"}</code>
        {url && <Button size="sm" icon={copied === "url" ? Check : Copy} onClick={() => copy("url", url)}>{copied === "url" ? "Copied" : "Copy"}</Button>}
      </div>
      <div className="ip-set-field">
        <span className="ip-label">Shortcut key</span>
        <code className="ip-set-key">{key ?? (busy ? "Getting your key…" : "—")}</code>
        {key && <Button size="sm" icon={copied === "key" ? Check : Copy} onClick={() => copy("key", key)}>{copied === "key" ? "Copied" : "Copy"}</Button>}
      </div>
      {error && <p className="ip-modal-error" role="alert">{error}</p>}

      <p className="ip-set-note">The key only lets the shortcut run a session from your Watch. It can't read your training or use your AI key.</p>
      <div className="ip-set-phone-acts">
        {confirmNew ? (
          <>
            <span className="ip-set-note">The shortcut stops working until you add it again with the new key.</span>
            <Button size="sm" variant="danger" icon={RefreshCw} onClick={() => fetchKey(true)} disabled={busy}>Make a new key</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmNew(false)}>Keep this one</Button>
          </>
        ) : (
          <>
            <Button size="sm" icon={RefreshCw} onClick={() => setConfirmNew(true)} disabled={busy || !key}>New key</Button>
            <Button size="sm" variant="danger-ghost" onClick={() => onTurn(false)}>Turn off</Button>
          </>
        )}
      </div>
    </div>
  );
}
