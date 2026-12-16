/* A small pop-over that explains something. Opens on hover, keyboard focus or tap (phones have no hover).
 * It places itself to stay inside the pop-up or the window it's in. */
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { cx } from "../utils";

const EDGE = 8;

export function Tip({ label, children, className, below, help }: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Open under the label instead of above (near the top of a scrolling box). */
  below?: boolean;
  /** Show the label as a small round "?" button, e.g. next to a field label. */
  help?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; arrow: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const id = useId();

  /** Centre the box on the label, then slide it so it stays inside the nearest pop-up (or the window). */
  const place = useCallback(() => {
    const wrap = ref.current, box = boxRef.current;
    if (!wrap || !box) return;
    const w = wrap.getBoundingClientRect();
    const frame = wrap.closest(".ip-modal")?.getBoundingClientRect();
    const left = Math.max(frame?.left ?? 0, 0) + EDGE;
    const right = Math.min(frame?.right ?? window.innerWidth, window.innerWidth) - EDGE;
    const width = Math.min(box.offsetWidth, right - left);
    const centre = w.left + w.width / 2;
    const start = Math.min(Math.max(centre - width / 2, left), right - width);
    setPos({ x: start - w.left, arrow: centre - start });
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open, place]);

  return (
    <span ref={ref} className={cx("ip-tip", open && "is-open", below && "is-below", help && "is-help", className)} onPointerEnter={place} onFocus={place}>
      <button type="button" className="ip-tip-btn" aria-expanded={open} aria-describedby={id} aria-label={help && typeof label === "string" ? label : undefined} onClick={() => setOpen((o) => !o)}>{help ? "?" : label}</button>
      <span
        ref={boxRef}
        id={id}
        role="tooltip"
        className={cx("ip-tip-box", pos && "is-placed")}
        style={pos ? ({ left: pos.x, "--tip-arrow": `${pos.arrow}px` } as React.CSSProperties) : undefined}
      >
        {children}
      </span>
    </span>
  );
}
