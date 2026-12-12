/* Chip. Styles: ./Chip.css, loaded through src/styles/ui.css. */
import React from "react";
import { Tone } from "../utils";
import { X } from "lucide-react";

export function Chip({ selected, tone, removable, onClick, children }: { selected?: boolean; tone?: Tone; removable?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="ip-chip" aria-pressed={selected ? "true" : "false"} onClick={onClick}>
      {tone && <span className={`ip-chip-dot tone-${tone}`} />}
      {children}
      {removable && <X className="ip-icon ip-icon-sm ip-chip-x" aria-hidden="true" />}
    </button>
  );
}
