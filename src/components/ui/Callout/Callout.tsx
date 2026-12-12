/* Callout. Styles: ./Callout.css, loaded through src/styles/ui.css. */
import React from "react";
import { AlertTriangle, Lightbulb } from "lucide-react";
import { Ic } from "../Icon/Icon";
import { cx } from "../utils";

export function Callout({ tone, children }: { tone?: "tip" | "caution"; children: React.ReactNode }) {
  return (
    <aside className={cx("ip-callout", tone === "caution" && "ip-callout-caution")}>
      <Ic icon={tone === "caution" ? AlertTriangle : Lightbulb} />
      <div>{children}</div>
    </aside>
  );
}
