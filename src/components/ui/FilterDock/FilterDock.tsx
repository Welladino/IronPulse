/* FilterDock. Styles: ./FilterDock.css, loaded through src/styles/ui.css. */
import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { Button } from "../Button/Button";
import { Chip } from "../Chip/Chip";
import { usePageInfo } from "../PageInfo/PageInfo";
import { Tone } from "../utils";

/** The page's filters. They show in the page pop-up, opened from the top bar. */
export function FilterDock({ summary, count, children, onReset, suspended }: { summary: { key: string; label: string; tone?: Tone; onRemove?: () => void }[]; count?: React.ReactNode; children: React.ReactNode; onReset?: () => void; label?: string; suspended?: boolean }) {
  const { filterSlot, setFilters, setOpen } = usePageInfo();
  const active = summary.length;
  useEffect(() => {
    if (suspended) return;
    setFilters(active);
    return () => setFilters(null);
  }, [active, suspended, setFilters]);
  if (suspended || !filterSlot) return null;
  return createPortal(
    <>
      {(count || summary.length > 0) && (
        <div className="ip-fflag-top">
          {count && <p className="ip-fflag-meta">{count}</p>}
          {summary.length > 0 && (
            <div className="ip-fflag-active">
              {summary.map((s) => <Chip key={s.key} selected tone={s.tone} removable={!!s.onRemove} onClick={s.onRemove}>{s.label}</Chip>)}
            </div>
          )}
        </div>
      )}
      <div className="ip-fflag-body">{children}</div>
      <div className="ip-fflag-foot">
        {onReset && <Button variant="ghost" onClick={onReset} disabled={active === 0}>Clear all</Button>}
        <Button variant="primary" icon={Check} onClick={() => setOpen(false)}>Done</Button>
      </div>
    </>,
    filterSlot,
  );
}

export function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="ip-fgroup"><span className="ip-label">{label}</span>{children}</div>;
}
