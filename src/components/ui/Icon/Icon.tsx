/* Icon. Styles: ./Icon.css, loaded through src/styles/ui.css. */
import type { LucideIcon } from "lucide-react";

export function Ic({ icon: I, size = 20 }: { icon: LucideIcon; size?: number }) {
  return <I className="ip-icon" width={size} height={size} style={{ width: size, height: size }} aria-hidden="true" />;
}
