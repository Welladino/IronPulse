/* The landing page: what IronPulse is, a look at the app (real components with demo data, ./LandingPanes.tsx),
 * where data lives, setup, the way in (demo, setup or sign-in) and an FAQ. Styles: ./Landing.css */
import React, { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";

/** The public repo. Private until it is opened up; the links go live with it. */
const REPO_URL = "https://github.com/Welladino/IronPulse";
import { ArrowRight, CalendarDays, Check, Clock, Dumbbell, Github, KeyRound, LineChart, LogIn, MessageSquare, Monitor, Play, Send, Sheet, Sparkles, UserRound } from "lucide-react";
import { Callout, ThemeToggle, Tip } from "../../components/ui";
import { TEMPLATE_SHEET_COPY_URL } from "../../app/config";
import { DotField } from "./DotField";
import { DEMO_CHAT } from "../../demo/coach";
import { PlanPane, ProgressPane, WorkoutPane, useDemoAthlete } from "./LandingPanes";

type Pane = "workout" | "plan" | "progress" | "coach";

const PANES: { id: Pane; label: string; icon: LucideIcon; title: string }[] = [
  { id: "workout", label: "Workout", icon: Dumbbell, title: "Workout" },
  { id: "plan", label: "Plan", icon: CalendarDays, title: "Plan" },
  { id: "progress", label: "Progress", icon: LineChart, title: "Progress" },
  { id: "coach", label: "Coach", icon: MessageSquare, title: "Coach" },
];

const PILLARS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: CalendarDays, title: "Plan", text: "A 12-week block in phases, built around your goals, days and equipment. When it ends, the next one is built from how this one went." },
  { icon: Dumbbell, title: "Train", text: "Every session set by set, with rest timers, form demos and quick swaps." },
  { icon: MessageSquare, title: "Coach", text: "An AI coach that knows your plan, history and injuries, and adjusts with you." },
  { icon: LineChart, title: "Progress", text: "Volume, best lifts and a year of training days, plus sleep and recovery from your Apple Watch." },
];

/** The five setup steps. The setup page (Welcome.tsx) has the full detail and links. */
const STEPS: [string, string][] = [
  ["Make your sheet", "Copy the IronPulse sheet to your Google Drive."],
  ["Add your AI key", "Get a free key from Google AI Studio, or use OpenRouter credits, and paste it into the sheet's script."],
  ["Deploy the script", "Publish it as a web app, so IronPulse can reach it."],
  ["Connect it", "Paste its address on the setup page and press Check."],
  ["Sign in", "With the Google account that owns the sheet."],
];

/** What you need before starting. */
const NEEDS: { icon: LucideIcon; text: string }[] = [
  { icon: UserRound, text: "A Gmail account" },
  { icon: Monitor, text: "A computer" },
  { icon: KeyRound, text: "No card needed" },
  { icon: Clock, text: "About 10 minutes" },
];

/** Questions people ask, setup snags first. */
const FAQ: [string, React.ReactNode][] = [
  ["Is it really free?", <>Yes. The app is free, the sheet lives in your own Google Drive, and you bring your own AI key: a Google AI Studio key on a project without billing is free and can't cost you money. OpenRouter works too if you'd rather use credits.</>],
  ["Can I use it on my phone?", <>Yes, the app works in your phone's browser. Do the setup on a computer, though: Google's script editor is hard to use on a small screen.</>],
  ["Google says the app isn't verified", <>That's your own script, not someone else's app. Choose <b>Advanced</b>, then <b>Go to IronPulse</b>, then <b>Allow</b>. Google shows this for every personal script.</>],
  ["Sign-in says the sheet is set up for another account", <>Your browser is signed in to more than one Google account, and Google picked the wrong one. Open a private window (or a browser profile) signed in to <b>only</b> the account that owns the sheet, and sign in there.</>],
  ["Is \"Who has access: Anyone\" safe?", <>Yes. It only lets the IronPulse website reach your script. Every request still needs your sign-in, and the script only lets in the account that owns the sheet. Each sign-in is listed on the sheet's <b>Access</b> tab.</>],
  ["Can I use OpenRouter instead of Google AI Studio?", <>Yes. Add <code>OPENROUTER_API_KEY</code> to your script properties, and optionally <code>OPENROUTER_MODEL</code> (it defaults to <code>google/gemini-3.8-flash</code>). When it's set, the script uses OpenRouter instead of Google. With both keys set, pick which one to use in Settings → AI provider. You'll need the latest script: copy it again and redeploy.</>],
  ["The AI says there's no AI key", <>Check the script property is named exactly <code>GEMINI_API_KEY</code> (or <code>OPENROUTER_API_KEY</code>), with no spaces, and the key is pasted in full. Press <b>Check</b> on the setup page again: it says whether the key is found.</>],
  ["I can't find the Web app URL", <>In the script editor, choose <b>Deploy → Manage deployments</b>. The URL ends in <code>/exec</code>. Copy that whole line.</>],
  ["I changed or updated the script", <>Choose <b>Deploy → Manage deployments</b>, edit the web app, set the version to <b>New version</b> and deploy. The URL stays the same, so there's nothing to change in IronPulse.</>],
];

export function Landing({
  returning,
  sessionEnded,
  onDemo,
  onSetup,
  onSignIn,
  onBlog,
  scrollTo,
}: {
  /** This device has connected a sheet before, so signing in comes first. */
  returning: boolean;
  sessionEnded?: boolean;
  onDemo: () => void;
  onSetup: () => void;
  onSignIn: () => void;
  /** Open the blog. */
  onBlog: () => void;
  /** Section to scroll to on arrival (from the Guide page's nav). */
  scrollTo?: string | null;
}) {
  const [pane, setPane] = useState<Pane>("workout");
  const athlete = useDemoAthlete();
  const current = PANES.find((p) => p.id === pane)!;
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  useEffect(() => {
    if (scrollTo) document.getElementById(scrollTo)?.scrollIntoView();
  }, [scrollTo]);

  return (
    <div className="ip-lp">
      <div className="ip-lp-glow" aria-hidden />
      <DotField />

      <LandingNav returning={returning} onLink={(id) => (id === "top" ? window.scrollTo({ top: 0, behavior: "smooth" }) : go(id))} onBlog={onBlog} onDemo={onDemo} onSignIn={onSignIn} />

      <header className="ip-lp-hero" data-pattern="spiral">
        <div className="ip-lp-hero-in">
          <span className="ip-lp-pill ip-lp-glass"><b>Free</b>Your plan, your log, your AI coach</span>
          <h1 className="ip-lp-h1">Train with a plan.<br /><span>Keep every rep.</span></h1>
          <p className="ip-lp-lede">IronPulse builds your recurring 12-week training plan, runs every session with you, and saves it all to a Google Sheet only you own.</p>
          {sessionEnded && <div className="ip-lp-banner"><Callout tone="caution">Your session ended after 12 hours. Sign in again to carry on.</Callout></div>}
          <div className="ip-lp-ctas">
            {returning ? (
              <>
                <button type="button" className="ip-btn ip-btn-primary ip-btn-lg" onClick={onSignIn}><LogIn className="ip-icon" aria-hidden />Sign in</button>
                <button type="button" className="ip-btn ip-btn-lg ip-lp-glass" onClick={onDemo}>Try the demo</button>
              </>
            ) : TEMPLATE_SHEET_COPY_URL ? (
              <>
                <button type="button" className="ip-btn ip-btn-primary ip-btn-lg" onClick={onDemo}><Play className="ip-icon" aria-hidden />Try the demo</button>
                {/* Opens the copy in a new tab and moves this tab on to the setup steps. */}
                <a className="ip-btn ip-btn-lg ip-lp-glass" href={TEMPLATE_SHEET_COPY_URL} target="_blank" rel="noreferrer noopener" onClick={onSetup}><Sheet className="ip-icon" aria-hidden />Set up</a>
                <button type="button" className="ip-btn ip-btn-lg ip-lp-glass" onClick={onSignIn}><LogIn className="ip-icon" aria-hidden />Sign in</button>
              </>
            ) : (
              <>
                <button type="button" className="ip-btn ip-btn-primary ip-btn-lg" onClick={onDemo}><Play className="ip-icon" aria-hidden />Try the demo</button>
                <button type="button" className="ip-btn ip-btn-lg ip-lp-glass" onClick={onSetup}>Set up your own</button>
              </>
            )}
          </div>
          {returning ? (
            <p className="ip-lp-fine">Use a browser window signed into only the Google account that owns your sheet. <button type="button" onClick={onSetup}>Setup and help</button></p>
          ) : TEMPLATE_SHEET_COPY_URL ? (
            <p className="ip-lp-fine">
              New? Set up first. Already set up? Sign in.{" "}
              <Tip label="What's the difference?">
                <span className="ip-lp-tiprow"><b>Set up</b>First time only. Copies your own IronPulse sheet into your Google Drive, then walks you through the rest. Everything you log is saved there.</span>
                <span className="ip-lp-tiprow"><b>Sign in</b>Every time after. Opens the sheet you set up, with the Google account that owns it.</span>
                <span className="ip-lp-tiprow"><b>Try the demo</b>Look around with sample data. Nothing is saved.</span>
              </Tip>
            </p>
          ) : (
            <p className="ip-lp-fine">No account needed for the demo. Already set up? <button type="button" onClick={onSignIn}>Sign in</button></p>
          )}
          <div className="ip-lp-cue" aria-hidden>Scroll<i /></div>
        </div>
      </header>

      <section className="ip-lp-sec ip-lp-sec-tight" id="lp-product" data-pattern="waves">
        <div className="ip-lp-in">
          <div className="ip-lp-tabs">
            <div className="ip-lp-tabs-in ip-lp-glass">
              <div className="ip-lp-tablist" role="tablist" aria-label="Parts of the app">
                {PANES.map((p) => (
                  <button key={p.id} type="button" role="tab" className="ip-lp-tab" aria-selected={pane === p.id} onClick={() => setPane(p.id)}>
                    <p.icon className="ip-icon ip-icon-sm" aria-hidden />{p.label}
                  </button>
                ))}
              </div>
              <button type="button" className="ip-lp-tab ip-lp-tab-demo" onClick={onDemo} title="Sample data. Nothing is saved, and AI answers are pre-written examples.">
                <Play className="ip-icon ip-icon-sm" aria-hidden />Open demo
              </button>
            </div>
          </div>

          <div className="ip-lp-win ip-lp-glass" role="tabpanel" aria-label={current.label}>
            <div className="ip-lp-winbar" aria-hidden><i /><i /><i /><span>{current.title}</span></div>
            <div className="ip-lp-winbody">
              <div className="ip-lp-pane" key={pane}>
                {pane === "workout" && <div className="ip-lp-app"><WorkoutPane athlete={athlete} /></div>}
                {pane === "plan" && <div className="ip-lp-app"><PlanPane athlete={athlete} onDemo={onDemo} /></div>}
                {pane === "progress" && <div className="ip-lp-app"><ProgressPane athlete={athlete} /></div>}
                {pane === "coach" && <CoachPane />}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ip-lp-sec" id="lp-what" data-pattern="ripple">
        <div className="ip-lp-in">
          <div className="ip-lp-head">
            <span className="ip-lp-k">What it does</span>
            <h2 className="ip-lp-h2">From plan to progress</h2>
            <p>Most apps log your sets or hand you a plan. IronPulse does both, so what you log shapes what comes next.</p>
          </div>
          <div className="ip-lp-cards">
            {PILLARS.map((p) => (
              <article key={p.title} className="ip-lp-card ip-lp-glass">
                <span className="ip-lp-ic"><p.icon aria-hidden /></span>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ip-lp-sec" id="lp-data" data-pattern="cross">
        <div className="ip-lp-in">
          <div className="ip-lp-head">
            <span className="ip-lp-k">Your data</span>
            <h2 className="ip-lp-h2">Yours, in a sheet you own</h2>
            <p>No IronPulse database, no accounts. The website is just the app.</p>
          </div>
          <div className="ip-lp-flow">
            <div className="ip-lp-node ip-lp-glass"><span className="ip-lp-ic"><Monitor aria-hidden /></span><h3>This website</h3><p>Shows the app. Stores nothing and never sees your key.</p></div>
            <ArrowRight className="ip-lp-arrow" aria-hidden />
            <div className="ip-lp-node ip-lp-glass ip-lp-mine"><span className="ip-lp-ic"><Sheet aria-hidden /></span><h3>Your Google Sheet</h3><p>Holds your data and your AI key. Only you can sign in.</p></div>
            <ArrowRight className="ip-lp-arrow" aria-hidden />
            <div className="ip-lp-node ip-lp-glass"><span className="ip-lp-ic"><Sparkles aria-hidden /></span><h3>Your AI</h3><p>Google AI Studio or OpenRouter, called by your script with your own key.</p></div>
          </div>
          <div className="ip-lp-facts">
            {["Every set is a row you can read", "An Access tab lists every sign-in", "Apple Watch data stays on your device"].map((f) => (
              <span key={f} className="ip-lp-glass"><Check aria-hidden />{f}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="ip-lp-sec" id="lp-setup" data-pattern="spiral">
        <div className="ip-lp-in">
          <div className="ip-lp-head">
            <span className="ip-lp-k">Setup</span>
            <h2 className="ip-lp-h2">Ready in about 10 minutes</h2>
            <p>Once only. After that, you just sign in. The setup page walks you through each step.</p>
          </div>
          <ul className="ip-lp-need" aria-label="What you need">
            {NEEDS.map((n) => <li key={n.text} className="ip-lp-glass"><n.icon aria-hidden />{n.text}</li>)}
          </ul>
          <ol className="ip-lp-steps">
            {STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
          </ol>
          <div className="ip-lp-under ip-lp-setup-under">
            <button type="button" className="ip-btn ip-btn-primary" onClick={returning ? onSignIn : onSetup}>{returning ? <><LogIn className="ip-icon" aria-hidden />Sign in</> : <>Start setup<ArrowRight className="ip-icon" aria-hidden /></>}</button>
            <p>Stuck? See the <button type="button" className="ip-lp-link" onClick={() => go("lp-faq")}>FAQ</button> at the bottom of the page.</p>
          </div>
        </div>
      </section>

      <section className="ip-lp-in ip-lp-endwrap" data-pattern="spiral">
        <div className="ip-lp-end ip-lp-glass">
          <span className="ip-lp-k">Start today</span>
          <h2 className="ip-lp-h2">Start your 12 weeks</h2>
          <p>Try it with sample data, or set up your own in about 10 minutes.</p>
          <div className="ip-lp-ctas">
            <button type="button" className="ip-btn ip-btn-primary ip-btn-lg" onClick={onDemo}>Try the demo</button>
            <button type="button" className="ip-btn ip-btn-lg" onClick={returning ? onSignIn : onSetup}>{returning ? "Sign in" : "Start setup"}</button>
          </div>
        </div>
        <div className="ip-lp-faq" id="lp-faq">
          <div className="ip-lp-head">
            <span className="ip-lp-k">FAQ</span>
            <h2 className="ip-lp-h2">Questions</h2>
            <p>Including the places setup usually gets stuck.</p>
          </div>
          <div className="ip-lp-help">
            {FAQ.map(([q, a]) => (
              <details key={q} className="ip-lp-glass">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
        <footer className="ip-lp-foot"><span>IronPulse · made by Welladino · <a href={REPO_URL} target="_blank" rel="noreferrer noopener">GitHub</a> · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></span><span>Not medical advice. Train within your limits.</span></footer>
      </section>
    </div>
  );
}

/** The top nav, a solid bar the page scrolls under: brand, GitHub and theme left, section links centred, sign-in and demo right. Shared with the Blog and Guide pages. */
export function LandingNav({ returning, onLink, onBlog, onDemo, onSignIn, active }: {
  returning: boolean;
  onLink: (id: string) => void;
  onBlog: () => void;
  onDemo: () => void;
  onSignIn: () => void;
  active?: "blog";
}) {
  return (
    <nav className="ip-lp-nav">
      <div className="ip-lp-navpill">
        {/* Desktop: GitHub and the theme toggle sit beside the title. Phones: the toggle moves right, GitHub is in the footer. */}
        <div className="ip-lp-left">
          <button type="button" className="ip-lp-brand" onClick={() => onLink("top")} aria-label="IronPulse, back to the top">
            <span className="ip-lp-logo"><Dumbbell aria-hidden /></span><span className="ip-lp-word">IronPulse</span>
          </button>
          <a className="ip-btn ip-iconbtn ip-btn-sm ip-lp-gh" href={REPO_URL} target="_blank" rel="noreferrer noopener" aria-label="IronPulse on GitHub" title="IronPulse on GitHub"><Github aria-hidden /></a>
          <span className="ip-lp-theme-l"><ThemeToggle compact /></span>
        </div>
        <div className="ip-lp-links">
          <button type="button" onClick={() => onLink("lp-product")}>Demo</button>
          <button type="button" onClick={() => onLink("lp-what")}>What it does</button>
          <button type="button" onClick={() => onLink("lp-data")}>Your data</button>
          <button type="button" onClick={() => onLink("lp-setup")}>Setup</button>
          <button type="button" onClick={() => onLink("lp-faq")}>FAQ</button>
          <button type="button" className={active === "blog" ? "ip-lp-gl is-on" : "ip-lp-gl"} aria-current={active === "blog" ? "page" : undefined} onClick={onBlog}>Blog</button>
        </div>
        <div className="ip-lp-actions">
          <span className="ip-lp-theme-r"><ThemeToggle compact /></span>
          {returning ? (
            <>
              <button type="button" className="ip-btn ip-btn-ghost ip-btn-sm ip-lp-hide-sm" onClick={onDemo}>Try the demo</button>
              <button type="button" className="ip-btn ip-btn-primary ip-btn-sm" onClick={onSignIn}>Sign in</button>
            </>
          ) : (
            <>
              <button type="button" className="ip-btn ip-btn-ghost ip-btn-sm ip-lp-hide-sm" onClick={onSignIn}>Sign in</button>
              <button type="button" className="ip-btn ip-btn-primary ip-btn-sm" onClick={onDemo}>Try the demo</button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

/* ---------- The Coach pane: a still picture of the chat (the others are the real app, in ./LandingPanes.tsx) ---------- */

function CoachPane() {
  return (
    <div className="ip-lp-chat">
      <div className="ip-lp-msg is-me">{DEMO_CHAT[0]}</div>
      <div className="ip-lp-msg">{DEMO_CHAT[1]}</div>
      <div className="ip-lp-input" aria-hidden><span>Ask your coach…</span><span className="ip-lp-sp" /><span className="ip-btn ip-btn-primary ip-btn-sm ip-iconbtn"><Send className="ip-icon ip-icon-sm" /></span></div>
    </div>
  );
}
