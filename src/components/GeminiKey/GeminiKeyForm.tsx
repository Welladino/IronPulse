/* Paste a Gemini key and save it to the user's own script (Script Properties), through the "setkey" action.
 * The script checks the key with Google before saving it, and never sends it back. Styles: ./GeminiKey.css */
import { useState } from "react";
import { ExternalLink, KeyRound, Loader2 } from "lucide-react";
import { GEMINI_KEY_URL } from "../../config";
import { saveGeminiKey } from "../../lib/bridge";
import { Button, TextField, useToast } from "../ui";

export function GeminiKeyForm({ onSaved, compact }: { onSaved: () => void; compact?: boolean }) {
  const toast = useToast();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveGeminiKey(key);
      setKey("");
      toast({ title: "Gemini key saved", body: "It's in your script now. The AI coach is ready.", tone: "success" });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={compact ? "ip-gk ip-gk-compact" : "ip-gk"} onSubmit={(e) => { e.preventDefault(); if (key.trim() && !busy) void save(); }}>
      <div className="ip-gk-row">
        <TextField icon={KeyRound} label="Gemini key" hideLabel type="password" name="gemini-key" value={key} onChange={(v) => { setKey(v); setError(null); }} placeholder="Paste your Gemini key" />
        <Button type="submit" variant="primary" icon={busy ? Loader2 : undefined} disabled={!key.trim() || busy}>{busy ? "Checking…" : "Save key"}</Button>
      </div>
      <p className="ip-gk-fine">
        No key yet? <a href={GEMINI_KEY_URL} target="_blank" rel="noreferrer noopener">Make one in Google AI Studio<ExternalLink aria-hidden /></a>. It's saved in your own script, not on IronPulse.
      </p>
      {error && <p className="ip-gk-err" role="alert">{error}</p>}
    </form>
  );
}
