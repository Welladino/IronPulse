/* Settings → AI provider: send AI requests to Google AI Studio (Gemini) or OpenRouter. The choice is kept on
 * this device (data/bridge.ts) and sent with each request; the script uses it when that key is set. A provider
 * whose key isn't in the script's Script Properties is greyed out. */
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { AiProvider, PingReply, getAiProvider, getScriptUrl, pingScript, setAiProvider } from "../../data/bridge";
import { isDemo } from "../../demo/mode";
import { Tag, type TagTone } from "../../components/ui";
import { cx } from "../../components/ui/utils";

const OPTIONS: { id: AiProvider; name: string; key: string }[] = [
  { id: "gemini", name: "Google AI Studio", key: "GEMINI_API_KEY" },
  { id: "openrouter", name: "OpenRouter", key: "OPENROUTER_API_KEY" },
];

/** A chip saying where things stand, with a line of plain text beside it. */
function Status({ tag, tone = "neutral", children }: { tag: string; tone?: TagTone; children: React.ReactNode }) {
  return <p className="ip-set-status"><Tag tone={tone} size="sm">{tag}</Tag><span>{children}</span></p>;
}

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
        <Status tag="Demo" tone="info">AI answers in the demo are pre-written.</Status>
      ) : !url ? (
        <Status tag="Not connected">Connect your script to choose.</Status>
      ) : error ? (
        <Status tag="Can't reach script" tone="tired">{error}</Status>
      ) : !ping ? (
        <Status tag="Checking">Checking your script…</Status>
      ) : !providers ? (
        <Status tag="Update script" tone="recover">
          Using {ping.ai === "openrouter" ? "OpenRouter" : "Google AI Studio"}{ping.model ? ` (${ping.model})` : ""}. Update your script from the setup page to choose.
        </Status>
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
