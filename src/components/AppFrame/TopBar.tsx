/* TopBar. Styles: ./TopBar.css, loaded through src/styles/ui.css.
 * The menu button opens the page menu on every screen size: hover or click on desktop, tap on phones. */
import { useEffect, useRef, useState } from "react";
import { Menu, X, Zap } from "lucide-react";
import { PlanSubTab, TabId } from "../../types";
import { PageToolsButton, Spinner, cx } from "../ui";
import { NavOverlay } from "./NavMenu";
import { initials } from "./nav";

export function Brand() {
  return (
    <div className="ip-brand">
      <span className="ip-brand-mark"><Zap className="ip-icon ip-icon-sm" aria-hidden="true" /></span>
      <span className="ip-brand-word">IronPulse</span>
    </div>
  );
}

/** The Demo chip beside the wordmark. Tapping it says what the demo is, with the way out (set up your own, or leave). */
function DemoChip({ onSetup, onLeave }: { onSetup: () => void; onLeave: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="ip-demochip-wrap" ref={ref}>
      <button type="button" className="ip-demochip" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}>Demo</button>
      {open && (
        <div className="ip-demochip-pop" role="dialog" aria-label="About the demo">
          <p>You're looking at sample data. Nothing is saved, and AI answers are pre-written.</p>
          <div>
            <button type="button" className="ip-btn ip-btn-primary ip-btn-sm" onClick={() => { setOpen(false); onSetup(); }}>Set up your own</button>
            <button type="button" className="ip-btn ip-btn-ghost ip-btn-sm" onClick={() => { setOpen(false); onLeave(); }}>Leave demo</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar({
  active, title, navOpen, setNavOpen, planSub, onSelect, onSelectPlanSub, profileName, profileMeta, onOpenProfile, onSignOut, signOutLabel, syncing, demo,
}: {
  active: TabId; title: string; navOpen: boolean; setNavOpen: (o: boolean) => void; planSub: PlanSubTab | null;
  onSelect: (t: TabId) => void; onSelectPlanSub: (s: PlanSubTab) => void; profileName: string; profileMeta: string; onOpenProfile: () => void;
  onSignOut: () => void; signOutLabel?: string;
  /** True while the sheet is being read or written: shows "Syncing" with a spinner. */
  syncing?: boolean;
  /** Set in demo mode: shows the Demo chip beside the wordmark. */
  demo?: { onSetup: () => void; onLeave: () => void };
}) {
  const hoverTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setNavOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setNavOpen]);
  const canHover = () => window.matchMedia("(hover: hover) and (min-width: 768px)").matches;
  return (
    <header className="ip-topbar">
      <div
        className={cx("ip-navmenu", navOpen && "is-open")}
        onMouseEnter={() => { if (canHover()) { window.clearTimeout(hoverTimer.current); setNavOpen(true); } }}
        onMouseLeave={() => { if (canHover()) hoverTimer.current = window.setTimeout(() => setNavOpen(false), 120); }}
      >
        <button
          type="button"
          className="ip-btn ip-iconbtn ip-navhandle"
          aria-label={navOpen ? "Close menu" : "Open menu"}
          aria-expanded={navOpen}
          onClick={() => setNavOpen(!navOpen)}
        >
          {navOpen ? <X className="ip-icon" /> : <Menu className="ip-icon" />}
        </button>
        <NavOverlay
          active={active}
          planSub={planSub}
          onSelect={(t) => { onSelect(t); setNavOpen(false); }}
          onSelectPlanSub={(s) => { onSelectPlanSub(s); setNavOpen(false); }}
          profileName={profileName}
          profileMeta={profileMeta}
          onSignOut={() => { setNavOpen(false); onSignOut(); }}
          signOutLabel={signOutLabel}
        />
      </div>
      <Brand />
      {demo && <DemoChip onSetup={demo.onSetup} onLeave={demo.onLeave} />}
      <span className="ip-topbar-title">/ {title}</span>
      <div className="ip-topbar-end">
        {syncing && <Spinner size="sm" label="Syncing" className="ip-topbar-sync" />}
        <PageToolsButton />
        <button type="button" className="ip-avatar" style={{ border: 0, cursor: "pointer" }} onClick={onOpenProfile} aria-label={`Profiles and backup (${profileName})`} title="Profiles, units and Google Sheets">
          {initials(profileName)}
        </button>
      </div>
    </header>
  );
}
