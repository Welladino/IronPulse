/* Select and MultiSelect. Styles: ./Select.css, loaded through src/styles/ui.css. */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cx } from "../utils";

export type SelectOption<T extends string = string> = { value: T; label: string; hint?: string; disabled?: boolean };

type MenuPos = { left: number; width: number; top?: number; bottom?: number; maxHeight: number };

/**
 * Open/close, outside click, Esc, arrow keys. The menu floats above the page (portalled, fixed),
 * so scroll boxes and pop-ups never clip it; it opens upwards when there's no room below.
 */
function useDropdown() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const place = () => {
    const btn = wrapRef.current?.querySelector<HTMLElement>(".ip-select");
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 240 && above > below;
    const width = Math.max(r.width, 220);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    setPos(up
      ? { left, width, bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(320, above) }
      : { left, width, top: r.bottom + 4, maxHeight: Math.min(320, below) });
  };
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    place();
  }, [open]);
  useEffect(() => {
    if (!open || !pos) return;
    const first = menuRef.current?.querySelector<HTMLElement>('[aria-selected="true"]:not(:disabled), [role="option"]:not(:disabled)');
    first?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, !!pos]);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !menuRef.current?.contains(t)) close();
    };
    const onScroll = (e: Event) => { if (!menuRef.current?.contains(e.target as Node)) place(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); wrapRef.current?.querySelector<HTMLElement>(".ip-select")?.focus(); }
      if (e.key === "Tab") close();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="option"]:not(:disabled)') ?? []);
        if (!items.length) return;
        const i = items.indexOf(document.activeElement as HTMLElement);
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
        e.preventDefault();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);
  const menuStyle: React.CSSProperties | undefined = pos ? { left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight } : undefined;
  return { open, setOpen, wrapRef, menuRef, menuStyle, ready: !!pos };
}

/** A dropdown that picks one value. */
export function Select<T extends string>({ label, hideLabel, value, options, onChange, placeholder = "Choose…", block, className }: {
  label: string; hideLabel?: boolean; value: T | null; options: readonly SelectOption<T>[]; onChange: (v: T) => void; placeholder?: string; block?: boolean; className?: string;
}) {
  const { open, setOpen, wrapRef, menuRef, menuStyle, ready } = useDropdown();
  const id = useId();
  const current = options.find((o) => o.value === value);
  return (
    <div ref={wrapRef} className={cx("ip-select-wrap", block && "is-block", className)}>
      {!hideLabel && <span className="ip-select-label" id={`${id}-l`}>{label}</span>}
      <button type="button" className="ip-select" aria-haspopup="listbox" aria-expanded={open} aria-label={hideLabel ? label : undefined} aria-labelledby={hideLabel ? undefined : `${id}-l ${id}-v`} onClick={() => setOpen(!open)}>
        <span id={`${id}-v`} className={cx("ip-select-value", !current && "is-placeholder")}>{current?.label ?? placeholder}</span>
        <ChevronDown aria-hidden />
      </button>
      {open && ready && createPortal(
        <div ref={menuRef} className="ip-select-menu" style={menuStyle} role="listbox" aria-label={label}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled || undefined}
              disabled={o.disabled}
              onClick={() => { onChange(o.value); setOpen(false); }}
            >
              <span className="ip-select-opt"><b>{o.label}</b>{o.hint && <span>{o.hint}</span>}</span>
              {o.value === value && <Check aria-hidden />}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** A dropdown that picks several values; it stays open while you tick. */
export function MultiSelect<T extends string>({ label, hideLabel, values, options, onChange, placeholder = "Choose…", max, min = 0, block, className }: {
  label: string; hideLabel?: boolean; values: readonly T[]; options: readonly SelectOption<T>[]; onChange: (v: T[]) => void; placeholder?: string; max?: number; min?: number; block?: boolean; className?: string;
}) {
  const { open, setOpen, wrapRef, menuRef, menuStyle, ready } = useDropdown();
  const id = useId();
  const chosen = options.filter((o) => values.includes(o.value));
  const summary = chosen.length === 0 ? placeholder : chosen.length <= 2 ? chosen.map((o) => o.label).join(", ") : `${chosen.slice(0, 2).map((o) => o.label).join(", ")} +${chosen.length - 2}`;
  const toggle = (v: T) => {
    if (values.includes(v)) { if (values.length > min) onChange(values.filter((x) => x !== v)); }
    else if (!max || values.length < max) onChange([...values, v]);
  };
  return (
    <div ref={wrapRef} className={cx("ip-select-wrap", block && "is-block", className)}>
      {!hideLabel && <span className="ip-select-label" id={`${id}-l`}>{label}{max ? ` · up to ${max}` : ""}</span>}
      <button type="button" className="ip-select" aria-haspopup="listbox" aria-expanded={open} aria-label={hideLabel ? label : undefined} aria-labelledby={hideLabel ? undefined : `${id}-l ${id}-v`} onClick={() => setOpen(!open)}>
        <span id={`${id}-v`} className={cx("ip-select-value", chosen.length === 0 && "is-placeholder")}>{summary}</span>
        {chosen.length > 0 && <span className="ip-select-count">{chosen.length}</span>}
        <ChevronDown aria-hidden />
      </button>
      {open && ready && createPortal(
        <div ref={menuRef} className="ip-select-menu" style={menuStyle} role="listbox" aria-multiselectable="true" aria-label={label}>
          {options.map((o) => {
            const on = values.includes(o.value);
            const blocked = !on && !!max && values.length >= max;
            return (
              <button key={o.value} type="button" role="option" aria-selected={on} aria-disabled={blocked || o.disabled || undefined} disabled={blocked || o.disabled} onClick={() => toggle(o.value)}>
                <span className="ip-select-box" aria-hidden>{on && <Check />}</span>
                <span className="ip-select-opt"><b>{o.label}</b>{o.hint && <span>{o.hint}</span>}</span>
              </button>
            );
          })}
          <div className="ip-select-foot">
            <span>{chosen.length} chosen</span>
            <button type="button" className="ip-select-done" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
