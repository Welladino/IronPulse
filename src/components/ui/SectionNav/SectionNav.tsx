/* SectionNav. Styles: ./SectionNav.css, loaded through src/styles/ui.css. */
import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { cx } from "../utils";

export type SectionNavItem = { id: string; label: string; icon?: LucideIcon };

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/**
 * Sharp jump chips for a long scrolling area: each one scrolls to the section with that id,
 * and the chip for the section in view lights up. Give the sections the class "ip-secnav-target"
 * (or their own scroll-margin-top) so they land below a pinned header.
 */
export function SectionNav({ items, label = "Jump to", className }: { items: SectionNavItem[]; label?: string; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(items[0]?.id);
  const ids = items.map((i) => i.id).join("|");

  useEffect(() => {
    setActive(items[0]?.id);
    const root = scrollParent(ref.current);
    const target = root ?? window;
    const onScroll = () => {
      const top = (root?.getBoundingClientRect().top ?? 0) + (ref.current?.getBoundingClientRect().height ?? 0) + 140;
      let current = items[0]?.id;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= top) current = it.id;
      }
      if (root && root.scrollTop + root.clientHeight >= root.scrollHeight - 4) current = items[items.length - 1]?.id;
      setActive(current);
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  return (
    <nav ref={ref} className={cx("ip-secnav", className)} aria-label={label}>
      {items.map(({ id, label: l, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={active === id ? "true" : undefined}
          onClick={() => {
            setActive(id);
            document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          {Icon && <Icon aria-hidden />}
          {l}
        </button>
      ))}
    </nav>
  );
}
