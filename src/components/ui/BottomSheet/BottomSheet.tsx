/* BottomSheet: slides up from the bottom, with a scrim, a grab handle and ✕. Styles: ./BottomSheet.css. */
import React, { useEffect, useRef } from "react";
import { useSheetDrag } from "./useSheetDrag";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../Button/Button";
import { cx } from "../utils";
import { lockScroll } from "../scrollLock";

/** A panel that slides up from the bottom (phones). Drag the handle down, tap outside or press Esc to close. */
export function BottomSheet({ open, onClose, foot, resetKey, children }: { open: boolean; onClose: () => void; foot?: React.ReactNode; resetKey?: string; children: React.ReactNode }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const { grab, dragStyle } = useSheetDrag(onClose);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [resetKey, open]);
  // The latest onClose, so a parent that re-renders (with a new function each time) doesn't redo the effect below.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    const unlock = lockScroll();
    window.addEventListener("keydown", onKey);
    return () => { unlock(); window.removeEventListener("keydown", onKey); };
  }, [open]);
  return createPortal(
    <div className={cx("ip-psheet", open && "is-open")} aria-hidden={!open || undefined}>
      <div className="ip-psheet-scrim" onClick={onClose} />
      <div className="ip-psheet-card" role="dialog" aria-modal="true" style={dragStyle}>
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
