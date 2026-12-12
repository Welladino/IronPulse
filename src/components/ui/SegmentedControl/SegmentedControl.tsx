/* SegmentedControl. Styles: ./SegmentedControl.css, loaded through src/styles/ui.css. */
import React from "react";

export function SegmentedControl<T extends string>({ options, value, onChange, label, block }: { options: readonly { value: T; label: React.ReactNode }[]; value: T; onChange: (v: T) => void; label: string; /** Stretch to the full width, segments sharing it equally. */ block?: boolean }) {
  return (
    <div className={block ? "ip-seg ip-seg-block" : "ip-seg"} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value ? "true" : "false"} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
