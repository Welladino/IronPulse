/* Modal. Styles: ./Modal.css, loaded through src/styles/ui.css. */
import React, { useEffect, useId, useRef, useState } from "react";
import { useSheetDrag } from "../BottomSheet/useSheetDrag";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../Button/Button";
import { cx } from "../utils";
import { lockScroll } from "../scrollLock";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

/** Open modals, newest last, so Esc closes only the one on top (e.g. Form demo over Swap). */
const openStack: string[] = [];

/**
 * Centred pop-up page over a dimmed backdrop; a bottom sheet on phones.
 * Sizes: sm 420px (confirmations), md 560px (pickers like Add exercise),
 * lg 800px (reading, like About this page), xl 1100px (wide tables or two columns), full: nearly the whole screen
 * (the exercise Library: filters beside a table).
 */
export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  size = "md",
  footer,
  keepMounted,
  className,
  front,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  size?: ModalSize;
  footer?: React.ReactNode;
  /** Keep the content in the page while closed, so it can be filled through a portal. */
  keepMounted?: boolean;
  className?: string;
  /** Opened from a bottom sheet: show above it (sheets sit over ordinary pop-ups). */
  front?: boolean;
  children?: React.ReactNode;
}) {
  const titleId = useId();
  const { grab, dragStyle } = useSheetDrag(onClose);
  // The latest onClose, so a parent that re-renders (with a new function each time) doesn't redo the effect below.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    openStack.push(titleId);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && openStack[openStack.length - 1] === titleId) closeRef.current(); };
    window.addEventListener("keydown", onKey);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener("keydown", onKey);
      openStack.splice(openStack.indexOf(titleId), 1);
      unlock();
    };
  }, [open, titleId]);
  // A pop-up opened over another one (e.g. How to over Edit movement) doesn't dim the page twice.
  const [stacked, setStacked] = useState(false);
  useEffect(() => { if (open) setStacked(openStack.some((id) => id !== titleId)); }, [open, titleId]);
  if (!open && !keepMounted) return null;
  return createPortal(
    <div className={cx("ip-modal-wrap", open && "is-open", front && "is-front")} aria-hidden={!open || undefined}>
      <div className={cx("ip-modal-scrim", stacked && "is-stacked")} onClick={onClose} />
      <section style={dragStyle} className={cx("ip-modal", `ip-modal-${size}`, className)} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <span className="ip-modal-grab" {...grab} aria-hidden />
        <header className="ip-modal-head">
          <div>
            {eyebrow && <span className="ip-eyebrow">{eyebrow}</span>}
            <h2 id={titleId} className="ip-modal-title">{title}</h2>
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} />
        </header>
        <div className="ip-modal-body">{children}</div>
        {footer && <footer className="ip-modal-foot">{footer}</footer>}
      </section>
    </div>,
    document.body,
  );
}
