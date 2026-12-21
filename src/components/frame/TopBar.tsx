/* TopBar. Styles: ./TopBar.css, loaded through src/styles/ui.css.
 * The menu button opens the page menu on every screen size: hover or click on desktop, tap on phones. */
import { useEffect, useRef } from "react";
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

export function TopBar({
  active, title, navOpen, setNavOpen, planSub, onSelect, onSelectPlanSub, profileName, profileMeta, onOpenProfile, onSignOut, signOutLabel, syncing, demo,
}: {
  active: TabId; title: string; navOpen: boolean; setNavOpen: (o: boolean) => void; planSub: PlanSubTab | null;
  onSelect: (t: TabId) => void; onSelectPlanSub: (s: PlanSubTab) => void; profileName: string; profileMeta: string; onOpenProfile: () => void;
  onSignOut: () => void; signOutLabel?: string;
  /** True while the sheet is being read or written: shows "Syncing" with a spinner. */
  syncing?: boolean;
  /** Set in demo mode: a Demo chip beside the wordmark (it opens the menu), and the demo's options in the menu. */
  demo?: { onSetup: () => void };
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
          className="ip-btn ip-btn-dark ip-iconbtn ip-navhandle"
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
          onSetupOwn={demo ? () => { setNavOpen(false); demo.onSetup(); } : undefined}
        />
      </div>
      <Brand />
      {demo && <button type="button" className="ip-demochip" onClick={() => setNavOpen(true)} title="About the demo">Demo</button>}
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
