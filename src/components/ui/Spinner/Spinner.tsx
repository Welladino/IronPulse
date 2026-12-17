/* Spinner. Styles: ./Spinner.css, loaded through src/styles/ui.css. */
import { Loader2 } from "lucide-react";
import { cx } from "../utils";

/** A spinning loader. With `label` it announces itself to screen readers and, unless `quiet`, shows the label beside it. */
export function Spinner({ label, quiet, size = "md", className }: { label?: string; quiet?: boolean; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span className={cx("ip-spinner", `ip-spinner-${size}`, className)} role={label ? "status" : undefined}>
      <Loader2 aria-hidden />
      {label && <span className={quiet ? "ip-spinner-sr" : "ip-spinner-label"}>{label}</span>}
    </span>
  );
}
