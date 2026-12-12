/* SidePanel. Styles: ./SidePanel.css, loaded through src/styles/ui.css. */
import React, { useEffect, useRef } from "react";
import { IconButton } from "../Button/Button";
import { cx } from "../utils";
import { X } from "lucide-react";

export function SidePanel({ size = "third", eyebrow, title, subtitle, onClose, footer, children }: { size?: "third" | "half"; eyebrow?: React.ReactNode; title: React.ReactNode; subtitle?: React.ReactNode; onClose: () => void; footer?: React.ReactNode; children?: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    ref.current?.scrollTo({ top: 0 });
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, title]);
  return (
    <>
      <div className="ip-scrim ip-scrim-mobile" onClick={onClose} aria-hidden="true" />
      <aside ref={ref} className="ip-panel" aria-label={typeof title === "string" ? title : "Detail"}>
        <header className="ip-panel-head">
          <div>
            {eyebrow && <span className="ip-eyebrow">{eyebrow}</span>}
            <h2 className={cx("ip-display", size === "half" ? "ip-display-l" : "ip-display-m")}>{title}</h2>
            {subtitle && <span className="ip-muted">{subtitle}</span>}
          </div>
          <IconButton size="sm" icon={X} label="Close panel" onClick={onClose} />
        </header>
        {children}
        {footer && <div className="ip-panel-foot">{footer}</div>}
      </aside>
    </>
  );
}

/** Page body with an optional side panel that pushes the page (desktop) or opens as a sheet (phone). */
export function PanelLayout({ panel, size = "third", children }: { panel?: React.ReactNode; size?: "third" | "half"; children: React.ReactNode }) {
  return (
    <div className={cx("ip-body", panel ? `has-panel-${size}` : false)}>
      <div className="ip-page">{children}</div>
      {panel}
    </div>
  );
}
