/* TextField. Styles: ./TextField.css, loaded through src/styles/ui.css.
 * Every field gets an id and a name (from the label unless given), so the browser can label and autofill it. */
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Ic } from "../Icon/Icon";
import { cx } from "../utils";
import { Tip } from "../Tip/Tip";

/** The most characters a multi-line box takes, unless it sets its own (feedback takes more). Most of these notes go
 *  into an AI request, so this also keeps one box from growing the prompt by much. */
export const TEXT_MAX = 500;
/** Tallest a growing box gets, in pixels, before it scrolls. */
const GROW_MAX = 320;

/** "120 / 500" once the text is most of the way to the limit. */
export function CharCount({ value, max }: { value: string; max: number }) {
  if (value.length < max * 0.8) return null;
  return <small className={cx("ip-field-count", value.length >= max && "is-full")} aria-live="polite">{value.length} / {max}</small>;
}

/** Grows a text box with its text, up to GROW_MAX; it can still be dragged taller. */
export function useGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, GROW_MAX)}px`;
  }, [value]);
  return ref;
}

/** A form-field name from a label: "What to avoid" → "what-to-avoid". */
const fieldName = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "field";

export function TextField({ icon, label, hideLabel, value, onChange, placeholder, type = "text", numeric, multiline, rows = 3, max = TEXT_MAX, hint, tip, name }: {
  icon?: LucideIcon;
  label: string;
  hideLabel?: boolean;
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  numeric?: boolean;
  /** A text box for longer answers; grows with the text up to a point and can be resized. */
  multiline?: boolean;
  /** Rows a multi-line box starts with. */
  rows?: number;
  /** Most characters a multi-line box takes (TEXT_MAX unless given). */
  max?: number;
  /** A short line under the label. */
  hint?: string;
  /** Help shown from a "?" next to the label, instead of a line under it. */
  tip?: ReactNode;
  /** Form-field name; defaults to one made from the label. */
  name?: string;
}) {
  const id = useId();
  const grow = useGrow(multiline ? String(value) : "");
  const fieldProps = {
    id,
    name: name ?? fieldName(label),
    "aria-label": hideLabel ? label : undefined,
    value,
    placeholder,
  };
  const input = (
    <div className="ip-input-wrap">
      {icon && <Ic icon={icon} />}
      {multiline ? (
        <textarea {...fieldProps} ref={grow} className="ip-input ip-textarea" rows={rows} maxLength={max} onChange={(e) => onChange(e.target.value.slice(0, max))} />
      ) : (
        <input
          {...fieldProps}
          className={cx("ip-input", numeric && "ip-num")}
          type={type}
          inputMode={numeric ? "decimal" : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
  if (hideLabel) return multiline ? <>{input}<CharCount value={String(value)} max={max} /></> : input;
  return (
    <div className="ip-field">
      <label htmlFor={id}>{label}{tip && <Tip help below label={`About ${label}`}>{tip}</Tip>}</label>
      {hint && <small className="ip-field-hint">{hint}</small>}
      {input}
      {multiline && <CharCount value={String(value)} max={max} />}
    </div>
  );
}
