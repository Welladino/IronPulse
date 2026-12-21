/* Drawings of the Google screens met during setup, for ./Setup.tsx. They're simplified on purpose: just the
 * parts to find, with numbered markers that match the step's instructions. Drawn with HTML and tokens, not
 * screenshots, so they work in both themes and don't go out of date with every small change Google makes.
 * Styles: ./Welcome.css (.ip-mk-*). */
import type React from "react";
import { ChevronDown, Copy, KeyRound, Settings, TriangleAlert, UserRound } from "lucide-react";

/** A numbered marker; `n` matches the instruction with the same number. */
const Pin = ({ n }: { n: number }) => <i className="ip-su-pin ip-mk-pin" aria-hidden>{n}</i>;

/** A browser window with an address. */
function Win({ url, children, className }: { url: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`ip-mk-win${className ? ` ${className}` : ""}`}>
      <div className="ip-mk-bar" aria-hidden><i /><i /><i /><span>{url}</span></div>
      <div className="ip-mk-body">{children}</div>
    </div>
  );
}

/** Grey lines standing in for text we don't need to read. */
const Lines = ({ n = 3 }: { n?: number }) => <span className="ip-mk-lines" aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;

export function SheetVisual({ template }: { template: boolean }) {
  if (!template) {
    return (
      <Win url="docs.google.com/spreadsheets">
        <div className="ip-mk-menubar"><span>File</span><span>Edit</span><span>View</span><span className="is-hit">Extensions<Pin n={2} /></span><span>Help</span></div>
        <div className="ip-mk-menu" style={{ marginLeft: 150 }}><span>Add-ons</span><span>Macros</span><span className="is-hit">Apps Script</span></div>
        <div className="ip-mk-grid" aria-hidden />
      </Win>
    );
  }
  return (
    <Win url="docs.google.com/spreadsheets/…/copy">
      <div className="ip-mk-dim">
        <div className="ip-mk-dialog">
          <b>Copy document</b>
          <p>Would you like to make a copy of <b>IronPulse</b>?</p>
          <span className="ip-mk-field"><small>Name</small>Copy of IronPulse</span>
          <span className="ip-mk-check">Copy comments</span>
          <span className="ip-mk-check is-on">Share it with the same people</span>
          <div className="ip-mk-btns"><span className="ip-mk-btn is-main is-hit">Make a copy<Pin n={2} /></span></div>
        </div>
      </div>
    </Win>
  );
}

export function KeyVisual({ provider = "gemini" }: { provider?: "gemini" | "openrouter" }) {
  const or = provider === "openrouter";
  return (
    <>
      <Win url={or ? "openrouter.ai/settings/keys" : "aistudio.google.com/apikey"} className="is-small">
        <div className="ip-mk-row"><b className="ip-mk-h">{or ? "API Keys" : "API keys"}</b><span className="ip-mk-btn is-main is-hit"><KeyRound />{or ? "Create Key" : "Create API key"}<Pin n={1} /></span></div>
        <Lines n={2} />
      </Win>
      <Win url="script.google.com/…/settings">
        <div className="ip-mk-split">
          <div className="ip-mk-side" aria-hidden>
            <span />
            <span />
            <span className="is-hit"><Settings /><Pin n={2} /></span>
          </div>
          <div className="ip-mk-main">
            <b className="ip-mk-h">Project Settings</b>
            <Lines n={2} />
            <b className="ip-mk-h2">Script properties</b>
            <div className="ip-mk-props is-hit">
              <span><small>Property</small><code>{or ? "OPENROUTER_API_KEY" : "GEMINI_API_KEY"}</code></span>
              <span><small>Value</small><code>{or ? "sk-or-v1-••••••" : "AIza••••••••••"}</code></span>
              <Pin n={3} />
            </div>
            <div className="ip-mk-btns is-left"><span className="ip-mk-btn">Add script property</span><span className="ip-mk-btn is-main">Save script properties</span></div>
          </div>
        </div>
      </Win>
    </>
  );
}

export function DeployVisual() {
  return (
    <Win url="script.google.com/…/edit">
      <div className="ip-mk-row is-end"><span className="ip-mk-btn is-main is-hit">Deploy<ChevronDown /><Pin n={1} /></span></div>
      <div className="ip-mk-menu is-right"><span className="is-hit">New deployment</span><span>Manage deployments</span><span>Test deployments</span></div>
      <div className="ip-mk-dialog is-flat">
        <b>New deployment</b>
        <span className="ip-mk-field is-hit"><small>Select type</small><Settings />Web app<Pin n={2} /></span>
        <div className="ip-mk-hits">
          <span className="ip-mk-field"><small>Execute as</small>Me (you@gmail.com)<ChevronDown /></span>
          <span className="ip-mk-field"><small>Who has access</small>Anyone<ChevronDown /></span>
          <Pin n={3} />
        </div>
        <div className="ip-mk-btns"><span className="ip-mk-btn">Cancel</span><span className="ip-mk-btn is-main is-hit">Deploy</span></div>
      </div>
    </Win>
  );
}

export function UnverifiedVisual() {
  return (
    <Win url="accounts.google.com" className="is-small">
      <div className="ip-mk-warn">
        <TriangleAlert aria-hidden />
        <div>
          <b>Google hasn't verified this app</b>
          <Lines n={2} />
          <span className="ip-mk-linkrow"><span className="is-hit">Advanced<Pin n={4} /></span><span className="ip-mk-btn is-main">Back to safety</span></span>
          <span className="ip-mk-link is-hit">Go to IronPulse (unsafe)</span>
        </div>
      </div>
    </Win>
  );
}

export function ConnectVisual() {
  return (
    <>
      <Win url="script.google.com/…/edit">
        <div className="ip-mk-dialog is-flat">
          <b>New deployment</b>
          <p className="ip-mk-ok">Deployment successfully updated.</p>
          <span className="ip-mk-field"><small>Deployment ID</small><span className="ip-mk-mono">AKfycbx…</span></span>
          <span className="ip-mk-field is-hit"><small>Web app · URL</small><span className="ip-mk-mono">https://script.google.com/macros/s/AKfy…/exec</span><span className="ip-mk-copy"><Copy />Copy</span><Pin n={1} /></span>
          <div className="ip-mk-btns"><span className="ip-mk-btn is-main">Done</span></div>
        </div>
      </Win>
      <div className="ip-mk-arrow" aria-hidden>Paste it on the left<Pin n={2} /></div>
    </>
  );
}

export function SignInVisual() {
  return (
    <>
      <div className="ip-mk-note"><Pin n={1} />This application was created by another user, not by Google.</div>
      <Win url="accounts.google.com/…/chooser">
        <div className="ip-mk-chooser">
          <b className="ip-mk-h">Choose an account</b>
          <span className="ip-mk-sub">to continue to IronPulse</span>
          <span className="ip-mk-acct is-hit"><UserRound /><span><b>You</b><small>you@gmail.com · owns the sheet</small></span><Pin n={2} /></span>
          <span className="ip-mk-acct is-off"><UserRound /><span><b>Work account</b><small>you@work.com</small></span></span>
        </div>
      </Win>
    </>
  );
}
