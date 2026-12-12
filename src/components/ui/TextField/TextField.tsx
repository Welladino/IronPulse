/* TextField. Styles: ./TextField.css, loaded through src/styles/ui.css. */
import type { LucideIcon } from "lucide-react";
import { Ic } from "../Icon/Icon";
import { cx } from "../utils";

export function TextField({ icon, label, hideLabel, value, onChange, placeholder, type = "text", numeric }: { icon?: LucideIcon; label: string; hideLabel?: boolean; value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string; numeric?: boolean }) {
  const input = (
    <div className="ip-input-wrap">
      {icon && <Ic icon={icon} />}
      <input
        className={cx("ip-input", numeric && "ip-num")}
        aria-label={hideLabel ? label : undefined}
        type={type}
        inputMode={numeric ? "decimal" : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
  return hideLabel ? input : <label className="ip-field"><span>{label}</span>{input}</label>;
}
