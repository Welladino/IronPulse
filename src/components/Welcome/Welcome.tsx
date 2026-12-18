/* Shown until the user signs in through their own IronPulse sheet: the landing page (./Landing.tsx),
 * then the one-time setup and sign-in (./Setup.tsx). Styles: ./Welcome.css */
import { ReactNode, Suspense, lazy, useEffect, useState } from "react";
import scriptCode from "../../../apps-script/Code.gs?raw";
import { PingReply, getScriptUrl, normalizeScriptUrl, pingScript, setScriptUrl, signIn } from "../../lib/bridge";
import { readOldSheet } from "../../lib/sync";
import { UserProfile } from "../../types";
import { GuideNavProvider, GuideTarget, Spinner } from "../ui";
import { Landing, LandingNav } from "./Landing";
import { SetupPage } from "./Setup";

// The public Guide loads only when opened.
const TrainingGuideTab = lazy(() => import("../TrainingGuideTab"));
// The blog too.
const BlogPage = lazy(() => import("../Blog/BlogPage"));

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

  // Google takes a second or two to open the script (it may be starting up), so show that something is happening.
  const [signingIn, setSigningIn] = useState(false);
  useEffect(() => {
    // Coming back with the browser's Back button restores this page as it was: hide the wait screen again.
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setSigningIn(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  const doSignIn = () => {
    try {
      signIn(normalizeScriptUrl(url) ?? undefined);
      setSigningIn(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Add your script's address first.");
    }
  };
  const withWait = (page: ReactNode) => <>{page}{signingIn && <SignInWait />}</>;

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
    return withWait(<Landing returning={!!saved} sessionEnded={sessionEnded} onDemo={onDemo} onSetup={openSetup} onSignIn={signInOrSetup} onBlog={openBlog} scrollTo={scrollTo} />);
  }

  // Section links on the Guide and Blog pages go back to the landing page at that section.
  const toHome = (id: string) => { setScrollTo(id === "top" ? null : id); setView("home"); if (id === "top") window.scrollTo({ top: 0 }); };

  if (view === "blog") {
    return withWait(
      <div className="ip-lp">
        {/* A plain page for reading: no dot field or glow behind the posts. */}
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
    return withWait(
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

  return withWait(
    <SetupPage
      url={url} onUrl={(v) => { setUrl(v); setCheck(null); }} check={check} busy={busy} error={error} copied={copied}
      oldUrl={oldUrl} onOldUrl={setOldUrl} oldDone={oldDone} hasSaved={!!getScriptUrl()}
      onConnect={connect} onSignIn={doSignIn} onCopyScript={copyScript} onImportOld={importOld}
      onBack={() => { setView("home"); window.scrollTo({ top: 0 }); }}
    />
  );
}

/** Full-screen wait while the browser goes to the user's script to sign in. */
export function SignInWait() {
  return (
    <div className="ip-signwait" role="status" aria-live="polite">
      <div className="ip-signwait-card">
        <Spinner size="lg" />
        <b>Opening your script…</b>
        <span>Google can take a few seconds to start it.</span>
      </div>
    </div>
  );
}
