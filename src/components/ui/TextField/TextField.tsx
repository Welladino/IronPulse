/* TextField. Styles: ./TextField.css, loaded through src/styles/ui.css.
 * Every field gets an id and a name (from the label unless given), so the browser can label and autofill it. */
import { useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Ic } from "../Icon/Icon";
import { cx } from "../utils";
import { Tip } from "../Tip/Tip";

/** A form-field name from a label: "What to avoid" → "what-to-avoid". */
export const fieldName = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "field";

export function TextField({ icon, label, hideLabel, value, onChange, placeholder, type = "text", numeric, multiline, rows = 4, hint, tip, name }: {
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
  rows?: number;
  /** A short line under the label. */
  hint?: string;
  /** Help shown from a "?" next to the label, instead of a line under it. */
  tip?: ReactNode;
  /** Form-field name; defaults to one made from the label. */
  name?: string;
}) {
  const id = useId();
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
        <textarea {...fieldProps} className="ip-input ip-textarea" rows={rows} onChange={(e) => onChange(e.target.value)} />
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
  if (hideLabel) return input;
  return (
    <div className="ip-field">
      <label htmlFor={id}>{label}{tip && <Tip help below label={`About ${label}`}>{tip}</Tip>}</label>
      {hint && <small className="ip-field-hint">{hint}</small>}
      {input}
    </div>
  );
}
