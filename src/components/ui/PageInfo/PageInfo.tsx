/* PageInfo and the page pop-up. Styles: ./PageInfo.css, loaded through src/styles/ui.css. */
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Info, SlidersHorizontal, X } from "lucide-react";
import { Button, IconButton } from "../Button/Button";
import { Modal } from "../Modal/Modal";
import { cx } from "../utils";

/*
  One icon button in the top bar, next to the profile button, opens the page's
  filters (a drop-down) or, on pages without filters, its "About this page"
  text (a large Modal). The filters drop-down links to About too. Pages keep
  writing <PageInfo> and <FilterDock> where they like; both render into place
  through portals.
*/
type PopTab = "filters" | "info";
type InfoMeta = { title: string; eyebrow?: React.ReactNode };
type PageInfoState = { open: boolean; setOpen: (open: boolean) => void };
type PagePopState = PageInfoState & {
  tab: PopTab;
  setTab: (t: PopTab) => void;
  infoSlot: HTMLElement | null;
  filterSlot: HTMLElement | null;
  setInfoSlot: (el: HTMLElement | null) => void;
  setFilterSlot: (el: HTMLElement | null) => void;
  info: InfoMeta | null;
  setInfo: (i: InfoMeta | null) => void;
  /** Active filter count, or null when the page has no filters right now. */
  filters: number | null;
  setFilters: (n: number | null) => void;
};

const noop = () => {};
const PageInfoContext = createContext<PagePopState>({
  open: false, setOpen: noop, tab: "info", setTab: noop, infoSlot: null, filterSlot: null,
  setInfoSlot: noop, setFilterSlot: noop, info: null, setInfo: noop, filters: null, setFilters: noop,
});

export function PageInfoProvider({ value, children }: { value: PageInfoState; children: React.ReactNode }) {
  const [tab, setTab] = useState<PopTab>("filters");
  const [infoSlot, setInfoSlot] = useState<HTMLElement | null>(null);
  const [filterSlot, setFilterSlot] = useState<HTMLElement | null>(null);
  const [info, setInfo] = useState<InfoMeta | null>(null);
  const [filters, setFilters] = useState<number | null>(null);
  const state = useMemo(
    () => ({ open: value.open, setOpen: value.setOpen, tab, setTab, infoSlot, filterSlot, setInfoSlot, setFilterSlot, info, setInfo, filters, setFilters }),
    [value.open, value.setOpen, tab, infoSlot, filterSlot, info, filters],
  );
  return <PageInfoContext.Provider value={state}>{children}</PageInfoContext.Provider>;
}

export function usePageInfo() {
  return useContext(PageInfoContext);
}

/** The page's explanatory text. Shows in the "About this page" Modal. */
export function PageInfo({ eyebrow, title, children }: { eyebrow?: React.ReactNode; title: string; children: React.ReactNode }) {
  const { infoSlot, setInfo } = usePageInfo();
  useEffect(() => {
    setInfo({ title, eyebrow });
    return () => setInfo(null);
  }, [title, eyebrow, setInfo]);
  if (!infoSlot) return null;
  return createPortal(<div className="ip-info-body">{children}</div>, infoSlot);
}

/** Top-bar button and the pop-up it opens. Hidden on pages with neither filters nor info. */
export function PageToolsButton() {
  const { open, setOpen, tab, setTab, info, filters, setInfoSlot, setFilterSlot } = usePageInfo();
  const hasFilters = filters !== null;
  const hasInfo = info !== null;
  const shown: PopTab = tab === "filters" && hasFilters ? "filters" : hasInfo ? "info" : "filters";
  const visible = hasFilters || hasInfo;
  const isOpen = open && visible;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setOpen]);

  const label = hasFilters && hasInfo ? "Filters and page info" : hasFilters ? "Filters" : "About this page";
  return (
    <>
      {visible && (
        <button
          type="button"
          className="ip-btn ip-iconbtn ip-pagebtn"
          aria-label={`${label}${filters ? `, ${filters} active` : ""}`}
          aria-expanded={isOpen}
          aria-pressed={isOpen ? "true" : "false"}
          title={label}
          onClick={() => { if (!isOpen) setTab(hasFilters ? "filters" : "info"); setOpen(!isOpen); }}
        >
          {hasFilters ? <SlidersHorizontal className="ip-icon" aria-hidden /> : <Info className="ip-icon" aria-hidden />}
          {!!filters && <span className="ip-pagebtn-n">{filters}</span>}
        </button>
      )}
      {createPortal(
        <div className={cx("ip-pop-wrap", isOpen && shown === "filters" && "is-open")} aria-hidden={!(isOpen && shown === "filters") || undefined}>
          <div className="ip-scrim ip-pop-scrim" onClick={() => setOpen(false)} />
          <section className="ip-pop" role="dialog" aria-label="Filters">
            <div className="ip-pop-head">
              <b>Filters</b>
              {hasInfo && (
                <Button variant="ghost" size="sm" icon={Info} onClick={() => setTab("info")}>About this page</Button>
              )}
              <IconButton icon={X} label="Close" size="sm" onClick={() => setOpen(false)} />
            </div>
            <div ref={setFilterSlot} className="ip-pop-body ip-pop-filters" />
          </section>
        </div>,
        document.body,
      )}
      <Modal
        open={isOpen && shown === "info"}
        onClose={() => setOpen(false)}
        title={info?.title ?? "About this page"}
        eyebrow={info?.eyebrow ?? "About this page"}
        size="lg"
        keepMounted
      >
        <div ref={setInfoSlot} />
      </Modal>
    </>
  );
}

export function InfoSection({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <section className="ip-info-sec">
      {label && <span className="ip-label">{label}</span>}
      {children}
    </section>
  );
}

export function InfoFacts({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="ip-info-facts">
      {items.map((f) => (
        <div key={f.label}><dt className="ip-label">{f.label}</dt><dd>{f.value}</dd></div>
      ))}
    </dl>
  );
}
