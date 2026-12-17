/* Shown until the user signs in through their own IronPulse sheet: the landing page (./Landing.tsx),
 * then the one-time setup and sign-in. Styles: ./Welcome.css */
import { Suspense, lazy, useState } from "react";
import { ArrowLeft, Check, ClipboardCopy, ExternalLink, Link2, Loader2, LogIn } from "lucide-react";
import scriptCode from "../../../apps-script/Code.gs?raw";
import { GEMINI_KEY_URL, TEMPLATE_SHEET_COPY_URL } from "../../config";
import { BRIDGE_VERSION, PingReply, getScriptUrl, normalizeScriptUrl, pingScript, setScriptUrl, signIn } from "../../lib/bridge";
import { readOldSheet } from "../../lib/sync";
import { UserProfile } from "../../types";
import { Button, Tag, TextField } from "../ui";
import { GuideNavProvider, GuideTarget } from "../ui";
import { DotField } from "./DotField";
import { Landing, LandingNav } from "./Landing";

// The public Guide loads only when opened.
const TrainingGuideTab = lazy(() => import("../TrainingGuideTab"));
// The blog too.
const BlogPage = lazy(() => import("../Blog/BlogPage"));


/** The tabs the IronPulse sheet keeps (apps-script/Code.gs). */
const SHEET_TABS = ["Profiles", "Workouts", "Sets", "Routine", "Injuries", "Chat", "Access"];
export function Welcome({
  oldSheetUrl,
  sessionEnded,
  onImportOld,
  onDemo,
  startAt = "home",
}: {
  /** The earlier URL-only sheet backup, if this device used one. */
  oldSheetUrl?: string;
  /** The 12-hour session ran out (or was refused) on this device. */
  sessionEnded?: boolean;
  onImportOld: (profiles: UserProfile[]) => void;
  /** Open the app with sample data, nothing saved. */
  onDemo: () => void;
  /** Open on the landing page, or straight on the setup steps (e.g. from the demo). */
  startAt?: "home" | "setup";
}) {
  const saved = getScriptUrl();
  const [view, setView] = useState<"home" | "setup" | "guide" | "blog">(startAt);
  const [blogSlug, setBlogSlug] = useState<string | null>(null);
  const [guideTarget, setGuideTarget] = useState<(GuideTarget & { at: number }) | null>(null);
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  const [url, setUrl] = useState(saved ?? "");
  const [check, setCheck] = useState<PingReply | null>(null);
  const [busy, setBusy] = useState<"check" | "old" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [oldUrl, setOldUrl] = useState(oldSheetUrl ?? "");
  const [oldDone, setOldDone] = useState<string | null>(null);

  const connect = async () => {
    const clean = normalizeScriptUrl(url);
    setError(null);
    setCheck(null);
    if (!clean) {
      setError("That doesn't look like a web app address. It starts with https://script.google.com/ and ends with /exec.");
      return;
    }
    setBusy("check");
    try {
      const r = await pingScript(clean);
      setScriptUrl(clean);
      setUrl(clean);
      setCheck(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't reach that address.");
    } finally {
      setBusy(null);
    }
  };

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Couldn't copy. Open apps-script/Code.gs in the project and copy it from there.");
    }
  };

  const importOld = async () => {
    setBusy("old");
    setError(null);
    try {
      const profiles = await readOldSheet(oldUrl.trim());
      if (!profiles.length) throw new Error("That old sheet has no saved profiles.");
      onImportOld(profiles);
      setOldDone(`Brought in ${profiles.length} profile${profiles.length > 1 ? "s" : ""}. They'll be saved to your new sheet when you sign in.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read the old sheet.");
    } finally {
      setBusy(null);
    }
  };

  const doSignIn = () => {
    try {
      signIn(normalizeScriptUrl(url) ?? undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Add your script's address first.");
    }
  };

  const openSetup = () => {
    setView("setup");
    window.scrollTo({ top: 0 });
  };

  const openGuide = () => {
    setView("guide");
    window.scrollTo({ top: 0 });
  };
  const openBlog = () => {
    setBlogSlug(null);
    setView("blog");
    window.scrollTo({ top: 0 });
  };
  const signInOrSetup = saved ? doSignIn : openSetup;

  if (view === "home") {
    return <Landing returning={!!saved} sessionEnded={sessionEnded} onDemo={onDemo} onSetup={openSetup} onSignIn={signInOrSetup} onBlog={openBlog} scrollTo={scrollTo} />;
  }

  // Section links on the Guide and Blog pages go back to the landing page at that section.
  const toHome = (id: string) => { setScrollTo(id === "top" ? null : id); setView("home"); if (id === "top") window.scrollTo({ top: 0 }); };

  if (view === "blog") {
    return (
      <div className="ip-lp">
        <div className="ip-lp-glow" aria-hidden />
        <DotField />
        <LandingNav returning={!!saved} onLink={toHome} onBlog={openBlog} onDemo={onDemo} onSignIn={signInOrSetup} active="blog" />
        {/* A glossary term in a post opens the Guide at that term. */}
        <GuideNavProvider value={(t) => { setGuideTarget({ ...t, at: Date.now() }); openGuide(); }}>
          <Suspense fallback={null}>
            <BlogPage slug={blogSlug} onOpen={setBlogSlug} onDemo={onDemo} />
          </Suspense>
        </GuideNavProvider>
      </div>
    );
  }

  // The Guide has no nav link; a glossary term's "Read in the Guide" in a blog post opens it.
  if (view === "guide") {
    return (
      <div className="ip-lp">
        <div className="ip-lp-glow" aria-hidden />
        <LandingNav returning={!!saved} onLink={toHome} onBlog={openBlog} onDemo={onDemo} onSignIn={signInOrSetup} />
        <main className="ip-lp-guide">
          <GuideNavProvider value={(t) => setGuideTarget({ ...t, at: Date.now() })}>
            <Suspense fallback={null}>
              <TrainingGuideTab target={guideTarget} onApp={onDemo} showInfo={false} />
            </Suspense>
          </GuideNavProvider>
        </main>
      </div>
    );
  }

  return (
    <main className="ip-wl">
      <div className="ip-wl-col">
        <button type="button" className="ip-wl-back" onClick={() => { setView("home"); window.scrollTo({ top: 0 }); }}><ArrowLeft aria-hidden /> Back</button>
        <h1 className="ip-wl-h1">Set up IronPulse</h1>
        <p className="ip-wl-lede">About 10 minutes, once. You'll make your own IronPulse sheet, give its script your Gemini key, and connect it here.</p>

        <ol className="ip-wl-steps">
          <li>
            <h2>Make your IronPulse sheet</h2>
            {TEMPLATE_SHEET_COPY_URL ? (
              <>
                <p>Make your own copy of the IronPulse sheet. It goes in your Google Drive, and the script comes with it.</p>
                <p>The copy starts empty. Its script adds these tabs the first time it runs:</p>
                <div className="ip-wl-tabs" aria-label="Tabs the script makes">{SHEET_TABS.map((t) => <span key={t}>{t}</span>)}</div>
                <a className="ip-btn ip-btn-primary" href={TEMPLATE_SHEET_COPY_URL} target="_blank" rel="noreferrer noopener"><ExternalLink className="ip-icon" aria-hidden />Make a copy</a>
                <p className="ip-wl-fine">Already copied it from the home page? Carry on with step 2.</p>
              </>
            ) : (
              <>
                <p>Create a blank Google Sheet at <a href="https://sheets.new" target="_blank" rel="noreferrer noopener">sheets.new</a>. Name it, e.g. "IronPulse".</p>
                <p>Open <b>Extensions → Apps Script</b>. Delete what's in <code>Code.gs</code>, paste the IronPulse script, and press <b>Save</b>.</p>
                <Button icon={copied ? Check : ClipboardCopy} onClick={copyScript}>{copied ? "Script copied" : "Copy the IronPulse script"}</Button>
              </>
            )}
          </li>
          <li>
            <h2>Add your Gemini key</h2>
            <p>Create a key at <a href={GEMINI_KEY_URL} target="_blank" rel="noreferrer noopener">Google AI Studio</a>. A key on a project without billing is free and can't cost you money.</p>
            <p>In the Apps Script editor, open <b>Project Settings</b> (the gear), scroll to <b>Script properties</b>, and add <code>GEMINI_API_KEY</code> with your key as the value.</p>
          </li>
          <li>
            <h2>Deploy the script</h2>
            <p>Choose <b>Deploy → New deployment</b>, pick <b>Web app</b>, set <b>Execute as: Me</b> and <b>Who has access: Anyone</b>, then <b>Deploy</b>.</p>
            <p>Google asks you to allow access. It may warn that the app isn't verified: that's your own script, so choose <b>Advanced → Go to IronPulse</b>. Copy the <b>Web app URL</b>.</p>
            <p className="ip-wl-fine">"Anyone" only lets the IronPulse website reach your script. Your data still needs your sign-in.</p>
          </li>
          <li>
            <h2>Connect it here</h2>
            <div className="ip-wl-row">
              <TextField icon={Link2} label="Web app URL" hideLabel value={url} onChange={(v) => { setUrl(v); setCheck(null); }} placeholder="https://script.google.com/macros/s/…/exec" />
              <Button icon={busy === "check" ? Loader2 : undefined} disabled={!url.trim() || busy !== null} onClick={connect}>Check</Button>
            </div>
            {check && (
              <div className="ip-wl-check" role="status">
                <Tag size="sm" tone="ready" dot>Connected</Tag>
                {check.hasKey ? <Tag size="sm" tone="ready" dot>Gemini key added</Tag> : <Tag size="sm" tone="tired" dot>No Gemini key yet</Tag>}
                {check.version < BRIDGE_VERSION && <Tag size="sm" tone="recover" dot>Script out of date: copy it again and redeploy</Tag>}
              </div>
            )}
          </li>
          <li>
            <h2>Sign in</h2>
            <p>This opens your sheet's sign-in page, then brings you back here. Google adds a note that the page was made by an Apps Script user: that's your script.</p>
            <p className="ip-wl-fine">Be signed in to Google in this browser with the account that owns the sheet. Signed in to several accounts? Use a private window or a browser profile with only that one, and paste your web app URL there.</p>
            <Button variant="primary" icon={LogIn} disabled={!check && !getScriptUrl()} onClick={doSignIn}>Sign in</Button>
          </li>
        </ol>

        <section className="ip-wl-old">
          <h2>Used IronPulse with a Google Sheet before?</h2>
          <p>Bring your profiles and history across from the old sheet. Paste the old script's web app URL. It's read, not changed.</p>
          <div className="ip-wl-row">
            <TextField icon={Link2} label="Old sheet's web app URL" hideLabel value={oldUrl} onChange={setOldUrl} placeholder="https://script.google.com/macros/s/…/exec" />
            <Button icon={busy === "old" ? Loader2 : undefined} disabled={!normalizeScriptUrl(oldUrl) || busy !== null} onClick={importOld}>Bring it in</Button>
          </div>
          {oldDone && <p className="ip-wl-okline" role="status"><Check aria-hidden /> {oldDone}</p>}
        </section>

        {error && <p className="ip-wl-err" role="alert">{error}</p>}
      </div>
    </main>
  );
}
