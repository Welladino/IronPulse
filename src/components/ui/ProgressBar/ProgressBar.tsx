/* ProgressBar. Styles: ./ProgressBar.css, loaded through src/styles/ui.css. */
import React from "react";
import { Tone, cx } from "../utils";

export function ProgressBar({ label, value = 0, max, unit, tone = "volt", segments }: { label?: React.ReactNode; value?: number; max?: number; unit?: string; tone?: Tone; segments?: { tone: Tone; pct: number }[] }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : value));
  return (
    <div className="ip-bar">
      {(label || max) && (
        <div className="ip-bar-head">
          <span className="ip-muted">{label}</span>
          {max ? <span><b>{Math.round(value)}</b><span className="ip-faint">{` / ${Math.round(max)}${unit ? ` ${unit}` : ""}`}</span></span> : null}
        </div>
      )}
      <div className={cx("ip-bar-track", segments && "ip-bar-stack")} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={typeof label === "string" ? label : "Progress"}>
        {segments
          ? segments.map((s, i) => <div key={i} className={`ip-bar-fill tone-${s.tone}`} style={{ width: `${s.pct}%` }} />)
          : <div className={`ip-bar-fill tone-${tone}`} style={{ width: `${pct}%` }} />}
      </div>
    </div>
  );
}
