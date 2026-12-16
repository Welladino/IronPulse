/* A small pop-over that explains something. Opens on hover, keyboard focus or tap (phones have no hover). */
import React, { useEffect, useId, useRef, useState } from "react";
import { cx } from "../utils";

export function Tip({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span ref={ref} className={cx("ip-tip", open && "is-open", className)}>
      <button type="button" className="ip-tip-btn" aria-expanded={open} aria-describedby={id} onClick={() => setOpen((o) => !o)}>{label}</button>
      <span id={id} role="tooltip" className="ip-tip-box">{children}</span>
    </span>
  );
}
