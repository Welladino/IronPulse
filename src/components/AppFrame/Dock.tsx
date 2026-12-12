/* Dock. Styles: ./Dock.css, loaded through src/styles/ui.css. */
import { MoreHorizontal, X } from "lucide-react";
import { TabId } from "../../types";
import { NAV } from "./nav";

export function Dock({ active, navOpen, onSelect, onMore }: { active: TabId; navOpen: boolean; onSelect: (t: TabId) => void; onMore: () => void }) {
  const items = NAV.filter((n) => ["workout", "plan", "dashboard", "guide"].includes(n.id));
  const inMore = !items.some((n) => n.id === active);
  return (
    <nav className="ip-dock" aria-label="Main">
      {items.map((n) => (
        <button key={n.id} type="button" aria-current={n.id === active && !navOpen ? "page" : undefined} onClick={() => onSelect(n.id)}>
          <span className="ip-dock-ic"><n.icon className="ip-icon" /></span>
          {n.short}
        </button>
      ))}
      <button type="button" aria-current={navOpen || inMore ? "page" : undefined} aria-expanded={navOpen} onClick={onMore}>
        <span className="ip-dock-ic">{navOpen ? <X className="ip-icon" /> : <MoreHorizontal className="ip-icon" />}</span>
        More
      </button>
    </nav>
  );
}
