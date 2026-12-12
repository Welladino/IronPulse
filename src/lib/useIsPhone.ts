/* True below 768px, where pages switch to their one-column phone layouts. */
import { useSyncExternalStore } from "react";

const query = () => window.matchMedia("(max-width: 767px)");

export function useIsPhone() {
  return useSyncExternalStore(
    (cb) => { const q = query(); q.addEventListener("change", cb); return () => q.removeEventListener("change", cb); },
    () => query().matches,
    () => false,
  );
}
