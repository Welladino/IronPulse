/* Settings → AI provider: send AI requests to Google AI Studio (Gemini) or OpenRouter. The choice is kept on
 * this device (lib/bridge.ts) and sent with each request; the script uses it when that key is set. A provider
 * whose key isn't in the script's Script Properties is greyed out. */
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { AiProvider, PingReply, getAiProvider, getScriptUrl, pingScript, setAiProvider } from "../lib/bridge";
import { isDemo } from "../demo/mode";
import { Tag } from "./ui";
import { cx } from "./ui/utils";

const OPTIONS: { id: AiProvider; name: string; key: string }[] = [
  { id: "gemini", name: "Google AI Studio", key: "GEMINI_API_KEY" },
  { id: "openrouter", name: "OpenRouter", key: "OPENROUTER_API_KEY" },
];

export function AiProviderSection() {
  const [ping, setPing] = useState<PingReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<AiProvider | null>(getAiProvider());
  const url = getScriptUrl();

  useEffect(() => {
    if (!url || isDemo()) return;
    let live = true;
    pingScript(url).then((r) => live && setPing(r)).catch((e) => live && setError(e instanceof Error ? e.message : "Couldn't reach your script."));
    return () => { live = false; };
  }, [url]);

  const providers = ping?.providers;
  // What requests use now: the choice when its key is set, otherwise the script's own pick.
  const inUse: AiProvider | undefined = providers && chosen && providers[chosen].hasKey ? chosen : ping?.ai;
  const pick = (id: AiProvider) => { setAiProvider(id); setChosen(id); };

  return (
    <section className="ip-modal-sec ip-modal-divide">
      <h3 className="ip-modal-h">AI provider</h3>
      <p className="ip-modal-lede">Where this device sends AI requests. Keys live in your script's Script Properties; a provider without a key is greyed out.</p>
      {isDemo() ? (
        <p className="ip-set-note">The demo's AI answers are pre-written.</p>
      ) : !url ? (
        <p className="ip-set-note">Connect your script to choose.</p>
      ) : error ? (
        <p className="ip-set-note">{error}</p>
      ) : !ping ? (
        <p className="ip-set-note">Checking your script…</p>
      ) : !providers ? (
        <p className="ip-set-note">
          Using {ping.ai === "openrouter" ? "OpenRouter" : "Google AI Studio"}{ping.model ? ` (${ping.model})` : ""}. Update your script from the setup page to choose.
        </p>
      ) : (
        <div className="ip-set-list" role="radiogroup" aria-label="AI provider">
          {OPTIONS.map((o) => {
            const p = providers[o.id];
            return (
              <div key={o.id} className={cx("ip-set-row", !p.hasKey && "is-off")}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={inUse === o.id}
                  disabled={!p.hasKey}
                  className="ip-set-pick"
                  onClick={() => pick(o.id)}
                >
                  <span className="ip-set-radio"><Check aria-hidden /></span>
                  <span className="ip-pick-main">
                    <b>{o.name}</b>
                    <span>{p.hasKey ? p.model : `Add ${o.key} to your script to use it`}</span>
                  </span>
                </button>
                {inUse === o.id && <Tag size="sm" tone="ready" dot>In use</Tag>}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
