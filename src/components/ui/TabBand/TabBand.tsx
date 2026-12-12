/* TabBand. Styles: ./TabBand.css, loaded through src/styles/ui.css. */
import React from "react";
import type { LucideIcon } from "lucide-react";

/** Tab band: equal button tiles on the page background; the open one is volt. */
export function TabBand<T extends string>({ tabs, value, onChange, label }: { tabs: readonly { value: T; label: React.ReactNode; icon?: LucideIcon }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <nav className="ip-tabband" aria-label={label}>
      {tabs.map((t) => {
        const Icon = t.icon;
        return (
          <button key={t.value} type="button" aria-current={t.value === value ? "page" : undefined} onClick={() => onChange(t.value)}>
            {Icon && <Icon aria-hidden />}<span>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
