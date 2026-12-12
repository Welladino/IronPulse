/* StatTile. Styles: ./StatTile.css, loaded through src/styles/ui.css. */
import React from "react";
import { Tone, cx } from "../utils";

export function StatTile({
  label, value, unit, delta, trend = "flat", note, tone, size = "md", variant = "raised", className, style,
}: {
  label: React.ReactNode; value: React.ReactNode; unit?: React.ReactNode; delta?: React.ReactNode; trend?: "up" | "down" | "flat";
  note?: React.ReactNode; tone?: Tone; size?: "sm" | "md" | "xl"; variant?: "raised" | "inset" | "bare"; className?: string; style?: React.CSSProperties;
}) {
  return (
    <div className={cx("ip-stat", size === "xl" && "ip-stat-xl", size === "sm" && "ip-stat-sm", variant === "bare" && "ip-stat-bare", variant === "inset" && "ip-stat-inset", className)} style={style}>
      <span className="ip-stat-head">
        {tone && <span className={`ip-chip-dot tone-${tone}`} />}
        <span className="ip-label">{label}</span>
      </span>
      <span className={cx("ip-stat-value", tone && `ink-${tone}`)}>
        {value}
        {unit && <small>{unit}</small>}
      </span>
      {delta && <span className={`ip-stat-delta ${trend}`}>{delta}</span>}
      {note && <span className="ip-body-sm ip-faint">{note}</span>}
    </div>
  );
}

export function Tiles({ children, two, className }: { children: React.ReactNode; two?: boolean; className?: string }) {
  return <div className={cx("ip-tiles", two && "ip-tiles-2", className)}>{children}</div>;
}
