/* The landing page: what IronPulse is, a look at the app, where data lives, and the way in
 * (demo, setup or sign-in). Mockup: docs/planning/research/mockups/2026-12-12_landing-page-v2.html
 * Styles: ./Landing.css */
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";

/** The public repo. Private until it is opened up; the links go live with it. */
export const REPO_URL = "https://github.com/Welladino/IronPulse";
import { ArrowRight, CalendarDays, Check, Dumbbell, Github, LineChart, LogIn, MessageSquare, Monitor, Play, Send, Sheet, Sparkles } from "lucide-react";
import { Callout, ThemeToggle, Tip } from "../ui";
import { TEMPLATE_SHEET_COPY_URL } from "../../config";
import { DotField } from "./DotField";
import { DEMO_CHAT } from "../../demo/coach";

type Pane = "workout" | "plan" | "progress" | "coach";

const PANES: { id: Pane; label: string; icon: LucideIcon; title: string; line: string }[] = [
  { id: "workout", label: "Workout", icon: Dumbbell, title: "Workout · Week 7 of 12", line: "Today's session from your plan. Log a set and the rest timer starts." },
  { id: "plan", label: "Plan", icon: CalendarDays, title: "Plan · 12 weeks", line: "Twelve weeks in phases, each with its own split and days." },
  { id: "progress", label: "Progress", icon: LineChart, title: "Progress", line: "Weekly volume, sessions done and best lifts, plus recovery from your watch." },
  { id: "coach", label: "Coach", icon: MessageSquare, title: "Coach", line: "Chat with a coach that knows your plan, your history and your injuries." },
];

const PILLARS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: CalendarDays, title: "Plan", text: "A 12-week block in phases, built around your goals, days and equipment." },
  { icon: Dumbbell, title: "Train", text: "Every session set by set, with rest timers, form demos and quick swaps." },
  { icon: MessageSquare, title: "Coach", text: "An AI coach that knows your plan, history and injuries, and adjusts with you." },
  { icon: LineChart, title: "Progress", text: "Volume, best lifts and consistency, plus sleep and recovery from your Apple Watch." },
];

const STEPS = [
  ["Make your sheet", "Copy the IronPulse sheet to your Drive."],
  ["Add your Gemini key", "A free key from Google AI Studio."],
  ["Deploy the script", "Two clicks in the script editor."],
  ["Connect it", "Paste its address. We check it works."],
  ["Sign in", "Google confirms it's you."],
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
          <p className="ip-lp-lede">IronPulse builds your 12-week training plan, runs every session with you, and saves it all to a Google Sheet only you own.</p>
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
                <a className="ip-btn ip-btn-lg ip-lp-glass" href={TEMPLATE_SHEET_COPY_URL} target="_blank" rel="noreferrer noopener" onClick={onSetup}><Sheet className="ip-icon" aria-hidden />Copy the sheet</a>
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
              New? Copy the sheet first. Already set up? Sign in.{" "}
              <Tip label="What's the difference?">
                <span className="ip-lp-tiprow"><b>Copy the sheet</b>First time only. Puts your own IronPulse sheet in your Google Drive, then walks you through setup. Everything you log is saved there.</span>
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
            <div className="ip-lp-tabs-in ip-lp-glass" role="tablist" aria-label="Parts of the app">
              {PANES.map((p) => (
                <button key={p.id} type="button" role="tab" className="ip-lp-tab" aria-selected={pane === p.id} onClick={() => setPane(p.id)}>
                  <p.icon className="ip-icon ip-icon-sm" aria-hidden />{p.label}
                </button>
              ))}
            </div>
          </div>
          <p className="ip-lp-tabline">{current.line}</p>

          <div className="ip-lp-win ip-lp-glass" role="tabpanel" aria-label={current.label}>
            <div className="ip-lp-winbar" aria-hidden><i /><i /><i /><span>{current.title}</span></div>
            <div className="ip-lp-winbody">
              <div className="ip-lp-pane" key={pane}>
                {pane === "workout" && <WorkoutPane />}
                {pane === "plan" && <PlanPane />}
                {pane === "progress" && <ProgressPane />}
                {pane === "coach" && <CoachPane />}
              </div>
            </div>
          </div>
          <div className="ip-lp-under">
            <button type="button" className="ip-btn ip-btn-primary" onClick={onDemo}><Play className="ip-icon" aria-hidden />Open the full demo</button>
            <p>Sample data. Nothing is saved, and AI answers are pre-written examples.</p>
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
            <div className="ip-lp-node ip-lp-glass ip-lp-mine"><span className="ip-lp-ic"><Sheet aria-hidden /></span><h3>Your Google Sheet</h3><p>Holds your data and your Gemini key. Only you can sign in.</p></div>
            <ArrowRight className="ip-lp-arrow" aria-hidden />
            <div className="ip-lp-node ip-lp-glass"><span className="ip-lp-ic"><Sparkles aria-hidden /></span><h3>Gemini</h3><p>Called by your script, with your own free key.</p></div>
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
            <p>Once only. After that, you just sign in.</p>
          </div>
          <ol className="ip-lp-steps">
            {STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
          </ol>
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
        <footer className="ip-lp-foot"><span>IronPulse · made by Welladino · <a href={REPO_URL} target="_blank" rel="noreferrer noopener">GitHub</a></span><span>Not medical advice. Train within your limits.</span></footer>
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

/* ---------- The app window's panes: still pictures of the app with sample numbers ---------- */

function Lift({ name, sub, tag, on }: { name: string; sub: string; tag: string; on?: boolean }) {
  return (
    <div className={`ip-lp-ex${on ? " is-on" : ""}`}>
      <span className="ip-lp-thumb"><Dumbbell aria-hidden /></span>
      <div><b>{name}</b><small>{sub}</small></div>
      <span className={`ip-tag${on ? " ip-tag-volt" : ""}`}>{tag}</span>
    </div>
  );
}

function WorkoutPane() {
  return (
    <div className="ip-lp-two">
      <div className="ip-lp-list">
        <div className="ip-lp-row">
          <div><div className="ip-lp-small">Monday · Volume phase</div><div className="ip-lp-day">Push A</div></div>
          <span className="ip-tag ip-tag-ready"><span className="ip-tag-dot" />Ready</span>
        </div>
        <Lift on name="Barbell Bench Press" sub="4 × 6–8 · rest 2:00" tag="Set 3" />
        <div className="ip-lp-sets">
          {["72.5 kg × 8", "72.5 kg × 7", "72.5 kg × —", "72.5 kg × —"].map((s, i) => (
            <div key={i} className={`ip-lp-set${i < 2 ? " is-done" : ""}`}><span>Set {i + 1}</span>{s}</div>
          ))}
        </div>
        <Lift name="Incline Dumbbell Press" sub="3 × 8–10" tag="Next" />
        <Lift name="Side Lateral Raise" sub="3 × 12–15" tag="Swap" />
      </div>
      <div className="ip-lp-side">
        <div className="ip-lp-tile"><span className="ip-lp-small">Rest</span><span className="ip-lp-big">1:24</span><p>Next: set 3 of 4</p></div>
        <div className="ip-lp-tile"><span className="ip-lp-small">AI coach</span><p>Knee still sore? On Friday I'd swap Barbell Squat for Box Squat and keep the same sets.</p></div>
        <div className="ip-lp-tile"><span className="ip-lp-small">Apple Watch</span><p>Slept 7 h 10 m · resting heart rate normal</p></div>
      </div>
    </div>
  );
}

const WEEKS = ["a", "a", "a", "b", "b", "b", "b now", "c", "c", "c", "", ""];

function PlanPane() {
  return (
    <>
      <div className="ip-lp-row">
        <div><div className="ip-lp-small">12-week block</div><div className="ip-lp-day">Strength base</div></div>
        <span className="ip-tag ip-tag-volt">Week 7</span>
      </div>
      <div className="ip-lp-weeks">{WEEKS.map((c, i) => <i key={i} className={c} />)}</div>
      <div className="ip-lp-legend">
        <span><i className="a" />Foundation</span>
        <span><i className="b" />Volume</span>
        <span><i className="c" />Peak</span>
        <span><i />Deload</span>
      </div>
      <div className="ip-lp-grid4">
        {[["Mon", "Push A", "Bench, incline press, raises, pushdowns"], ["Wed", "Pull A", "Pulldowns, rows, face pulls, curls"], ["Fri", "Legs", "Squat, RDL, leg press, leg curls"], ["Note", "Left knee", "Mild · the coach plans around it"]].map(([d, n, t]) => (
          <div key={d} className="ip-lp-tile"><span className="ip-lp-small">{d}</span><b>{n}</b><p>{t}</p></div>
        ))}
      </div>
    </>
  );
}

function ProgressPane() {
  return (
    <>
      <div className="ip-lp-grid4">
        {[["Last week", "19,276", "kg lifted"], ["Sessions", "17/18", "in the last 6 weeks"], ["Best lift", "70 kg", "Bench Press × 8"], ["HRV", "52", "ms · from your watch"]].map(([k, n, t]) => (
          <div key={k} className="ip-lp-tile"><span className="ip-lp-small">{k}</span><span className="ip-lp-num">{n}</span><p>{t}</p></div>
        ))}
      </div>
      <div className="ip-lp-tile">
        <div className="ip-lp-row"><span className="ip-lp-small">Weekly volume</span><span className="ip-tag">Last 6 weeks</span></div>
        <div className="ip-lp-bars">{[89, 87, 92, 70, 100, 100].map((h, i) => <i key={i} className={i < 3 ? "is-old" : ""} style={{ height: `${h}%` }} />)}</div>
      </div>
    </>
  );
}

function CoachPane() {
  return (
    <div className="ip-lp-chat">
      <div className="ip-lp-msg is-me">{DEMO_CHAT[0]}</div>
      <div className="ip-lp-msg">{DEMO_CHAT[1]}</div>
      <div className="ip-lp-input" aria-hidden><span>Ask your coach…</span><span className="ip-lp-sp" /><span className="ip-btn ip-btn-primary ip-btn-sm ip-iconbtn"><Send className="ip-icon ip-icon-sm" /></span></div>
    </div>
  );
}
