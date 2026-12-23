/* The landing page: a plain hero whose headline ends with the two ways in (a turning dot curve behind it, ./HeroCurve.tsx), eight numbered sections that light up as
 * you scroll (each with a small drawn piece of the app), the FAQ, and a closing call. The first section, Learn, says
 * the other half of the idea: IronPulse explains every choice, so you learn how to train. Always in the Night colours
 * (Welcome.tsx sets them while the public pages are open). Styles: ./Landing.css */
import React, { useEffect, useRef } from "react";
import { Github } from "lucide-react";
import { Callout } from "../../components/ui";
import { TEMPLATE_SHEET_COPY_URL } from "../../app/config";
import { HeroCurve } from "./HeroCurve";

/** The public repo. */
const REPO_URL = "https://github.com/Welladino/IronPulse";

/** Questions people ask, setup snags first. */
const FAQ: [string, React.ReactNode][] = [
  ["Is it really free?", <>Yes. The app is free, the sheet lives in your own Google Drive, and you bring your own AI key. A Google AI Studio key on a project without billing is free and can't cost you money. OpenRouter works too if you'd rather use credits.</>],
  ["Can I use it on my phone?", <>Yes, the app works in your phone's browser. Do the setup on a computer, though, because Google's script editor is hard to use on a small screen.</>],
  ["Google says the app isn't verified", <>That's your own script, not someone else's app. Choose <b>Advanced</b>, then <b>Go to IronPulse</b>, then <b>Allow</b>. Google shows this for every personal script.</>],
  ["Sign-in says the sheet is set up for another account", <>Your browser is signed in to more than one Google account, and Google picked the wrong one. Open a private window (or a browser profile) signed in to <b>only</b> the account that owns the sheet, and sign in there.</>],
  ["Is \"Who has access: Anyone\" safe?", <>Yes. It only lets the IronPulse website reach your script. Every request still needs your sign-in, and the script only lets in the account that owns the sheet. Each sign-in is listed on the sheet's <b>Access</b> tab.</>],
  ["Can I use OpenRouter instead of Google AI Studio?", <>Yes. Add <code>OPENROUTER_API_KEY</code> to your script properties, and optionally <code>OPENROUTER_MODEL</code> (it defaults to <code>google/gemini-3.8-flash</code>). When it's set, the script uses OpenRouter instead of Google. With both keys set, pick which one to use in Settings → AI provider. You'll need the latest script, so copy it again from the setup page if yours is older.</>],
  ["The AI says there's no AI key", <>Check the script property is named exactly <code>GEMINI_API_KEY</code> (or <code>OPENROUTER_API_KEY</code>), with no spaces, and the key is pasted in full. Press <b>Check</b> on the setup page again to see whether the key is found.</>],
  ["I can't find the Web app URL", <>In the script editor, choose <b>Deploy → Manage deployments</b>. The URL ends in <code>/exec</code>. Copy that whole line.</>],
  ["I changed or updated the script", <>Choose <b>Deploy → Manage deployments</b>, edit the web app, set the version to <b>New version</b> and deploy. The URL stays the same, so there's nothing to change in IronPulse.</>],
];

type WayProps = { returning: boolean; onDemo: () => void; onSetup: () => void; onSignIn: () => void; large?: boolean };

/** The two ways in: try the demo, and set up (or sign in, on a device that has set up before). */
function Ways({ returning, onDemo, onSetup, onSignIn, large }: WayProps) {
  const cls = (tone: string) => `ip-lp-way ip-lp-way-${tone}${large ? " is-lg" : ""}`;
  return (
    <>
      <button type="button" className={cls("ink")} onClick={onDemo}>Try the demo</button>
      {returning ? (
        <button type="button" className={cls("volt")} onClick={onSignIn}>Sign in</button>
      ) : TEMPLATE_SHEET_COPY_URL ? (
        // Opens the sheet copy in a new tab and moves this tab on to the setup steps.
        <a className={cls("volt")} href={TEMPLATE_SHEET_COPY_URL} target="_blank" rel="noopener noreferrer" onClick={onSetup}>Set up your own</a>
      ) : (
        <button type="button" className={cls("volt")} onClick={onSetup}>Set up your own</button>
      )}
    </>
  );
}

export function Landing({
  returning,
  sessionEnded,
  onDemo,
  onSetup,
  onSignIn,
  onBlog,
}: {
  /** This device has connected a sheet before, so signing in comes first. */
  returning: boolean;
  sessionEnded?: boolean;
  onDemo: () => void;
  onSetup: () => void;
  onSignIn: () => void;
  onBlog: () => void;
}) {
  const page = useRef<HTMLDivElement>(null);

  // A section lights up once its top passes 60% down the screen, and stays lit.
  useEffect(() => {
    const secs = [...(page.current?.querySelectorAll<HTMLElement>(".ip-lp-st") ?? [])];
    const onScroll = () => {
      const line = window.innerHeight * 0.6;
      for (const s of secs) s.classList.toggle("is-lit", s.getBoundingClientRect().top < line);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  const ways = { returning, onDemo, onSetup, onSignIn };

  return (
    <div className="ip-lp" ref={page}>
      <LandingNav onHome={() => window.scrollTo({ top: 0, behavior: "smooth" })} onBlog={onBlog} onSignIn={onSignIn} />

      <header className="ip-lp-hero">
        <HeroCurve />
        <div className="ip-lp-hero-in">
          <h1 className="ip-lp-h1">
            A coach for <em>every</em> kind of training.{" "}
            <span className="ip-lp-inways"><Ways {...ways} /></span>
          </h1>
          <p className="ip-lp-lede">Lifting, cardio, mobility and stretching, planned together and run with you set by set. Every choice comes with a reason, so you learn how to train, not just what to do. Free, and saved to a sheet only you own.</p>
          {sessionEnded && <div className="ip-lp-banner"><Callout tone="caution">Your session ended after 12 hours. Sign in again to carry on.</Callout></div>}
        </div>
      </header>

      <Section n={1} kick="Learn" title="Know why, not just what." also={["Why this exercise, and why these numbers", "A glossary built into every page", "Form checks with your own AI"]}
        text="The AI builds your plan, and IronPulse explains every part of it. You see why each exercise is there, which muscles it works, by name, and why those sets, reps and rest. Ask the coach about anything in your plan, and tap any gym word to learn it.">
        <LearnPiece />
      </Section>
      <Section n={2} kick="Tracks" title="One week, everything in it." also={["Mobility every morning", "Zone 2 on rest days", "Stretching after lifting"]}
        text="Pick the tracks you want, from strength, cardio, mobility and stretching to a warm-up built for each day's lifts. Choose their days and IronPulse fits them around each other.">
        <WeekPiece />
      </Section>
      <Section n={3} kick="Plan" title="Twelve weeks that build, peak and ease off." also={["8 goals, from strength to rehab", "Full gym or just bands", "Rehab moves for sore joints"]}
        text="Tell it your goal, your gear, your level and anything that hurts. Each phase changes your sets and reps, then two lighter weeks let you recover before the next block.">
        <PlanPiece />
      </Section>
      <Section n={4} kick="Train" title="Run it set by set." also={["Swap a lift when the gym's busy", "Form demos", "Move a day you can't make"]}
        text="Open today's session and it walks you through it, with a target for every set and a timer for every rest. Every movement has its reasons one tap away.">
        <SetPiece />
      </Section>
      <Section n={5} kick="Recover" title="Know when to push, and when to wait."
        text="Before each session it shows how rested the muscles you're about to train are. Add your Apple Watch data for sleep, resting heart rate and HRV. It's read on your phone and never leaves it.">
        <ReadyPiece />
      </Section>
      <Section n={6} kick="Progress" title="Test days show what changed." also={["Strength and fitness tests", "Weigh-ins and measurements", "Sets per muscle each week"]}
        text="Your lifts and volume, week by week. Add test days to your plan, and each one is compared with your first, so you can see how far you've come.">
        <ProgressPiece />
      </Section>
      <Section n={7} kick="Coach" title="Ask why, and it answers from your plan."
        text="Ask about any exercise, number or sore joint. The coach answers from your own plan, sets and injuries, in plain words. It runs on your own Gemini or OpenRouter key.">
        <CoachPiece />
      </Section>
      <Section n={8} kick="Yours" title="Kept in your sheet, not ours."
        text="Everything you log goes to a Google Sheet in your own account. There's no IronPulse server and no account with us. Your AI key stays in your sheet's script.">
        <SheetPiece />
      </Section>

      <section className="ip-lp-faq" id="lp-faq">
        <div>
          <div className="ip-lp-kick">Questions</div>
          <h2 className="ip-lp-h2">Before you start.</h2>
          <p>Including the places setup usually gets stuck. The <button type="button" className="ip-lp-link" onClick={onBlog}>Blog</button> explains how it all works.</p>
        </div>
        <div className="ip-lp-qs">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}<i aria-hidden /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="ip-lp-close">
        <h2 className="ip-lp-h2">Start your twelve weeks.</h2>
        <p className="ip-lp-close-sub">Finish knowing how you train.</p>
        <div className="ip-lp-ways"><Ways {...ways} large /></div>
      </section>

      <LandingFoot onBlog={onBlog} />
    </div>
  );
}

/** One numbered section: words on the left, a piece of the app on the right. */
function Section({ n, kick, title, text, also, children }: { n: number; kick: string; title: string; text: string; also?: string[]; children: React.ReactNode }) {
  return (
    <section className="ip-lp-st">
      <span className="ip-lp-n" aria-hidden>{String(n).padStart(2, "0")}</span>
      <div>
        <div className="ip-lp-kick">{kick}</div>
        <h2 className="ip-lp-h2">{title}</h2>
        <p>{text}</p>
        {also && <ul className="ip-lp-also">{also.map((a) => <li key={a}>{a}</li>)}</ul>}
      </div>
      <div className="ip-lp-piece" aria-hidden>{children}</div>
    </section>
  );
}

/** The top bar, shared with the public Blog, Guide and setup pages. */
export function LandingNav({ onHome, onBlog, onSignIn, active }: {
  onHome: () => void;
  onBlog: () => void;
  onSignIn: () => void;
  active?: "blog";
}) {
  return (
    <nav className="ip-lp-nav">
      <button type="button" className="ip-lp-brand" onClick={onHome} aria-label="IronPulse, back to the top">IronPulse<i aria-hidden /></button>
      <div className="ip-lp-links">
        <button type="button" className="ip-lp-hide-sm" aria-current={active === "blog" ? "page" : undefined} onClick={onBlog}>Blog</button>
        <button type="button" onClick={onSignIn}>Sign in</button>
        <a className="ip-lp-gh" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="IronPulse on GitHub" title="IronPulse on GitHub"><Github aria-hidden /></a>
      </div>
    </nav>
  );
}

/** The footer, shared with the public Blog, Guide and setup pages. */
export function LandingFoot({ onBlog }: { onBlog: () => void }) {
  return (
    <footer className="ip-lp-foot">
      <span>IronPulse, a free gym coach by Welladino. Not medical advice, so train within your limits.</span>
      <nav>
        <button type="button" onClick={onBlog}>Blog</button>
        <a href="/privacy.html">Privacy</a>
        <a href="/terms.html">Terms</a>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
      </nav>
    </footer>
  );
}

/* ---------- Pieces of the app, drawn plainly (not the real components) ---------- */

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TRACK_ROWS: { name: string; tone: string; on: number[] }[] = [
  { name: "Strength", tone: "str", on: [0, 1, 3, 4] },
  { name: "Cardio", tone: "car", on: [2, 5] },
  { name: "Mobility", tone: "mob", on: [0, 1, 2, 3, 4, 5, 6] },
  { name: "Stretching", tone: "stx", on: [0, 3, 6] },
];

function WeekPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-eye">Your week</div>
      <div className="ip-lp-ph">4 tracks, 7 days</div>
      <div className="ip-lp-grid">
        <span />
        {DAYS.map((d, i) => <span key={i} className="ip-lp-d">{d}</span>)}
        {TRACK_ROWS.map((t) => (
          <React.Fragment key={t.name}>
            <span className="ip-lp-lab"><i className={`ip-lp-t-${t.tone}`} />{t.name}</span>
            {DAYS.map((_, i) => <span key={i} className={t.on.includes(i) ? `ip-lp-c ip-lp-t-${t.tone}` : "ip-lp-c"} />)}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/** Base 4, Build 3, Peak 3, then 2 lighter weeks: the app's default (planning/phases.ts). */
const WEEKS = ["", "", "", "", "b", "b", "b", "p", "p", "p", "l", "l"];
const GOALS = ["Strength", "Hypertrophy", "Fat loss", "Stamina", "Mobility", "Core", "Stabilisers", "Rehab"];

function PlanPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-eye">Week 5 of 12</div>
      <div className="ip-lp-ph">Build phase</div>
      <div className="ip-lp-weeks">{WEEKS.map((w, i) => <i key={i} className={`${w ? `is-${w}` : ""}${i === 4 ? " is-now" : ""}`} />)}</div>
      <div className="ip-lp-wl"><span>Base</span><span>Build</span><span>Peak</span><span>Lighter</span></div>
      <div className="ip-lp-goals">{GOALS.map((g, i) => <span key={g} className={i === 0 ? "is-on" : undefined}>{g}</span>)}</div>
    </div>
  );
}

/** A "Why this exercise" card as the app shows it (planning/rationale.ts), with the glossary entry for a term opened. */
function LearnPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-eye">Why this exercise</div>
      <div className="ip-lp-ph is-tight">External Rotation with Cable</div>
      <div className="ip-lp-rx">2 × 12 · 30 s rest · after the pressing</div>
      <ul className="ip-lp-reasons">
        <li>Works your <span className="ip-lp-term">rotator cuff</span>, mainly the <b>infraspinatus and teres minor</b>.</li>
        <li><b>Light and slow:</b> small stabilising muscles respond to control.</li>
        <li><b>To progress:</b> more reps first, then a little more weight.</li>
      </ul>
      <div className="ip-lp-why"><b>Rotator cuff</b>Four small muscles that keep the ball of your upper arm centred while bigger muscles press and pull.</div>
    </div>
  );
}

function SetPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-eye">Upper A · 1 of 6</div>
      <div className="ip-lp-ph">Bench press</div>
      {[true, true, false].map((done, i) => (
        <div key={i} className={done ? "ip-lp-set is-done" : "ip-lp-set"}><span>{i + 1}</span><span>62.5 kg</span><span>8 reps</span><i /></div>
      ))}
      <div className="ip-lp-timer">Rest <b>1:42</b></div>
    </div>
  );
}

function ReadyPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-eye">Before Upper A</div>
      <div className="ip-lp-ph">Ready?</div>
      <div className="ip-lp-mus">
        <div>Chest <span className="ip-lp-tag is-ok">Ready</span></div>
        <div>Back <span className="ip-lp-tag is-ok">Ready</span></div>
        <div>Shoulders <span className="ip-lp-tag is-mid">Recovering</span></div>
      </div>
      <div className="ip-lp-trio"><span>Sleep<b>7h 20m</b></span><span>Resting HR<b>54</b></span><span>HRV<b>61 ms</b></span></div>
    </div>
  );
}

function ProgressPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-big"><b>+7.5 kg</b><span>Bench press, 5 weeks</span></div>
      <svg className="ip-lp-chart" viewBox="0 0 300 110" preserveAspectRatio="none">
        <line x1="0" y1="96" x2="300" y2="96" />
        <path d="M4 94 L54 86 L104 78 L154 80 L204 58 L254 46 L296 20" />
        <circle cx="296" cy="20" r="5" />
      </svg>
      <div className="ip-lp-tests"><span>Test day, week 1<b>Squat 80 kg × 6</b></span><span>Test day, week 12<b>Squat 92.5 kg × 6 <em>+12.5</em></b></span></div>
    </div>
  );
}

function CoachPiece() {
  return (
    <div className="ip-lp-panel ip-lp-chat">
      <div className="ip-lp-q is-me">Why do I have face pulls after rows?</div>
      <div className="ip-lp-q">They train your rear shoulders and the rotator cuff muscles that turn your arm outward. After a week of pressing, they keep your shoulders balanced. Keep them light: 15 reps with a few in the tank.</div>
    </div>
  );
}

const ROWS: [string, string, string, string][] = [
  ["15 Dec", "Bench press", "62.5", "8"],
  ["15 Dec", "Bench press", "62.5", "8"],
  ["15 Dec", "Row", "55", "10"],
  ["16 Dec", "Squat", "82.5", "6"],
];

function SheetPiece() {
  return (
    <div className="ip-lp-panel">
      <div className="ip-lp-eye">Your Google Sheet · Workouts</div>
      <table className="ip-lp-cells">
        <thead><tr><th>Date</th><th>Exercise</th><th>kg</th><th>Reps</th></tr></thead>
        <tbody>{ROWS.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={i === 3 && j > 1 ? "is-new" : undefined}>{c}</td>)}</tr>)}</tbody>
      </table>
      <div className="ip-lp-pills"><span>Free</span><span>No account</span><span>Works offline</span><span>Export any time</span></div>
    </div>
  );
}
