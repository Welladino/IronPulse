/* Small shared pieces for the Plan steps. Styles: ./Plan.css. */
import React, { useCallback, useState } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { Button, Modal } from "../../components/ui";
import { cx } from "../../components/ui/utils";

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

/** A section of the Plan editor. */
export function PlanCard({ icon: Icon, title, sub, aside, children, footer, flush, folded, className }: {
  icon?: LucideIcon;
  title: React.ReactNode;
  sub?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** No padding in the body, for lists that run edge to edge. */
  flush?: boolean;
  /** With an icon: a card that opens the section in a pop-up on desktop too, not only on phones. */
  folded?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const phone = useIsPhone();
  if (Icon && (phone || folded)) {
    return (
      <>
        <button type="button" className="ip-plan-subcard" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <span className="ip-plan-symbol"><Icon size={21} /></span>
          <span className="ip-plan-copy"><b>{title}</b>{sub && <span>{sub}</span>}</span>
          <ChevronRight size={17} aria-hidden />
        </button>
        <Modal open={open} onClose={close} title={title} size="lg" className="ip-plan-detail"
          footer={<Button variant="primary" onClick={close}>Done</Button>}>
          {aside && <div className="ip-plan-detail-actions">{aside}</div>}
          <div className={cx("ip-pl-pc-b", flush && "is-flush", className)}>{children}</div>
          {footer}
        </Modal>
      </>
    );
  }
  return (
    <section className={cx("ip-pl-pc", className)}>
      <header className="ip-pl-pc-h">
        <div className="ip-pl-pc-t"><b>{title}</b>{!Icon && sub && <span>{sub}</span>}</div>
        {aside && <div className="ip-pl-pc-aside">{aside}</div>}
      </header>
      <div className={cx("ip-pl-pc-b", flush && "is-flush")}>{children}</div>
      {footer && <footer className="ip-pl-pc-f">{footer}</footer>}
    </section>
  );
}
