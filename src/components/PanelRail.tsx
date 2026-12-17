import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import "./PanelRail.css";

export function PanelRail({ label, panel, open, onToggle, children }: {
  label: string;
  panel: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const Toggle = open ? PanelLeftClose : PanelLeftOpen;
  const action = `${open ? "Collapse" : "Expand"} ${label} panel`;
  function togglePanel() {
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onToggle();
      return;
    }
    // Commit both panels in the same snapshot so the content moves with the rail.
    document.startViewTransition(() => flushSync(onToggle));
  }

  const toggle = (
    <button type="button" onClick={togglePanel} aria-expanded={open} aria-controls={panel}
      className="ip-rail-toggle" aria-label={action} title={action}><Toggle size={19} /></button>
  );
  if (open) return toggle;
  return (
    <nav className="ip-panel-rail" aria-label={label + " shortcuts"}>
      {toggle}
      <div className="ip-rail-items">{children}</div>
    </nav>
  );
}
