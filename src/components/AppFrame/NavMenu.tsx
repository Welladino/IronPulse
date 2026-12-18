/* NavMenu. Styles: ./NavMenu.css, loaded through src/styles/ui.css. */
import React from "react";
import { LogOut } from "lucide-react";
import { PlanSubTab, TabId } from "../../types";
import { Button, ThemeToggle } from "../ui";
import { NAV, PLAN_SUBS, initials } from "./nav";

/** See-through overlay listing every page in Display type. Hover or click the menu button on desktop; tap it on phones. */
export function NavOverlay({
  active, planSub, onSelect, onSelectPlanSub, profileName, profileMeta, onSignOut, signOutLabel = "Sign out", onSetupOwn,
}: {
  active: TabId; planSub: PlanSubTab | null; onSelect: (t: TabId) => void; onSelectPlanSub: (s: PlanSubTab) => void; profileName: string; profileMeta: string;
  onSignOut: () => void; signOutLabel?: string;
  /** Demo mode: shows what the demo is, with a button to set up your own. */
  onSetupOwn?: () => void;
}) {
  const link = (n: (typeof NAV)[number], i: number) => (
    <React.Fragment key={n.id}>
      <button type="button" className="ip-navlink" aria-current={n.id === active ? "page" : undefined} onClick={() => onSelect(n.id)}>
        <span className="ip-num">{String(i + 1).padStart(2, "0")}</span>
        {n.label}
      </button>
      {n.id === "plan" && active === "plan" && (
        <div className="ip-navlink-sub">
          {PLAN_SUBS.map((s) => (
            <button key={s.id} type="button" className="ip-chip" aria-pressed={planSub === s.id ? "true" : "false"} onClick={() => onSelectPlanSub(s.id)}>{s.label}</button>
          ))}
        </div>
      )}
    </React.Fragment>
  );
  return (
    <nav className="ip-navoverlay" aria-label="Main">
      {NAV.map((n, i) => link(n, i))}
      <div className="ip-nav-foot">
        {onSetupOwn && (
          <div className="ip-nav-demo">
            <span className="ip-demochip is-static">Demo</span>
            <p>Sample data. Nothing is saved, and AI answers are pre-written.</p>
            <Button variant="primary" block onClick={onSetupOwn}>Set up your own</Button>
          </div>
        )}
        <div className="ip-nav-user">
          <span className="ip-avatar">{initials(profileName)}</span>
          <div className="ip-row-main"><b>{profileName}</b><span className="ip-row-meta">{profileMeta}</span></div>
        </div>
        <div className="ip-nav-acts">
          <ThemeToggle />
          <Button size="sm" variant="danger-ghost" dark className="ip-nav-out" icon={LogOut} onClick={onSignOut}>{signOutLabel}</Button>
        </div>
      </div>
    </nav>
  );
}
