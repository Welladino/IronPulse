/* Shown until the user signs in through their own IronPulse sheet: the landing page (./Landing.tsx),
 * then the one-time setup and sign-in (./Setup.tsx). Styles: ./Welcome.css */
import { ReactNode, Suspense, lazy, useEffect, useState } from "react";
import scriptCode from "../../../apps-script/Code.gs?raw";
import { PingReply, clearScriptFromUrl, getScriptUrl, normalizeScriptUrl, pingScript, setScriptUrl, signIn } from "../../data/bridge";
import { Button, GuideNavProvider, GuideTarget, Modal, Spinner } from "../../components/ui";
import { GoogleSignInModal } from "../../components/GoogleSignIn/GoogleSignInModal";
import { Landing, LandingNav } from "./Landing";
import { SetupPage } from "./Setup";

// The public Guide loads only when opened.
const TrainingGuideTab = lazy(() => import("../guide/TrainingGuideTab"));
// The blog too.
const BlogPage = lazy(() => import("../guide/BlogPage"));

export function Welcome({
  sessionEnded,
  onDemo,
  startAt = "home",
  linkedScript,
}: {
  /** The 12-hour session ran out (or was refused) on this device. */
  sessionEnded?: boolean;
  /** Open the app with sample data, nothing saved. */
  onDemo: () => void;
  /** A script address from an "Open on your phone" link, to confirm before it's used. */
  linkedScript?: string | null;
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
  const [busy, setBusy] = useState<"check" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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



  // Google takes a second or two to open the script (it may be starting up), so show that something is happening.
  const [signingIn, setSigningIn] = useState(false);
  useEffect(() => {
    // Coming back with the browser's Back button restores this page as it was: hide the wait screen again.
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setSigningIn(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  // Sign in: Google's button first (it lets you pick the sheet's account), the script's own page as a fallback.
  // Open with the script to sign in to; { url: undefined } looks the sheet up from the Google account.
  const [signInFor, setSignInFor] = useState<{ url?: string } | null>(null);
  const oldSignIn = (to?: string) => {
    try {
      signIn(to);
      setSigningIn(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Add your script's address first.");
    }
  };
  const doSignIn = () => setSignInFor({ url: normalizeScriptUrl(url) ?? getScriptUrl() ?? undefined });
  // Opened from an "Open on your phone" link: confirm the script, then sign in with it.
  const [linked, setLinked] = useState(linkedScript ?? null);
  const acceptLinked = () => {
    if (!linked) return;
    setScriptUrl(linked);
    setUrl(linked);
    setLinked(null);
    clearScriptFromUrl();
    setSignInFor({ url: linked });
  };
  const declineLinked = () => { setLinked(null); clearScriptFromUrl(); };
  const linkedId = linked ? (/\/s\/([^/]+)\//.exec(linked)?.[1] ?? "") : "";
  const confirmLinked = (
    <Modal
      open={!!linked}
      onClose={declineLinked}
      eyebrow="Open on this device"
      title="Use this script?"
      footer={<>
        <Button variant="ghost" onClick={declineLinked}>Not mine</Button>
        <Button variant="primary" onClick={acceptLinked}>Use it and sign in</Button>
      </>}
    >
      <p className="ip-modal-lede">This link connects IronPulse on this device to a script. Only continue if you made the link yourself, in IronPulse Settings.</p>
      <p className="ip-wl-linked"><code>…/s/{linkedId.slice(0, 6)}…{linkedId.slice(-6)}/exec</code></p>
    </Modal>
  );
  const signInModal = (
    <GoogleSignInModal
      open={!!signInFor}
      url={signInFor?.url}
      onClose={() => setSignInFor(null)}
      onSignedIn={() => setSignInFor(null)}
      onOldWay={() => { const to = signInFor?.url; setSignInFor(null); oldSignIn(to); }}
      onSetup={() => { setSignInFor(null); openSetup(); }}
    />
  );
  const withWait = (page: ReactNode) => <>{page}{confirmLinked}{signInModal}{signingIn && <SignInWait />}</>;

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
  // Sign in works on a new browser too: Google finds the sheet linked to the account.
  const signInOrSetup = doSignIn;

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
      hasSaved={!!getScriptUrl()}
      onConnect={connect} onSignIn={doSignIn} onCopyScript={copyScript}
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
