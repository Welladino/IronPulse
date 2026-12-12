/* ThemeToggle. Styles: ./ThemeToggle.css, loaded through src/styles/ui.css. */
import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { IconButton } from "../Button/Button";

export type Theme = "sun" | "night";

const THEME_KEY = "ironpulse-theme";

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.getAttribute("data-theme") === "night" ? "night" : "sun"));
  const pick = (t: Theme) => {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch { /* storage unavailable */ }
    setTheme(t);
  };
  return [theme, pick];
}

export function ThemeToggle({ compact }: { compact?: boolean }) {
  const [theme, setTheme] = useTheme();
  if (compact) {
    return <IconButton size="sm" icon={theme === "sun" ? Moon : Sun} label={theme === "sun" ? "Switch to Night" : "Switch to Sun"} onClick={() => setTheme(theme === "sun" ? "night" : "sun")} />;
  }
  return (
    <div className="ip-seg" role="group" aria-label="Theme">
      <button type="button" className="ip-seg-icon" aria-label="Sun theme" title="Sun" aria-pressed={theme === "sun" ? "true" : "false"} onClick={() => setTheme("sun")}><Sun className="ip-icon ip-icon-sm" aria-hidden /></button>
      <button type="button" className="ip-seg-icon" aria-label="Night theme" title="Night" aria-pressed={theme === "night" ? "true" : "false"} onClick={() => setTheme("night")}><Moon className="ip-icon ip-icon-sm" aria-hidden /></button>
    </div>
  );
}
