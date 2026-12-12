/* Small shared pieces for the Plan steps. Styles: ./Plan.css. */
import React from "react";
import { cx } from "../ui/utils";

/** An on/off switch. */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="ip-pl-switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

/** A labelled group inside a step. */
/** Coloured message strip: warn, error or ok. */
export function Banner({ tone, icon: Icon, title, children, actions }: { tone: "warn" | "err" | "ok"; icon: React.ComponentType<{ className?: string }>; title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className={`ip-pl-banner is-${tone}`} role={tone === "err" ? "alert" : undefined}>
      <Icon className="ip-pl-banner-icon" />
      <div>
        <b>{title}</b>
        {children && <p>{children}</p>}
        {actions && <div className="ip-pl-banner-acts">{actions}</div>}
      </div>
    </div>
  );
}

/** A numbered card with a black header; the Plan steps are made of these. */
export function PlanCard({ num, title, sub, aside, children, footer, flush, className }: {
  num?: number;
  title: React.ReactNode;
  sub?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** No padding in the body, for lists that run edge to edge. */
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={cx("ip-pl-pc", className)}>
      <header className="ip-pl-pc-h">
        {num !== undefined && <span className="ip-pl-pc-n">{num}</span>}
        <div className="ip-pl-pc-t"><b>{title}</b>{sub && <span>{sub}</span>}</div>
        {aside && <div className="ip-pl-pc-aside">{aside}</div>}
      </header>
      <div className={cx("ip-pl-pc-b", flush && "is-flush")}>{children}</div>
      {footer && <footer className="ip-pl-pc-f">{footer}</footer>}
    </section>
  );
}
