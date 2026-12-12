/* Tag. Styles: ./Tag.css, loaded through src/styles/ui.css. */
import React from "react";
import { cx } from "../utils";

export type TagTone = "neutral" | "volt" | "ready" | "recover" | "tired" | "info";

/** Small sharp-cornered label for a status or a fact: "Up next", "Ready", "New best". */
export function Tag({ tone = "neutral", dot, size = "md", className, children }: { tone?: TagTone; dot?: boolean; size?: "sm" | "md"; className?: string; children?: React.ReactNode }) {
  return (
    <span className={cx("ip-tag", `ip-tag-${tone}`, size === "sm" && "ip-tag-sm", className)}>
      {dot && <i className="ip-tag-dot" aria-hidden />}
      {children}
    </span>
  );
}
