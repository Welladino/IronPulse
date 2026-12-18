/* The setup page: five steps, one at a time, across the whole screen. A stage bar under the top bar shows the steps
 * with ticks; below it, what to do, numbered, and beside that a drawing of the Google screen you'll be on, with the same numbers
 * on the things to click (./SetupVisuals.tsx). Phones stack the drawing above the text.
 * The connect, sign-in and import logic stays in ./Welcome.tsx and comes in as props. Styles: ./Welcome.css */
import { useState } from "react";
import type React from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardCopy, ExternalLink, Link2, Loader2, LogIn } from "lucide-react";
import { GEMINI_KEY_URL, TEMPLATE_SHEET_COPY_URL } from "../../config";
import { BRIDGE_VERSION, PingReply, normalizeScriptUrl } from "../../lib/bridge";
import { Button, Callout, IconButton, SegmentedControl, Tag, TextField } from "../ui";
import { ConnectVisual, DeployVisual, KeyVisual, SheetVisual, SignInVisual, UnverifiedVisual } from "./SetupVisuals";

/** The tabs the IronPulse sheet keeps (apps-script/Code.gs). */
const OPENROUTER_KEY_URL = "https://openrouter.ai/settings/keys";
type AiChoice = "gemini" | "openrouter";

const SHEET_TABS = ["Profiles", "Workouts", "Sets", "Routine", "Injuries", "Chat", "Access"];

/** A value to type somewhere else, with a copy button. */
function CopyValue({ label, value }: { label?: string; value: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    } catch { /* The value is on screen to copy by hand. */ }
  };
  return (
    <span className="ip-su-copy">
      {label && <span className="ip-su-copy-k">{label}</span>}
      <code>{value}</code>
      <button type="button" onClick={copy} aria-label={`Copy ${value}`}>{done ? <Check aria-hidden /> : <ClipboardCopy aria-hidden />}</button>
    </span>
  );
}

/** One numbered instruction; the number matches a marker on the drawing. */
const Do = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li><i className="ip-su-pin" aria-hidden>{n}</i><div>{children}</div></li>
);

export function SetupPage(props: {
  url: string;
  onUrl: (v: string) => void;
  check: PingReply | null;
  busy: "check" | "old" | null;
  error: string | null;
  copied: boolean;
  oldUrl: string;
  onOldUrl: (v: string) => void;
  oldDone: string | null;
  hasSaved: boolean;
  onConnect: () => void;
  onSignIn: () => void;
  onCopyScript: () => void;
  onImportOld: () => void;
  onBack: () => void;
}) {
  const { url, onUrl, check, busy, error, copied, oldUrl, onOldUrl, oldDone, hasSaved, onConnect, onSignIn, onCopyScript, onImportOld, onBack } = props;
  const [at, setAt] = useState(0);
  const [ai, setAi] = useState<AiChoice>("gemini");
  const [seen, setSeen] = useState(0);
  const go = (i: number) => { setAt(i); setSeen((s) => Math.max(s, i)); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const steps: { title: string; short: string; time: string; body: React.ReactNode; visual: React.ReactNode }[] = [
    {
      title: "Make your sheet",
      short: "Your own copy, in your Drive",
      time: "1 min",
      visual: <SheetVisual template={!!TEMPLATE_SHEET_COPY_URL} />,
      body: TEMPLATE_SHEET_COPY_URL ? (
        <>
          <p className="ip-su-lede">Everything you log is saved in this sheet, in your own Google Drive. Its script comes with it.</p>
          <Callout tone="caution"><b>Use one Google account for all of this.</b> Do setup in a browser window signed in to only the Google account you want the sheet in. Come back to that same window, or a browser profile with only that account, whenever you sign in to IronPulse. With several accounts signed in, Google may use the wrong one.</Callout>
          <ol className="ip-su-do">
            <Do n={1}>Press <b>Make a copy</b> below. Google opens in a new tab.</Do>
            <Do n={2}>Google asks to copy the document. Press <b>Make a copy</b> there too.</Do>
          </ol>
          <div className="ip-su-acts">
            <a className="ip-btn ip-btn-primary" href={TEMPLATE_SHEET_COPY_URL} target="_blank" rel="noreferrer noopener"><ExternalLink className="ip-icon" aria-hidden />Make a copy</a>
          </div>
          <p className="ip-su-fine">The copy starts empty. Its script adds these tabs the first time it runs:</p>
          <div className="ip-wl-tabs" aria-label="Tabs the script makes">{SHEET_TABS.map((t) => <span key={t}>{t}</span>)}</div>
          <p className="ip-su-fine">Already copied it from the home page? Go on to the next step.</p>
        </>
      ) : (
        <>
          <p className="ip-su-lede">Everything you log is saved in this sheet, in your own Google Drive.</p>
          <Callout tone="caution"><b>Use one Google account for all of this.</b> Do setup in a browser window signed in to only the Google account you want the sheet in. Come back to that same window, or a browser profile with only that account, whenever you sign in to IronPulse. With several accounts signed in, Google may use the wrong one.</Callout>
          <ol className="ip-su-do">
            <Do n={1}>Make a blank sheet at <a href="https://sheets.new" target="_blank" rel="noreferrer noopener">sheets.new</a> and name it "IronPulse".</Do>
            <Do n={2}>Open <b>Extensions → Apps Script</b>.</Do>
            <Do n={3}>Delete what's in <code>Code.gs</code>, paste the IronPulse script, and press <b>Save</b>.</Do>
          </ol>
          <div className="ip-su-acts">
            <Button icon={copied ? Check : ClipboardCopy} onClick={onCopyScript}>{copied ? "Script copied" : "Copy the IronPulse script"}</Button>
          </div>
        </>
      ),
    },
    {
      title: "Add your AI key",
      short: "Google AI Studio (free) or OpenRouter",
      time: "3 min",
      visual: <KeyVisual provider={ai} />,
      body: (
        <>
          <p className="ip-su-lede">The AI runs on your own key, kept in your script and never in the browser. Pick where it comes from.</p>
          <SegmentedControl<AiChoice>
            block
            label="AI provider"
            value={ai}
            onChange={setAi}
            options={[{ value: "gemini", label: "Google AI Studio" }, { value: "openrouter", label: "OpenRouter" }]}
          />
          {ai === "gemini" ? (
            <p className="ip-su-fine">Free. A key on a project without billing can't cost you money, but it's limited and can be slow when Google is busy.</p>
          ) : (
            <p className="ip-su-fine">Paid with OpenRouter credits. Faster and more reliable, and you can pick the model.</p>
          )}
          <ol className="ip-su-do">
            {ai === "gemini" ? (
              <Do n={1}>Open <a href={GEMINI_KEY_URL} target="_blank" rel="noreferrer noopener">Google AI Studio</a> and press <b>Create API key</b>. Copy the key.</Do>
            ) : (
              <Do n={1}>Open <a href={OPENROUTER_KEY_URL} target="_blank" rel="noreferrer noopener">OpenRouter's keys page</a>, sign in, and press <b>Create Key</b>. Copy the key. Add credits on the same site if you have none.</Do>
            )}
            <Do n={2}>In your sheet, open <b>Extensions → Apps Script</b>, then <b>Project Settings</b> (the gear on the left).</Do>
            <Do n={3}>Scroll to <b>Script properties</b> and press <b>Add script property</b>. Fill in:
              <span className="ip-su-pair"><CopyValue label="Property" value={ai === "gemini" ? "GEMINI_API_KEY" : "OPENROUTER_API_KEY"} /><span className="ip-su-copy"><span className="ip-su-copy-k">Value</span><code>your key</code></span></span>
              {ai === "openrouter" && (
                <>
                  To pick a model, add one more (optional; without it the script uses Gemini 3.8 Flash):
                  <span className="ip-su-pair"><CopyValue label="Property" value="OPENROUTER_MODEL" /><CopyValue label="Value" value="google/gemini-3.8-flash" /></span>
                </>
              )}
              Then press <b>Save script properties</b>.
            </Do>
          </ol>
          <div className="ip-su-acts">
            {ai === "gemini"
              ? <a className="ip-btn" href={GEMINI_KEY_URL} target="_blank" rel="noreferrer noopener"><ExternalLink className="ip-icon" aria-hidden />Open Google AI Studio</a>
              : <a className="ip-btn" href={OPENROUTER_KEY_URL} target="_blank" rel="noreferrer noopener"><ExternalLink className="ip-icon" aria-hidden />Open OpenRouter</a>}
          </div>
          <p className="ip-su-fine">You can add both keys. With both, OpenRouter is used until you choose in <b>Settings → AI provider</b>.</p>
        </>
      ),
    },
    {
      title: "Deploy the script",
      short: "So IronPulse can reach it",
      time: "3 min",
      visual: <><DeployVisual /><UnverifiedVisual /></>,
      body: (
        <>
          <p className="ip-su-lede">Still in the Apps Script editor. This publishes your script as a small web app that only your sign-in can open.</p>
          <ol className="ip-su-do">
            <Do n={1}>Press <b>Deploy</b> (top right), then <b>New deployment</b>.</Do>
            <Do n={2}>Press the gear next to <b>Select type</b> and choose <b>Web app</b>.</Do>
            <Do n={3}>Set these two, then press <b>Deploy</b>:
              <span className="ip-su-pair"><CopyValue label="Execute as" value="Me" /><CopyValue label="Who has access" value="Anyone" /></span>
            </Do>
            <Do n={4}>Google asks you to allow access. If it says the app isn't verified, that's your own script: press <b>Advanced</b>, then <b>Go to IronPulse</b>, then <b>Allow</b>.</Do>
          </ol>
          <p className="ip-su-fine">"Anyone" only lets the IronPulse website reach your script. Your data still needs your sign-in.</p>
        </>
      ),
    },
    {
      title: "Connect it",
      short: "Paste the web app URL",
      time: "1 min",
      visual: <ConnectVisual />,
      body: (
        <>
          <p className="ip-su-lede">When the deployment is done, Google shows its address.</p>
          <ol className="ip-su-do">
            <Do n={1}>Under <b>Web app</b>, press <b>Copy</b> next to the URL. It ends in <code>/exec</code>.</Do>
            <Do n={2}>Paste it here and press <b>Check</b>.</Do>
          </ol>
          <div className="ip-wl-row">
            <TextField icon={Link2} label="Web app URL" hideLabel value={url} onChange={onUrl} placeholder="https://script.google.com/macros/s/…/exec" />
            <Button variant="primary" icon={busy === "check" ? Loader2 : undefined} disabled={!url.trim() || busy !== null} onClick={onConnect}>Check</Button>
          </div>
          {check && (
            <div className="ip-wl-check" role="status">
              <Tag size="sm" tone="ready" dot>Connected</Tag>
              {!check.hasKey
                ? <Tag size="sm" tone="tired" dot>No AI key yet: see step 2</Tag>
                : check.providers
                ? (["gemini", "openrouter"] as const).filter((k) => check.providers![k].hasKey).map((k) => (
                  <Tag key={k} size="sm" tone="ready" dot>{k === "openrouter" ? "OpenRouter" : "Google AI Studio"} key added</Tag>
                ))
                : <Tag size="sm" tone="ready" dot>{check.ai === "openrouter" ? "OpenRouter" : "Google AI Studio"} key added</Tag>}
              {check.version < BRIDGE_VERSION && <Tag size="sm" tone="recover" dot>Script out of date: copy it again and redeploy</Tag>}
            </div>
          )}
          <p className="ip-su-fine">Lost it? In Apps Script, <b>Deploy → Manage deployments</b> shows it again.</p>
        </>
      ),
    },
    {
      title: "Sign in",
      short: "With the account that owns the sheet",
      time: "1 min",
      visual: <SignInVisual />,
      body: (
        <>
          <p className="ip-su-lede">This opens your sheet's sign-in page, then brings you back here. You only do this setup once.</p>
          <ol className="ip-su-do">
            <Do n={1}>Google may say the page was made by an Apps Script user. That's your script.</Do>
            <Do n={2}>Choose the Google account that owns the sheet.</Do>
          </ol>
          <div className="ip-su-acts">
            <Button variant="primary" icon={LogIn} disabled={!check && !hasSaved} onClick={onSignIn}>Sign in</Button>
            {!check && !hasSaved && <span className="ip-su-fine">Connect your script in step 4 first.</span>}
          </div>
          <p className="ip-su-fine">Your script checks the account for you. If Google picked one that doesn't own the sheet, you'll see a page saying so instead of being signed in. Then use a private window, or a browser profile with only the owner's account, and try again.</p>
        </>
      ),
    },
  ];
  const step = steps[at];
  const done = (i: number) => (i === 3 ? !!check : i < seen);

  return (
    <main className="ip-su">
      {/* The top bar and the steps stay pinned while the page scrolls. */}
      <div className="ip-su-head">
        <header className="ip-su-top">
          <IconButton icon={ArrowLeft} label="Back to home" onClick={onBack} />
          <div className="ip-su-title">
            <h1>Set up IronPulse</h1>
            <span>About 10 minutes, once. Use a computer: Google's script editor is hard to use on a phone.</span>
          </div>
        </header>

        <nav className="ip-su-stage" aria-label="Setup steps">
          <ol>
            {steps.map((s, i) => (
              <li key={s.title} className={done(i) ? "is-done" : undefined}>
                <button type="button" className={i === at ? "is-on" : done(i) ? "is-done" : undefined} aria-current={i === at ? "step" : undefined} onClick={() => go(i)}>
                  <i aria-hidden>{done(i) && i !== at ? <Check /> : i + 1}</i>
                  <span><b>{s.title}</b><small>{s.short}</small></span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="ip-su-body">
        <section className="ip-su-step" aria-labelledby="ip-su-h">
          <div className="ip-su-col">
            <div className="ip-su-text">
              <span className="ip-label">Step {at + 1} of {steps.length} · {step.time}</span>
              <h2 id="ip-su-h">{step.title}</h2>
              {step.body}
              {error && <p className="ip-wl-err" role="alert">{error}</p>}
              <div className="ip-su-nav">
                <Button icon={ArrowLeft} disabled={at === 0} onClick={() => go(at - 1)}>Back</Button>
                {at < steps.length - 1 && <Button variant="primary" iconRight={ArrowRight} onClick={() => go(at + 1)}>Next: {steps[at + 1].title}</Button>}
              </div>
            </div>
            <details className="ip-su-old">
              <summary>Used an older IronPulse sheet?</summary>
              <p>Bring your profiles and history across. Paste the old script's web app URL. It's read, not changed.</p>
              <TextField icon={Link2} label="Old sheet's web app URL" hideLabel value={oldUrl} onChange={onOldUrl} placeholder="https://script.google.com/macros/s/…/exec" />
              <Button size="sm" icon={busy === "old" ? Loader2 : undefined} disabled={!normalizeScriptUrl(oldUrl) || busy !== null} onClick={onImportOld}>Bring it in</Button>
              {oldDone && <p className="ip-wl-okline" role="status"><Check aria-hidden /> {oldDone}</p>}
            </details>
          </div>
          <figure className="ip-su-visual" key={at} aria-label={`What ${step.title.toLowerCase()} looks like`}>
            {step.visual}
          </figure>
        </section>
      </div>
    </main>
  );
}
