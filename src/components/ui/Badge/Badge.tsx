/* Badge. Styles: ./Badge.css, loaded through src/styles/ui.css. */
import React from "react";
import type { LucideIcon } from "lucide-react";
import { Ic } from "../Icon/Icon";
import { cx } from "../utils";

export function Badge({ tone, icon, children }: { tone?: "neutral" | "volt" | "ember" | "success" | "warning" | "danger"; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <span className={cx("ip-badge", tone && tone !== "neutral" && `ip-badge-${tone}`)}>
      {icon && <Ic icon={icon} size={14} />}
      {children}
    </span>
  );
}
