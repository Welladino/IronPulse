/* Card. Styles: ./Card.css, loaded through src/styles/ui.css. */
import React from "react";
import { cx } from "../utils";

export function Card({
  eyebrow, title, subtitle, action, tight, inset, live, selected, onClick, className, style, children,
}: {
  eyebrow?: React.ReactNode; title?: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode;
  tight?: boolean; inset?: boolean; live?: boolean; selected?: boolean; onClick?: () => void;
  className?: string; style?: React.CSSProperties; children?: React.ReactNode;
}) {
  const cls = cx("ip-card", tight && "ip-card-tight", inset && "ip-card-inset", live && "ip-card-live", className);
  const head = (eyebrow || title || action) && (
    <header className="ip-card-head">
      <div>
        {eyebrow && <span className="ip-eyebrow">{eyebrow}</span>}
        {title && <h3 className="ip-title">{title}</h3>}
        {subtitle && <span className="ip-body-sm ip-muted">{subtitle}</span>}
      </div>
      {action}
    </header>
  );
  if (onClick) {
    return (
      <button type="button" className={cls} style={style} onClick={onClick} aria-pressed={selected != null ? String(!!selected) as "true" | "false" : undefined}>
        {head}
        {children}
      </button>
    );
  }
  return <section className={cls} style={style}>{head}{children}</section>;
}
