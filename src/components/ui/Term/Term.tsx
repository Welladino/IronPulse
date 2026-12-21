/* Term: a gym term with a dotted underline. Hover (or focus) shows a short definition from the glossary;
 * clicking opens the Guide at that entry. On touch screens a tap opens a bottom sheet instead.
 * TermText marks the terms it finds in a plain string. Styles: ./Term.css. */
import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import { GLOSSARY_BY_ID, GlossaryTerm, splitTerms, termTarget } from "../../../content/glossary";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button } from "../Button/Button";
import { Tag } from "../Tag/Tag";
import { cx } from "../utils";

/** Where to open the Guide: an article (and section), or a glossary entry. */
export type GuideTarget = { article?: string; section?: string; term?: string };

const GuideNavContext = createContext<(t: GuideTarget) => void>(() => {});
/** App provides this so any Term can open the Guide. */
export const GuideNavProvider = GuideNavContext.Provider;
export const useGuideNav = () => useContext(GuideNavContext);

const canHover = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const TIP_W = 300;

function TermCard({ term, onRead }: { term: GlossaryTerm; onRead: () => void }) {
  return (
    <>
      <span className="ip-term-k"><b>{term.name}</b><Tag size="sm">{term.type}</Tag></span>
      <span className="ip-term-p">{term.short}</span>
      {term.facts && term.facts.length > 0 && (
        <span className="ip-term-f">{term.facts.map((f) => <Tag key={f} size="sm" tone="volt">{f}</Tag>)}</span>
      )}
      <button type="button" className="ip-term-go" onClick={onRead}>Read in the Guide <ArrowRight aria-hidden /></button>
    </>
  );
}

export function Term({ id, children, className }: { id: string; children?: React.ReactNode; className?: string }) {
  const term = GLOSSARY_BY_ID.get(id);
  const openGuide = useGuideNav();
  const tipId = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const showT = useRef<number | undefined>(undefined);
  const hideT = useRef<number | undefined>(undefined);
  const [tip, setTip] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const [sheet, setSheet] = useState(false);

  const place = useCallback(() => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - TIP_W / 2), window.innerWidth - TIP_W - 8);
    const below = r.bottom + 230 < window.innerHeight;
    setTip({ left, top: below ? r.bottom + 10 : r.top - 10, below });
  }, []);
  const show = (delay: number) => { window.clearTimeout(hideT.current); window.clearTimeout(showT.current); showT.current = window.setTimeout(place, delay); };
  const hide = (delay = 140) => { window.clearTimeout(showT.current); window.clearTimeout(hideT.current); hideT.current = window.setTimeout(() => setTip(null), delay); };

  // A scroll or Escape closes the tooltip.
  useEffect(() => {
    if (!tip) return;
    const close = () => setTip(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("keydown", onKey); };
  }, [tip]);
  useEffect(() => () => { window.clearTimeout(showT.current); window.clearTimeout(hideT.current); }, []);

  if (!term) return <>{children}</>;
  const read = () => { setTip(null); setSheet(false); openGuide({ term: term.id, ...termTarget(term) }); };

  return (
    <>
      <span
        ref={ref}
        role="button"
        tabIndex={0}
        className={cx("ip-term", className)}
        aria-describedby={tip ? tipId : undefined}
        aria-label={`${typeof children === "string" ? children : term.name}: what is this?`}
        onMouseEnter={() => canHover() && show(180)}
        onMouseLeave={() => canHover() && hide()}
        onFocus={() => canHover() && show(0)}
        onBlur={(e) => { if (!(e.relatedTarget instanceof Node && document.getElementById(tipId)?.contains(e.relatedTarget))) hide(0); }}
        onClick={(e) => {
          // Terms often sit inside clickable rows: don't trigger the row.
          e.preventDefault();
          e.stopPropagation();
          if (canHover()) read();
          else setSheet(true);
        }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); read(); } }}
      >
        {children ?? term.name}
      </span>
      {tip && createPortal(
        <span
          id={tipId}
          role="tooltip"
          className={cx("ip-term-tip", tip.below ? "is-below" : "is-above")}
          style={{ left: tip.left, top: tip.top, width: TIP_W }}
          onMouseEnter={() => window.clearTimeout(hideT.current)}
          onMouseLeave={() => hide()}
        >
          <TermCard term={term} onRead={read} />
        </span>,
        document.body,
      )}
      {sheet && (
        <BottomSheet open={sheet} onClose={() => setSheet(false)}>
          <div className="ip-term-sheet">
            <span className="ip-term-k"><b>{term.name}</b><Tag size="sm">{term.type}</Tag></span>
            <p className="ip-term-p">{term.short}</p>
            {term.facts && <span className="ip-term-f">{term.facts.map((f) => <Tag key={f} size="sm" tone="volt">{f}</Tag>)}</span>}
            <Button variant="primary" block iconRight={ArrowRight} onClick={read}>Read in the Guide</Button>
          </div>
        </BottomSheet>
      )}
    </>
  );
}

/** Plain text with the first mention of each glossary term marked. `skip` lists term ids not to mark (already marked nearby). */
export function TermText({ text, skip }: { text: string; skip?: string[] }) {
  const pieces = splitTerms(text, new Set(skip));
  return <>{pieces.map((p, i) => (typeof p === "string" ? <React.Fragment key={i}>{p}</React.Fragment> : <Term key={i} id={p.id}>{p.text}</Term>))}</>;
}
