/* PageHead. Styles: ./PageHead.css, loaded through src/styles/ui.css. */
import React from "react";
import { cx } from "../utils";

export function PageHead({ eyebrow, title, subtitle, actions, compact }: { eyebrow?: React.ReactNode; title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; compact?: boolean }) {
  return (
    <div className="ip-pagehead">
      <div>
        {eyebrow && <span className="ip-eyebrow">{eyebrow}</span>}
        <h1 className={cx("ip-display", compact ? "ip-display-m" : "ip-display-l")}>{title}</h1>
        {subtitle && <span className="ip-muted">{subtitle}</span>}
      </div>
      {actions && <div className="ip-hstack" style={{ flexWrap: "wrap" }}>{actions}</div>}
    </div>
  );
}
