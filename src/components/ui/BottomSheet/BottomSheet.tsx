/* BottomSheet: slides up from the bottom, with a scrim, a grab handle and ✕. Styles: ./BottomSheet.css. */
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../Button/Button";
import { cx } from "../utils";

/** A panel that slides up from the bottom (phones). Drag the handle down, tap outside or press Esc to close. */
export function BottomSheet({ open, onClose, foot, resetKey, children }: { open: boolean; onClose: () => void; foot?: React.ReactNode; resetKey?: string; children: React.ReactNode }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [resetKey, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  const grab = {
    onTouchStart: (e: React.TouchEvent) => { start.current = e.touches[0].clientY; },
    onTouchMove: (e: React.TouchEvent) => { if (start.current !== null) setDrag(Math.max(0, e.touches[0].clientY - start.current)); },
    onTouchEnd: () => { if (drag > 90) onClose(); start.current = null; setDrag(0); },
  };
  return createPortal(
    <div className={cx("ip-psheet", open && "is-open")} aria-hidden={!open || undefined}>
      <div className="ip-psheet-scrim" onClick={onClose} />
      <div className="ip-psheet-card" role="dialog" aria-modal="true" style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}>
        <div className="ip-psheet-grab" {...grab}>
          <span aria-hidden />
          <IconButton size="sm" variant="ghost" icon={X} label="Close" onClick={onClose} />
        </div>
        <div ref={bodyRef} className="ip-psheet-body" {...(open ? {} : { inert: true })}>{children}</div>
        {foot && <div className="ip-psheet-foot">{foot}</div>}
      </div>
    </div>,
    document.body,
  );
}
